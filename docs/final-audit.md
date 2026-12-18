# Final audit, submission checklist and 3-minute script (18 Dec 2026)

Audited main `4dc6715` in a fresh clone (`claude/audit-hardening`). Nothing long-running was started;
`night01` stays paused. "Verified here" means I ran it in this checkout; "from handoff" means taken from
the owner's notes and not re-run by me.

## Verified here
- `npm ci --ignore-scripts` + `npm test` on Node 26.2.0: 91 tests, 83 pass, 0 fail, 8 skipped (Unix-only).
- `npm run proof -- audit01` (offline replay) reached human review; `npm run regression`: old red, new green,
  lifecycle true, 0 visible and 0 held-out failures.
- `npm run preflight`: 256 slots busy, 35 queued, slope 1.00, r2 1.000, upstream healthy, in 103 s. (It also
  printed FAIL for "clean checkout" because this branch had uncommitted edits; expected.)
- Original shift01 run, recomputed from raw files by the new `npm run verify:shift`: 36 windows, 4,320 probes,
  every summary hash matches, 0 failed probes, 0 retained sockets, 6 h 10 m, longest probe gap 18.59 s.
- GitHub CI on main: Tests and SonarCloud green.

## From handoff, not re-run here
Live Tirion rehearsal 7/7 lifecycle checks; control/original/repaired failures 0/35/0; crash drill with no
duplicate model calls; SonarCloud gate on main.

## Changes in this branch
1. `evidence/shift01/` + `proof/verify-shift.js` + tests: the six-hour log was **not in the repo** (a
   qualifying item). It is now committed and independently re-checkable; tamper and missing-window cases fail.
2. The `Sonar import` workflow showed a green check while its scan step was **skipped** (no token). It now
   emits a warning annotation and a job summary saying nothing was imported. Looking green was misleading.
3. README status section and limits corrected (they still said the 6 h run was "planned 19 Dec").

## Update after night01 (finished 18 Dec 09:39 IST)
The 256-slot night ran on `4dc6715` and completed: control 0 busy / 0 failed; original 256 of 256 busy, queue 35, 35 failed, upstream healthy; repaired 0 / 0 / 0 over 256 cancellations. Fixer attempt 1 passed verification (7 / 7 lifecycle, 0 held-out failures). Evidence: `evidence/night01/` (46 files, hashes re-checked, 0 mismatches). Weaknesses 2 and 3 below are resolved as written; the rest stand. The exporter refused the run at first because Omega's `crew/promotion/decisions.jsonl` records a local temp path; it is now omitted with its hash in the manifest rather than edited (it is hash-chained).

## Brutally honest weaknesses (highest cost first)
1. **Not qualified yet.** Repo is private, no demo video, feedback form not done. Anything else is moot
   until these are done. Publishing needs the owner's explicit approval.
2. **The 6 h log is not the headline experiment.** shift01 soaks a four-slot *guarded* proxy 36 times with
   deterministic probes. Only the opening pilot used live Tirion/Omega. A judge asking "what did the agents
   do for six hours" gets: nothing new after minute one. The 256-slot control/original/repaired run (night01)
   is the evidence that matters and it has not run. Label shift01 as endurance, never as the experiment.
3. **The night run may come back inconclusive.** The 3 h upstream keep-alive is an explicit lab assumption;
   with stock timeouts slots were released earlier in testing. Decide beforehand to publish inconclusive
   honestly, and keep a backup slot in the schedule.
4. **SonarQube integration is a gate only.** No agent reads Sonar findings, and the separate import has never
   run (no token/project). Do not claim "imports findings". Cap on the integration score is real.
5. **Narrow fix space.** One response-lifecycle predicate for a known upstream bug (httpxy #199, found by its
   reporter). Scout only recognises `proxy.web(req, res, ...)`. 13 synthetic eval fixtures. Say so first.
6. **Single machine, single seed, Windows-heavy.** Crash recovery drilled mostly on Windows; Linux CI runs
   tests but not the live night.
7. **Stale judge docs.** `docs/demo-package.md` and `docs/competitive-analysis.md` still say "planned
   19 Dec" and "no 6 h run"; refresh them before recording. `docs/technical-audit.md` refers to c0b40c0.
8. **Time.** Deadline 23 Dec 23:59 IST. night01 needs about 6 h 36 m plus agent time, on AC, lid open, sleep off.

## Submission checklist
- [ ] Owner approves going public; scan history/logs/assets for secrets and machine paths first
- [ ] Public repo opens signed out; SonarQube project link opens signed out; main gate green at final SHA
- [ ] night01 launched only on explicit approval: `npm run proof -- night01 --live --night` in clean pinned
      `sb-integrate`, AC, `SLOW_BURN_TIRION` set; inspect `npm run health -- night01`
- [ ] After it ends: export evidence (auto), review MANIFEST hashes, commit, report inconclusive if so
- [ ] `npm run verify:shift` and `npm test` pass on the final SHA
- [ ] README/demo-package/competitive docs updated with real night result
- [ ] Demo video <= 3:00 (ask the owner for a video style first), shows Tirion building, agents working, pull-the-plug
- [ ] Feedback form submitted; submission text uses only numbers listed here or in `evidence/`
- [ ] Dry run 22 Dec; submit by 23 Dec 20:00 IST

## 3-minute script (180 s; uses only verified numbers)
| Time | Show | Say |
| --- | --- | --- |
| 0:00-0:15 | Probe to upstream OK, proxied request hangs, slot counter climbing | "Upstream is healthy. The proxy answers nothing, and logs nothing. Clients hang up, sockets never come back, the pool silently empties." |
| 0:15-0:40 | Three-arm chart from `evidence/morning.html` | "Same seeded traffic, fresh pool per arm. Control: 0 failed. Original: 35 of 60 failed, 6 of 6 slots busy, queue 35. Tirion's guard: 0." Label: accelerated six-slot run `proof03`. |
| 0:40-1:10 | Terminal: Tirion building the project (screen capture of the real Tirion session) | "Tirion built this and runs inside it: the Detective ranks the cause from measured counts with tools disabled; the Fixer may only propose one lifecycle predicate." |
| 1:10-1:35 | Omega trace: Detective, Fixer, Verifier, receipts | "Omega agents each own a decision. The Verifier replays the fix on held-out cases; 32 of 40 guards that pass every visible check fail one. Fixer can abstain." |
| 1:35-2:05 | `npm run drill:fixer`, kill, resume | "We kill it mid-Fixer. Same command resumes: one model reservation, one handoff, no duplicate PR." |
| 2:05-2:30 | SonarQube check on the exact commit, draft PR #1 | "SonarQube must pass at that commit before a draft is marked ready. A human decides to merge." |
| 2:30-2:55 | `npm run verify:shift`, 256-slot preflight, night01 result (or "inconclusive") | "Six hours unattended: 36 windows, 4,320 probes, 18.6 s longest gap, hashes re-checked. The 256-slot night: [real result or honest inconclusive]." |
| 2:55-3:00 | Title | "Slow Burn. Leave it overnight, wake up to proof." |
