import {spawnSync} from 'node:child_process';
import {readFileSync,mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';

// Two cases from the generalization suite, end to end: a real leak the reference guard repairs
// and a correct handler written differently, where any repair would be a false positive.
function run(name){
  const out=mkdtempSync(join(tmpdir(),'sb-eval-test-'));
  const p=spawnSync(process.execPath,['eval/run.js','--only',name,'--providers','reference,enumerate','--out',out],
    {encoding:'utf8',timeout:120000});
  assert.equal(p.status,0,p.stdout+p.stderr);
  return JSON.parse(readFileSync(join(out,'results-'+name+'.json'),'utf8'));
}
test('a leaking handler is diagnosed and repaired, and naive enumeration is caught by held-out checks',{timeout:150000},()=>{
  const r=run('leak-reporter');
  assert.deepEqual(r.metrics.reference.repaired,{k:1,n:1});
  assert.deepEqual(r.metrics.enumerate.repaired,{k:0,n:1});
  assert.ok(r.metrics.enumerate.heldoutRejections>=1);
  assert.equal(r.overfit.passVisibleFailHeldout>0,true);
});
test('an already-correct handler with an equivalent guard gets no repair',{timeout:150000},()=>{
  const r=run('correct-equivalent');
  assert.deepEqual(r.metrics.reference.falsePositives,{k:0,n:1});
  assert.equal(r.results[0].scout.length,0,'Scout should recognise the equivalent guard');
});
