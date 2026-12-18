# night02: a second night, with a deliberate kill

Run on 18 Dec 2026 from commit `8185d2b` with `node proof/queue.js night02 --live --night`, two targets in a queue.
It predates the red team, so both verifiers used the smaller set of hidden cases.

| Target | Result | Evidence |
|---|---|---|
| h3 1.15.11 (our own reproduction, short measurement) | human review, 20 retained before, 0 after | [night02-h3](../night02-h3/) |
| httpxy 0.5.6 (full night, 256 slots) | human review, 256 busy and 35 queued before, 0 and 0 after | [night02-httpxy](../night02-httpxy/) |

The guard chosen for httpxy was `if (res.destroyed || res.writableEnded || res.closed) return;`.

**The kill.** The whole process tree was killed on purpose at 13:35:53 IST, 30 of 264 control batches in, and the same
command was started again 6 seconds later. The half control run is kept (`control-1797580242430.jsonl`, 30 rows); the
control arm was measured again from the start (`control-1797581167697.jsonl`, 264 rows). The kill and restart were done
by hand; this run did not use the supervisor.

Nothing was merged into httpxy or h3.
