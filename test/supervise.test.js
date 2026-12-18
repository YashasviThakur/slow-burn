import test from 'node:test';
import assert from 'node:assert/strict';
import {supervise} from '../proof/supervise.js';

test('the supervisor resumes until every target has a verdict, then stops',async()=>{
  let runs=0;
  const read=()=>({targets:[{finished:true},{finished:runs>=3}]});
  assert.deepEqual(await supervise(async()=>{runs++;return 0;},read,{log:()=>{}}),{restarts:2,complete:true,exit:0});
  assert.equal((await supervise(async()=>1,()=>null,{max:2,log:()=>{}})).complete,false);
});
