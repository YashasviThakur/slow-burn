# Night Shift delivery notes

## night01 — all 256 slots filled

Deterministic measurement took 4 h 24 m across the control and original arms. Tirion’s Detective and Fixer took 27 s in two turns. The guarded arm then ran for 2 h 12 m.

The original pool reached 256/256 busy sockets. The queue peaked at 35. Separately, 35 normal requests timed out at the 450 ms client deadline. These counts must never be added. The first 130 minutes without errors were set by the experiment design. Direct probes stayed healthy. The control and guarded arms had zero busy sockets at sampling, zero queued and zero timed out.

Built with Tirion, Claude Code, Codex and Muse; agents run on Omega 1.5.0; gated by SonarQube Cloud.

At `d6a2964`, the disclosed 79-commit count assigns Tirion 4, Claude Code at least 51, Codex 16 including the initial build, Muse 3 and unmarked 5. The separate recount of 80 commits by subject line gives Claude Code 47, Tirion 4, Codex 19, Muse 3, mixed Tirion/video 1 and unattributed 6. The subject filter includes merge ccc673d. Git counts 79 non-merge commits. Recount at `8cc73c1`: 138 commits on main, 44 of them merges, 94 non-merge. By the record: Tirion 5, Claude Code at least 51 (plus 3 later commits made in Claude Code sessions that the git record does not show), Codex 18, Muse 3, mixed Tirion and Codex 1, unattributed 13. The parts sum to 94.
See [authorship evidence](docs/authorship-evidence.md) for the counting methods.

## Evidence to show

- Lead with [night01](evidence/night01/) and its [Morning Report](evidence/night01-Morning-Report.pdf). The crew stopped at human review.
- Show the [accelerated six-slot run](evidence/Morning-Report.pdf) separately. [PR #1](https://github.com/YashasviThakur/slow-burn/pull/1) changed the local example only.
- Label the [mid-Fixer crash drill](evidence/crash-drill.jsonl) as a separate exercise. Offline replays and mocks cannot establish live behavior.
- The four-slot guarded endurance run `shift01` covered 36 windows and 4,320 probes. Check it with `npm run verify:shift`. It measures endurance only.

## Owner decisions

Review visibility and assets before publication. Confirm sponsor feedback and submit the entry.

## Known traps

- SonarQube Cloud main gate can fail on duplication when large generated HTML is committed (it did with the
  night report; stored as `morning.html.txt`). Automatic analysis ignored `sonar.cpd.exclusions` in
  `sonar-project.properties`. Check main's gate after every merge.
- Windows CI runners are timing-flaky under load (crash drills, mini proof reporting `inconclusive`). Re-run
  the failed job; do not weaken the tests.
- The exporter omits Omega's `crew/promotion/decisions.jsonl` (local temp path, hash-chained) and records its hash.

## Sonar import decision

The bound project already uses automatic analysis. The import has run in a separate SonarQube Cloud CI project: the leak finding was read back as one open SB001 on line 3 of the frozen fixture, Tirion (tools disabled) proposed adding `res.closed`, Omega verified the candidate, and both the automatic gate on main and the separate import gate passed at `bbfe3af3` (evidence/sb001-bbfe3af3/). The frozen fixture stays unchanged and SB001 stays open. The prompt disclosed the guard the example already had, so this is live-loop proof, not blind discovery. Imported findings do not feed the main gate. Do not switch off the working main gate. For any further controlled CI comparison use a separate authorized project and the same profile on both sides. Save analysis IDs, imported rule count, affected gate metric and verdict each time. Check the issue count remains stable after reimport. Merely seeing a finding in the UI is insufficient.

The deterministic reports use one primary rule and location. In CI the scanner properties are sonar.eslint.reportPaths=runs/<id>/sonar-eslint.json and sonar.externalIssuesReportPaths=runs/<id>/sonar-external.json. The latter uses SB001 on the frozen baseline integration and is empty when the control or growth proof fails. A rerun replaces the export. No API issues are posted. Do not claim server-side deduplication until checked.

## Operational boundaries

The caller must use distinct run names. A stalled heartbeat beyond two cycle lengths during active load warrants investigation. Stop on low disk, clock gap, failed upstream or lost worker. A fresh target starts a new segment; never reconstruct live sockets from saved numbers. Read raw cycle records for generator and target resource counts. Terminal states and budgets survive restart. No credential belongs in evidence. A browser account or model subscription is not evidence of a scanner token.
