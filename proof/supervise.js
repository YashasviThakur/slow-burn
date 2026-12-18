// Keep the night going without a person: run the queue, and if it dies before every target has a
// verdict, run the same id again (finished work is not repeated). Gives up after MAX restarts.
// Usage: node proof/supervise.js <queue arguments>
// shortcut: restarts a dead queue, not a rebooted machine; add an OS scheduled task for that.
import {spawn} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {root} from './store.js';

export const complete=queue=>queue?.targets?.length===2&&queue.targets.every(t=>t.finished);
export async function supervise(start,read,{max=5,log=console.log}={}){
  for(let restarts=0;;restarts++){
    const code=await start();
    if(complete(read()))return {restarts,complete:true,exit:code};
    if(restarts>=max)return {restarts,complete:false,exit:code};
    log(new Date().toISOString()+' supervisor: queue ended early (exit '+code+'), resuming ('+(restarts+1)+'/'+max+')');
  }
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const args=process.argv.slice(2);
  const id=args[0]??'queue-'+Date.now();
  const result=await supervise(
    ()=>new Promise(done=>spawn(process.execPath,['proof/queue.js',id,...args.slice(1)],{cwd:root,stdio:'inherit'})
      .on('exit',done)),
    ()=>{try{return JSON.parse(readFileSync(join(root,'runs',id,'queue.json'),'utf8'));}catch{return null;}});
  console.log(JSON.stringify(result));
  process.exitCode=result.complete?result.exit:1;
}
