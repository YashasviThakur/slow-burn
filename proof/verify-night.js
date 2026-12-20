import {readFileSync, lstatSync} from 'node:fs';
import {join} from 'node:path';
import {hash, plan} from './store.js';
import {watch} from './watch.js';
import {decideHour} from './night03.js';

const phases=['control','before','after'];
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function requireThat(condition,message){if(!condition)throw Error(message);}
function safe(name){return typeof name==='string' && name.length>0 && !name.includes('\\') &&
  name.split('/').every(part=>part!=='.' && part!=='..' && /^[a-z0-9_.-]+$/i.test(part));}
function readSafe(dir,name){
  requireThat(safe(name),'Unsafe path: '+name);
  let path=dir;
  for(const part of name.split('/')){
    path=join(path,part);
    requireThat(!lstatSync(path).isSymbolicLink(),'Symlink: '+name);
  }
  return readFileSync(path);
}
function filesFromManifest(dir){
  const manifest=JSON.parse(readSafe(dir,'MANIFEST.json'));
  requireThat(manifest.schema===1 && Array.isArray(manifest.files),'Invalid manifest');
  const files=new Map(), seen=new Set();
  for(const entry of manifest.files){
    requireThat(safe(entry.name) && entry.name.toLowerCase()!=='manifest.json' && !seen.has(entry.name.toLowerCase()),'Unsafe or duplicate manifest path: '+entry.name);
    seen.add(entry.name.toLowerCase());
    const bytes=readSafe(dir,entry.name);
    requireThat(bytes.length===entry.bytes && hash(bytes)===entry.sha256,'Manifest mismatch: '+entry.name);
    files.set(entry.name,bytes);
  }
  return {manifest,files};
}
function reader(files){
  const bytes=name=>{requireThat(files.has(name),'Missing manifest entry: '+name);return files.get(name);};
  return {bytes,json:name=>JSON.parse(bytes(name).toString('utf8'))};
}
function checkHandoff(read,meta){
  const h=read.json('handoff.json'), {digest,...body}=h;
  requireThat(hash(JSON.stringify(body))===digest,'Handoff digest mismatch');
  requireThat(h.id===meta.id && h.revision===meta.revision && h.status==='human review' && h.merge===false,'Invalid handoff');
  requireThat(h.inputs && typeof h.inputs==='object' && !Array.isArray(h.inputs),'Invalid handoff inputs');
  const fixer=read.json('fixer.json');
  const required=['meta.json','packet.json','detective.json','fixer.json','staged.json','control.json','before.json','after.json','candidate.js',fixer.verification];
  requireThat(fixer.verified===true && fixer.oldPass===false && fixer.newPass===true &&
    typeof fixer.verification==='string' && /^verify-\d+\.json$/.test(fixer.verification),'Fixer not verified');
  for(const name of required)requireThat(Object.hasOwn(h.inputs,name),'Missing handoff input: '+name);
  for(const [name,digest] of Object.entries(h.inputs))requireThat(hash(read.bytes(name))===digest,'Handoff input mismatch: '+name);
  requireThat(read.json(fixer.verification).passed===true && h.candidate===fixer.candidate &&
    h.candidate===hash(read.bytes('candidate.js')) && h.source===fixer.source && h.line===fixer.line,'Invalid verified candidate');
}
function checkCounts(r){
  for(const key of ['busy','queued','peak','errors'])
    requireThat(Number.isSafeInteger(r[key]) && r[key]>=0,'Invalid '+key);
  requireThat(r.failures && typeof r.failures==='object' && !Array.isArray(r.failures) &&
    Object.values(r.failures).every(n=>Number.isSafeInteger(n)&&n>=0),'Invalid failures');
  const total=Object.values(r.failures).reduce((sum,n)=>sum+n,0);
  requireThat(Number.isSafeInteger(total) && r.errors===total,'Errors do not match failures');
}
function checkTimes(rows,phase){
  for(let i=1;i<rows.length;i++){
    const gap=rows[i].monotonicMs-rows[i-1].monotonicMs;
    requireThat(gap>=plan.profiles.night.interval-5000 && gap<=plan.profiles.night.interval+5000,'Invalid cadence: '+phase);
    requireThat(Date.parse(rows[i].at)>Date.parse(rows[i-1].at),'Invalid wall ordering: '+phase);
  }
  const span=Date.parse(rows.at(-1).at)-Date.parse(rows[0].at);
  requireThat(span>=(rows.length-1)*(plan.profiles.night.interval-5000),'Short wall span: '+phase);
}
function checkRows(read,segment){
  const text=read.bytes(segment.file).toString('utf8').trim();
  const rows=text?text.split(/\r?\n/).map(line=>JSON.parse(line)):[];
  requireThat(rows.length===264 && segment.rows===264,'Incomplete segment: '+segment.phase);
  rows.forEach((r,i)=>{
    requireThat(r.i===i && r.phase===segment.phase && r.segment===segment.segment && r.direct==='ok' &&
      r.warmup===(i<plan.profiles.night.warmup),'Invalid row: '+segment.phase+' '+i);
    const index=i-plan.profiles.night.warmup;
    const cancel=index>=0 && index<plan.profiles.night.slots && segment.phase!=='control';
    requireThat(r.cancel===cancel,'Invalid cancel: '+segment.phase+' '+i);
    checkCounts(r);
    requireThat(Number.isFinite(r.monotonicMs) && typeof r.at==='string' && Number.isFinite(Date.parse(r.at)),'Invalid row time');
  });
  checkTimes(rows,segment.phase);
  return rows;
}
function checkDecisions(read,files,phase,segment,rows){
  const interval=3600000/plan.profiles.night.interval, offset=phases.indexOf(phase)*264;
  let reviewAt=0;
  const expected=new Set();
  for(let count=1;count<=rows.length;count++){
    const tick=offset+count, final=count===rows.length;
    if(!final && tick%interval!==0 && tick!==reviewAt)continue;
    const prefix=rows.slice(0,count), decision=decideHour(phase,prefix,'night',final);
    reviewAt=decision.action==='extend'?tick+interval/2:0;
    const name=`decision-${segment}-${count}.json`;
    expected.add(name);
    const d=read.json(name);
    requireThat(d.mode==='live' && d.role==='Detective' && d.policy==='deterministic' && d.phase===phase &&
      d.segment===segment && d.completed===count && d.hour===tick/interval && d.at===prefix.at(-1).at &&
      d.rowsSha256===hash(JSON.stringify(prefix)) && d.action===decision.action && d.reason===decision.reason,
    'Invalid decision: '+name);
    requireThat(decision.action!=='stop' || decision.reason==='comparison complete','Detective stopped: '+name);
  }
  for(const name of files.keys())if(name.startsWith(`decision-${segment}-`))
    requireThat(expected.has(name),'Unexpected decision: '+name);
}
export function verifyNight(dir){
  try{
    const {manifest,files}=filesFromManifest(dir), read=reader(files), meta=read.json('meta.json');
    requireThat(meta.profile==='night' && meta.live===true && meta.dirty===false && meta.crewMode==='night03' &&
      Number.isSafeInteger(meta.seed) && same(meta.policy,plan.profiles.night) && manifest.run===meta.id,'Invalid live night03 metadata');
    const segments=read.json('segments.json');
    requireThat(Array.isArray(segments),'Invalid segments');
    const ids=new Set(), names=new Set();
    for(const s of segments){
      requireThat(phases.includes(s.phase) && Number.isSafeInteger(s.segment) && s.segment>0 &&
        s.file===`${s.phase}-${s.segment}.jsonl` && !ids.has(s.segment) && !names.has(s.file),'Invalid segment');
      ids.add(s.segment);names.add(s.file);
      requireThat(['complete','interrupted','abandoned'].includes(s.status),'Open or invalid segment');
      read.bytes(s.file);
    }
    const interrupted=segments.filter(s=>s.status!=='complete').length, arms={};
    for(const phase of phases){
      const matches=segments.filter(s=>s.phase===phase && s.status==='complete');
      requireThat(matches.length===1,'Expected one complete segment: '+phase);
      const segment=matches[0], result=read.json(phase+'.json');
      requireThat(result.file===segment.file && result.segment===segment.segment,'Segment mismatch: '+phase);
      const rows=checkRows(read,segment), verdict=watch(rows,'night');
      requireThat(same(result.decision,verdict) && (phase==='before'?verdict.leak:verdict.flat),'Invalid verdict: '+phase);
      checkDecisions(read,files,phase,segment.segment,rows);
      arms[phase]={peakBusy:Math.max(...rows.map(r=>r.busy)),peakQueue:Math.max(...rows.map(r=>Math.max(r.peak,r.queued))),
        timeouts:rows.reduce((n,r)=>n+(r.failures.timeout??0),0),first:Date.parse(rows[0].at),last:Date.parse(rows.at(-1).at)};
    }
    let maxGapMs=0;
    for(let i=1;i<phases.length;i++){
      const gap=arms[phases[i]].first-arms[phases[i-1]].last;
      requireThat(gap>=0,'Arms out of order');maxGapMs=Math.max(maxGapMs,gap);
    }
    checkHandoff(read,meta);
    return {ok:true,seed:meta.seed,arms,interrupted,maxGapMs};
  }catch(error){return {ok:false,fails:[error.message]};}
}
export function runNightCli(args){
  try{
    requireThat(args.length===2 && args[0]==='--night03' && /^[a-z0-9_-]{1,50}$/i.test(args[1]),'Usage: --night03 <folder> (basename only)');
    const r=verifyNight(join('evidence',args[1]));
    if(!r.ok){console.error('FAIL',...r.fails);return 1;}
    console.log('PASS seed',r.seed);
    for(const [phase,a] of Object.entries(r.arms))console.log(`${phase}: peak busy ${a.peakBusy}, peak queue ${a.peakQueue}, total timeouts ${a.timeouts}`);
    console.log(`Interrupted/abandoned segments: ${r.interrupted}; max gap between arms: ${(r.maxGapMs/1000).toFixed(2)}s`);
    return 0;
  }catch(error){console.error('FAIL',error.message);return 1;}
}
