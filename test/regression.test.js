import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdirSync,rmSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {patch} from '../proof/fix.js';

const guard='if (res.destroyed || res.writableEnded) return;';
const leakCase={req:{complete:true,destroyed:true},res:{destroyed:true,writableEnded:false},forward:false};

function runWith(fixer){
  const id='regressiontest-'+process.pid+'-'+Math.random().toString(36).slice(2,8);
  const dir=join('runs',id);
  mkdirSync(dir,{recursive:true});
  writeFileSync(join(dir,'fixer.json'),JSON.stringify(fixer));
  writeFileSync(join(dir,'candidate.js'),patch(guard).next);
  try{
    return spawnSync(process.execPath,['proof/regression.js',id],{encoding:'utf8'});
  }finally{rmSync(dir,{recursive:true,force:true});}
}

test('a missing or null regression case fails verification instead of passing',()=>{
  for(const fixer of [{source:guard},{source:guard,case:null}]){
    const result=runWith(fixer);
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/Missing regression case/);
  }
});

test('a discriminating regression case passes verification',()=>{
  const result=runWith({source:guard,case:leakCase});
  assert.equal(result.status,0,result.stderr);
  assert.match(result.stdout,/caseOld: false, caseNew: true/);
});
