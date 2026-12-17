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
These are deterministic workflow tools. No live AI repair or remote quality gate yet.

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
Omega is running deterministic tools. Live Tirion authorship, SonarQube
configuration and a logged unattended agent shift remain to be demonstrated.
Use a separate isolated workspace for generated candidates. Never give a
candidate worker the verifier, held-out trials, repository credentials or gate token.

Without SONAR_TOKEN, review reads the GitHub check through an authenticated gh CLI.
Only the SonarQube Cloud app on this project, main and the measured commit can
approve. A neutral check or missing verdict keeps the report on hold.
Tirion wrote test/guard.test.js in a tool-disabled session. Reviewed before execution.
