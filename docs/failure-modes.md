# Failure modes tested

Each row is an automated test that injects the failure and checks the outcome. Run them all with
`npm test`. "Drill" is the process-level test in `test/crash.test.js`: one offline proof run killed
with SIGKILL at four points, with corrupted state between kills, and a duplicate launch.

| Failure | Where | Outcome proved |
|---|---|---|
| Kill during the control measurement | Drill | Control completes once; the killed segment is listed `interrupted`; only the complete segment is analysed. |
| Kill during the original-arm measurement (v1 lab) | `test/recovery.test.js` | Baseline kept, not repeated. |
| Kill right after a candidate is staged | Drill | The proposal is reused byte for byte; no second proposal; the same candidate is re-staged. |
| Kill during verification | Drill | The Fixer stage is not marked complete; on resume the same candidate is verified once and passes. |
| Kill during the after measurement | Drill | `after` completes once; the killed segment is `interrupted`. |
| Torn checkpoint and journal | Drill | Both moved aside; the workflow restarts from stage files without redoing finished stages. |
| Torn stage file | Drill, `test/failure.test.js` | Moved aside and kept; that stage reruns and the rerun is visible in the trace. |
| Duplicate process launch | Drill, `test/failure.test.js` | Refused with "Already running" while the owner lives; a dead owner's lock is taken over once. |
| Approval after recovery | Drill | Exactly one approval; every input hash matches the file on disk; `merge` is false. |
| Model provider unavailable or network down | `test/failure.test.js` | The call is charged once, its reason recorded, and never relaunched on resume. |
| Model call hangs | `test/failure.test.js` | The supervisor's signal stops it; it is charged and not relaunched. |
| Completed model call before a crash | `test/failure.test.js` | Reused from disk; the provider is called once. |
| Model output fails the checker | `test/failure.test.js`, `test/live-loop.test.js` | Rejected with a reason; the Fixer is told why; the next attempt runs. |
| Model call cap and run budget | `test/failure.test.js`, `test/budget.test.js` | Refused before anything is launched or reserved. |
| Agent over its Omega budget | `test/crew.test.js` | The member is killed. |
| Disk reserve reached | `test/failure.test.js` | The segment is `abandoned` with the reason; earlier open segments become `interrupted`. |
| Target process dies mid-measurement | `test/failure.test.js` | The segment is `abandoned` with its real row count instead of hanging. |
| Slow client disconnect on a loaded machine | `proof/target.js`, `test/proof.test.js` | The middleware step waits (up to 2 s) for the cancelled client to leave, so a cancel cycle never turns into an ordinary dispatch; a disconnect that never lands abandons the segment. Checked locally with an 80 ms delayed disconnect: before still leaks 1 slot per trigger, after stays flat. |
| Upstream failure | `proof/measure.js` direct probe, `eval` outage fixture | A failed direct probe abandons the segment; an outage makes the Detective abstain. |
| SonarQube slow, failing or missing | `test/draft.test.js` | Pending after the wait; failed, neutral, stale, other-SHA and spoofed checks never approve; transient API errors retried. |
| Marking a draft ready fails after a pass | `test/draft.test.js` | The receipt records the pass and the failure honestly. |
| Interrupted draft PR creation | `proof/draft.js` (reviewed, not drilled) | The branch name comes from the candidate hash; an existing ref and PR for it are reused after checking head, base and the one-line diff, so a rerun does not open a second PR. Not drilled end to end because `example/forward.js` is already guarded. |

Not tested: real power loss (the drills use SIGKILL, which does not lose page cache; files are
written with `flush` and renamed atomically), and a live SonarQube or Tirion outage.
