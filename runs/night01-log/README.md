# night01 run log

The log of the overnight run on December 17-18, 2026. All times are UTC.

- `trace.jsonl`: every stage of the crew, with start and end times.
- `omega-trace.jsonl`: the Omega workflow events for the same run.
- `control-*.jsonl`, `before-*.jsonl`, `after-*.jsonl`: one row per 30-second cycle for each arm.
- `segments.json`: when each arm ended, and the first launch that was interrupted before any cycle finished.

These are exact copies from [`evidence/night01/`](../../evidence/night01/), which has the rest of the run and a
SHA-256 for every file in `MANIFEST.json`.
