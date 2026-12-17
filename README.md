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
