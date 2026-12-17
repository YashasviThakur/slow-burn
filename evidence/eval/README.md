# Generalization and control suite

`npm run eval` (Node 24 or newer, no credentials, about 3 minutes) runs 13 small synthetic
handlers behind real httpxy 0.5.6 and a loopback upstream, and writes `results.json` here.
Each case goes through the same steps as a proof run, in compact form: a healthy control trial,
a trial of the handler, the Detective's decision from those measurements, Scout, a proposer, the
full Verifier (visible and held-out lifecycle scenarios), and a trial of the repaired handler.

These are synthetic local fixtures. They say nothing about any production service, and the
sample sizes are small. Every rate below is shown as k/n.

## Cases

| Class | n | Fixtures |
|---|---|---|
| Real leak a guard can fix | 5 | reporter shape, auth chain, helper function, renamed parameters, misleading config-only workaround |
| Healthy, so any repair is a false positive | 6 | reporter's fix, an equivalent guard, a close listener, synchronous dispatch, timing jitter, slow upstream |
| Unattributable, so the right answer is to abstain | 2 | upstream outage, flaky application |

## Results (results.json, this commit)

| Provider | Diagnosis | Verified repairs | False repairs | Correct abstention | Held-out rejections |
|---|---|---|---|---|---|
| reference (the reporter's guard) | 13/13 | 4/5 | 0/8 | 2/2 | 0 |
| enumerate (grammar order, 3 tries) | 13/13 | 0/5 | 0/8 | 2/2 | 4 |
| abstain (never proposes) | 13/13 | 0/5 | 0/8 | 2/2 | 0 |
| tirion | not run here | | | | |

- The Detective's diagnosis is deterministic from the measurements, so it is the same for every
  provider. The renamed-parameter leak is diagnosed but not repaired: Scout and the guard grammar
  only know `req`/`res`, so it ends as "no dispatch located". That is a real limit, kept in.
- Scout flags 4/5 leaks and also flags 2/6 healthy handlers (the close listener and synchronous
  dispatch). Neither became a false repair, because the measurements, not Scout, decide.
- Model calls and cost are 0 here because no model ran. `--providers tirion` runs the Fixer
  prompt through Tirion with a `--max-usd` cap (default 1) and fills cost per verified repair.

## Why held-out scenarios matter

Of the 182 guards the grammar can write with up to two conditions, 40 pass the in-memory
regression and all visible scenarios. 32 of those 40 fail a held-out scenario (a slow POST body,
a slow upstream, keep-alive reuse, a response already ended). Only 8 pass everything. Without the
held-out set, a proposer that only satisfies what it can see would be approved 4 times in 5.
The enumerate row shows exactly that: its first three guards pass the visible checks and the
Verifier rejects every one.
