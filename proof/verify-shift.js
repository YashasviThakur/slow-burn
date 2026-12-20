// Independent check of a finished endurance run: recomputes hashes, counts and gaps from raw files.
// Usage: node proof/verify-shift.js [name=shift01]  -> checks evidence/<name> (a folder name, not a path); exit 1 on any failed check
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, basename } from 'node:path';
import { runNightCli } from './verify-night.js';

export function verifyShift(dir, expect = undefined) {
  if (expect === undefined) expect = { windows: 36, perWindow: 120 };
  const shift = JSON.parse(readFileSync(join(dir, 'shift.json'), 'utf8'));
  const fails = [];
  const probeTimes = [];
  let probes = 0;
  if (shift.windows.length !== expect.windows) fails.push(`windows ${shift.windows.length} != ${expect.windows}`);
  for (const w of shift.windows) {
    const wd = join(dir, 'windows', w.id);
    const raw = readFileSync(join(wd, 'summary.json'), 'utf8');
    if (createHash('sha256').update(raw).digest('hex') !== w.sha256) fails.push(`${w.id}: summary hash mismatch`);
    const s = JSON.parse(raw);
    const n = s.results.slice(2).reduce((a, r) => a + r.probes, 0);
    if (!s.confirmed || n !== expect.perWindow || n !== w.probes) fails.push(`${w.id}: probe count ${n}`);
    const rows = readFileSync(join(wd, 'samples.jsonl'), 'utf8').trim().split('\n').map(r => JSON.parse(r))
      .filter(r => r.probe !== undefined && (r.stage === 'guard' || r.stage === 'alternate'));
    const bad = rows.filter(r => r.status !== 'ok' || r.busy !== 0);
    if (rows.length !== n) fails.push(`${w.id}: ${rows.length} probe rows for ${n} probes`);
    if (bad.length) fails.push(`${w.id}: ${bad.length} probes failed or retained a socket`);
    probes += n;
    for (const r of rows) probeTimes.push(Date.parse(r.time));
  }
  probeTimes.sort((a, b) => a - b);
  let maxGapMs = 0;
  for (let i = 1; i < probeTimes.length; i++) maxGapMs = Math.max(maxGapMs, probeTimes[i] - probeTimes[i - 1]);
  const durationMs = Date.parse(shift.windows.at(-1).finished) - Date.parse(shift.started);
  return { ok: !fails.length, fails, windows: shift.windows.length, probes, durationMs, maxGapMs };
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].replaceAll('\\', '/').split('/').pop())) {
  if (process.argv.slice(2).includes('--night03')) process.exit(runNightCli(process.argv.slice(2)));
  const r = verifyShift(join('evidence', basename(process.argv[2] || 'shift01')));
  const h = ms => `${Math.floor(ms / 3.6e6)}h${String(Math.floor(ms % 3.6e6 / 6e4)).padStart(2, '0')}m`;
  console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.windows} windows, ${r.probes} probes, started->last window ${h(r.durationMs)}, longest gap between probes ${(r.maxGapMs / 1000).toFixed(2)}s`);
  for (const f of r.fails) console.log(' -', f);
  process.exit(r.ok ? 0 : 1);
}
