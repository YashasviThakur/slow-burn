import test from 'node:test';
import assert from 'node:assert/strict';
import {checkH3Rank,h3Detective} from '../proof/h3-detective.js';

const evidence={control:{count:2,ok:2,retained:0,series:[0,0]},
  original:{count:2,ok:0,retained:2,series:[1,2]}};
const rank=(leading,confidence='high')=>JSON.stringify({ranking:[leading],evidence:['measured'],confidence});

test('Detective receives measured evidence and permits only the supported high-confidence rank',async()=>{
  let calls=0;
  const result=await h3Detective(evidence,async(prompt,check)=>{
    calls++;
    assert.ok(prompt.includes(JSON.stringify(evidence)));
    check(rank('unsettled-middleware'));
    return {text:rank('unsettled-middleware')};
  });
  assert.equal(calls,1);
  assert.equal(result.decision,'repair');
  assert.equal(result.model.ranking[0],'unsettled-middleware');
});

test('Detective abstains on disagreement, low confidence, or insufficient reproduction',async()=>{
  for(const text of [rank('other'),rank('unknown'),rank('unsettled-middleware','low'),rank('unsettled-middleware','medium')])
    assert.equal((await h3Detective(evidence,async()=>({text}))).decision,'abstain');
  const incomplete={...evidence,original:{...evidence.original,retained:1}};
  assert.equal((await h3Detective(incomplete,async()=>({text:rank('unsettled-middleware')}))).decision,'abstain');
});

test('malformed output and request failure fail closed',async()=>{
  for(const text of ['not json','{}',rank('invalid'),JSON.stringify({ranking:['none','none'],evidence:[],confidence:'high'}),
    JSON.stringify({ranking:['none'],evidence:[],confidence:'high',command:'run'})]){
    assert.throws(()=>checkH3Rank(text));
    assert.equal((await h3Detective(evidence,async()=>({text}))).decision,'abstain');
  }
  assert.equal((await h3Detective(evidence,async()=>{throw Error('unavailable');})).decision,'abstain');
});
