import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {verifyNight} from '../proof/verify-night.js';

const dir='evidence/night04/';
// leakcheck.mjs registers its own test on import: run it against the approved candidate.
process.env.LEAK_TARGET='./candidate-2.js';
await import('../evidence/night04/leakcheck.mjs');

test('night04 evidence verifies from its files',()=>{
  assert.equal(verifyNight(dir).ok,true);
});

test('the approved night04 candidate skips a response that has closed',async()=>{
  const approval=JSON.parse(readFileSync(dir+'approval.json','utf8'));
  for(const name of ['candidate.js','candidate-2.js']){
    assert.equal(createHash('sha256').update(readFileSync(dir+name)).digest('hex'),approval.candidate);
    const {forward}=await import('../evidence/night04/'+name);
    const proxy={web:()=>'sent'};
    assert.equal(forward(proxy,{},{closed:true}),undefined);
    assert.equal(forward(proxy,{},{}),'sent');
  }
});
