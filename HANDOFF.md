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
| 135–170 s | Show the actual overnight log, verified main SHA, passing Sonar gate and the review decision. Overnight numbers are in `evidence/night01/`. |

## Current state (18 Dec 2026)

- `night01` (256 slots, pinned `4dc6715`) **completed**: control 0 busy / 0 failed; original 256 of 256 busy,
  queue 35, 35 failed, upstream healthy; repaired 0 / 0 / 0. Evidence in [`evidence/night01/`](evidence/night01/),
  report [PDF](evidence/night01-Morning-Report.pdf). Ends at human review.
- `shift01` (four-slot guarded endurance): 36 windows, 4,320 probes, `npm run verify:shift`.
- Do not start another long run unless the owner asks.

## Remaining work (owner decisions)

- Approve publishing the repository; scan history and assets for secrets first.
- Record the demo video (3 minutes at most; ask the owner for a style first). Script: [final audit](docs/final-audit.md).
- Feedback form and submission; target 23 Dec 20:00 IST (deadline 23:59).

## Known traps

- SonarQube Cloud main gate can fail on duplication when large generated HTML is committed (it did with the
  night report; stored as `morning.html.txt`). Automatic analysis ignored `sonar.cpd.exclusions` in
  `sonar-project.properties`. Check main's gate after every merge.
- Windows CI runners are timing-flaky under load (crash drills, mini proof reporting `inconclusive`). Re-run
  the failed job; do not weaken the tests.
- The exporter omits Omega's `crew/promotion/decisions.jsonl` (local temp path, hash-chained) and records its hash.

## Sonar import decision

The bound project already uses automatic analysis. The import workflow is prepared but has never run: neither a scanner token nor an authorized isolated CI project is present, and it does not feed the main gate. Do not switch off the working main gate. For a controlled CI test use a separate authorized project and the same profile on both comparisons. Run a clean analysis, then on a new-code branch analyze the same source plus the Scout report, then remove the report and analyze again. Save analysis IDs, imported rule count, affected gate metric and verdict each time. Check the issue count remains stable after reimport. Merely seeing a finding in the UI is insufficient.

The deterministic reports use one primary rule and location. In CI the scanner properties are sonar.eslint.reportPaths=runs/<id>/sonar-eslint.json and sonar.externalIssuesReportPaths=runs/<id>/sonar-external.json. The latter uses SB001 on the frozen baseline integration and is empty when the control or growth proof fails. A rerun replaces the export. No API issues are posted. Do not claim server-side deduplication until checked.

## Operational boundaries

The caller must use distinct run names. A stalled heartbeat beyond two cycle lengths during active load warrants investigation. Stop on low disk, clock gap, failed upstream or lost worker. A fresh target starts a new segment; never reconstruct live sockets from saved numbers. Read raw cycle records for generator and target resource counts. Terminal states and budgets survive restart. No credential belongs in evidence. A browser account or model subscription is not evidence of a scanner token.
