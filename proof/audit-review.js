import {mkdirSync, writeFileSync, realpathSync} from 'node:fs';
import {resolve, join, relative, isAbsolute, dirname, basename, sep} from 'node:path';
import {pathToFileURL} from 'node:url';
import {readLocal, summarize, promptFor, validateResponse} from './observer.js';
import {decideHour} from './night03.js';
import {hash} from './store.js';

const roles = ['detective', 'fixer', 'verifier'];
const phases = ['control', 'before', 'after'];
const files = ['rows.json', 'summary.json', 'complete.json', 'crew.json',
  ...roles.flatMap(role => ['request', 'reserved', 'response', 'omega'].map(type => `${role}.${type}.json`))];
const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const requireThat = (condition, message) => { if (!condition) throw Error(message); };
const present = value => typeof value === 'string' && value.length > 0;

function checkHour(hour, data, seen) {
  const rows = data['rows.json'];
  const {summary, decision} = data['summary.json'];
  const complete = data['complete.json'];
  const phase = phases[Math.floor((hour * 120 - 1) / 264)];
  const completed = hour * 120 - phases.indexOf(phase) * 264;
  requireThat(decision && Number.isSafeInteger(decision.segment) && decision.segment >= 0 &&
    decision.phase === phase && decision.completed === completed && decision.hour === hour &&
    decision.mode === 'live' && decision.role === 'Detective' && decision.policy === 'deterministic', 'Invalid decision identity');
  requireThat(Array.isArray(rows) && rows.length === completed && rows.every((r, i) =>
    r && r.segment === decision.segment && r.phase === phase && r.i === i), 'Invalid rows');
  const digest = hash(JSON.stringify(rows));
  requireThat(decision.rowsSha256 === digest && complete.hour === hour &&
    complete.segment === decision.segment && complete.rowsSha256 === digest, 'Invalid input digest or completion');
  const policy = decideHour(phase, rows, 'night', completed === 264);
  requireThat(decision.action === policy.action && decision.reason === policy.reason, 'Invalid deterministic policy');
  requireThat(equal(summary, summarize({phase}, hour, rows, decision)), 'Invalid summary');
  checkCrew(hour, data, seen, summary, decision, phase, completed);
}

function checkCrew(hour, data, seen, summary, decision, phase, completed) {
  const crew = data['crew.json'];
  requireThat(crew.schema === 3 && present(crew.society) && Array.isArray(crew.roster) &&
    crew.roster.length === 3 && roles.every(role => crew.roster.filter(m => m.role === role && m.status === 'active').length === 1) &&
    Array.isArray(crew.handoffs) && crew.handoffs.length === 3, 'Invalid crew');
  const responses = {};
  for (const role of roles) {
    const request = data[`${role}.request.json`];
    const reserved = data[`${role}.reserved.json`];
    const response = validateResponse(data[`${role}.response.json`]);
    const omega = data[`${role}.omega.json`];
    const handoff = crew.handoffs.find(h => h.to === role);
    const prompt = promptFor(role, summary, responses);
    requireThat(request.prompt === prompt && request.sha256 === hash(prompt) && reserved.requestSha256 === request.sha256, 'Invalid request');
    const h = reserved.heartbeat;
    requireThat(h && h.segment === decision.segment && h.phase === phase && Number.isInteger(h.completed) &&
      h.completed >= completed && h.completed <= Math.min(completed + 4, 264), 'Invalid heartbeat');
    checkProcess(hour, role, omega, handoff, crew, response, seen);
    responses[role] = response.text;
  }
}

function checkProcess(hour, role, omega, handoff, crew, response, seen) {
    const record = omega.record;
    const artifact = `sha256-${hash(JSON.stringify(response))}`;
    requireThat(handoff && record && record.ref && present(record.ref.id) && present(handoff.assignee) &&
      present(omega.workItemId) && omega.workItemId === handoff.workItemId && handoff.process === record.ref.id &&
      record.ref.societyId === crew.society && record.identity?.role === role && record.status === 'stopped' &&
      record.endReason === 'main returned' && handoff.status === 'stopped' && omega.error === null &&
      Array.isArray(omega.receipts) && omega.receipts.length === 0 &&
      Array.isArray(omega.promotions) && omega.promotions.length === 0 &&
      equal(omega.artifacts, [artifact]) && equal(handoff.artifacts, [artifact]) &&
      record.spend?.costUsd === response.micros / 1e6 && response.micros <= 60000, 'Invalid process, artifact, cost or receipt');
    for (const [kind, id] of [['process', record.ref.id], ['assignee', handoff.assignee], ['work', omega.workItemId]]) {
      // Work identifiers are scoped to a society; other identifiers are globally unique.
      const key = kind + ':' + (kind === 'work' ? `${hour}:` : '') + id;
      requireThat(!seen.has(key), 'Duplicate process or replay');
      seen.add(key);
    }
}

export function review(input, output) {
  const root = realpathSync(resolve(input));
  const snapshots = [];
  const seen = new Set();
  for (let hour = 1; hour <= 6; hour++) {
    const dir = realpathSync(join(root, `observe-${hour}`));
    requireThat(dir === join(root, `observe-${hour}`), 'Invalid hour directory');
    const raw = Object.fromEntries(files.map(name => [name, readLocal(dir, name)]));
    const data = Object.fromEntries(files.map(name => [name, JSON.parse(raw[name])]));
    checkHour(hour, data, seen);
    snapshots.push(raw);
  }
  if (output !== undefined) {
    exportSnapshots(root, output, snapshots);
  }
}

function exportSnapshots(root, output, snapshots) {
  const requested = resolve(output);
  const target = join(realpathSync(dirname(requested)), basename(requested));
  const rel = relative(root, target);
  requireThat(rel === '..' || rel.startsWith(`..${sep}`) || isAbsolute(rel), 'Output overlaps input');
  // Leave partial exports in place on failure: user-controlled paths must never be removed.
  mkdirSync(target);
  for (let i = 0; i < snapshots.length; i++) {
    const dir = join(target, `observe-${i + 1}`);
    mkdirSync(dir);
    for (const name of files) writeFileSync(join(dir, name), snapshots[i][name], {flag: 'wx'});
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  if (process.argv.length < 3 || process.argv.length > 4) {
    console.error('Usage: node proof/audit-review.js <runs-directory> [new-output-directory]');
    process.exitCode = 1;
  } else {
    try { review(process.argv[2], process.argv[3]); console.log('Verified'); }
    catch (error) { console.error(error.message); process.exitCode = 1; }
  }
}
