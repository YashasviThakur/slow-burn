# Run data contract (additions on claude/technical-excellence)

Everything that existed before keeps its name and meaning, so existing reports still read.
The fields and files below are new and optional: a report must treat any of them as possibly
absent (older runs) and must not fail when it meets an unknown status string.

All files live in `runs/<id>/` (git-ignored); a night run is copied to `evidence/<id>/`.

## New statuses and states

| Where | Value | Meaning |
|---|---|---|
| `approval.json` `status` | `found, not fixed` | The leak was measured but no candidate passed verification, or the Detective or Fixer abstained. Existing values `human review` and `inconclusive` are unchanged. |
| `fixer.json` `mode` | `not attempted`, `abstained`, `found, not fixed` | Detective abstained; Fixer abstained; no verified candidate within the attempt limit. Existing `recorded policy` and `Tirion` are unchanged. |
| `pull.json` `state` | `already guarded` | The draft target already has a guard that passes the regression. Adds `existing` (that guard) and `candidateGuard`. |

## Changed or extended files

- **`packet.json`** (schema 3): the `difference` hint is removed. Measured facts only.
- **`detective.json`** (schema 3): `hypothesis`, `decision` (`repair` or `abstain`), `confidence`,
  `origin` (`deterministic`, `Tirion` or `local fallback`), `facts`, `consistent`
  (whether a model ranking agreed with the measurements), `model` (when Tirion ran).
- **`fixer.json`** on success: the existing fields plus `attempt`, `verified: true`,
  `verification` (the `verify-N.json` name), `attempts` (one entry per try: `attempt`, `mode`,
  `source`, `reason`, `verified`), `history` (what the Fixer was told after each rejection),
  `line`, `rationale`, `evidence`, `confidence`.
- **`approval.json`** (schema 3): adds `reason`, `line`, `inputs` (SHA-256 of every evidence file
  the decision rests on) and `digest` (SHA-256 of the receipt body).
- **`meta.json`**: adds `machine` (`cpus`, `cpu`, `memoryGb`).
- **`control.json`, `before.json`, `after.json`**: add `breaks`, up to five cycles that kept the
  arm from being flat (`i`, `warmup`, `errors`, `busy`, `queued`, `peak`, `failures`). It is
  diagnostic only and sits beside `decision`, which is unchanged so recorded evidence still
  recomputes exactly.
- **Segment rows (`<arm>-<segment>.jsonl`)**: add `failures` (count of each non-ok probe status,
  such as `timeout`) and, from the target, `waited` (cancel triggers whose disconnect arrived
  after the 35 ms middleware step, so the step ran on until it landed) and `missed` (cancel
  triggers whose disconnect never arrived within 2 s; any miss abandons the segment).

## New files

| File | Content |
|---|---|
| `proposal-N.json` | The Fixer's Nth proposal, or its abstention, or why it was unusable. Written once; reused on resume. |
| `staged.json`, `candidate-N.js`, `candidate.js` | The candidate under verification. |
| `verify-N.json` | The Verifier's verdict for attempt N: `passed`, `reason`, `checks`, `lifecycle` (`passed`, `total`, `visibleFailed`, `heldoutFailed`, per-scenario `results`), `promotions`, `receipts`. Held-out results appear here only, never in the Fixer's files. |
| `segments.json` | Every measurement segment: `phase`, `segment`, `file`, `status` (`open`, `complete`, `interrupted`, `abandoned`), `rows`, `at`, `reason`. |
| `crew.json` (schema 3) | Omega society `roster`, ledger `events`, and `handoffs` (member, work item, artifact id). |
| `<label>.omega.json` | One per agent turn: assignment, artifact and completion ids. |
| `<label>.rejected.json` | Why a model call's output was refused (the reason only, never the raw output). |
| `owner.json` | The run lock (`pid`, `at`); absent when no process holds the run. |
| `sonar-eslint.json` | Scout's ESLint report as imported: no `node_modules`, deduplicated against SB001. |
| `*.corrupt-<ms>` | A file a crash left unreadable, moved aside, never deleted. |

## Evaluation output

`evidence/eval/results.json` (schema 1): `metrics` per provider, each rate as `{k, n}`;
`overfit` (`grammarSize`, `shortlisted`, `passVisible`, `passVisibleFailHeldout`, `passAll`,
`guards`); `results` per case and provider. `evidence/eval/README.md` explains them.
