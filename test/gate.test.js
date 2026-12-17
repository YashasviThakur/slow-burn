import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gate} from '../src/gate.js';
const revision='a'.repeat(40);
test('missing or stale analysis cannot approve local work',async()=>{
  for(const analyses of [[],[{key:'old',revision:'b'.repeat(40)}],[{key:'unknown'}]]){
    const result=await gate('project',revision,async path=>{
      assert.equal(path,'project_analyses/search');
      return {analyses};
    });
    assert.equal(result.ok,false);
  }
});
test('quality gate must pass for the selected analysis ID',async()=>{
  for(const status of ['OK','NONE','WARN','ERROR',undefined]){
    const result=await gate('project',revision,async (path,params)=>{
      if(path==='project_analyses/search') return {analyses:[{revision,key:'exact'}]};
      assert.equal(path,'qualitygates/project_status');
      assert.deepEqual(params,{analysisId:'exact'});
      return {projectStatus:{status}};
    });
    assert.equal(result.ok,status==='OK');
  }
});
