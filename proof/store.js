import {readFileSync,writeFileSync,renameSync,existsSync,mkdirSync,appendFileSync,statfsSync,unlinkSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {platform,release,arch,cpus,totalmem} from 'node:os';
import {binary} from '../src/binaries.js';
export const hash=value=>createHash('sha256').update(value).digest('hex');
// Every path is resolved from the repository root, not the working directory, so the scripts
// behave the same when started from another folder or from the Verifier's scratch copy.
export const root=fileURLToPath(new URL('..',import.meta.url));
export const plan=JSON.parse(readFileSync(join(root,'proof/plan.json'),'utf8'));
export const git=(...args)=>execFileSync(binary('git'),args,{encoding:'utf8',cwd:root}).trim();

// The httpxy module must always be the pinned release. The Node version only has to
// match exactly for the night profile, whose log is the submitted evidence; other runs
// accept Node 24 or newer and record the version they ran on.
export const nodeMajor=version=>Number(/^v(\d+)\./.exec(version)?.[1]??0);
export function environment(profile='mini'){
  const module=hash(readFileSync(join(root,'node_modules/httpxy/dist/index.mjs')));
  if(module!==plan.moduleSha256) throw Error('Runtime mismatch: httpxy differs from the pinned release, run npm ci --ignore-scripts');
  const exact=process.version===plan.node;
  if(profile==='night'&&!exact) throw Error('Runtime mismatch: the night run needs Node '+plan.node+' (see .nvmrc)');
  if(nodeMajor(process.version)<24) throw Error('Runtime mismatch: use Node 24 or newer (tested on '+plan.node+')');
  const lock=readFileSync(join(root,'package-lock.json'));
  return {schema:2,httpxy:plan.release,module,node:process.version,nodeMatchesPlan:exact,
    os:[platform(),release(),arch()].join(' '),
    machine:{cpus:cpus().length,cpu:cpus()[0]?.model?.trim()??null,memoryGb:Math.round(totalmem()/2**30)},lock:hash(lock),plan:hash(JSON.stringify(plan)),
    integrity:JSON.parse(lock).packages['node_modules/httpxy'].integrity,revision:git('rev-parse','HEAD'),
    dirty:Boolean(git('status','--porcelain'))};
}

export function store(id){
  if(!/^[a-z0-9_-]{1,50}$/i.test(id))throw Error('Invalid run ID');
  const dir=join(root,'runs',id);
  mkdirSync(dir,{recursive:true});
  const file=name=>join(dir,name);
  const has=name=>existsSync(file(name));
  const read=name=>JSON.parse(readFileSync(file(name),'utf8'));
  function save(name,value){
    const dest=file(name);
    writeFileSync(dest+'.tmp',typeof value==='string'?value:JSON.stringify(value,null,2),{flush:true});
    renameSync(dest+'.tmp',dest);
  }
  function event(stage,detail){
    const record={schema:2,at:new Date().toISOString(),stage,detail};
    appendFileSync(file('trace.jsonl'),JSON.stringify(record)+'\n',{flush:true});
    console.log(record.at,stage,detail);
  }
  function space(){
    const {bavail,bsize}=statfsSync(dir);
    if(bavail*bsize<128*1024*1024)throw Error('Disk reserve reached');
  }
  return {dir,file,has,read,save,event,space};
}

// One owner per run directory. Creating owner.json with O_EXCL is the lock. A stale lock
// (its process is gone) is taken over by an atomic rename to a name only this process uses,
// so two processes that both see the same stale lock cannot both win.
export function lock(db,pid=process.pid,alive=p=>{try{process.kill(p,0);return true;}catch(e){return e.code!=='ESRCH';}}){
  const owner=db.file('owner.json');
  for(let tries=0;tries<5;tries++){
    try{
      writeFileSync(owner,JSON.stringify({pid,at:new Date().toISOString()}),{flag:'wx'});
      return ()=>{try{if(JSON.parse(readFileSync(owner,'utf8')).pid===pid)unlinkSync(owner);}catch{}};
    }catch(error){if(error.code!=='EEXIST')throw error;}
    let held;
    try{held=JSON.parse(readFileSync(owner,'utf8')).pid;}catch{held=null;}
    if(held&&alive(held))throw Error('Already running (pid '+held+')');
    const claim=db.file('owner.stale-'+pid+'.json');
    try{renameSync(owner,claim);}catch(error){if(error.code!=='ENOENT')throw error;continue;}
    db.event('lock','took over a stale lock from pid '+held);
    unlinkSync(claim);
  }
  throw Error('Could not take the run lock');
}

// Read a JSON file that a crash may have truncated. A file that does not parse is moved aside
// (never deleted) and reported as missing, so the stage that wrote it runs again.
export function readOrQuarantine(db,name){
  if(!db.has(name))return null;
  try{return db.read(name);}catch{
    const aside=name+'.corrupt-'+Date.now();
    renameSync(db.file(name),db.file(aside));
    db.event('recovery','quarantined unreadable '+name+' as '+aside);
    return null;
  }
}
