import test from 'node:test';
import assert from 'node:assert/strict';
import {sonarExports} from '../proof/sonar.js';
import {reports,record,ARMS} from '../proof/sonar-experiment.js';

const scout={rows:[{path:'fixtures/forward.js',lines:[3]}]};
const eslint=[
  {filePath:'fixtures/forward.js',messages:[{ruleId:'burn/lifecycle',severity:1,message:'Review response lifecycle before dispatch.',line:3,column:10,endLine:3,endColumn:40,nodeType:'CallExpression'}]},
  {filePath:'src/guard.js',messages:[]},
  {filePath:'node_modules/h3/dist/index.mjs',messages:[{ruleId:'burn/lifecycle',severity:1,message:'x',line:2361,column:1}]}
];

test('exports are byte-identical for the same evidence and report one defect once',()=>{
  const a=JSON.stringify(sonarExports({finding:true,scout,eslint}));
  const b=JSON.stringify(sonarExports({finding:true,scout,eslint:structuredClone(eslint)}));
  assert.equal(a,b);
  const out=sonarExports({finding:true,scout,eslint});
  assert.equal(out.external.issues.length,1);
  assert.equal(out.external.issues[0].primaryLocation.textRange.startLine,3);
  assert.equal(out.eslint.length,0,'the Scout warning at the SB001 location is not reported twice');
  assert.equal(JSON.stringify(out).includes('node_modules'),false);
  assert.equal(/\d+ busy|queue \d/.test(out.external.issues[0].primaryLocation.message),false,'no run-varying numbers');
});

test('no SB001 issue is exported when the measurement did not show the leak',()=>{
  assert.equal(sonarExports({finding:false,scout,eslint}).external.issues.length,0);
});

test('each experiment arm changes exactly one thing',()=>{
  const r=Object.fromEntries(ARMS.map(a=>[a,reports(a,{finding:true,scout,eslint})]));
  assert.deepEqual(r.baseline,{external:{rules:[],issues:[]},eslint:[]});
  assert.equal(r.eslint.external.issues.length,0);
  assert.equal(r.eslint.eslint[0].messages[0].line,3);
  assert.equal(r.sb001.external.issues.length,1);
  assert.deepEqual(r.sb001.eslint,[]);
  assert.deepEqual(r.both,sonarExports({finding:true,scout,eslint}));
  assert.throws(()=>reports('nothing',{finding:true,scout,eslint}),/Unknown arm/);
});

test('the experiment refuses the main project and needs a token',async()=>{
  await assert.rejects(record('baseline',{project:'YashasviThakur_slow-burn',token:'t',call:async()=>({})}),/main project/);
  await assert.rejects(record('baseline',{project:'p',token:'',call:async()=>({})}),/Needs/);
});

test('the experiment record keeps the gate, its conditions and external rule counts',async()=>{
  const answers={
    'ce/activity':{tasks:[{analysisId:'AX1',status:'SUCCESS',submittedAt:'2026-12-20T00:00:00Z'}]},
    'qualitygates/project_status':{projectStatus:{status:'ERROR',conditions:[{metricKey:'new_reliability_rating',status:'ERROR',actualValue:'4',errorThreshold:'1'}]}},
    'issues/search':{total:3,facets:[{property:'rules',values:[{val:'external_slow-burn:SB001',count:1},{val:'javascript:S1234',count:2}]}]}
  };
  const seen=[];
  const out=await record('sb001',{project:'ci-proj',token:'secret-token',sha:'abc',
    call:async(path,token)=>{seen.push(token);return answers[path.split('?')[0]];}});
  assert.equal(out.gate.status,'ERROR');
  assert.deepEqual(out.externalRules,{'external_slow-burn:SB001':1});
  assert.equal(out.analysis.id,'AX1');
  assert.equal(JSON.stringify(out).includes('secret-token'),false);
});
