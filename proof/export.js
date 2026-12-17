// Copy a finished run from the git-ignored runs/ folder into evidence/<id>/ so it can be
// committed with the repository. It writes a manifest of every file and refuses to copy
// anything that looks like a credential.
import {readdirSync,readFileSync,statSync,existsSync,mkdirSync,copyFileSync,writeFileSync,rmSync} from 'node:fs';
import {join,relative} from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';

const SECRET_NAMES=['TIRION_VORTEX_TOKEN','FI_API_KEY','FI_SECRET_KEY','SONAR_TOKEN','GH_TOKEN','GITHUB_TOKEN'];
const SECRET_SHAPES=[/\bgh[pousr]_[A-Za-z0-9]{20,}/,/\bgithub_pat_[A-Za-z0-9_]{20,}/,/\bsk-[A-Za-z0-9_-]{20,}/,
  /Bearer\s+[A-Za-z0-9._~+/-]{20,}/,/-----BEGIN [A-Z ]*PRIVATE KEY-----/];
const LARGE=50*1024*1024;

function walk(dir){
  return readdirSync(dir,{withFileTypes:true}).flatMap(entry=>{
    const path=join(dir,entry.name);
    if(entry.isDirectory())return walk(path);
    return entry.isFile()&&!entry.name.endsWith('.tmp')&&entry.name!=='owner.json'?[path]:[];
  });
}

export function secretIn(text,env=process.env){
  const values=SECRET_NAMES.map(name=>env[name]).filter(value=>value&&value.length>=8);
  return values.some(value=>text.includes(value))||SECRET_SHAPES.some(shape=>shape.test(text));
}

export function exportRun(id,{from='runs',to='evidence',replace=false,env=process.env}={}){
  if(!/^[a-z0-9_-]{1,50}$/i.test(id))throw Error('Invalid run ID');
  const source=join(from,id),dest=join(to,id);
  if(!existsSync(source))throw Error('No run named '+id+' in '+from+'/');
  if(!['meta.json','shift.json'].some(name=>existsSync(join(source,name))))
    throw Error('Run '+id+' has no meta.json or shift.json, so it is not a Slow Burn run');
  if(existsSync(dest)&&!replace)throw Error(dest+' already exists. Pass --replace to overwrite it.');
  const files=walk(source);
  const problems=[];
  for(const file of files){
    const size=statSync(file).size;
    if(size>LARGE)problems.push(relative(source,file)+' is larger than 50 MB');
    else if(secretIn(readFileSync(file,'utf8'),env))problems.push(relative(source,file)+' looks like it holds a credential');
  }
  if(problems.length)throw Error('Export stopped, nothing was copied:\n- '+problems.join('\n- '));
  if(existsSync(dest))rmSync(dest,{recursive:true});
  const manifest={schema:1,run:id,exportedAt:new Date().toISOString(),files:[]};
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
