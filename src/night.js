import {spawnSync} from 'node:child_process';
import {existsSync, mkdirSync, readFileSync, renameSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';

const smoke=process.argv.includes('--smoke');
const name=process.argv.slice(2).find(arg=>arg!=='--smoke')??'night-'+Date.now();
if (!/^[a-z0-9_-]{1,42}$/i.test(name)) throw Error('Invalid shift name');
const dir=join('runs',name);
mkdirSync(dir,{recursive:true});
const hash=createHash('sha256');
for(const file of ['src/cli.js','src/night.js','src/lab.js','src/guard.js','package-lock.json']){
  hash.update(readFileSync(file));
}
const identity={source:hash.digest('hex'),node:process.version,smoke};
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
for(let i=state.windows.length;i<total;i++){
  const id=name+'-window-'+String(i+1).padStart(2,'0');
  const p=spawnSync(process.execPath,['src/cli.js',id,smoke?'smoke':'soak'],{stdio:'inherit'});
  if(p.status!==0) throw Error('Stopped at '+id+'. Inspect trace before starting a fresh shift.');
  const raw=readFileSync(join('runs',id,'summary.json'),'utf8');
  const {results,confirmed,profile}=JSON.parse(raw);
  if(!confirmed||profile!==(smoke?'smoke':'soak'))throw Error('Invalid window evidence');
  const probes=results.slice(2).reduce((sum,r)=>sum+r.probes,0);
  if(probes!==(smoke?8:120))throw Error('Incomplete probe count');
  state.windows.push({id,probes,finished:new Date().toISOString(),
    sha256:createHash('sha256').update(raw).digest('hex')});
  save(state);
}
console.log(path,state.windows.length,'verified windows',smoke?'SMOKE ONLY':'local endurance run');
