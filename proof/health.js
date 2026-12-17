// Read-only health check for a run in progress: npm run health -- <id>
// It never touches the run's files or process. Exit 0 healthy or finished, 1 needs attention.
import {existsSync,readFileSync} from 'node:fs';
import {join,resolve,sep} from 'node:path';
import {pathToFileURL} from 'node:url';
import {root,plan} from './store.js';

export function health(dir,now=Date.now(),alive=pid=>{try{process.kill(pid,0);return true;}catch(e){return e.code!=='ESRCH';}}){
  const read=name=>{try{return JSON.parse(readFileSync(join(dir,name),'utf8'));}catch{return null;}};
  if(!existsSync(dir))return {ok:false,state:'missing',notes:['No run folder at '+dir]};
  const meta=read('meta.json'),owner=read('owner.json'),beat=read('heartbeat.json');
  const segments=read('segments.json')??[];
  const approval=read('approval.json');
  const interval=plan.profiles[meta?.profile??'night']?.interval??30000;
  const notes=[];
  const lines=existsSync(join(dir,'trace.jsonl'))?readFileSync(join(dir,'trace.jsonl'),'utf8').trim().split('\n'):[];
  const last=lines.length?JSON.parse(lines.at(-1)):null;
  const running=Boolean(owner&&alive(owner.pid));
  const age=beat?Math.round((now-Date.parse(beat.at))/1000):null;
  const open=segments.find(s=>s.status==='open');
  if(approval)return {ok:true,state:'finished',status:approval.status,notes:['Finished: '+approval.status]};
  if(!running)notes.push(owner?'The owner process '+owner.pid+' is gone: resume with the same command.':
    'Not running: start or resume with the same command.');
  if(running&&open&&age!==null&&age*1000>2*interval)
    notes.push('Heartbeat is '+age+' s old, more than two cycles: check the machine (sleep, disk, network).');
  const stopped=lines.map(l=>JSON.parse(l)).filter(e=>/^stopped /.test(e.detail??'')).at(-1);
  if(stopped)notes.push('Last stop: '+stopped.stage+' '+stopped.detail);
  return {ok:running&&!notes.some(n=>n.startsWith('Heartbeat')),state:running?'running':'stopped',
    profile:meta?.profile??null,phase:beat?.phase??null,cycle:beat?[beat.completed,beat.count]:null,heartbeatAgeS:age,
    segments:segments.map(s=>s.phase+':'+s.status),last:last?last.stage+' '+last.detail:null,notes};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  // The id names a folder directly under runs/ and nothing else.
  const id=process.argv[2]??'';
  const runs=resolve(root,'runs');
  const dir=resolve(runs,id);
  if(!/^[a-z0-9_-]{1,50}$/i.test(id)||!dir.startsWith(runs+sep)){console.error('Usage: npm run health -- <run id>');process.exit(2);}
  const report=health(dir);
  console.log(JSON.stringify(report,null,2));
  process.exitCode=report.ok?0:1;
}
