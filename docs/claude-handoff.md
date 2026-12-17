# Handoff: claude/technical-excellence

Shared notes for whoever works on Slow Burn next (Muse for README, presentation and report
rendering; the owner for anything needing a credential). Obsidian was not reachable from this
session, so this file is the shared note.

## What this branch changed

- Detective, Fixer and Verifier each own a decision, with Omega society assignments, budgets,
  scoped files, handoff records and receipts. See `docs/technical-audit.md` for the full list.
- The Fixer gets no hint and never sees held-out scenarios; up to three verified attempts.
- `npm run eval`: 13 synthetic fixtures with honest k/n (`evidence/eval/README.md`).
- Failure injection and a four-kill crash drill (`docs/failure-modes.md`).
- SonarQube: gate pinned to SonarQube Cloud's own app and project; deterministic, deduplicated
  exports; a four-arm gate experiment ready to run (`docs/sonar-import.md`).
- CI on Linux and Windows (`.github/workflows/test.yml`); `npm run health`; night runbook
  (`docs/night-runbook.md`); new run fields in `docs/claude-data-contract.md`.

## For Muse (not edited here)

- `proof/report.js` and `src/report.*` are unchanged. New statuses it may meet:
  `found, not fixed` (approval and fixer), `not attempted` and `abstained` (fixer),
  `already guarded` (pull). New optional fields are in the data contract.
- Story points the presentation can now back with tests: the Detective can refuse to repair;
  held-out scenarios reject 32 of 40 guards that pass every visible check; four SIGKILLs and torn
  state still give one approval.
- `docs/how-it-works.md` crew section predates the Detective's abstain decision, the held-out
  scenarios and the eval suite.

## For the owner

- Rehearse `npm run proof -- rehearsal-1 --live` before the night; Tirion's unhinted result is
  not known yet.
- SonarQube experiment: create a second SonarQube Cloud project with CI analysis, add secret
  `SONAR_TOKEN` and variables `SONAR_CI_PROJECT`, `SONAR_ORGANIZATION`, then run "Sonar gate
  experiment" from the Actions tab. Do not touch the main project's automatic analysis.

## Never

Push to main, merge without review, store a token in the repo or in evidence, run two long
jobs at once, or present a stand-in Tirion result as a live one.
