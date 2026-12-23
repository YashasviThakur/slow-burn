// The morning report as a spot-the-difference puzzle, drawn after the run from night01's saved traces.
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const root = new URL('../', import.meta.url);
const night = new URL('evidence/night01/', root);
const rows = file => readFileSync(new URL(file, night), 'utf8').trim().split('\n').map(JSON.parse);

export function facts() {
  const segments = JSON.parse(readFileSync(new URL('segments.json', night), 'utf8'));
  const arm = phase => rows(segments.find(s => s.phase === phase && s.status === 'complete').file);
  const [control, before, after] = ['control', 'before', 'after'].map(arm);
  const sum = list => ({
    cycles: list.length,
    busy: Math.max(...list.map(r => r.busy)),
    timeouts: list.reduce((n, r) => n + r.errors, 0),
  });
  const full = before.findIndex(r => r.busy === 256);
  const ist = r => new Date(Date.parse(r.at) + 19_800_000).toISOString().slice(11, 19);
  const moment = r => ({ time: ist(r), busy: r.busy, timeouts: r.errors });
  return {
    control: sum(control), before: sum(before), after: sum(after),
    calm: moment(before[full - 1]), full: moment(before[full]), last: moment(before.at(-1)),
  };
}

// Stool positions are arbitrary: the traces count busy sockets, not which ones.
const EMPTY = { row: 10, column: 5 };

function canteen(x, busy, time) {
  let cells = '';
  for (let i = 0; i < 256; i++) {
    const row = Math.floor(i / 16), column = i % 16;
    const free = busy < 256 && row === EMPTY.row && column === EMPTY.column;
    cells += `<use href="#${free ? 'stool' : 'taken'}" x="${x + column * 21}" y="${190 + row * 21}"/>`;
  }
  return `${cells}<text x="${x + 168}" y="565" class="time">${time} IST</text>`;
}

export function picture(f) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 590" role="img" aria-label="Two canteens of 256 stools, at ${f.calm.time} and ${f.full.time} IST, that differ by one stool.">
<style>text{font-family:system-ui,sans-serif;text-anchor:middle;fill:#f6ead6}.ask{font-size:34px;font-weight:700}.sub{font-size:24px;fill:#d9b98c}.time{font-size:28px;font-weight:700}</style>
<defs><g id="stool" fill="none" stroke="#fff3dc" stroke-width="2.5"><ellipse cx="10" cy="9" rx="7" ry="3"/><path d="M5 11 3 19M15 11 17 19"/></g><g id="taken" fill="#e8843c"><path d="M7 10V6h6v4" fill="none" stroke="#e8843c" stroke-width="1.8"/><path d="M4 10h12l3 6q0 3-3 3H4q-3 0-3-3z"/></g></defs>
<rect width="720" height="590" rx="14" fill="#1d1a22"/>
<text x="360" y="50" class="ask">Which one would you have</text>
<text x="360" y="90" class="ask">paged someone for?</text>
<text x="360" y="128" class="sub">Two canteens of 256 stools. A stool is a socket.</text>
<text x="360" y="158" class="sub">One canteen still has a free one. Find it.</text>
${canteen(12, f.calm.busy, f.calm.time)}
${canteen(372, f.full.busy, f.full.time)}
</svg>
`;
}

export function report(f) {
  return `# Morning report, night01

![Two canteens of 256 stools that differ by one stool](assets/morning-report.svg)

<details>
<summary><b>Answer</b> (look for the empty stool first)</summary>

Both. The left one is one hang-up from full, and an alert on timeouts says nothing about it.

**${f.calm.time}:** ${f.calm.busy} of 256 sockets busy, ${f.calm.timeouts} timeouts. One stool is still free.

**${f.full.time}**, thirty seconds later: the last stool is gone. ${f.full.busy} busy, ${f.full.timeouts} timeouts.

By ${f.last.time}, ${f.before.timeouts} requests had timed out.

</details>

## What we did

Night of 18 December 2026 (IST). Three runs of ${f.before.cycles} cycles, 30 s each:

1. A healthy control, where clients waited for their answer.
2. The original code, with clients hanging up early. Then Detective and Fixer (Tirion agents) took 27 s to read the leak
   and write one line.
3. The same hang-ups against that line. The Verifier is plain code, not a model.

| Copy | Most sockets busy | Timeouts at 450 ms |
|---|---:|---:|
| Healthy control | ${f.control.busy} / 256 | ${f.control.timeouts} |
| Original code | ${f.before.busy} / 256 | ${f.before.timeouts} |
| With the one line | ${f.after.busy} / 256 | ${f.after.timeouts} |

## What we fixed

Nothing in your code yet. We propose one line, before the request is forwarded:

\`\`\`js
if (res.destroyed || res.closed || res.writableEnded) return;
\`\`\`

It stops clients who have already left from taking new sockets. It does not free sockets that are already stuck.

## What went wrong, and what this does not show

- The first control run was interrupted with nothing saved, and had to run again.
- This is a lab setting: the upstream kept connections open for 3 hours. With Node's usual 5 s only
  [19 of 256 sockets fill](docs/keep-alive.md).
- One host, one seed. The quiet first two hours were set by the test design.
- In [two later repeat runs](docs/recovery-report.md) the laptop lost power and a person restarted them.

## Needs you

Read the one line and decide whether to merge it. **Nothing has been merged.**

---

The crew's agents did not write this page. [\`proof/wake.js\`](proof/wake.js) built it after the run from the
[saved night01 traces](evidence/night01/). Which stool is empty in the picture is our choice; the counts are not.
`;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const f = facts();
  writeFileSync(new URL('assets/morning-report.svg', root), picture(f));
  writeFileSync(new URL('MORNING-REPORT.md', root), report(f));
}
