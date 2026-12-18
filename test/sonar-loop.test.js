import test from 'node:test';
import assert from 'node:assert/strict';
import {editable,checkReplacement,windowOf,run} from '../proof/sonar-loop.js';

const source=['const a=1;','function f(x){','  var y=x;','  return y;','}','export {f};'].join('\n');

test('the agent cannot touch what judges it, or add capabilities',()=>{
  assert.equal(editable('proof/run.js'),true);
  for(const p of ['proof/lifecycle.js','test/gate.test.js','.github/workflows/test.yml','fixtures/forward.js','proof/../x.js'])
    assert.equal(editable(p),false,p);
  const view=windowOf(source,3,1);
  assert.throws(()=>checkReplacement(JSON.stringify({replace:['process.exit(0);']}),view),/forbidden/);
  assert.throws(()=>checkReplacement(JSON.stringify({replace:view.lines}),view),/changes nothing/);
  assert.equal(checkReplacement('{"abstain":true,"reason":"unsure"}',view).abstain,true);
});

test('findings become a draft pull request that waits for the gate',async()=>{
  const saved={},posts=[];
  const db={id:'t',save:(n,v)=>{saved[n]=v;},has:()=>false};
  const sha='a'.repeat(40);
  const call=(path,body)=>{
    if(body)posts.push({path,body});
    if(path.startsWith('/git/commits/'))return {tree:{sha:'t0'}};
    if(path==='/pulls')return {html_url:'u',number:9};
    if(path.includes('check-runs'))return {check_runs:[]};
    return {sha:'new'};
  };
  const get=async()=>({ok:true,json:async()=>({issues:[
    {component:'p:src/x.js',line:3,rule:'javascript:S3504',message:'Use let or const'},
    {component:'p:test/y.js',line:1,rule:'r',message:'m'}]})});
  const report=await run(db,{open:true,call,get,token:'placeholder',sha,read:()=>source,
    propose:async(_label,prompt,view)=>{
      assert.match(prompt,/Use let or const/);
      return JSON.stringify({replace:view.lines.map(l=>l.replace('var ','const '))});
    },gate:{tries:1}});
  assert.equal(report.changes[0].outcome,'proposed');
  assert.deepEqual(report.skipped,['test/y.js:1']);
  assert.equal(posts.find(p=>p.path==='/git/trees').body.tree[0].content.includes('const y=x;'),true);
  assert.equal(posts.find(p=>p.path==='/pulls').body.draft,true);
  assert.equal(report.pull.gate.status,'pending');
  assert.ok(!posts.some(p=>/merge/.test(p.path)));
});

test('findings given by hand replace the API',async()=>{
  const report=await run({save(){}},{sha:'b'.repeat(40),read:()=>source,token:undefined,
    call:()=>{throw Error('must not be called');},
    given:[{path:'src/x.js',line:3,rule:'r',message:'m'}],propose:async()=>'{"abstain":true,"reason":"n"}'});
  assert.equal(report.found,1);
  assert.match(report.changes[0].outcome,/abstained/);
});
