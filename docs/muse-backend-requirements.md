# Morning Report — backend data the frontend still needs

The redesigned report (`proof/report.js`) renders everything the current
evidence contains and shows an explicit "Not recorded" state for the rest.
Nothing below is estimated or invented in the UI. Each item names the file
and field that would let the report show it for real.

## Missing in the committed proof03 evidence

> Historical snapshot of the committed proof03 evidence. The row below describing the SonarQube CI import as never run describes that bundle; the import has since run in a separate CI project, with current scope in [sonar-import.md](sonar-import.md).

| Gap in the report | What to record | Where |
|---|---|---|
| No SonarQube verdict for the draft (report says so plainly) | Gate status, conclusion, check URL, head SHA the verdict binds to, checked-at time | `pull.json` → `gate: {status, conclusion, url, sha, at}` (the renderer already handles this shape via `gateLine`) |
| SonarQube CI import never run; SB001 exists only as a local file | Analysis ID, imported issue count, gate metric moved, second-run idempotency check | new `sonar-ci.json`; until then the report states the import is inert/separate per `docs/sonar-import.md` |
| No independent Verifier receipt (regression pass is the Fixer's own) | Omega verifier receipt with promotions | `verifier.omega.json` (renderer already reads it) |
| No fixer-supplied regression case in this run | The `{req, res, forward}` case that was checked | `fixer.json` → `case` (renderer already displays it when present) |
| Model usage shows estimated USD only | Input/output token counts and effective model name per turn | `*.usage.json` → `{micros, inputTokens, outputTokens, model}` — the report will never derive dollars from tokens or vice versa |
| No doubled-pool arm (rejected-workaround section is arithmetic, labelled as such) | A measured fourth arm with the same cancellation schedule at 2× slots | `double.json` + samples JSONL, same schema as `before` |
| Latency percentiles pool all cycles; failures sit at the 450 ms deadline | Per-request outcome flag (served vs deadline) alongside each latency, or separate latency arrays for served/failed | sample rows → `latency` entries as `{ms, ok}` or `latencyOk`/`latencyFailed` |
| Forecast is in trigger cycles, not wall-clock production time | A measured/assumed production cancellation rate with its source, if a production forecast is ever wanted | `meta.json` → `policy.productionTriggerRate` + provenance; without it the report refuses a production time-to-failure |
| Timeline has stage start/complete only | Per-stage duration and outcome are derivable, but heartbeat gaps / host sleep events are not in `trace.jsonl` | `trace.jsonl` events for `sleep`/`wake`/`gap`, or a `host-events.jsonl` |
| Evidence links are probed from a known filename list (the `db` API cannot list a directory) | A directory listing, or a manifest | `db.list()` in the store API, or `manifest.json` written at handoff |
| Approval stamp shows status only | Who approved, when, and any reviewer note | `approval.json` → `{by, at, note}` |
| Code comparison is reconstructed from the guard + flagged line | The exact candidate file content (already staged as `candidate.js` in live runs, absent from committed evidence) | commit `candidate.js` with the evidence, or `fixer.json` → `candidateSource` |

## Already handled gracefully (no backend change needed)

- Missing arms, missing trace/omega-trace/crash-drill, missing usage files,
  a reservation without recorded usage (cost shows "unavailable", never $0),
  and runs with no measured samples all render explicit missing-data states
  instead of crashing or fabricating numbers.
- Accelerated (`mini`) vs overnight (`night`) profile is labelled from
  `meta.profile`; an accelerated replay is never presented as an overnight run.

## Screenshot status

Desktop (1440 px) and mobile (390 px) screenshots could not be captured in
the build environment: no system Chromium/Playwright is installed, the
bundled Chromium payload refuses direct headless use, and downloading a
headless shell required an approval that timed out. `docs/screenshots/`
therefore contains only a README explaining this. The layout uses a single
breakpoint stack (≤900 px) plus a small-screen pass (≤560 px); visual QA on
a real browser is still recommended before submission.
