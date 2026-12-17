# Night Shift delivery notes

## Evidence to show

Open [the PDF](evidence/Morning-Report.pdf). This is the actual accelerated proof03 live run on 8ac7020. Its [Tirion draft](https://github.com/YashasviThakur/slow-burn/pull/1) changes one line in the local example, never the upstream library. The source and evidence stay in this repository. The [crash trace](evidence/crash-drill.jsonl) is a separate run. The original endurance shift is a third dataset. Never join them into one trace.

| Video time | Shot |
|---|---|
| 0–20 s | Open with the direct probe succeeding and a normal proxy request timing out. Use the actual pool limit from this run. |
| 20–50 s | Compare flat control to the rising original. At capacity the queue grows to 35 in the mini. Explain the extended upstream idle lifetime and 450 ms deadline. |
| 50–85 s | Show Scout, actual Tirion work and the restricted evidence packet. The issue reporter gets credit. |
| 85–115 s | Show the one-line draft, the same test red and green, and a zero-residual guarded replay. |
| 115–135 s | Show the real mid-Fixer kill, resume and single reservation. Label the drill separately. |
| 135–170 s | Show the actual overnight log, verified main SHA, passing Sonar gate and the review decision. Only use overnight numbers once measured. |

## Remaining work

- Run the logged six-hour unattended night shift (`npm run preflight` first, then
  `npm run proof -- <id> --live --night` on AC power, lid open). Do not overlap runs.
  A night run copies itself into `evidence/<id>/` when it ends and refuses to
  overwrite an existing folder; review it before committing, or export manually
  with `npm run export -- <id>` (`--replace` only to overwrite deliberately).
- Keep one backup night in reserve if the first run fails, and leave the final
  day for the demo recording, a fresh-checkout dry run and submission with buffer.
- Tirion must be in a usual install location or on PATH, or set
  `SLOW_BURN_TIRION` to its absolute path. There is no machine-specific fallback.
- If the Sonar import experiment has no verified gate change, use the already
  working Scout + GitHub check path. No unsupported claims.

## Nominal live sequence

| Time from start | Work |
|---|---|
| 0–1 h | Source, pin and limit checks. Warm-up, control traffic and direct health probes. |
| 1–2 h | Finish most control cycles with matched scheduling. |
| 2–3 h | At about 2 h 12 min retire the control process. Begin cancellations in a new pool. |
| 3–4 h | Original arm continues. Watch busy slots and retained work. |
| 4–5 h | Around 4 h 22 min check the predicted cap, then tail pressure. Run Detective, Fixer, same regression and begin guarded replay. |
| 5–6 h | Guarded traffic under identical conditions. |
| 6–6 h 36 min plus overhead | Finish guarded cycles, tail probes, review receipt, draft if enabled and evidence export. |

This is three serial arms of 264 nominal 30-second cycles. The 2 h 10 min prediction is relative to the original arm. Reject any incomplete arm or control failure. A six-hour duration alone does not establish qualification.

## Sonar import decision

The bound project already uses automatic analysis. The import workflow is prepared but has never run: neither a scanner token nor an authorized isolated CI project is present, and it does not feed the main gate. Do not switch off the working main gate. For a controlled CI test use a separate authorized project and the same profile on both comparisons. Run a clean analysis, then on a new-code branch analyze the same source plus the Scout report, then remove the report and analyze again. Save analysis IDs, imported rule count, affected gate metric and verdict each time. Check the issue count remains stable after reimport. Merely seeing a finding in the UI is insufficient.

The deterministic reports use one primary rule and location. In CI the scanner properties are sonar.eslint.reportPaths=runs/<id>/sonar-eslint.json and sonar.externalIssuesReportPaths=runs/<id>/sonar-external.json. The latter uses SB001 on the frozen baseline integration and is empty when the control or growth proof fails. A rerun replaces the export. No API issues are posted. Do not claim server-side deduplication until checked.

## Operational boundaries

The caller must use distinct run names. A stalled heartbeat beyond two cycle lengths during active load warrants investigation. Stop on low disk, clock gap, failed upstream or lost worker. A fresh target starts a new segment; never reconstruct live sockets from saved numbers. Read raw cycle records for generator and target resource counts. Terminal states and budgets survive restart. No credential belongs in evidence. A browser account or model subscription is not evidence of a scanner token.
