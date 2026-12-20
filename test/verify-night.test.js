import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {verifyNight} from '../proof/verify-night.js';
import {hash,plan} from '../proof/store.js';
import {watch} from '../proof/watch.js';
import {decideHour} from '../proof/night03.js';

function fixture(t){
  const dir=mkdtempSync(join(tmpdir(),'night-verify-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const files=new Map();
  const put=(name,value)=>files.set(name,typeof value==='string'?value:JSON.stringify(value,null,2));
  const meta={id:'synthetic',revision:'revision',profile:'night',live:true,dirty:false,crewMode:'night03',seed:172027,policy:plan.profiles.night};
  put('meta.json',meta);
  const segments=[];
  for(const [p,phase] of ['control','before','after'].entries()){
    const segment=100+p,file=`${phase}-${segment}.jsonl`;
    const rows=Array.from({length:264},(_,i)=>({i,phase,segment,warmup:i<5,direct:'ok',
      cancel:phase!=='control' && i>=plan.profiles.night.warmup && i<plan.profiles.night.warmup+plan.profiles.night.slots,
      monotonicMs:1000+i*30000,at:new Date(1700000000000+p*9000000+i*30000).toISOString(),
      busy:phase==='before'?Math.min(Math.max(i-4,0),256):0,
      peak:phase==='before'&&i>=261?1:0,queued:0,errors:phase==='before'&&i>=261?1:0,
      failures:phase==='before'&&i>=261?{timeout:1}:{}}));
    put(file,rows.map(r=>JSON.stringify(r)).join('\n')+'\n');
    segments.push({phase,segment,file,status:'complete',rows:264});
    put(phase+'.json',{file,segment,decision:watch(rows,'night')});
    let reviewAt=0;
    for(let count=1;count<=264;count++){
      const tick=p*264+count,final=count===264;
      if(!final && tick%120!==0 && tick!==reviewAt)continue;
      const prefix=rows.slice(0,count),decision=decideHour(phase,prefix,'night',final);
      reviewAt=decision.action==='extend'?tick+60:0;
      put(`decision-${segment}-${count}.json`,{mode:'live',role:'Detective',policy:'deterministic',phase,segment,
        completed:count,hour:tick/120,at:prefix.at(-1).at,rowsSha256:hash(JSON.stringify(prefix)),...decision});
    }
  }
  segments.push({phase:'before',segment:200,file:'before-200.jsonl',status:'interrupted',rows:0});
  const interruptedRow=JSON.parse(files.get('before-101.jsonl').split('\n')[0]);
  interruptedRow.segment=200;
  put('before-200.jsonl',JSON.stringify(interruptedRow)+'\n');
  put('segments.json',segments);
  put('candidate.js','candidate');
  const candidate=hash('candidate'),fixer={verified:true,oldPass:false,newPass:true,verification:'verify-1.json',candidate,source:'guard',line:3};
  put('fixer.json',fixer);put('verify-1.json',{passed:true});put('packet.json',{});put('detective.json',{});put('staged.json',{});
  function handoff(){
    const names=['meta.json','packet.json','detective.json','fixer.json','staged.json','control.json','before.json','after.json','candidate.js','verify-1.json'];
    const body={id:meta.id,schema:3,status:'human review',reason:null,source:'guard',line:3,revision:meta.revision,merge:false,candidate,
      inputs:Object.fromEntries(names.map(name=>[name,hash(files.get(name))]))};
    put('handoff.json',{...body,digest:hash(JSON.stringify(body))});
  }
  function save(){
    for(const [name,text] of files)writeFileSync(join(dir,name),text);
    writeFileSync(join(dir,'MANIFEST.json'),JSON.stringify({schema:1,run:meta.id,files:[...files].map(([name,text])=>({name,bytes:Buffer.byteLength(text),sha256:hash(text)})),omitted:[]}));
  }
  handoff();save();
  return {dir,files,put,save,handoff};
}

test('valid synthetic completed night',t=>{
  const f=fixture(t),r=verifyNight(f.dir);
  assert.equal(r.ok,true,JSON.stringify(r));
  assert.equal(r.interrupted,1);
  assert.equal(r.arms.before.peakBusy,256);
  assert.equal(r.arms.before.timeouts,3);
  assert.ok(r.maxGapMs>0);
  const name='after-102.jsonl';
  f.put(name,f.files.get(name).trim().split('\n').slice(0,-1).join('\n')+'\n');
  f.save();
  assert.deepEqual(verifyNight(f.dir).fails,['Incomplete segment: after']);
});

test('rejects corrupted manifest, rows, decisions, handoff and open segments',t=>{
  const cases=[
    f=>writeFileSync(join(f.dir,'meta.json'),'{}'),
    f=>{const s=JSON.parse(f.files.get('segments.json'));s[0].status='open';f.put('segments.json',s);f.save();},
    f=>{const name='before-101.jsonl',rows=f.files.get(name).trim().split('\n').map(JSON.parse);rows[1].monotonicMs=rows[0].monotonicMs;f.put(name,rows.map(JSON.stringify).join('\n')+'\n');f.save();},
    f=>{const d=JSON.parse(f.files.get('decision-100-120.json'));d.rowsSha256='bad';f.put('decision-100-120.json',d);f.save();},
    f=>{const h=JSON.parse(f.files.get('handoff.json'));h.merge=true;f.put('handoff.json',h);f.save();},
    f=>{f.files.delete('packet.json');f.save();},
    f=>{const m=JSON.parse(readFileSync(join(f.dir,'MANIFEST.json')));m.files.push(m.files[0]);writeFileSync(join(f.dir,'MANIFEST.json'),JSON.stringify(m));}
  ];
  for(const corrupt of cases){const f=fixture(t);corrupt(f);assert.equal(verifyNight(f.dir).ok,false);}
});

test('rejects invalid counts, cancellations, timestamps and missing interrupted files',t=>{
  const cases=[
    [r=>{r.errors=1;},'Errors do not match failures'],
    [r=>{r.cancel=true;},'Invalid cancel: control 0'],
    [r=>{r.busy=0.5;},'Invalid busy'],
    [r=>{r.errors='0';},'Invalid errors'],
    [r=>{r.failures={timeout:1.5};},'Invalid failures'],
    [r=>{r.failures={timeout:Number.MAX_SAFE_INTEGER+1};},'Invalid failures'],
  ];
  for(const [mutate,reason] of cases){
    const f=fixture(t),name='control-100.jsonl',rows=f.files.get(name).trim().split('\n').map(JSON.parse);
    mutate(rows[0]);f.put(name,rows.map(JSON.stringify).join('\n')+'\n');f.save();
    assert.deepEqual(verifyNight(f.dir).fails,[reason]);
  }
  for(const short of [false,true]){
    const f=fixture(t),name='control-100.jsonl',rows=f.files.get(name).trim().split('\n').map(JSON.parse);
    if(short)rows.forEach((r,i)=>{r.at=new Date(1700000000000+i*1000).toISOString();});
    else rows[1].at=rows[0].at;
    f.put(name,rows.map(JSON.stringify).join('\n')+'\n');f.save();
    assert.deepEqual(verifyNight(f.dir).fails,[short?'Short wall span: control':'Invalid wall ordering: control']);
  }
  const f=fixture(t);f.files.delete('before-200.jsonl');f.save();
  assert.deepEqual(verifyNight(f.dir).fails,['Missing manifest entry: before-200.jsonl']);
});

test('CLI rejects missing and unsafe night folder',()=>{
  for(const args of [['--night03'],['--night03','../runs-sample']]){
    const result=spawnSync(process.execPath,['proof/verify-shift.js',...args],{encoding:'utf8'});
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/basename only/);
  }
});
