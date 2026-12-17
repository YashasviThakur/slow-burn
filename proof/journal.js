import {setTimeout as sleep} from 'node:timers/promises';

// Only retry Omega's failed journal lock rename, never a failed stage or model call.
export async function resumeJournal({db,resume,failed,platform=process.platform,wait=sleep}){
  if(platform!=='win32')return;
  for(const delay of [500,1500,4000]){
    if(failed()||db.has('handoff.json')||!db.has('checkpoint.json'))return;
    const cp=db.read('checkpoint.json');
    const message=cp.state?.steps?.at(-1)?.error;
    if(typeof message!=='string'||!message.startsWith('EPERM: operation not permitted, rename ')||
       !message.endsWith(".stage' -> '"+db.file('omega.json.tool-journal.json.lock')+"'"))return;
    db.event('recovery','Omega journal rename blocked. Retrying checkpoint in '+delay+' ms');
    await wait(delay);
    await resume(cp);
  }
}
