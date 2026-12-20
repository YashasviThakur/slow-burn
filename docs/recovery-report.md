# Morning Report · recovery across two seeds

**Decision for the reviewer** — inspect the response guard in the local forwarding example. Keep the frozen fixture for regression. No upstream change or merge was made by either crew.

[The primary experiment](../evidence/night01/) remains `night01`. Deterministic measurement took 4 h 24 m, the two Tirion turns took 27 s, then the guarded arm ran for 2 h 12 m. The design set the first 130 minutes without errors. The original filled 256 sockets with a queue peak of 35. Separately, 35 requests timed out at 450 ms.

## What survived the restart

Two additional live runs shared one Windows host. They used the same protocol with seeds 172027 and 172029 in separate worktrees. Each started from `ae85941` with only the seed changed in `proof/plan.json`. The local revisions were `6bb6757` and `287c687`. The three-hour upstream idle timeout is a lab condition. With stock keep-alive, [accelerated preflight](keep-alive.md) peaked at 19 of 256 slots on both tested seeds.

In [seed 172027](../evidence/recovery/172027/trace.jsonl), the supervisor killed the coordinator immediately after the Fixer staged the candidate. The provider had already returned. The checkpoint includes the saved answer, so this tests reuse after staging. An in-flight provider request would be a different failure.

| Trace event | Seed 172027 | Seed 172029 |
|---|---:|---:|
| Control starts | 1 | 1 |
| Original starts | 1 | 1 |
| Detective model reservations | 1 | 1 |
| Fixer starts | 2 | 1 |
| Fixer model reservations | 1 | 1 |
| Guarded starts | 2 | 2 |

The [four checkpoint hashes](../evidence/recovery/fixer-checkpoint.csv) were captured between termination and restart. Compare them with the entries for `control.json`, `before.json`, `try1.turn.json` and `candidate.js` in the final manifest. One reservation, the matching saved turn and a single validation support reuse. The [second trace](../evidence/recovery/172029/trace.jsonl) records a single Fixer start.

## Why the guarded measurements restarted

AC power disconnected during the first guarded measurements. Windows later shut down. The first segments retained 89 and 88 raw rows respectively. The open segment records still showed zero rows because the run had not finalized them. The JSONL files preserve the observations.

After AC returned, an operator restarted both commands. Omega resumed the guarded stage using fresh pools. Each interrupted file stays separate. No rows were joined across the gap. Hourly decisions use protocol cycle counts and a deterministic policy. The fifth-hour decision appears in both the interrupted and replacement guarded segments. These runs demonstrate recovery and cannot support a claim of six consecutive unattended hours.

## Completed measurements

Both exports reached human review. The following counts use only the three completed arms of 264 observations each. Each row shows peak busy sockets, peak queue and total timeouts at 450 ms, in that order.

| Seed | Control | Original | Guarded | Longest gap between completed arms |
|---|---|---|---|---|
| [172027](../evidence/recovery/172027/handoff.json) | 0 / 0 / 0 | 256 / 35 / 35 | 0 / 0 / 0 | 49,676.08 s |
| [172029](../evidence/recovery/172029/handoff.json) | 0 / 0 / 0 | 256 / 35 / 35 | 0 / 0 / 0 | 49,638.85 s |

Both traces record the sixth hourly review at guarded cycle 192 and the final stop at cycle 264. Each records one handoff. The two Fixer turns across the two seeds proposed the same three checks as night01 in a different order. The live runner saved model names, usage and turn content without session IDs. The evidence for reuse is the local trace and checkpoint, with no independent provider audit.

## Verify the exports

Download the complete [172027 archive](../evidence/recovery/172027.zip) and [172029 archive](../evidence/recovery/172029.zip). Each archive contains its own manifest and 60 files, including the interrupted measurements and generated report. The adjacent folders expose JSON and JSONL for browsing. Use the archives for verification because the browser copies omit other file types and nested files.

Extract each archive directly into its own folder under `evidence`, so the first manifest is `evidence/night03-172027/MANIFEST.json`. From the repository root after installing dependencies, run

```sh
npm run verify:shift -- --night03 night03-172027
npm run verify:shift -- --night03 night03-172029
```

Both commands passed on the extracted archives. The default verifier covers the separate four-slot shift. [SHA-256 sums](../evidence/recovery/SHA256SUMS) cover the archives, checkpoint receipt and browsing copies. Paths in that list are relative to `evidence/recovery`.
