// Before the Fixer is asked, a leak test is saved in the run folder and must fail on the original
// code. The same file must then pass on the verified guard. It is not shown to the Fixer.
// The file is deliberately not named *.test.*, so `node --test` never picks up saved runs.
import {spawnSync} from 'node:child_process';

const head="import {test} from 'node:test';\nimport assert from 'node:assert/strict';\n";
const SOURCES={
  httpxy:head+`import {runScenario,withDelay,SCENARIOS} from '../../proof/lifecycle.js';
const {forward}=await import(process.env.LEAK_TARGET??'../../fixtures/forward.js');
test('a client that left keeps no pooled socket',async()=>{
  const result=await runScenario(withDelay(forward),SCENARIOS.find(s=>s.id==='visible-abort'));
  assert.deepEqual(result.failures,[]);
});
`,
  h3:head+`import {trial,guardedMiddleware} from '../../proof/h3.js';
test('a client that left keeps no request pending',async()=>{
  const {retained}=await trial({cancel:true,count:5,wrap:guardedMiddleware(process.env.LEAK_GUARD??'')});
  assert.equal(retained,0,'kept '+retained+' request(s)');
});
`};
// What points the saved test at the candidate instead of the original.
const CANDIDATE={httpxy:()=>({LEAK_TARGET:'./candidate.js'}),h3:source=>({LEAK_GUARD:source})};

function run(db,extra){
  const env={...process.env,LEAK_TARGET:undefined,LEAK_GUARD:undefined,NODE_TEST_CONTEXT:undefined,...extra};
  const result=spawnSync(process.execPath,[db.file('leakcheck.mjs')],{env,encoding:'utf8',timeout:60000});
  // Only the findings are kept: raw test output holds machine paths, which the export refuses.
  const saw=[...new Set(String(result.stdout).match(/dispatched after close|retained \d+ socket\(s\)|kept \d+ request\(s\)/g))];
  return {passed:result.status===0,saw};
}

export function leakBefore(db,target){
  if(db.has('leak-before.json'))return;
  db.save('leakcheck.mjs',SOURCES[target]);
  const result=run(db);
  if(result.passed||!result.saw.length)throw Error('The leak test did not catch the leak in the original code');
  db.save('leak-before.json',result);
  db.event('leaktest','fails on the original code: '+result.saw.join(', '));
}

export function leakAfter(db,target,source){
  const result=run(db,CANDIDATE[target](source));
  if(!result.passed)throw Error('The saved leak test still fails on the verified candidate');
  db.save('leak-after.json',result);
  db.event('leaktest','passes on the candidate');
}
