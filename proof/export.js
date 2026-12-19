// Copy a finished run from the git-ignored runs/ folder into evidence/<id>/ so it can be
// committed with the repository. It writes a manifest of every file and refuses to copy
// anything that looks like a credential or a private machine path. It never
// overwrites an existing evidence folder unless --replace is passed explicitly.
import {readdirSync,readFileSync,statSync,existsSync,mkdirSync,copyFileSync,writeFileSync,rmSync} from 'node:fs';
import {join,relative} from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';

const SECRET_NAMES=['TIRION_VORTEX_TOKEN','FI_API_KEY','FI_SECRET_KEY','SONAR_TOKEN','GH_TOKEN','GITHUB_TOKEN'];
const SECRET_SHAPES=[/\bgh[pousr]_[A-Za-z0-9]{20,}/,/\bgithub_pat_[A-Za-z0-9_]{20,}/,/\bsk-[A-Za-z0-9_-]{20,}/,
  /Bearer\s+[A-Za-z0-9._~+/-]{20,}/,/-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /\bAKIA[0-9A-Z]{16}\b/,/\bxox[baprs]-[A-Za-z0-9-]{10,}/,/\bglpat-[A-Za-z0-9_-]{20,}/,
  /\bnpm_[A-Za-z0-9]{20,}/,/\bAIza[A-Za-z0-9_-]{20,}/,
  /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/];
// Absolute paths from a private machine: Windows drive paths (but not URLs),
// UNC shares, and per-user home directories on macOS/Linux. These leak the
// recording machine's layout and username even when no credential is present.
const PRIVATE_PATHS=[/(?<![A-Za-z0-9])[A-Za-z]:[\\/][^\s"'<>]+/,/\\\\[^\s"'<>]+/,
  /\/(?:Users|home)\/[^/\s"'<>]+\//];
const LARGE=50*1024*1024;
// Omega's own promotion log records its sandbox's temp path (so the OS username). It is hash-chained,
// so it cannot be redacted without breaking the chain. It may be left out only for a private path, never
// for a credential, and its hash goes in the manifest so the omission is accountable.
const OMIT_FOR_PRIVATE_PATH=['crew/promotion/decisions.jsonl'];
const hasSecret=(text,env)=>{
  const values=SECRET_NAMES.map(name=>env[name]).filter(value=>value&&value.length>=8);
  return values.some(value=>text.includes(value))||SECRET_SHAPES.some(shape=>shape.test(text));
};

function walk(dir){
  return readdirSync(dir,{withFileTypes:true}).flatMap(entry=>{
    const path=join(dir,entry.name);
    if(entry.isDirectory())return walk(path);
    return entry.isFile()&&!entry.name.endsWith('.tmp')&&entry.name!=='owner.json'?[path]:[];
  });
}

export function secretIn(text,env=process.env){
  const values=SECRET_NAMES.map(name=>env[name]).filter(value=>value&&value.length>=8);
  return values.some(value=>text.includes(value))||SECRET_SHAPES.some(shape=>shape.test(text))||
    PRIVATE_PATHS.some(shape=>shape.test(text));
}

export function exportRun(id,{from='runs',to='evidence',replace=false,env=process.env}={}){
  if(!/^[a-z0-9_-]{1,50}$/i.test(id))throw Error('Invalid run ID');
  const source=join(from,id),dest=join(to,id);
  if(!existsSync(source))throw Error('No run named '+id+' in '+from+'/');
  if(!['meta.json','shift.json'].some(name=>existsSync(join(source,name))))
    throw Error('Run '+id+' has no meta.json or shift.json, so it is not a Slow Burn run');
  const metaFile=join(source,'meta.json');
  if(existsSync(metaFile)&&JSON.parse(readFileSync(metaFile,'utf8')).crewMode==='dry-run')
    throw Error('Night03 dry-run cannot be exported as evidence');
  if(existsSync(dest)&&!replace)throw Error(dest+' already exists. Pass --replace to overwrite it.');
  const files=walk(source);
  const problems=[],omitted=[];
  for(const file of files.slice()){
    const size=statSync(file).size,name=relative(source,file).split('\\').join('/');
    if(size>LARGE){problems.push(name+' is larger than 50 MB');continue;}
    const text=readFileSync(file,'utf8');
    if(!secretIn(text,env))continue;
    if(OMIT_FOR_PRIVATE_PATH.includes(name)&&!hasSecret(text,env)){
      omitted.push({name,reason:'private machine path in a hash-chained file',bytes:size,sha256:createHash('sha256').update(readFileSync(file)).digest('hex')});
      files.splice(files.indexOf(file),1);
    }else problems.push(name+' looks like it holds a credential or a private path');
  }
  if(problems.length)throw Error('Export stopped, nothing was copied:\n- '+problems.join('\n- '));
  if(existsSync(dest))rmSync(dest,{recursive:true});
  const manifest={schema:1,run:id,exportedAt:new Date().toISOString(),files:[],omitted};
  for(const file of files){
    const name=relative(source,file).split('\\').join('/');
    mkdirSync(join(dest,name,'..'),{recursive:true});
    copyFileSync(file,join(dest,name));
    const bytes=readFileSync(file);
    manifest.files.push({name,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')});
  }
  manifest.files.sort((a,b)=>a.name.localeCompare(b.name));
  for(const name of ['meta.json','shift.json','handoff.json']){
    if(existsSync(join(source,name)))manifest[name.replace('.json','')]=JSON.parse(readFileSync(join(source,name),'utf8'));
  }
  writeFileSync(join(dest,'MANIFEST.json'),JSON.stringify(manifest,null,2));
  return {dest,files:manifest.files.length};
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
  const id=process.argv.slice(2).find(arg=>!arg.startsWith('--'));
  if(!id)throw Error('Usage: npm run export -- <run id> [--replace]');
  const {dest,files}=exportRun(id,{replace:process.argv.includes('--replace')});
  console.log('Copied '+files+' files to '+dest+'. Review them, then commit:');
  console.log('  git add '+dest+' && git commit -m "Add evidence for '+id+'"');
}
