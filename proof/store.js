import {readFileSync,writeFileSync,renameSync,existsSync,mkdirSync,appendFileSync,statfsSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {platform,release,arch} from 'node:os';
import {binary} from '../src/binaries.js';
export const hash=value=>createHash('sha256').update(value).digest('hex');
export const plan=JSON.parse(readFileSync('proof/plan.json','utf8'));
export const git=(...args)=>execFileSync(binary('git'),args,{encoding:'utf8'}).trim();

export function environment(){
  const module=hash(readFileSync('node_modules/httpxy/dist/index.mjs'));
  if(module!==plan.moduleSha256 || process.version!==plan.node) throw Error('Runtime mismatch: use .nvmrc and npm ci --ignore-scripts');
  const lock=readFileSync('package-lock.json');
  return {schema:2,httpxy:plan.release,module,node:process.version,
    os:[platform(),release(),arch()].join(' '),lock:hash(lock),plan:hash(JSON.stringify(plan)),
    integrity:JSON.parse(lock).packages['node_modules/httpxy'].integrity,revision:git('rev-parse','HEAD'),
    dirty:Boolean(git('status','--porcelain'))};
}

export function store(id){
  if(!/^[a-z0-9_-]{1,50}$/i.test(id))throw Error('Invalid run ID');
  const dir=join('runs',id);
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
