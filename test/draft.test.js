import {test} from 'node:test';
import assert from 'node:assert/strict';
import {waitForGate,handOff,GATE} from '../proof/draft.js';
import {gateLine} from '../proof/report.js';

const sha='a'.repeat(40);
const run=(status,conclusion,head=sha)=>({check_runs:[{name:GATE,head_sha:head,status,conclusion,html_url:'https://example.test/check'}]});
const sequence=(...answers)=>{
  const asked=[];
  const call=path=>{asked.push(path);return answers[Math.min(asked.length-1,answers.length-1)];};
  return {call,asked};
};
const quick={every:1,wait:async()=>{}};

test('the gate wait keeps polling until SonarQube finishes on the draft head',async()=>{
  const {call,asked}=sequence({check_runs:[]},run('in_progress',null),run('completed','success'));
  const gate=await waitForGate(call,sha,{tries:5,...quick});
  assert.equal(gate.status,'passed');
  assert.equal(gate.checks,3);
  assert.match(asked[0],/check-runs\?check_name=SonarCloud%20Code%20Analysis/);
});

test('a failed, unfinished or other-commit check never counts as a pass',async()=>{
  assert.equal((await waitForGate(sequence(run('completed','failure')).call,sha,quick)).status,'failed');
  assert.equal((await waitForGate(sequence(run('completed','neutral')).call,sha,quick)).status,'failed');
  assert.equal((await waitForGate(sequence(run('queued',null)).call,sha,{tries:3,...quick})).status,'pending');
  assert.equal((await waitForGate(sequence(run('completed','success','b'.repeat(40))).call,sha,{tries:2,...quick})).status,'pending');
});

function fakeDb(){
  const saved={},events=[];
  return {saved,events,save:(name,value)=>{saved[name]=value;},event:(stage,detail)=>events.push([stage,detail])};
}
const pr={number:9,html_url:'https://example.test/pull/9',state:'open',draft:true,head:{sha}};

test('a passing gate marks the draft ready but never merges it',async()=>{
  const db=fakeDb(),readied=[];
  const receipt=await handOff(db,sequence(run('completed','success')).call,pr,'repair-x',
    {ready:n=>readied.push(n),gate:quick,render:()=>{}});
  assert.deepEqual(readied,[9]);
  assert.equal(receipt.state,'ready for review');
  assert.equal(db.saved['pull.json'].gate.status,'passed');
  assert.deepEqual(db.events.map(e=>e[0]),['gate','gate']);
});

test('a failing gate leaves the pull request as a draft',async()=>{
  const db=fakeDb(),readied=[];
  const receipt=await handOff(db,sequence(run('completed','failure')).call,pr,'repair-x',
    {ready:n=>readied.push(n),gate:quick,render:()=>{}});
  assert.deepEqual(readied,[]);
  assert.equal(receipt.state,'draft');
  assert.equal(receipt.gate.status,'failed');
});

test('the report states the gate result in plain words',()=>{
  assert.equal(gateLine(null),'');
  assert.match(gateLine({gate:{status:'passed',url:null}}),/ready for your review\. Merging stays with you/);
  assert.match(gateLine({gate:{status:'failed',conclusion:'failure'}}),/stays a draft/);
  assert.match(gateLine({gate:{status:'pending'}}),/had not finished/);
});
