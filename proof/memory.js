// What the crew remembers between runs: guards an independent verifier rejected, per target.
// Stored in Omega's hash-chained memory event log. Only the guard text and failure counts are
// kept, never held-out scenario names, so recalling a lesson cannot leak the test.
import {createMemoryEventLog} from '@future-agi/omega-memory/event-log';

const scope={protocol:'omega-memory-scope-ref/v0',id:'workspace:slow-burn',scope:'workspace',workspaceId:'slow-burn'};

export function openLessons(filePath){
  const log=createMemoryEventLog({filePath});
  if(!log.verifyChain().ok)throw Error('Lesson memory failed its hash chain check: '+filePath);
  return {
    recall:target=>log.list().map(e=>e.content?.data).filter(d=>d?.target===target),
    remember({target,guard,visibleFailed,heldoutFailed}){
      if(this.recall(target).some(d=>d.guard===guard))return;
      log.append({kind:'lesson',scope,producer:{id:'slow-burn-verifier',source:'runtime'},tags:['rejected',target],
        content:{text:'Rejected guard for '+target+': '+guard,data:{target,guard,visibleFailed,heldoutFailed}}});
    },
    close:()=>log.close()
  };
}
// Lessons in the shape the Fixer prompt already uses for rejections.
export const asHistory=lessons=>lessons.map(l=>({attempt:0,guard:l.guard,
  rejected:{reason:'rejected in an earlier run',visibleFailed:l.visibleFailed,heldoutFailed:l.heldoutFailed}}));
