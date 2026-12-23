import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { facts, picture, report } from '../proof/wake.js';

const committed = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8').replaceAll('\r\n', '\n');

test('the morning report puzzle matches the night01 traces', () => {
  const f = facts();
  assert.deepEqual([f.calm.busy, f.calm.timeouts, f.full.busy, f.full.timeouts], [255, 0, 256, 5]);
  assert.deepEqual([f.control.timeouts, f.before.timeouts, f.after.timeouts], [0, 35, 0]);
  assert.equal(picture(f).match(/href="#stool"/g).length, 1);
  assert.equal(committed('assets/morning-report.svg'), picture(f));
  assert.equal(committed('MORNING-REPORT.md'), report(f));
});
