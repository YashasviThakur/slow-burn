import {test} from 'node:test';
import assert from 'node:assert/strict';
import {resumeJournal} from '../proof/journal.js';

const locked="EPERM: operation not permitted, rename 'x.stage' -> 'omega.json.tool-journal.json.lock'";
async function simulate({message=locked,platform='win32',failed=false,finish=Infinity}={}){
  const cp={state:{steps:[{error:message}]}};
  let attempts=0;
  const db={has:name=>name==='checkpoint.json'||attempts>=finish,read:()=>cp,file:x=>x,event:()=>{}};
  await resumeJournal({db,platform,failed:()=>failed,wait:async()=>{},resume:async saved=>{
    assert.equal(saved,cp);
    attempts++;
  }});
  return attempts;
}
test('journal retries stop after recovery or three attempts',async()=>{
  assert.equal(await simulate({finish:1}),1);
  assert.equal(await simulate(),3);
});
test('ordinary stage failures and unrelated filesystem errors are never retried',async()=>{
  assert.equal(await simulate({failed:true}),0);
  assert.equal(await simulate({platform:'linux'}),0);
  assert.equal(await simulate({message:locked.replace('omega.json','other.json')}),0);
  assert.equal(await simulate({message:'budget exceeded'}),0);
});
