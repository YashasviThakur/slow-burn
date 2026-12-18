# Slow Burn in one page

**The bug.** httpxy 0.5.6 ([issue #199](https://github.com/unjs/httpxy/issues/199)): a client that gives up before
the proxy forwards its request leaves an upstream socket taken for good. Short tests pass; the pool fills overnight.

## What was measured (`night01`, 256 slots, about 6 h 36 m)

| Arm | Busy slots | Failed normal requests |
|---|---:|---:|
| Control, nobody cancels | 0 | 0 |
| Original code | 256 of 256 | 35 |
| With the agent's one-line guard | 0 | 0 |

Raw data and hashes: [evidence/night01](../evidence/night01/) · [report PDF](../evidence/night01-Morning-Report.pdf)

A second night ([night02](../evidence/night02/)) was killed on purpose mid-run, resumed, and reached the same result:
256 busy before, 0 after, with a guard of the same three checks in another order.

## Why believe the fix

- The Fixer (Tirion) may only write a guard in a small grammar. Its text never runs.
- The Verifier uses cases the Fixer never sees. Attacked with all 1,582 possible guards, 330 pass what the Fixer is
  told and 264 of those are then rejected on httpxy ([data](../evidence/redteam.json)). That attack also found a hole
  in our own checks, now closed. `night01` ran before it was closed; the guard chosen then still passes.
- Nothing merges without a person.

## Live, on 18 Dec 2026

- A SonarQube finding became an agent-written pull request that passed the gate ([PR 23](https://github.com/YashasviThakur/slow-burn/pull/23)).
- A queue killed mid-run restarted by itself and finished both targets; the h3 repair opened
  [PR 25](https://github.com/YashasviThakur/slow-burn/pull/25), which passed the gate; a person merged it later.

## Limits

- The h3 bug is our own reproduction on a small fixture, not a reported upstream bug. It uses a short measurement.
- The fix space is deliberately narrow: one guard line.
- The restart covers a dead process, not a rebooted machine.
- The SonarQube loop needs a token to read findings unattended, and edits JavaScript only.
