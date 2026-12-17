import {spawnSync} from 'node:child_process';
import {existsSync, mkdirSync, readFileSync, renameSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';

const smoke=process.argv.includes('--smoke');
const live=process.argv.includes('--live');
const name=process.argv.slice(2).find(arg=>!arg.startsWith('--'))??'night-'+Date.now();
if (!/^[a-z0-9_-]{1,42}$/i.test(name)) throw Error('Invalid shift name');
const dir=join('runs',name);
mkdirSync(dir,{recursive:true});
const hash=createHash('sha256');
for(const file of ['src/cli.js','src/night.js','src/lab.js','src/guard.js','src/repair.js','src/binaries.js','package-lock.json']){
  hash.update(readFileSync(file));
}
const identity={source:hash.digest('hex'),node:process.version,smoke,live};
const path=join(dir,'shift.json');
function save(state){
  writeFileSync(path+'.tmp',JSON.stringify(state,null,2),{flush:true});
  renameSync(path+'.tmp',path);
}
const state=existsSync(path)?JSON.parse(readFileSync(path,'utf8')):
  {identity,started:new Date().toISOString(),windows:[]};
if(JSON.stringify(state.identity)!==JSON.stringify(identity)) throw Error('Source or mode changed. Start a new shift.');
save(state);
const total=smoke?1:36;
const digest=raw=>createHash('sha256').update(raw).digest('hex');
function execute(id,profile,candidate=[]) {
  const p=spawnSync(process.execPath,['src/cli.js',id,profile,...candidate],{stdio:'inherit'});
  if(p.status!==0) throw Error('Stopped at '+id+'. Inspect trace before continuing.');
}
function summary(id){
  return readFileSync(join('runs',id,'summary.json'),'utf8');
}
function dashboard(){
  const probes=state.windows.reduce((sum,w)=>sum+w.probes,0);
  const rows=state.windows.map(w=>'| ['+w.id+'](../'+w.id+'/morning.html) | '+w.finished+' | '+w.probes+' | '+w.p95+' ms |').join('\n');
  const lines=['# Slow Burn · '+name,smoke?'Compressed rehearsal':'Endurance session',
    'Started '+state.started, state.windows.length+' / '+total+' windows complete · '+probes+' successful health probes.',
    live?'[Tirion investigation and repair](../'+name+'-pilot/morning.html)':'Reference guard',
    '| Window | Completed UTC | Probes | p95 |\n|---|---|---|---|\n'+rows,
    'Each window uses a new process. p95 covers healthy in-window probes only. See shift.json for evidence hashes.'];
  writeFileSync(join(dir,'morning.md'),lines.join('\n\n')+'\n');
}
if(live){
  const pilot=name+'-pilot';
  if(!state.candidate){
    execute(pilot,'live');
    const raw=summary(pilot);
    const proof=JSON.parse(raw);
    if(!proof.confirmed || !proof.repair?.source) throw Error('Missing candidate');
    state.candidate={pilot,sha256:digest(raw),source:proof.repair.source};
    save(state);
  }
  if(state.candidate.sha256!==digest(summary(pilot))) throw Error('Pilot evidence changed');
}
for(const w of state.windows){
  if(digest(summary(w.id))!==w.sha256) throw Error('Evidence changed: '+w.id);
}
dashboard();
for(let i=state.windows.length;i<total;i++){
  const id=name+'-window-'+String(i+1).padStart(2,'0');
  execute(id,smoke?'smoke':'soak',live?[state.candidate.source]:[]);
  const raw=readFileSync(join('runs',id,'summary.json'),'utf8');
  const {results,confirmed,profile}=JSON.parse(raw);
  if(!confirmed||profile!==(smoke?'smoke':'soak'))throw Error('Invalid window evidence');
  const probes=results.slice(2).reduce((sum,r)=>sum+r.probes,0);
  if(probes!==(smoke?8:120))throw Error('Incomplete probe count');
  if (live && JSON.parse(raw).repair?.source!==state.candidate.source) throw Error('Candidate changed');
  const samples=readFileSync(join('runs',id,'samples.jsonl'),'utf8').trim().split('\n').flatMap(row=>{
    try {return [JSON.parse(row)];} catch {return [];}
  });
  const times=['guard','alternate'].flatMap(stage=>samples.filter(s=>s.stage===stage &&
    s.status==='ok' && s.busy===0).slice(-probes/2).map(s=>s.ms)).sort((a,b)=>a-b);
  if(times.length!==probes) throw Error('Incomplete timing evidence');
  const p95=times[Math.ceil(times.length*.95)-1];
  state.windows.push({id,probes,p95,finished:new Date().toISOString(),
    sha256:digest(raw)});
  dashboard();
  save(state);
}
console.log(path,state.windows.length,'verified windows',smoke?'SMOKE ONLY':'local endurance run');
