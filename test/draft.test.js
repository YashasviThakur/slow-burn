import {test} from 'node:test';
import assert from 'node:assert/strict';
import {waitForGate,handOff,GATE} from '../proof/draft.js';
import {gateLine} from '../proof/report.js';

const sha='a'.repeat(40);
const sonar={app:{id:12526,slug:'sonarqubecloud'},details_url:'https://sonarcloud.io/dashboard?id=YashasviThakur_slow-burn&pullRequest=7'};
const run=(status,conclusion,head=sha)=>({check_runs:[{name:GATE,head_sha:head,status,conclusion,html_url:'https://example.test/check',...sonar}]});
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

test('the latest check run decides, not a stale earlier one',async()=>{
  const stale={...sonar,name:GATE,head_sha:sha,status:'completed',conclusion:'failure',id:1,
    started_at:'2026-12-17T10:00:00Z',completed_at:'2026-12-17T10:01:00Z',html_url:'https://example.test/old'};
  const fresh={...stale,conclusion:'success',id:2,started_at:'2026-12-17T11:00:00Z',
    completed_at:'2026-12-17T11:01:00Z',html_url:'https://example.test/new'};
  const gate=await waitForGate(()=>({check_runs:[fresh,stale]}),sha,quick);
  assert.equal(gate.status,'passed');
  assert.equal(gate.url,'https://example.test/new');
  // A newer run still in progress must not be masked by an older success.
  const running={...fresh,status:'in_progress',conclusion:null,id:3,started_at:'2026-12-17T12:00:00Z',completed_at:null};
  const pending=await waitForGate(()=>({check_runs:[fresh,running]}),sha,{tries:2,...quick});
  assert.equal(pending.status,'pending');
});

test('check runs are paginated past the first hundred',async()=>{
  const filler=Array.from({length:100},(_,i)=>({name:'other',head_sha:sha,status:'completed',conclusion:'success',id:i}));
  const target={...sonar,name:GATE,head_sha:sha,status:'completed',conclusion:'success',id:999,html_url:'https://example.test/gate'};
  const pages=[];
  const call=path=>{pages.push(path);
    return path.includes('&page=1')?{total_count:101,check_runs:filler}:{total_count:101,check_runs:[target]};};
  const gate=await waitForGate(call,sha,quick);
  assert.equal(gate.status,'passed');
  assert.equal(pages.length,2);
});

test('transient gh errors are retried, persistent ones surface as pending with the error',async()=>{
  let calls=0;
  const flaky=()=>{calls++;if(calls<3)throw Error('network unreachable');return run('completed','success');};
  assert.equal((await waitForGate(flaky,sha,{tries:5,...quick})).status,'passed');
  const down=await waitForGate(()=>{throw Error('gh exploded');},sha,{tries:3,...quick});
  assert.equal(down.status,'pending');
  assert.match(down.error,/gh exploded/);
});

test('a ready failure still saves an honest receipt',async()=>{
  const db=fakeDb();
  const receipt=await handOff(db,sequence(run('completed','success')).call,pr,'repair-x',
    {ready:()=>{throw Error('GraphQL unavailable');},gate:quick,render:()=>{}});
  assert.equal(receipt.state,'draft');
  assert.match(receipt.error,/marking the draft ready failed/);
  assert.equal(db.saved['pull.json'].state,'draft');
  assert.match(gateLine(receipt),/still a draft/);
});

test('an already-ready PR with a failing gate is not reported as a draft',async()=>{
  const db=fakeDb();
  const receipt=await handOff(db,sequence(run('completed','failure')).call,{...pr,draft:false},'repair-x',
    {ready:()=>{throw Error('must not be called');},gate:quick,render:()=>{}});
  assert.equal(receipt.state,'ready for review');
  assert.match(gateLine(receipt),/already marked ready/);
  assert.doesNotMatch(gateLine(receipt),/stays a draft/);
});

test('a check run with the gate name from any other app or project never counts',async()=>{
  const other=(extra)=>({check_runs:[{name:GATE,head_sha:sha,status:'completed',conclusion:'success',...sonar,...extra}]});
  for(const spoof of [{app:{id:1,slug:'sonarqubecloud'}},{app:{id:12526,slug:'impostor'}},{app:undefined},
    {details_url:'https://sonarcloud.io/dashboard?id=someone_else'},{details_url:'https://evil.test/?id=YashasviThakur_slow-burn'}])
    assert.equal((await waitForGate(sequence(other(spoof)).call,sha,{tries:2,...quick})).status,'pending',JSON.stringify(spoof));
});

test('a target that already has an equivalent verified guard is recognised, comments ignored',async()=>{
  const {existingGuard}=await import('../proof/draft.js');
  const {readFileSync}=await import('node:fs');
  assert.equal(existingGuard(readFileSync('example/forward.js','utf8')),'if (res.destroyed || res.writableEnded || res.closed) return;');
  assert.equal(existingGuard(readFileSync('fixtures/forward.js','utf8')),null);
  const weak='// note\nexport function forward(proxy, req, res, options) {\n  if (req.complete) return;\n  return proxy.web(req, res, options);\n}\n';
  assert.equal(existingGuard(weak),null,'a guard that fails the regression does not count');
});

test('the reviewed example skips a closed response before destruction or end', async () => {
  const { forward } = await import('../example/forward.js');
  const proxy = { web() { assert.fail('dispatched a closed response'); } };
  forward(proxy, { complete: true }, { destroyed: false, writableEnded: false, closed: true }, {});
});
