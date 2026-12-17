import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { verifyShift } from '../proof/verify-shift.js';

test('committed six-hour run verifies from raw files', () => {
  const r = verifyShift('evidence/shift01');
  assert.deepEqual([r.ok, r.windows, r.probes], [true, 36, 4320]);
  assert.ok(r.durationMs > 6 * 3.6e6);
});

test('a tampered window or a missing window is caught', () => {
  const dir = mkdtempSync(join(tmpdir(), 'shift-'));
  cpSync('evidence/shift01', dir, { recursive: true });
  const f = join(dir, 'windows', 'shift01-window-07', 'summary.json');
  writeFileSync(f, readFileSync(f, 'utf8').replace('"confirmed": true', '"confirmed": false'));
  assert.match(verifyShift(dir).fails.join(), /window-07: summary hash mismatch/);
  const s = JSON.parse(readFileSync(join(dir, 'shift.json'), 'utf8'));
  s.windows.pop();
  writeFileSync(join(dir, 'shift.json'), JSON.stringify(s));
  assert.match(verifyShift(dir).fails.join(), /windows 35 != 36/);
});
