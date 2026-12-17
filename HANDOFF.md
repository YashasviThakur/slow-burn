# Night Shift delivery notes

## Evidence to show

Open [the PDF](evidence/Morning-Report.pdf). This is the actual accelerated proof03 live run on 8ac7020. Its [Tirion draft](https://github.com/YashasviThakur/slow-burn/pull/1) changes one line in the private example, never the upstream library. The source and evidence stay in this repository. The [crash trace](evidence/crash-drill.jsonl) is a separate run. The original endurance shift is a third dataset. Never join them into one trace.

| Video time | Shot |
|---|---|
| 0–20 s | Open with the direct probe succeeding and a normal proxy request timing out. Use the actual pool limit from this run. |
| 20–50 s | Compare flat control to the rising original. At capacity the queue grows to 35 in the mini. Explain the extended upstream idle lifetime and 450 ms deadline. |
| 50–85 s | Show Scout, actual Tirion work and the restricted evidence packet. The issue reporter gets credit. |
| 85–115 s | Show the one-line private draft, the same test red and green, and a zero-residual guarded replay. |
| 115–135 s | Show the real mid-Fixer kill, resume and single reservation. Label the drill separately. |
| 135–170 s | Show the actual overnight log, verified main SHA, passing Sonar gate and the review decision. Only use overnight numbers once measured. |

## Work schedule (IST, December 2026)

- Dec 17: scripted Tirion, original replay, v2 accelerated vertical slice and interrupted Fixer drill completed. Keep shift01 intact. No new long run during it.
- Dec 18, 18:00: reproduction pivot already cleared. Verify the 256-slot profile separately. If idle expiry prevents saturation, publish that limitation, do not tune thresholds after observation.
- Dec 19, 12:00: if the import experiment has no verified gate change, use the already working Scout + GitHub check path. No unsupported claims.
- Dec 19, 21:00: proposed primary v2 run. Dec 21, 21:00: reserve one backup only if necessary. Do not overlap runs. Stay on AC, lid open. Store measurements and export the report after each. A night run copies itself into evidence/<id>/ when it ends; review that folder and commit it, or run npm run export -- <id> for any other run.
- Dec 22, 15:00: dry-run from a fresh checkout, time the replay, check all evidence and public access after user approval. Record final demo by 20:00. Dec 23, 20:00: submit with buffer before 23:59, including the required feedback form.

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

The bound project already uses automatic analysis. Neither a scanner token nor an authorized isolated CI project is present. Do not switch off the working main gate. For a controlled CI test use a separate authorized project and the same profile on both comparisons. Run a clean analysis, then on a new-code branch analyze the same source plus the Scout report, then remove the report and analyze again. Save analysis IDs, imported rule count, affected gate metric and verdict each time. Check the issue count remains stable after reimport. Merely seeing a finding in the UI is insufficient.

The deterministic reports use one primary rule and location. In CI the scanner properties are sonar.eslint.reportPaths=runs/<id>/eslint.json and sonar.externalIssuesReportPaths=runs/<id>/sonar-external.json. The latter uses SB001 on the frozen baseline integration and is empty when the control or growth proof fails. A rerun replaces the export. No API issues are posted. Do not claim server-side deduplication until checked.

## Operational boundaries

The caller must use distinct run names. A stalled heartbeat beyond two cycle lengths during active load warrants investigation. Stop on low disk, clock gap, failed upstream or lost worker. A fresh target starts a new segment; never reconstruct live sockets from saved numbers. Read raw cycle records for generator and target resource counts. Terminal states and budgets survive restart. No credential belongs in evidence. A browser account or model subscription is not evidence of a scanner token.
