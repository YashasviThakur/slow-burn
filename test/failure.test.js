// Failure injection below the process level: locks, unreadable files, model calls that fail or
// hang, the model cap and budget, a full disk and a target that dies mid-measurement.
// The process-level crash drills (SIGKILL at each stage and resume) are in test/crash.test.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,rmSync,existsSync,readdirSync} from 'node:fs';
import {execSync} from 'node:child_process';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {evaluateSpendBudget} from '@future-agi/omega-core';
import {store,lock,readOrQuarantine,root} from '../proof/store.js';
import {turn,checkProposal} from '../proof/fix.js';
import {measure} from '../proof/measure.js';

const fake=join(root,'test/fake-tirion.mjs');
const unixOnly=process.platform==='win32'?'uses a shebang script and ps':false;
function fresh(name){
  const id='fail-'+name+'-'+process.pid;
  rmSync(join(root,'runs',id),{recursive:true,force:true});
  const db=store(id);
  return {db,cleanup:()=>rmSync(db.dir,{recursive:true,force:true})};
}
function withFake(mode,fn){
  const saved={tool:process.env.SLOW_BURN_TIRION,mode:process.env.FAKE_TIRION_MODE,log:process.env.FAKE_TIRION_LOG};
  const log=join(tmpdir(),'fake-'+mode+'-'+process.pid+'-'+Date.now()+'.jsonl');
  Object.assign(process.env,{SLOW_BURN_TIRION:fake,FAKE_TIRION_MODE:mode,FAKE_TIRION_LOG:log});
  const calls=()=>existsSync(log)?readFileSync(log,'utf8').trim().split('\n').length:0;
  return fn(calls).finally(()=>{
    for(const [k,v] of [['SLOW_BURN_TIRION',saved.tool],['FAKE_TIRION_MODE',saved.mode],['FAKE_TIRION_LOG',saved.log]])
      v===undefined?delete process.env[k]:process.env[k]=v;
    rmSync(log,{force:true});
  });
}

test('a second launch on the same run is refused while the first is alive',()=>{
  const {db,cleanup}=fresh('lock');
  try{
    const unlock=lock(db,111,()=>true);
    assert.throws(()=>lock(db,222,()=>true),/Already running \(pid 111\)/);
    unlock();
    assert.equal(existsSync(db.file('owner.json')),false);
  }finally{cleanup();}
});

test('a lock left by a dead process is taken over once, and only the owner can release it',()=>{
  const {db,cleanup}=fresh('stale');
  try{
    lock(db,111,()=>true);
    const unlockB=lock(db,222,pid=>pid!==111);
    assert.equal(JSON.parse(readFileSync(db.file('owner.json'),'utf8')).pid,222);
    assert.throws(()=>lock(db,333,pid=>pid===222),/Already running \(pid 222\)/);
    assert.ok(readFileSync(db.file('trace.jsonl'),'utf8').includes('took over a stale lock from pid 111'));
    unlockB();
    assert.equal(existsSync(db.file('owner.json')),false);
  }finally{cleanup();}
});

test('a truncated stage file is moved aside, never deleted, and reported missing',()=>{
  const {db,cleanup}=fresh('corrupt');
  try{
    writeFileSync(db.file('detective.json'),'{"schema":3,"hypo');
    assert.equal(readOrQuarantine(db,'detective.json'),null);
    const aside=readdirSync(db.dir).filter(f=>f.startsWith('detective.json.corrupt-'));
    assert.equal(aside.length,1);
    assert.equal(readFileSync(db.file(aside[0]),'utf8'),'{"schema":3,"hypo');
    assert.ok(readFileSync(db.file('trace.jsonl'),'utf8').includes('quarantined unreadable detective.json'));
  }finally{cleanup();}
});

test('an unavailable provider is charged once, recorded, and never relaunched for that call',{skip:unixOnly},()=>
  withFake('unavailable',async calls=>{
    const {db,cleanup}=fresh('unavailable');
    try{
      await assert.rejects(turn(db,'try1','prompt',evaluateSpendBudget),/Tirion unavailable/);
      assert.equal(calls(),0,'the fake exits before logging');
      assert.ok(db.has('try1.reserved.json'));
      assert.match(db.read('try1.rejected.json').reason,/75|unreachable|Command failed/);
      const trace=readFileSync(db.file('trace.jsonl'),'utf8');
      assert.ok(trace.includes('provider unavailable'),trace);
      // A resumed run must not launch the same call again.
      await assert.rejects(turn(db,'try1','prompt',evaluateSpendBudget),/Interrupted call already charged/);
    }finally{cleanup();}
  }));

test('a hung model call is stopped by the supervisor and not relaunched',{skip:unixOnly,timeout:20000},()=>
  withFake('hang',async()=>{
    const {db,cleanup}=fresh('hang');
    try{
      const controller=new AbortController();
      setTimeout(()=>controller.abort(),500);
      await assert.rejects(turn(db,'detective','prompt',evaluateSpendBudget,{signal:controller.signal}),/Tirion unavailable/);
      assert.ok(readFileSync(db.file('trace.jsonl'),'utf8').includes('stopped by supervisor'));
      await assert.rejects(turn(db,'detective','prompt',evaluateSpendBudget),/Interrupted call already charged/);
    }finally{cleanup();}
  }));

test('a completed model call is reused after a restart, not repeated',{skip:unixOnly},()=>
  withFake('learns',async calls=>{
    const {db,cleanup}=fresh('reuse');
    try{
      const first=await turn(db,'try1','fixer prompt',evaluateSpendBudget,{check:checkProposal});
      const again=await turn(db,'try1','fixer prompt',evaluateSpendBudget,{check:checkProposal});
      assert.deepEqual(again,first);
      assert.equal(calls(),1);
    }finally{cleanup();}
  }));

test('output that fails the checker is recorded with its reason and costs the call',{skip:unixOnly},()=>
  withFake('garbage',async calls=>{
    const {db,cleanup}=fresh('garbage');
    try{
      await assert.rejects(turn(db,'try1','p',evaluateSpendBudget,{check:checkProposal}),/invalid output/);
      assert.equal(calls(),1);
      assert.ok(db.has('try1.usage.json'));
      assert.equal(db.has('try1.turn.json'),false);
      assert.ok(db.read('try1.rejected.json').reason.length>0);
    }finally{cleanup();}
  }));

test('the model cap and the run budget stop a call before anything is launched',{skip:unixOnly},()=>
  withFake('learns',async calls=>{
    const {db,cleanup}=fresh('cap');
    try{
      for(const l of ['detective','try1','try2','try3'])db.save(l+'.reserved.json',{at:'x'});
      for(const l of ['detective','try1','try2','try3'])db.save(l+'.usage.json',{micros:0});
      await assert.rejects(turn(db,'try4','p',evaluateSpendBudget),/Model request cap reached|not allowed|cap/);
      rmSync(db.file('try3.reserved.json'));rmSync(db.file('try3.usage.json'));
      for(const l of ['detective','try1','try2'])db.save(l+'.usage.json',{micros:70000});
      await assert.rejects(turn(db,'try3','p',evaluateSpendBudget),/Run budget exhausted/);
      assert.equal(db.has('try3.reserved.json'),false,'nothing reserved when the budget refuses');
      assert.equal(calls(),0);
    }finally{cleanup();}
  }));

test('a full disk abandons the segment with its reason and keeps earlier open segments marked',{timeout:30000},async()=>{
  const {db,cleanup}=fresh('disk');
  try{
    db.save('segments.json',[{phase:'control',segment:1,file:'control-1.jsonl',status:'open',rows:3}]);
    const full={...db,space(){throw Error('Disk reserve reached');}};
    await assert.rejects(measure(full,'control','mini'),/Disk reserve reached/);
    const segments=db.read('segments.json');
    assert.equal(segments[0].status,'interrupted');
    assert.equal(segments[1].status,'abandoned');
    assert.equal(segments[1].reason,'Disk reserve reached');
    assert.equal(segments.some(s=>s.status==='complete'),false);
  }finally{cleanup();}
});

test('a target that dies mid-measurement abandons the segment instead of hanging',{skip:unixOnly,timeout:60000},async()=>{
  const {db,cleanup}=fresh('target');
  try{
    let killed=false;
    const watched={...db,save(name,value){
      db.save(name,value);
      if(name==='heartbeat.json'&&!killed){
        killed=true;
        execSync('pkill -KILL -P '+process.pid+' -f proof/target.js || true');
      }
    }};
    await assert.rejects(measure(watched,'control','mini'),/Target unavailable|Target|EPIPE|channel/i);
    const segments=db.read('segments.json');
    assert.equal(segments.at(-1).status,'abandoned');
    assert.equal(segments.at(-1).rows,1);
  }finally{cleanup();}
});
