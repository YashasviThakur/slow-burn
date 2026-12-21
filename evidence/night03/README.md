# night03: a live run that stopped at the Fixer

Run as `node proof/run.js flight --night03 --night --live` on the 256-slot httpxy target (revision `fc5eb23`), started through the flight supervisor. The files here are copied unchanged from the run folder. `SHA256SUMS` lists a hash for each one.

## What ran and what it showed

| Stage | Result | Files |
|---|---|---|
| Control arm | 264 cycles at 30 s, flat: slope 0, no leak, upstream healthy | `control-1797793336862.jsonl`, `control.json` |
| Hourly Detective checks, control | cycles 120, 240 and 264, each `continue`, reason `flat control` | `decision-1797793336862-*.json` |
| Before arm | 264 cycles, busy slots grew by one a cycle (slope 1, R² 1), ending 256 of 256 busy with 35 queued | `before-1797801252930.jsonl`, `before.json` |
| Hourly Detective checks, before | cycles 96 and 216 `continue` (`growth, awaiting saturation`), cycle 264 `escalate` (`complete leak signature`) | `decision-1797801252930-*.json` |
| Detective | the Tirion call timed out, so `detective.json` is marked `local fallback`; it chose `dispatch` from the measurements | `detective.json`, `detective.rejected.json` |
| Fixer | three attempts, none produced a proposal | `fixer.json`, `proposal-*.json`, `try*.rejected.json` |
| Result | `found, not fixed` | `handoff.json` |

The hourly decisions are the deterministic policy reading live rows, one per hour plus one at the end of each arm. `rowsSha256` in each decision ties it to the rows it read.

## Why the Fixer produced nothing

Each Fixer attempt launched Tirion once and waited 60 seconds. The provider refused every request before any tokens were used: `rate limited; the provider's last refusal: The usage limit has been reached`. The run records only `Command failed` in `try*.rejected.json`; the refusal text is in `tirion-last-result.json`, the result of the third launch (`model_steps: 0`). `supervisor-events.jsonl` has the three launches with the hash of each prompt. The `leaktest` line in `trace.jsonl` shows the leak reproduces on the original code (`dispatched after close, retained 1 socket(s)`), so the Fixer had a valid failing test and no model reply.

A launch is recorded as reserved before it starts (`try*.reserved.json`), so a resumed run does not repeat a spent call. Nothing was retried by hand.

## What did not happen

- **No in-flight kill.** The supervisor was set to kill the coordinator at the first Fixer model output and restart it. No output arrived, so the kill marker was never written. The kill and resume check is not shown by this run. [night02](../night02/) has a kill done by hand during the control arm; the supervised kill is not shown by any run so far.
- **No guarded arm.** With no accepted proposal there was nothing to measure after the change, so there is no after arm and no verified fix from this run.
- **No agent-written guard.** The guard in the repository for this bug comes from human review, not from this run.

## How to check

```
cd evidence/night03
sha256sum -c SHA256SUMS
```

The rows files have one line per cycle: 264 lines each, and the last `before` line reads `busy: 256`, `queued: 35`.
