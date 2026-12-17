# Slow Burn

Can a healthy request still get through after downstream cancellations?

Node 26.2.0 • npm ci --ignore-scripts • npm test

A loopback regression lab based on [unjs/httpxy #199](https://github.com/unjs/httpxy/issues/199).
Uses real httpxy 0.5.6 with a reduced four-slot pool and a simulated downstream close.
Compares an unchanged proxy, doubled capacity and a local pre-dispatch guard.
The mitigation follows the issue reporter’s suggestion. No upstream changes.


## Replay and recovery

- npm run replay — Omega runs four local checks and saves their results in runs/.
- npm run replay -- shift1 — start a named run. Reuse the name after interruption.
- npm run drill — kill a real process in the second stage and verify recovery.

The client disconnects after middleware starts. The late counter measures proxyReq
dispatches, not deliveries to the upstream. Each case uses a fresh local pool.
Omega checkpoints and journals each stage. Incomplete stages get a new pool on restart.
Finished results are cached, so use a new name to measure code changes.
Replay is deterministic. See the separate live workflow below.

Open the generated morning.html in your browser. Drag the slider to inspect
each measured cancellation and expand the timeline to see restart boundaries.
The SHA-256 fingerprint refers to the adjacent summary.json.

## Endurance checks

- npm run night -- short1 --smoke runs one compressed window with eight additional probes.
- npm run night -- night1 schedules 36 isolated windows. Each window uses fresh control pools and two guarded trials with 60 healthy probes each, five seconds apart. Allow over six hours.
- Repeat the command with the same name to resume after a stop. Run one process per name. A stopped stage restarts with a new pool. Samples include the process ID.
- runs/<name>/shift.json records hashes of completed windows. Adjacent window folders contain samples.jsonl, trace.jsonl, summary.json and morning.html. No evidence is pushed automatically.

This is repeated local endurance testing. It does not represent a continuous six-hour pool, live model activity or a qualifying hackathon submission.

## Review against SonarQube Cloud

From a clean Git checkout, run npm run replay -- check1. After your project's main
analysis finishes, set SONAR_PROJECT_KEY and SONAR_TOKEN in the environment,
then run npm run review -- check1. The read-only check requires an exact
revision match and an OK quality gate for that analysis ID. It updates morning.html.
A missing revision, stale result or unavailable service blocks review.
No automatic merges. Use a new name for each new revision.

## Current limits

The guard is a reference implementation based on the original issue.
A logged six-hour unattended agent shift remains to be demonstrated.
Use a separate isolated workspace for generated candidates. Never give a
candidate worker the verifier, held-out trials, repository credentials or gate token.

Without SONAR_TOKEN, review reads the GitHub check through an authenticated gh CLI.
Only the SonarQube Cloud app on this project, main and the measured commit can
approve. A neutral check or missing verdict keeps the report on hold.
Tirion wrote test/guard.test.js in a tool-disabled session. Reviewed before execution.

### Live investigation and repair

Run node src/cli.js case01 live with a configured Tirion installation (paths in src/binaries.js).
This uses two model turns. Omega measures the failure and capacity control, sends the
counts to a Tirion investigator, then sends the diagnosis to an isolated Tirion fixer.
Both sessions have tools disabled. A strict parser converts a small set of allowed
response lifecycle conditions into a predicate. No generated code is evaluated.
The verifier checks a completed request and a closed response, then replays the
candidate under two timings. Open runs/case01/morning.html for the trace and proposed guard.
A live result is a proposal. The GitHub gate covers committed code only.

On December 17 the livepilot run proposed a destroyed-or-ended response guard.
It passed both trials and was reviewed before inclusion in src/guard.js.

### Run the full handoff

Use npm run night -- rehearsal01 --live --smoke for a compressed cycle,
or npm run night -- shift01 --live for the six-hour version on AC power.
The pilot uses two Tirion turns once per shift. Each Omega window replays
the validated predicate against fresh controls without paying for another
model call. Reuse the same name and flags to resume. The coordinator
checks prior summary hashes and rejects changed inputs. A failed model
turn needs a new name after investigation.

Open runs/<name>/morning.md for the shift index, healthy probe counts,
95th percentile latency and links to the live diagnosis and window reports.
Keep runs private until logs have been reviewed. Public submission still
requires a public repository and an actual unattended run.
