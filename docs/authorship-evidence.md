# Who built what — authorship evidence

Built with Tirion, Claude Code and Muse; agents run on Omega 1.5.0; gated by SonarQube Cloud.

(Omega 1.5.0 is the pinned `@future-agi/omega-*` version in `package.json`.
"Muse" is the honest name for the assistant tool the owner calls Dost.)

This page records only what the repository itself proves: PR bodies, commit
messages and authors, and committed run evidence. It does not change the
attribution in the README ("Tirion is the main build tool for this project";
Claude Code, Codex and Muse also helped). It makes no inference from commit
counts: a commit count is metadata, not a share of work, and several commits
were made under the repository owner's accounts, which by itself proves
nothing about which tool wrote them. Where the record is thin, this page says
so instead of filling the gap.

## Tirion — verified sessions, files, tests and PRs

| What | Evidence |
| --- | --- |
| Live Detective + Fixer turns in `night01` (diagnosis ranking; the exact guard `if (res.destroyed \|\| res.closed \|\| res.writableEnded) return;` at `fixtures/forward.js` line 3, with its own regression case) | [`evidence/night01/detective.json`](../evidence/night01/detective.json) (`origin: "Tirion"`), [`evidence/night01/fixer.json`](../evidence/night01/fixer.json) (`mode: "Tirion"`), the saved turns [`detective.turn.json`](../evidence/night01/detective.turn.json) and [`try1.turn.json`](../evidence/night01/try1.turn.json), work items `night-shift-work-1/2/3` in [`crew.json`](../evidence/night01/crew.json) |
| Live Detective + Fixer turns in the accelerated `proof03` run (guard `if (res.destroyed \|\| res.writableEnded) return;`) | [`evidence/detective.json`](../evidence/detective.json), [`evidence/fixer.json`](../evidence/fixer.json) |
| One-line guard PR for the local example, regression red before / green after, SonarCloud check passed | [PR #1](https://github.com/YashasviThakur/slow-burn/pull/1) — `example/forward.js`, +1 line; body: "Tirion candidate for the local example only" |
| `test/guard.test.js` (forwarding tests) | README and [`docs/how-it-works.md`](how-it-works.md) state Tirion wrote it; commit `9e63577` message: "Verify SonarCloud checks through GitHub and add Tirion-authored forwarding tests" (committed under the owner's account) |
| Fix for a real SonarQube finding, opened by the Sonar loop, gate and all test jobs passed | [PR #23](https://github.com/YashasviThakur/slow-burn/pull/23) — `proof/verify-shift.js` (+2/−1); body: "Tirion proposal for proof/verify-shift.js. Not executed locally; CI and the gate decide." |
| h3 repair candidate (`if (res.destroyed) return next();` in `example/h3-middleware.js`), gate passed, merged by a person | [PR #25](https://github.com/YashasviThakur/slow-burn/pull/25) — +1 line; body: "Verified candidate from run reh1-h3" |
| Four SonarQube heading findings fixed in Tirion Build mode on a clean checkout, plus a test; gate and tests passed; session screen-recorded for the demo | [PR #27](https://github.com/YashasviThakur/slow-burn/pull/27) — `src/report.html` (+5/−4), `test/report.test.js` (+3); title/body say "written by Tirion" |
| Deterministic h3 leak reproduction (wait for server-side disconnect instead of a fixed delay); h3 tests and gate passed | [PR #33](https://github.com/YashasviThakur/slow-burn/pull/33) — `proof/h3.js` (+13/−5) is the Tirion change; the README/demo-video changes in the same PR are not attributed to Tirion |

What the record does **not** contain: a Tirion session log for the project's
initial scaffold. The earliest commits (for example `5e3763e` "Reproduce the
proxy stall…", `0944ddc` "Run Tirion diagnosis and constrained repairs under
Omega…") are under the owner's account with no tool trailer, so git metadata
alone cannot attribute them. The README's "main build tool" statement rests on
the owner's account of that early work plus the verified Tirion artefacts
above; this page neither upgrades nor downgrades that claim.

## Claude Code — verified role

Claude Code implemented substantial infrastructure and reporting. The README
states it "reviewed the repo and made the pull requests from #2 onward" from
17 Dec. Corroborating record:

| What | Evidence |
| --- | --- |
| PRs #2–#12: frozen regression baseline (#2), three-arm proof onto main (#3), portability (#4), 256-slot preflight (#5), Omega Detective/Fixer/Verifier processes (#6), SonarQube import workflow (#7), Tirion's own regression case (#8), gate-wait before draft ready (#9), evidence export (#10), Morning Report rework (#11), AI-tools disclosure (#12) | Each PR body ends "Generated with Claude Code". Note #8 is Claude Code building the harness that asks Tirion for a case — it is not Tirion-authored code |
| Crew decisions, held-out verification, recovery drill (#14); final freeze/demo audit (#34); README lead + Morning Handover (#36); demo re-edit (#37) | PR bodies end "Generated with Claude Code" |
| Commits authored by `Claude <noreply@anthropic.com>` with `Co-Authored-By: Claude Opus 5.5` trailers, including the #14 series (`51a329d`…`c97937a`: crew decisions, generalization suite, failure-injection drills, CI, gate experiment) and proof-merge commits (`4e720f1`, `9ba5b16`, `f98315c`, `9a0e590`) | Commit authors/trailers on main. The README records 13 such commits; that number is reported as metadata only |
| Later infrastructure/reporting PRs on `claude/*` branches (night01 evidence #17, second target/queue/Sonar loop #21, verifier red-team #24, night02 + judge report #26, judge drill #30, demo #32, and others) | Branch names plus the README's "pull requests from #2 onward" statement. Several of these PR bodies carry no Claude Code footer, so the footer record alone does not prove each one; the attribution rests on the README disclosure |

## Other tools, for completeness

- **OpenAI Codex**: integration work, including [PR #15](https://github.com/YashasviThakur/slow-burn/pull/15) (`codex/integrate-duet`) and the SB001/night03 work in [PR #35](https://github.com/YashasviThakur/slow-burn/pull/35), whose body assigns implementation to Codex.
- **Muse**: [PR #13](https://github.com/YashasviThakur/slow-burn/pull/13) (Morning Report redesign, judge audit, competitive analysis, README, demo package) on `muse/product-experience`.
- **Human owner**: every merge above was a human decision; the crew itself ends at human review and never merges.

## The honest summary

Tirion built parts of Slow Burn — the guard tests, the example guard, the h3
repair and reproduction fix, the report-heading fix, and the PR #23 Sonar fix —
and Tirion runs the live diagnosis and fix steps inside the crew. Claude Code
also implemented substantial infrastructure and reporting, from PR #2 onward.
Both statements are in the README; this page is the evidence trail behind
them, including where the trail runs out.

## Exact by commit: the 13 Claude-authored commits on main

Author `Claude <noreply@anthropic.com>`, each with a
`Co-Authored-By: Claude Opus 5.5` trailer. Listed exactly so the eligibility
question can be judged on the record, not on a summary. No Tirion-authored
commit exists in git metadata; Tirion-attributed changes above were committed
under the owner's accounts, which is why PR bodies and run evidence carry the
attribution instead.

| Commit | Subject |
| --- | --- |
| `4e720f1` | Keep the regression baseline on the unfixed fixture and test a full mini proof |
| `9ba5b16` | Merge proof-v2 into main and lead the README with the three-arm proof |
| `f98315c` | Merge proof-v2 (with the baseline fix) into main |
| `9a0e590` | Clear the two gate findings on the merge |
| `51a329d` | Give each crew member a real decision and an independent verifier |
| `65b20da` | Add a generalization and control suite, and pin the gate check to SonarQube's own app |
| `6559172` | Add failure-injection and crash drills; stop the draft step failing on an already-guarded example |
| `7b1096f` | Prepare a four-arm SonarQube gate experiment and keep the token in the scanner step |
| `22d797a` | Add CI on Linux and Windows, a read-only health check, machine fingerprint and the audit docs |
| `70e2b3e` | Fix the five issues SonarQube Cloud raised on the pull request |
| `1a89287` | Make the Omega crew start on Windows, and build the health check's path from the run list |
| `10a8a21` | Record the Windows Omega finding in the audit |
| `c97937a` | Keep the cancel precondition true on slow machines and say why an arm was not flat |

Tirion-attributed commits (owner-account author; attribution from PR body or
commit message): `9e63577` Tirion-authored forwarding tests, `a935915` PR #1
guard, `add42e7` PR #23 Sonar fix, `ee60320` PR #25 h3 candidate, `a1007f2`
PR #27 headings, `93bc498` PR #33 h3 reproduction (mixed PR; video/README
changes in it are not Tirion's).
