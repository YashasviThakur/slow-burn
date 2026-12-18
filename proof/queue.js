// The night's work queue: each target is reproduced, repaired and verified (or honestly given up
// on) in turn, sharing the crew's lesson memory. A failed target does not stop the queue, and
// rerunning the same id skips targets already finished and resumes the rest.
// Usage: node proof/queue.js <id> [--live] [--night] [--draft]
// With --draft each verified live repair ends as a draft pull request for the gate and a person.
import {spawnSync} from 'node:child_process';
import {join} from 'node:path';
import {store,lock,root} from './store.js';

const args=process.argv.slice(2);
const id=args[0]??'queue-'+Date.now();
const flags=['--live','--draft'].filter(f=>args.includes(f));
const db=store(id);
process.on('exit',lock(db));
const memory=join(root,'runs','memory','lessons.jsonl');
const targets=[
  {name:'h3',args:['proof/h3-run.js',id+'-h3',...flags,'--memory',memory]},
  {name:'httpxy',args:['--expose-gc','proof/run.js',id+'-httpxy',...flags,...(args.includes('--night')?['--night']:[]),
    '--memory',memory]}
];
const done=db.has('queue.json')?db.read('queue.json').targets:[];
for(const target of targets){
  if(done.some(d=>d.name===target.name&&d.finished))continue;
  db.event('queue','start '+target.name);
  const run=target.args.find(a=>a.startsWith(id+'-'));
  const code=spawnSync(process.execPath,target.args,{cwd:root,stdio:'inherit'}).status;
  const handoff=store(run).has('handoff.json')?store(run).read('handoff.json'):null;
  const entry={name:target.name,run,finished:handoff!==null,exit:code,status:handoff?.status??'stopped'};
  done.splice(0,done.length,...done.filter(d=>d.name!==target.name),entry);
  db.save('queue.json',{id,targets:done});
  db.event('queue',target.name+': '+entry.status);
}
console.log(done.map(d=>d.name+': '+d.status).join('\n'));
if(done.some(d=>d.status!=='human review'))process.exitCode=1;
