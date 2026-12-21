# Inspect the evidence yourself

Everything below is read from the committed raw logs in
[`evidence/night01/`](../evidence/night01/) — open them and check. Hashes are
in [`MANIFEST.json`](../evidence/night01/MANIFEST.json).

## The lead proof: 130 design-set minutes of pass, then 35 timed out in 2 minutes

`night01` ran three arms **sequentially**, each 264 cycles of 30 s
(2 h 12 m per arm, 6 h 36 m of protocol time in total), on pinned commit
`4dc6715`, Node v26.2.0, seed 172026 ([`meta.json`](../evidence/night01/meta.json)).
The original arm below is 2 h 12 m of that 6 h 36 m, not the whole night.

![Occupancy chart from the raw night01 logs: original busy slots climb 1 to 256 of 256; control and guard stay at 0](../assets/night01-occupancy.svg)

| Cycles | Control (no cancellations) | Original proxy | Tirion's guard (same cancellations) |
| --- | --- | --- | --- |
| 0–259 (first 130 min of each arm) | 0 errors, 0 busy | **0 errors**; busy climbs 1 → 255, one per cancellation | 0 errors, 0 busy |
| 260 | 0 errors | 5 errors, 256 of 256 busy, queue 5 | 0 errors |
| 261 | 0 errors | 5 errors, 256 busy, queue 10 | 0 errors |
| 262 | 0 errors | 10 errors, 256 busy, queue 20 | 0 errors |
| 263 | 0 errors | 15 errors, 256 busy, queue 35 | 0 errors |
| **Total (1,335 normal probes per arm)** | **0 timed out** | **35 timed out at the 450 ms deadline, all in the final 4 cycles (2 min)** | **0 timed out** |

That is the value of leaving the measurement running: a five-minute test, or
even a two-hour test, passes. The failure only appears once the pool is full.
The 130 minutes is design-set, not a natural failure time: one cancellation per
30 s cycle into 256 slots, after 5 warmup cycles, fills the pool at cycle 260
by construction. What the run proves is that nothing errors before then, the
control stays flat, and the guard arm never fills. The split, plainly: 4 h 24 m
of deterministic measuring (control and original arms, 2 h 12 m each), then
27 s of Detective and Fixer (two Tirion turns, about $0.013 estimated in
total), then the 2 h 12 m guarded arm.

**Queued ≠ timed out, and the two 35s are never added.** Queue peak 35 is how
many normal requests were waiting at cycle 263; 35 timed out is the total
timeout count at the 450 ms client deadline across cycles 260–263
(5 + 5 + 10 + 15; every failure record in the trace is `timeout`). They are separate counts that
happen to land on the same number.

### The three raw traces and the exact guard

- Control: [`control-1797543196921.jsonl`](../evidence/night01/control-1797543196921.jsonl) (264 rows)
- Original: [`before-1797551113554.jsonl`](../evidence/night01/before-1797551113554.jsonl) (264 rows)
- Guard: [`after-1797559057705.jsonl`](../evidence/night01/after-1797559057705.jsonl) (264 rows)
- Exact guard Tirion proposed, at `fixtures/forward.js` line 3, before the
  dispatch line `return proxy.web(req, res, options);`:
  `if (res.destroyed || res.closed || res.writableEnded) return;`
  ([`candidate.js`](../evidence/night01/candidate.js),
  [`fixer.json`](../evidence/night01/fixer.json) — `oldPass: false`,
  `newPass: true` on the same frozen regression)
- Stage trace: [`trace.jsonl`](../evidence/night01/trace.jsonl);
  an earlier interrupted launch (0 rows) is recorded in
  [`segments.json`](../evidence/night01/segments.json), not hidden.

## One complete decision, on one screen

| Step | Record |
| --- | --- |
| Task | `night01` — work items `night-shift-work-1` (Detective), `-2` (Fixer), `-3` (Verifier) in [`crew.json`](../evidence/night01/crew.json) |
| Tirion Detective | Ranked `dispatch` first from measured counts, tools disabled ([`detective.json`](../evidence/night01/detective.json), [`detective.turn.json`](../evidence/night01/detective.turn.json)) |
| Tirion Fixer | Proposed the exact guard above plus its own regression case ([`fixer.json`](../evidence/night01/fixer.json), [`try1.turn.json`](../evidence/night01/try1.turn.json)); raw model output never runs — only the grammar-checked predicate rebuilt from a fixed template executes |
| Independent Verifier | Frozen regression red→green, 7/7 lifecycle checks, 0 held-out failures, Omega receipt `gtr_1802e852-456d-4351-9314-7e31b24aa16b` passed ([`verify-1.json`](../evidence/night01/verify-1.json)) |
| Replay | The guard arm above re-ran the same 256 cancellations: 0 busy, 0 queued, 0 timed out |
| Sonar gate | Judges committed code at an exact commit (see roles below); the one-line example guard passed it in [PR #1](https://github.com/YashasviThakur/slow-burn/pull/1) |
| Human owner | [`handoff.json`](../evidence/night01/handoff.json): status `human review`, `merge: false`. The review decision is that exact line in `candidate.js`, checked against the replay trace above. Nothing merged itself |

### Two guard experiments, two scopes — do not mix them

- **Eval overfit check** ([`evidence/eval/results.json`](../evidence/eval/results.json)):
  of 40 shortlisted guards that pass the visible checks, **32 fail held-out
  checks** and 8 pass all (grammar size 182 in that experiment).
- **Verifier red team** ([`evidence/redteam.json`](../evidence/redteam.json)):
  all 1,582 guards the current grammar admits; 330 pass what the Fixer is
  told, 264 of those are caught only by held-out checks, 66 accepted (httpxy).
These are separate experiments with different grammars and scopes; neither
number substitutes for the other.

## Morning Report, one screen (decision first)

**Decision for the human owner:** review the one-line guard at
`fixtures/forward.js` line 3 — `if (res.destroyed || res.closed || res.writableEnded) return;`
— against the replay trace; merge or don't. Nothing merged itself
(`handoff.json`: `human review`, `merge: false`).
**Result:** 1,335 normal probes per arm; control 0 timed out, original 35
timed out (all cycles 260–263, queue peak 35 counted separately), guard 0.
**Why believe it:** Tirion Detective ranked the dispatch line from measured
counts; Tirion Fixer proposed the predicate; independent Verifier: frozen
regression red→green, 7/7 lifecycle checks, 0 held-out failures; two Tirion
turns, about $0.013 estimated. **Replay it:** `npm ci --ignore-scripts` then
`npm run judge` (offline), or open the three raw traces above.
**Limits:** known httpxy #199 lab, one machine/seed, 3 h lab keep-alive,
450 ms deadline, application-level guard. Separately, the SB001 live loop
imported the leak finding into a separate SonarQube Cloud CI project and read
it back open on line 3 of the frozen fixture; Tirion proposed `res.closed`,
Omega verified it, and both gates passed at `bbfe3af3`. The fixture stays
unchanged, SB001 stays open, and the prompt disclosed the existing guard, so
it is live-loop proof, not blind discovery.

## Separate artefacts, labelled as separate

- **Crash drill ≠ night01, and night02's kill ≠ the mid-Fixer kill.** The
  mid-Fixer kill is the drill below; night02 was killed by hand during its
  control arm and restarted by hand. [`evidence/crash-drill.jsonl`](../evidence/crash-drill.jsonl)
  is a separate accelerated run killed after Tirion's candidate was staged:
  the Fixer stage is entered twice, but there is one model reservation and
  one handoff — the completed step survived the restart and was not re-bought.
  `night02` is also separate: killed by hand during its control arm, restarted
  by hand, same result ([`evidence/night02/`](../evidence/night02/README.md)).
- **PR #23 ≠ night01.** [PR #23](https://github.com/YashasviThakur/slow-burn/pull/23)
  is a separate live Sonar loop: a real SonarQube finding handed to Tirion,
  whose proposal (`proof/verify-shift.js`) passed the gate and all test jobs.
  It is not part of the night01 measurement.
- **Rejected candidates stay rejected.** Attacking both verifiers with all
  1,582 guards the grammar admits: 330 pass what the Fixer is told, and 264 of
  those are then rejected by held-out checks on httpxy
  ([`evidence/redteam.json`](../evidence/redteam.json)). Guards the Verifier
  rejects are remembered in Omega's hash-chained event log and not verified
  again on a later run. The attack also found a real hole in our own checks
  (`req.destroyed` guards), now closed; night01 ran before that closure and
  its guard still passes.
- **A draft stays a draft until the gate passes.** After a draft PR opens, the
  crew waits for the SonarCloud check on the draft's exact head commit; only a
  finished, successful check marks it ready, and a failed, stale or neutral
  verdict blocks ([`docs/evidence-and-limits.md`](evidence-and-limits.md),
  `test/draft.test.js`). Merging is always a human decision.

## Replay vs Sonar — different jobs

- **Replay tests behaviour.** The three arms and the frozen regression show
  what the code *does* under cancellations over time. That is where the leak
  evidence comes from.
- **Sonar checks committed code.** The SonarQube Cloud quality gate judges the
  exact head commit of a PR (for example PR #1, #23, #25, #27 above). It did
  not discover the leak, and nothing here claims it did: the leak is the known
  [unjs/httpxy #199](https://github.com/unjs/httpxy/issues/199) report, found
  by its reporter, who also suggested a guard.
- **SB001 live loop, separately.** Slow Burn's own SB001 leak finding was
  imported into a separate SonarQube Cloud CI project and read back as one
  open SB001 on line 3 of the frozen fixture; Tirion, tools disabled,
  proposed adding `res.closed`, Omega verified the candidate, and both the
  automatic gate on main and the separate import gate passed at `bbfe3af3`
  ([`evidence/sb001-bbfe3af3/`](../evidence/sb001-bbfe3af3/),
  [`docs/sonar-import.md`](sonar-import.md)). The frozen fixture stays
  unchanged and SB001 stays open. The prompt disclosed the guard the example
  already had, so this is live-loop proof, not blind discovery. Imported
  findings do not feed the automatic gate; do not read the gate as leak
  evidence. The working gate is SonarQube Cloud's automatic analysis of
  this repo.

## Limits, stated plainly

- Known bug, known lab: httpxy 0.5.6 issue #199, reproduced on loopback. This
  is evidence-based repair of a known report, not a discovery, not an upstream
  release, and not a production incident.
- One machine, one seed (172026), Windows, Node v26.2.0.
- The lab upstream keep-alive is deliberately long (3 h on the night
  profile); stock keep-alive can release slots before saturation. A 450 ms
  client deadline bounds the claim — a bounded timeout is not proof of an
  infinite hang.
- The guard is application-level, in the local example/fixture integration
  (`example/forward.js`, `fixtures/forward.js`), not a change to httpxy
  itself. Nothing was merged upstream.
- The fix space is deliberately narrow: one response-lifecycle predicate.
  "Accepted" means these checks pass, not that a guard is proven correct.

Who built what, with citations: [`docs/authorship-evidence.md`](authorship-evidence.md).
