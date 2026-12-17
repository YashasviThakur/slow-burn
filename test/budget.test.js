import {test} from 'node:test';
import assert from 'node:assert/strict';
import {turn} from '../proof/fix.js';

// turn() must check the budget, charged with actual recorded usage plus the
// estimate for unknown reservations, before any Tirion process is spawned.
function fakeDb(files){
  return {
    has:name=>Object.hasOwn(files,name),
    read:name=>files[name],
    save:(name,value)=>{files[name]=value;},
    event:()=>{},
    file:name=>name,
  };
}

test('recorded usage counts against the budget before the next call',async()=>{
  const files={
    'detective.reserved.json':{},'detective.usage.json':{micros:180000}, // $0.18 already spent
    'try1.reserved.json':{},
  };
  let seen=null;
  const budget=input=>{seen=input;return {status:input.spent.usd+input.estimate.usd>input.policy.maxRunUsd?'blocked':'ok'};};
  await assert.rejects(turn(fakeDb(files),'try2','prompt',budget),/Run budget exhausted/);
  assert.ok(seen.spent.usd>=0.18,'actual usage was charged, got '+seen.spent.usd);
  assert.ok(!Object.hasOwn(files,'try2.reserved.json'),'no reservation was made for the blocked call');
});

test('an interrupted reservation with unknown usage is charged the estimate',async()=>{
  const files={'detective.reserved.json':{},'try1.reserved.json':{},'try2.reserved.json':{},'try3.reserved.json':{}};
  // Four reservations already exist, so the call cap stops a fifth label anyway;
  // use three reservations and check the estimate is what gets charged.
  delete files['try3.reserved.json'];
  let seen=null;
  const budget=input=>{seen=input;return {status:'blocked'};};
  await assert.rejects(turn(fakeDb(files),'try3','prompt',budget),/Run budget exhausted/);
  assert.ok(Math.abs(seen.spent.usd-0.15)<1e-9);
});
