# Slow Burn — Muse handoff / progress record

> Historical handoff (17 Dec). The night run has since completed; current state is in [HANDOFF.md](../HANDOFF.md).

> **Purpose:** one place that records what each workstream did, what is
> verified, and what still blocks submission. Coordinator finalises this
> file; each workstream fills its own section and does not edit others'.
>
> **Fixed facts (do not drift):** WeMakeDevs Night Shift, submissions close
> **23 Dec 2026, 11:59 PM IST**. Repo `YashasviThakur/slow-burn`, main
> `c0b40c0f8e` at time of writing, **private** until the owner makes it
> public. Goals: Best Use of Both Tools + Best Morning Report. Rubric:
> Tirion+Sonar 25, Omega 25, Integration 20, Real-world 20, Demo 10.
> **The logged 6-hour unattended run has NOT happened yet** (planned
> 19 Dec, backup 21 Dec) — no document, demo or post may claim otherwise
> until its evidence folder exists and has been reviewed.

## Status at a glance

| Item | State | Owner | Evidence / link |
| --- | --- | --- | --- |
| Three-arm proof `proof03` (accelerated, live Tirion) | ✅ Done, recorded | — | `evidence/` (packet, fixer, trace, morning.html) |
| Offline mini proof in tests | ✅ Done | — | `test/proof.test.js` |
| Kill-and-resume drills | ✅ Done, recorded | — | `evidence/crash-drill.jsonl` |
| SonarQube exact-revision gate check + draft wait | ✅ Implemented | — | `proof/draft.js`, `docs/evidence-and-limits.md` |
| Sonar external-issue CI import (SB001 + Scout) | ⚠️ Prepared, **never run**, inert without secrets | Owner (secrets) | `docs/sonar-import.md` |
| Logged 6-hour unattended night run | ⏳ Planned 19 Dec (backup 21 Dec) | Owner | — |
| Repo public | ⏳ Not yet | Owner | — |
| Demo video recorded | ⏳ Script/storyboard ready | Owner | `docs/demo-package.md` |
| Workflow token-scoping fix applied | ⏳ File handed to owner; GitHub App lacks `workflow` permission | Owner | `.github/workflows/sonar-import.yml` |

## Workstream: competitive analysis

<!-- Fill in: date, what was compared, findings, decisions taken, links. -->

- Status: _placeholder_
- Findings: _placeholder_
- Decisions / changes made because of this: _placeholder_
- Open questions: _placeholder_

## Workstream: code / claims audit

<!-- Fill in: scope audited, claims checked against evidence, fixes pushed
     (commit SHAs), anything that could not be pushed and why. -->

- Status: _placeholder_
- Verified: _placeholder_
- Fixed: _placeholder_
- Could not fix / handed to owner: _placeholder_

## Workstream: Morning Report

<!-- Fill in: sample location (evidence/morning-report.html), what it is
     built from, how a fresh run regenerates it, known gaps. -->

- Status: _placeholder_ (sample being built in parallel with README/demo)
- Built from: _placeholder_
- Regeneration command: _placeholder_
- Known gaps: _placeholder_

## Workstream: README / product (done 17 Dec, this pass)

Worked in `~/workspace/slow-burn-product/` mirroring repo paths; no code,
tests or workflows touched; nothing written to GitHub.

- **`README.md`** — evolved the visual-first README rather than replacing
  it: hook + problem up front; verified `proof03` evidence above the fold
  (original 6/6 busy, queue peak 35, 35/60 failed; control and guarded arms
  all zero — checked against `evidence/packet.json`, `fixer.json`,
  `meta.json`, `morning.html`); judge quick-start < 5 min with expected
  outcome; crew/sponsor table (Tirion tools-disabled grammar-checked
  predicate, Omega society processes + checkpoints + `promote` receipt,
  SonarQube exact-revision gate with the inert CI import stated honestly,
  Scout as deterministic non-agent); live vs recorded modes table with the
  spend cap; crash-recovery demo commands; night-run + evidence-export
  instructions; plainly-stated limits; troubleshooting table;
  `SLOW_BURN_TIRION` setup note; AI-tools disclosure preserved; MIT note;
  status dated 17 Dec with 6-hour run / public repo / demo video as pending.
  Links the Morning Report sample at `evidence/morning-report.html`
  (parallel workstream) and the recorded `evidence/morning.html`.
- **`assets/`** — reused the five animated SVGs. One correction:
  `quickstart-terminal.svg` still showed the old v1 `npm run replay --
  shift1` flow, so its lines now show `npm run proof -- judge01` and
  `runs/judge01/morning.html`. Hero/chart SVGs are illustrations, and the
  README alt text/captions now say so (the hero shows a 4-slot schematic;
  the measured proof is 6 slots).
- **`docs/demo-package.md`** — 170-second timed script, scene storyboard
  with sources/labels/fallbacks, submission description, X + LinkedIn
  drafts, honest sponsor feedback (Tirion/Omega/SonarQube), 20 difficult
  judge questions with evidence-backed answers. Nothing published;
  bracketed placeholders for repo/video URLs and the 6-hour result.
- **`docs/muse-handoff.md`** — this skeleton.

Claims removed or softened in this pass, and why:

- **Dropped the `evidence/Morning-Report.pdf` link** — no such file exists
  in the local tree, so the link could not be verified; replaced with the
  `morning-report.html` sample + recorded `morning.html`. Re-add only if
  the PDF is committed and checked.
- **No "Sonar gate passing" claim** — the gate *check/wait* is implemented
  and documented, but no evidence file records a passing verdict at the
  current main SHA; README claims the mechanism and the exact-revision
  rule, not a current pass.
- **"Overnight" language fenced** — `proof03` is always labelled
  accelerated/six-slot; the 256-slot night is described as planned, with
  the 19 Dec date, never as demonstrated.
- **Budget wording kept honest** — hard call cap + estimated spend policy,
  breach stops the process after a call returns; not a billing ceiling.
- **Scout precision scoped** — 3/3 labelled fixture lines, explicitly not
  production precision.

## Workstream: demo / submission package

<!-- Fill in: recording date, final video link, submission form fields,
     social posts once actually published (with URLs). -->

- Status: script/storyboard/drafts ready in `docs/demo-package.md`; **nothing recorded or published yet**
- Recording: _placeholder_
- Submission submitted at: _placeholder_
- Posts published: _placeholder_

## Workstream: final review

<!-- Fill in: fresh-checkout dry run result, link check, claim sweep,
     who signed off and when. -->

- Status: _placeholder_
- Fresh-checkout dry run (`npm ci`, `npm test`, `npm run proof -- judge01`): _placeholder_
- Link/claim sweep: _placeholder_
- Sign-off: _placeholder_

## Remaining blockers (coordinator checklist)

1. **Public repo** — owner flips `YashasviThakur/slow-burn` to public before
   submission; re-check README links render and no private paths/tokens are
   visible in history or evidence.
2. **6-hour unattended run** — `npm run preflight` first, then
   `npm run proof -- <id> --live --night` on AC power, lid open, clean
   checkout, Tirion reachable (`SLOW_BURN_TIRION` set if needed). Planned
   19 Dec, backup 21 Dec. Afterwards: review the auto-exported
   `evidence/<id>/` (MANIFEST + hashes), commit it, and only then update
   README status, demo script scene 11 and submission text with measured
   numbers. If it fails or doesn't complete, say so plainly instead.
3. **Demo recording** — record from `docs/demo-package.md` (≤ 170 s),
   label recorded vs live footage, keep the raw file + commit it was made
   from. Leave the final day for this, a fresh-checkout dry run and
   submission with buffer before 23 Dec 11:59 PM IST.
4. **Workflow token scoping** — owner applies the corrected
   `.github/workflows/sonar-import.yml` (SONAR_TOKEN scoped to the scanner
   step) by hand; the GitHub App cannot push workflow changes. Until then
   the import stays inert — which the docs already state.
5. **Morning Report sample** — confirm `evidence/morning-report.html`
   exists and matches `proof03` numbers before the README link goes live.

## Ground rules for every workstream

- Never claim the 6-hour run, a public repo, a passing Sonar verdict at a
  specific SHA, or a working Sonar import without the evidence in hand.
- Never splice datasets: `proof03`, the crash drill and any night run are
  separate runs; label each shot/number with its run.
- Credit the httpxy #199 reporter; this is repair of a known issue, not
  discovery. Loopback only; draft PRs only; no automatic merges; no
  credentials in evidence, recordings or posts.

## Final integration review (coordinator, 17 Dec 2026)

- Competitive intelligence: 106 candidates screened, 20 inspected in depth
  (`docs/competitive-analysis.md`). Top threats: FlakeLedger, Next Tuesday,
  Dawn Ledger (already have 6 h logs), Interleave (conceptual collision).
- Judge audit: **56/100 today, does not qualify yet** (private, no 6 h log,
  no demo video). Breakdown and deductions in `docs/judge-audit.md`.
- Morning Report redesigned (`proof/report.js`, `src/report.html`), sample
  generated from committed proof03 evidence at `evidence/morning-report.html`
  (offline, single file). Missing backend data listed in
  `docs/muse-backend-requirements.md`. Screenshots could not be captured
  (no headless browser available without a download approval) — see
  `docs/screenshots/README.md`; visual QA on a real browser still recommended.
- README evolved with verified evidence above the fold; demo/submission
  package in `docs/demo-package.md` (170 s script, storyboard, drafts,
  20 judge questions). Nothing published.
- Tests: full suite **57/57 pass** with the new report renderer
  (Node v24.22.1, ~56 s). No core/measurement/recovery/Sonar-workflow logic
  changed; no backend test expectations changed.
- Remaining blockers, in order: (1) 6-hour unattended run 19 Dec 21:00 IST
  (21 Dec backup) with committed log; (2) make repo public and verify
  logged-out README + SonarQube Cloud gate passing on `main` at submitted
  SHA; (3) apply corrected `sonar-import.yml` token scoping (GitHub App
  lacks workflow permission); (4) record ≤3-min demo (teaser exists);
  (5) set `SLOW_BURN_TIRION` on the recording machine; (6) feedback form.
