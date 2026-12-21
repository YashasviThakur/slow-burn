import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync, readdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {review} from '../proof/audit-review.js';
import {summarize, promptFor} from '../proof/observer.js';
import {decideHour} from '../proof/night03.js';
import {hash} from '../proof/store.js';

const roles = ['detective', 'fixer', 'verifier'];
const phases = ['control', 'before', 'after'];
const society = 'test-society';
const makeCrew = () => ({schema: 3, society,
  roster: roles.map(role => ({role, status: 'active'})),
  handoffs: roles.map(role => ({to: role, status: 'stopped'}))});
const makeOmega = role => ({
  record: {ref: {societyId: society}, identity: {role}, spend: {},
    status: 'stopped', endReason: 'main returned'},
  error: null, receipts: [], promotions: []
});
function fixture(t) {
  const base = mkdtempSync(join(tmpdir(), 'audit-review-'));
  t.after(() => rmSync(base, {recursive: true, force: true}));
  const input = join(base, 'runs');
  mkdirSync(input);
  for (let hour = 1; hour <= 6; hour++) {
    const dir = join(input, `observe-${hour}`);
    mkdirSync(dir);
    const save = (name, value) => writeFileSync(join(dir, name), JSON.stringify(value, null, 2));
    const phase = phases[Math.floor((hour * 120 - 1) / 264)];
    const completed = hour * 120 - phases.indexOf(phase) * 264;
    const rows = Array.from({length: completed}, (_, i) => ({segment: 42, phase, i,
      busy: 0, peak: 0, errors: 0, queued: 0, direct: 'ok'}));
    const decision = {mode: 'live', role: 'Detective', policy: 'deterministic', phase, segment: 42,
      completed, hour, rowsSha256: hash(JSON.stringify(rows)), ...decideHour(phase, rows, 'night', completed === 264)};
    const summary = summarize({phase}, hour, rows, decision);
    save('rows.json', rows); save('summary.json', {summary, decision});
    save('complete.json', {hour, segment: 42, rowsSha256: decision.rowsSha256});
    const crew = makeCrew();
    const responses = {};
    for (const role of roles) {
      const response = {text: `${role} advice ${hour}`, model: 'test', micros: 100};
      const prompt = promptFor(role, summary, responses);
      const request = {prompt, sha256: hash(prompt)};
      const artifact = `sha256-${hash(JSON.stringify(response))}`;
      const omega = makeOmega(role);
      const handoff = crew.handoffs.find(h => h.to === role);
      omega.record.ref.id = `${role}-${hour}`;
      omega.record.identity.role = role;
      omega.record.spend.costUsd = response.micros / 1e6;
      omega.workItemId = `${role}-work-${hour}`;
      omega.artifacts = [artifact];
      Object.assign(handoff, {process: omega.record.ref.id, assignee: `${role}-assignee-${hour}`,
        workItemId: omega.workItemId, artifacts: [artifact]});
      save(`${role}.request.json`, request);
      save(`${role}.reserved.json`, {requestSha256: request.sha256, heartbeat: {segment: 42, phase, completed}});
      save(`${role}.response.json`, response); save(`${role}.omega.json`, omega);
      responses[role] = response.text;
    }
    save('crew.json', crew);
    save('ledger.json', {private: true});
  }
  return {input, output: join(base, 'export')};
}
function mutate(input, name, fn, hour = 1) {
  const path = join(input, `observe-${hour}`, name);
  const data = JSON.parse(readFileSync(path));
  fn(data);
  writeFileSync(path, JSON.stringify(data));
}

test('exports only intact allowlisted evidence and verifies export without writing', t => {
  const {input, output} = fixture(t);
  review(input, output);
  assert.equal(readdirSync(join(output, 'observe-1')).length, 16);
  assert.equal(readFileSync(join(output, 'observe-1', 'rows.json'), 'utf8'), readFileSync(join(input, 'observe-1', 'rows.json'), 'utf8'));
  assert.doesNotThrow(() => review(output));
  assert.throws(() => review(input, output));
  assert.equal(readFileSync(join(output, 'observe-1', 'rows.json'), 'utf8'), readFileSync(join(input, 'observe-1', 'rows.json'), 'utf8'));
});

test('does not overwrite existing output or export inside input', t => {
  const {input, output} = fixture(t);
  writeFileSync(output, 'keep');
  assert.throws(() => review(input, output));
  assert.equal(readFileSync(output, 'utf8'), 'keep');
  assert.throws(() => review(input, join(input, '..nested')), /Output overlaps input/);
});

test('rejects tampering before creating output', async t => {
  const cases = [
    ['rows.json', x => { x[0].busy = 42; }],
    ['summary.json', x => { x.decision.action = 'invented'; }],
    ['complete.json', x => { x.rowsSha256 = 'wrong'; }],
    ['detective.request.json', x => { x.prompt += 'changed'; }],
    ['fixer.request.json', x => { x.sha256 = 'wrong'; }],
    ['verifier.reserved.json', x => { x.heartbeat.completed += 5; }],
    ['fixer.reserved.json', x => { x.heartbeat.segment++; }],
    ['detective.response.json', x => { x.text = 'changed'; }],
    ['fixer.omega.json', x => { x.record.spend.costUsd = 2; }],
    ['fixer.omega.json', x => { x.record.identity.role = 'verifier'; }],
    ['fixer.omega.json', x => { x.error = 'failure'; }],
    ['fixer.omega.json', x => { x.receipts.push({status: 'failed'}); }],
    ['fixer.omega.json', x => { x.artifacts[0] = 'wrong'; }],
    ['crew.json', x => { x.handoffs[1].process = x.handoffs[0].process; }]
  ];
  for (const [name, change] of cases) await t.test(name, t => {
    const {input, output} = fixture(t);
    mutate(input, name, change);
    assert.throws(() => review(input, output));
    assert.throws(() => readdirSync(output), {code: 'ENOENT'});
  });
});

test('rejects missing evidence and duplicated processes across hours', t => {
  const {input} = fixture(t);
  const first = JSON.parse(readFileSync(join(input, 'observe-1', 'detective.omega.json'))).record.ref.id;
  mutate(input, 'detective.omega.json', x => { x.record.ref.id = first; }, 2);
  mutate(input, 'crew.json', x => { x.handoffs[0].process = first; }, 2);
  assert.throws(() => review(input), /Duplicate process/);
  rmSync(join(input, 'observe-6', 'complete.json'));
  assert.throws(() => review(input));
});
