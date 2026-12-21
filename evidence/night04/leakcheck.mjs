import {test} from 'node:test';
import assert from 'node:assert/strict';
import {runScenario,withDelay,SCENARIOS} from '../../proof/lifecycle.js';
const {forward}=await import(process.env.LEAK_TARGET??'../../fixtures/forward.js');
test('a client that left keeps no pooled socket',async()=>{
  const result=await runScenario(withDelay(forward),SCENARIOS.find(s=>s.id==='visible-abort'));
  assert.deepEqual(result.failures,[]);
});
