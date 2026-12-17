import test from 'node:test';
import assert from 'node:assert/strict';
import { trial, verdict } from '../src/lab.js';

test('stalled proxy with a healthy upstream', async () => {
  const r = await trial('baseline');
  assert.equal(r.normal,'timeout');
  assert.equal(r.residual,4);
  assert.equal(verdict(r),'FAIL: service impaired');
});
test('extra capacity hides the problem', async () => {
  const r = await trial('larger');
  assert.equal(r.normal,'ok');
  assert.equal(r.residual,4);
  assert.match(verdict(r),/^REJECT/);
});
test('guard keeps both normal and delayed responses intact', async () => {
  for (const timing of [false,true]) {
    const r = await trial('guard',timing);
    assert.equal(verdict(r),'PASS');
    assert.equal(verdict({...r,direct:'timeout'}),'INCONCLUSIVE');
  }
});
