# Night run runbook

For the logged six-hour run. Nothing here starts a run by itself. Run one long job at a time:
never a preflight, eval or second proof while a night run is going.

## Before the night (about 20 minutes)

1. **Pick the code.** The night run refuses a dirty checkout, so use a fresh clone of the commit
   you want judged (after this branch is reviewed and merged, `main`). Keep it apart from any
   checkout already running something.
2. **Node exactly 26.2.0** (`.nvmrc`). `node --version` must print `v26.2.0`.
3. **Install and test:**
   ```
   npm ci --ignore-scripts
   npm test
   ```
4. **Tirion** signed in, on PATH or in its usual install location, or `SLOW_BURN_TIRION` set to
   its absolute path. Nothing else needs a credential; do not set `SONAR_TOKEN` or `GH_TOKEN` for
   the run (they would be scrubbed from Tirion anyway).
5. **Rehearse the live crew once, small** (about 2 minutes, at most 4 model calls and $0.20):
   ```
   npm run proof -- rehearsal-1 --live
   ```
   Read `runs/rehearsal-1/approval.json`. `human review` means Tirion found a guard the Verifier
   accepted without hints. `found, not fixed` is an honest result too; look at `fixer.json`
   `attempts` and `verify-N.json` before deciding to run the night.
6. **Preflight** (about 2 minutes, no model calls): `npm run preflight`. Every line must say `ok`.
7. **Machine:** AC power, lid open, sleep and automatic updates off, at least 2 GB free disk
   (the run stops itself below 128 MB). On Linux or macOS, `ulimit -n` of at least 640.

## Launch

```
npm run proof -- night-1 --live --night
```

Use a new id for each night (`night-2` for the backup night). Expected time: three arms of 264
cycles of 30 seconds (2 h 12 min each, about 6 h 36 min), plus a few minutes of Detective,
Fixer and Verifier between the second and third arm. Model calls: at most 4, at most $0.20.

## Watching it

```
npm run health -- night-1
```

Read-only; safe to run any time from a second terminal. It prints the phase, the cycle (for
example `[40, 264]`), the heartbeat age and every segment's state, and exits 1 when something
needs attention:

- **Heartbeat older than 60 seconds** (two cycles) while running: check sleep, disk, network.
- **Owner process gone:** the run stopped. Resume as below.
- **A `stopped` line:** the stage and the reason it stopped (clock gap, disk reserve, upstream
  failure, target lost).

Live files: `runs/night-1/heartbeat.json`, `segments.json`, `trace.jsonl`, `omega-trace.jsonl`.

## Resume

Run the same launch command again with the same id. Finished stages are not redone, finished
model calls are not repeated, an interrupted segment is kept and marked `interrupted`, and that
arm starts a new segment from cycle one. A second copy started by mistake is refused. If the
code or Node version changed in between, the run refuses with "Run inputs changed": go back to
the same commit and Node.

## When it ends

1. `npm run health -- night-1` says `finished`.
2. `runs/night-1/approval.json`: `status`, `reason`, and `inputs` (hashes of the evidence it
   rests on). `merge` is always false.
3. `segments.json`: one `complete` segment for each of control, before and after. Any
   `interrupted` or `abandoned` segment stays listed; only complete ones were analysed.
4. `fixer.json` `attempts` and `verify-N.json`: what Tirion proposed and why each was accepted or
   rejected.
5. The run copies itself to `evidence/night-1/` (it refuses to overwrite). Review it, then commit
   it on a branch. Open `runs/night-1/morning.html` for the report.

## Known limits

- The SonarQube gate on the night commit comes from automatic analysis on the main project.
  Whether imported SB001 or ESLint findings move a gate is untested until the experiment in
  `docs/sonar-import.md` runs.
- `example/forward.js` already carries the guard merged in PR #1, so `--draft` records
  `already guarded` instead of opening a new pull request.
- The night profile is local and synthetic: one Node process, a loopback upstream and a fixed
  traffic schedule. It is evidence about this regression fixture, not about any production
  service.
