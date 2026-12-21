# Technical audit (December 17, 2026)

> Dated snapshot of c0b40c0. Current state (18 Dec, main 4dc6715) is in [final-audit.md](final-audit.md); the Open items below that name a live Tirion run were since exercised (live rehearsal, per the owner's handoff), the Sonar import had still not run at that state; it has since run in a separate CI project, with current scope in [sonar-import.md](sonar-import.md).

Scope: `main` at c0b40c0 (PRs 1 to 12 merged), its source, tests, evidence and docs, read again
from scratch for the Best Use of Both Tools track (Tirion, SonarQube Cloud, Future AGI Omega).
Each finding says what was wrong, why it matters to an expert judge, and what this branch did.
"Fixed" means code and a test changed here; "Open" means it still needs a person or a live run.

## P0: would not survive a technical judge

| # | Finding | Status |
|---|---|---|
| 1 | **The Fixer was told the answer.** The packet carried a `difference` hint and the prompt gave a guard template close to the reporter's fix, so "Tirion found the repair" was not a fair claim. | Fixed. Packet schema 3 has no hint; the prompt gives the guard grammar, the numbered source and the required behaviour in words only. `test/live-loop.test.js` checks the prompt has no cause hint, no held-out scenario names and no secrets. |
| 2 | **The Verifier only re-ran checks the Fixer could see.** A guard that only satisfies the visible regression would be approved. | Fixed. `proof/lifecycle.js` adds four held-out scenarios (slow POST body, slow upstream, keep-alive reuse, response already ended) on real Node sockets. 32 of the 40 guards that pass every visible check fail a held-out one (`evidence/eval`). |
| 3 | **Agents did not own decisions.** The Detective's output was not used to decide anything, and the crew was a sequence of calls. | Fixed. The Detective decides repair or abstain from measured facts, and a model ranking that disagrees makes the run abstain (`contested`). The Fixer may abstain. The Verifier alone promotes. Each is an Omega society member with its own assignment, budget, memory scope and handoff record (`crew.json`). |
| 4 | **Generalization claimed from one fixture.** | Fixed. 13 synthetic fixtures (5 leaks, 6 healthy, 2 unattributable) with k/n reported (`evidence/eval/README.md`). Still small and synthetic, and said so. |

| 5a | **On Windows the proof stopped at the Detective, on `main` too.** Omega 1.5.0's local sandbox fsyncs a directory, which Windows refuses (EPERM), so no agent process could start. The preflight does not start the crew, so this would first show on the night. | Fixed. On Windows only, that one directory fsync is skipped. Found by the new Windows CI job. |

## P1: correctness and safety

| # | Finding | Status |
|---|---|---|
| 5 | No retry loop: one rejected candidate ended the run, and nothing was learned from it. | Fixed. Up to `plan.maxAttempts` (3) Fixer turns, each verified before the next; the Fixer learns visible failures and counts only. |
| 6 | The Tirion child inherited the whole environment, including `SONAR_TOKEN`/`GH_TOKEN`. | Fixed. `workerEnv()` scrubs repository, scanner, cloud and evaluation tokens; tested with placeholders. |
| 7 | Agents could read each other's files. | Fixed in our code. `scoped()` enforces per-member read/write allowlists (tested). Omega's society scope labels are not enforced by the harness itself, so this is our enforcement, not Omega's. |
| 8 | The gate wait accepted any check run named "SonarCloud Code Analysis". | Fixed. Only the SonarQube Cloud app (id 12526) on project `YashasviThakur_slow-burn` counts; spoof cases tested. Exact SHA, latest run, neutral and missing still block, as before. |
| 9 | The draft step could never succeed on current `main`: `example/forward.js` already has the reviewed guard from PR #1, so every candidate failed with "Candidate mismatch". | Fixed. An existing guard that passes the regression is recognised (comments ignored) and recorded as `already guarded`. A new draft PR therefore needs an unguarded target; see the runbook. |
| 10 | Two processes could run the same run folder. | Fixed. `owner.json` lock with O_EXCL and atomic stale takeover; duplicate launch tested in the crash drill. |
| 11 | A torn checkpoint, journal or stage file could stop resume or be silently trusted. | Fixed. Unreadable files are moved aside (never deleted) and the stage reruns; workflow state is rebuilt from stage files. Tested. |
| 12 | Interrupted measurement segments were not marked. | Fixed. `segments.json` lists every segment as open, complete, interrupted or abandoned with a reason; only complete ones are analysed. |
| 13 | The import workflow put `SONAR_TOKEN` in the job environment while the docs said only the scanner step sees it. | Fixed. Jobs see only whether a token exists; the token is set on the scanner step. |
| 14 | Paths depended on the working directory, so the Verifier's scratch copy and runs from another folder read the wrong files. | Fixed. Everything resolves from the repository root. |

## P2: measurement and portability

| # | Finding | Status |
|---|---|---|
| 15 | SB001 and the ESLint report could describe the same defect twice, and SB001's message contained run-varying numbers. | Fixed. Fixed message text; the Scout warning at the SB001 location is dropped; byte-identical exports tested. |
| 16 | A heartbeat was written before its row was counted, so an abandoned segment under-reported rows. | Fixed. |
| 17 | The environment fingerprint lacked the machine. | Fixed. `meta.machine` records CPU count, CPU model and memory. Generator and target are separate processes in every row (tested). |
| 18 | No CI ran the tests. | Fixed. `.github/workflows/test.yml`: Linux and Windows, Node 24 and 26.2.0, `npm ci --ignore-scripts`, no secrets. |
| 19 | No read-only health check for a long run. | Fixed. `npm run health -- <id>`. |

## Open (needs a person, a credential or a live run)

- **Live Tirion has not run in this workspace.** Every live-path test uses a stand-in Tirion
  (`test/fake-tirion.mjs`). Cost per verified repair with a real model is therefore unmeasured.
  `npm run eval -- --providers tirion` and the night run will measure it.
- **The SonarQube import has never run** and no claim is made that imported findings move the
  gate. The four-arm experiment is ready (`docs/sonar-import.md`); it needs a separate CI
  project and a token.
- **Scout is a pattern, not an analysis.** It only knows `proxy.web(req, res, …)`: the renamed
  parameter fixture is missed, and it flags 2 of 6 healthy fixtures (the measurements, not
  Scout, decide, so neither became a false repair). The fastify and h3 rules match literal text.
- **The v1 lab's `src/repair.js` `diagnose()` still states the cause.** It is the older lab path,
  not the proof crew, but should not be presented as agent reasoning.
- **Marking a draft ready uses `gh pr ready`**, which works on a normal GitHub CLI login.
- Omega society members run as separate agent processes from the roster entries; the
  assignment links them. Budget kill and receipts are Omega's; file scopes are ours.
- `docs/how-it-works.md` (presentation copy, owned by Muse) does not yet mention the Detective's
  abstain decision, the held-out scenarios or the evaluation suite.
