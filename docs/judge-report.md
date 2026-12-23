# night01 · Review one line. Nothing merged.

[Morning Report](../evidence/night01-Morning-Handover.pdf) · [Raw trace](../evidence/night01/trace.jsonl) · [Manifest](../evidence/night01/MANIFEST.json)

Review this [candidate](../evidence/night01/candidate.js#L3) before [`fixtures/forward.js:3`](../fixtures/forward.js#L3). Keep the original for regression.

```js
if (res.destroyed || res.closed || res.writableEnded) return;
```

Run `npm run judge` after `npm ci --ignore-scripts` for the key-free offline replay.

**The bug.** httpxy 0.5.6 ([issue #199](https://github.com/unjs/httpxy/issues/199)): a client that gives up before
the proxy forwards its request can leave a socket busy until the upstream idle timeout. The [stock-timeout comparison](keep-alive.md) shows how much that setting matters.

## What was measured (`night01`, 256 slots, about 6 h 36 m)

| Arm | Busy slots | Queue peak | Timed out at the 450 ms deadline |
|---|---:|---:|---:|
| Control, nobody cancels | 0 | 0 | 0 |
| Original code | 256 of 256 | 35 | 35 |
| With the agent's one-line guard | 0 | 0 | 0 |

Queue peak 35 and 35 timed out are separate counts, never added. The 130 minutes with zero
errors before the final 2 minutes of the original arm is design-set, not a natural failure
time: one cancellation per 30 s cycle into 256 slots fills the pool by construction.
The split: 4 h 24 m of deterministic measuring (control and original arms, 2 h 12 m each),
then 27 s of Detective and Fixer (two Tirion turns), then the 2 h 12 m guarded arm.

Raw data and hashes: [evidence/night01](../evidence/night01/) · [report PDF](../evidence/night01-Morning-Report.pdf)

A second night ([night02](../evidence/night02/)) was killed by hand during its control arm,
restarted by hand, and reached the same result: 256 busy before, 0 after, with a guard of the
same three checks in another order. That hand kill is separate from the mid-Fixer kill, which
is a recovery drill.

## Why believe the fix

- The Fixer (Tirion) may only write a guard in a small grammar. Its text never runs.
- The Verifier runs test cases whose code the Fixer never sees. The Fixer's prompt does describe some of them in words, such as
  a slow client or a response already finished by middleware. Attacked with all 1,582 possible guards, 330 pass what the Fixer is
  told and 264 of those are then rejected on httpxy ([data](../evidence/redteam.json)). That attack also found a hole
  in our own checks, now closed. `night01` ran before it was closed; the guard chosen then still passes.
- Nothing merges without a person.

## Live, separately

- A SonarQube finding became an agent-written pull request that passed the gate ([PR 23](https://github.com/YashasviThakur/slow-burn/pull/23)).
- A queue in a separate run, killed mid-run, restarted by itself and finished both targets; the h3 repair opened
  [PR 25](https://github.com/YashasviThakur/slow-burn/pull/25), which passed the gate; a person merged it later.

## Newest live proofs

| Newest proof | What ran | Result | Limit |
| --- | --- | --- | --- |
| [night04](../evidence/night04/) | 256-slot soak; the coordinator was killed during a live Fixer call | Resumed without sending that call again. A second call proposed the guard, it passed verification, and the guarded arm held 0 busy and 0 timed out | The first reply was lost. Same lab keep-alive setting |
| [Second Sonar loop](../evidence/runner-import/) | Sonar reported an unused import; Tirion, tools disabled, proposed deleting it; Omega promoted it | The issue closed as fixed. The gate passed before and after | A lint finding, not the leak. The gate did not change state |
| [Second target](../evidence/dictionary-crew/) | `fast-deep-equal` 3.1.3 threw on two equal null-prototype dictionaries; the same crew with two tools-disabled Tirion calls | 5 exceptions before; 13 of 13 cases pass after, in a scratch copy | Listed cases only. No upstream PR, installed package unchanged |

## Limits

- The h3 bug is our own reproduction on a small fixture, not a reported upstream bug. It uses a short measurement.
- The fix space is deliberately narrow: one guard line.
- The second target (`fast-deep-equal`) covers its listed cases in a scratch copy. Nothing was sent upstream, and it does not show the crew works on bugs in general.
- night04's first Fixer reply was lost when the process was killed; the guard came from the second call.
- A shutdown requires an operator to restart the command. The [recovery report](recovery-report.md) shows the interrupted segments and fresh pools.
- The SonarQube loop needs a token to read findings unattended, and edits JavaScript only.
- The SB001 live loop ran separately from night01: the leak finding was imported into a separate SonarQube Cloud CI project and read back as one open SB001 on line 3 of the frozen fixture; Tirion, tools disabled, proposed adding `res.closed`, Omega verified the candidate, and both the automatic gate on main and the separate import gate passed at `bbfe3af3`. The frozen fixture stays unchanged and SB001 stays open. The prompt disclosed the guard the example already had, so this is live-loop proof, not blind discovery ([evidence](../evidence/sb001-bbfe3af3/), [how the projects differ](sonar-import.md)). The gate judges committed code; it is not itself leak evidence.

Built with Tirion, Claude Code, Codex and Muse; agents run on Omega 1.5.0; gated by SonarQube Cloud.
