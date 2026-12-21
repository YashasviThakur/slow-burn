# night04: a supervised kill during a Fixer call, then a verified guard

Run as `node proof/run.js flight --night03 --night --live` on the 256-slot httpxy target (revision `544ca80`), started through the flight supervisor. The run's ID is `flight`.

## What ran and what it showed

| Stage | Result | Files |
|---|---|---|
| Control arm | 264 cycles, flat: peak busy 0, no errors | `control-*.jsonl`, `control.json` |
| Before arm | 264 cycles, slope 1, R² 1, 256 of 256 slots busy, 35 queued, 35 timeouts | `before-*.jsonl`, `before.json` |
| Detective | Tirion reply accepted, high confidence, `dispatch` | `detective.json` |
| Kill | coordinator killed at the first text of the first Fixer call, then restarted from the checkpoint | `supervisor-events.jsonl`, `supervisor-kill.json`, `supervisor-checkpoint.json` |
| Resume | the first Fixer call was not launched again | `supervisor-events.jsonl`, `try1.reserved.json` |
| Fixer | second call proposed `if (res.destroyed || res.writableEnded || res.closed) return;` | `proposal-2.json`, `fixer.json` |
| Verifier | passed: the frozen regression fails before and passes after, 8 of 8 lifecycle cases | `verify-2.json` |
| After arm | 264 cycles, flat: peak busy 0, no errors | `after-*.jsonl`, `after.json`, `leak-after.json` |
| Result | `human review`; nothing merged | `handoff.json`, `approval.json` |

Hourly Detective decisions are in `decision-*.json`.

## Limits

- The reply to the killed call was lost. The guard came from the second call, not from the resumed first one.
- The target is a lab setting: the upstream keep-alive is set far above Node's default. See [keep-alive](../../docs/keep-alive.md).
- The guard is a one-line fix for a known upstream report, chosen from a narrow set of allowed forms.
- One file, `crew/promotion/decisions.jsonl`, is left out because it records a private machine path inside a hash chain. Its hash is in `MANIFEST.json`.
- `supervisor.redacted.log` has local paths replaced. SHA-256 of the unredacted log: `e5ff87ee10efe3647a884b7d01e21f513b6f3bb7eb8328d8dd39106fcaeefaa4`.

## How to check

```
node proof/verify-night.js --night03 night04
cd evidence/night04
sha256sum -c SHA256SUMS
```
