# Who built what — authorship evidence

Built with Tirion, Claude Code, Codex and Muse; agents run on Omega 1.5.0; gated by SonarQube Cloud.

(Omega 1.5.0 is the pinned `@future-agi/omega-*` version in `package.json`.
"Muse" is the honest name for the assistant tool the owner calls Dost.)

This page records what the repository itself proves — PR bodies, commit
messages and authors, and committed run evidence — plus one owner
attribution stated as such below. Several commits were made under the
repository owner's accounts, which by itself proves nothing about which tool
wrote them, so git author metadata, PR-body footers and docs disclosure are
kept separate in the table. A commit count is metadata, not a share of work,
but the count is stated plainly because the eligibility question turned on it:
Claude Code made the majority of commits on main, Codex built the initial
scaffold, Muse did presentation/reporting work, and Tirion built specific
parts and runs the live diagnosis/fix steps. Where the record is thin, this
page says so instead of filling the gap.

The owner reports that the Night Shift organisers accepted this build
method. That is the owner's statement, recorded here as such.

## Current recount

Counted through the commit that added this section (`git rev-list --count --no-merges`).

| Attribution, by the record (non-merge commits) | Commits |
| --- | ---: |
| Tirion | 14 |
| Claude Code | at least 69, plus 3 by session |
| Codex | 19 |
| Muse | 3 |
| Mixed Tirion and Codex | 2 |
| Unattributed | 24 |
| **Total** | **134** |

The 94 commits at `8cc73c1` keep the placement below. The 39 after it:

| Attribution | Commits | Basis |
| --- | ---: | --- |
| Tirion | 9 | `e2d51e2`, `60802aa`, `9c9cf4f`, `0c8373f`, `8559531`, `fc52fc1`, `53092a3` (PR #47), `9018b82` (PR #48), `eb7494e` (PR #59); each has a `Tirion-Session` trailer. PR #47 says Codex coordinated the runs and checked the outputs |
| Codex | 1 | `4110e36` (PR #61); the body says Codex produced it |
| Claude Code | 17 | `02f9cf1` (co-author trailer); `72a78f9` (PR #56), `e905ece` and `52dec8d` (PR #58), `f192f64` (PR #60) the recount (PR #62) the hash fix, the lab-setting edit, this page edit and the demo colour fix, the new opening and the yellow subtitles that follow it, the pre-submission review fixes (PR bodies), `85cd261` and `8bd5bf8` (the new demo, pushed without a PR), `4b0b305` (the recount after them), the gate screenshot commit with this recount, and `25788c2` (PR #65; the page records that a Claude Code session made it) |
| Mixed Tirion and Codex | 1 | `a879503` (PR #57); the message names both |
| Unattributed | 11 | `6925f16`, `b8d4557`, `b7b2879`, `cd671b1`, `fbd0b6c`, `94b8a1a`, `fc62fec`, `96c493c`, `494bdf7`, `9b5b5f2`, `51145f7`; no tool named for the commit |

## Count at `8cc73c1`

Totals at `8cc73c1`, non-merge only: **Tirion 5, Claude Code at least 51 plus 3 by session, Codex 18, Muse 3, mixed Tirion and Codex 1, unattributed 13** (94). The table below shows how the 15 commits after `d6a2964` were placed; the 79 before it are in the history section.

Git counts 138 commits reachable from main at `8cc73c1`: 44 merges and 94
non-merge (`git rev-list --count --no-merges 8cc73c1`). The 79 non-merge
commits at `d6a2964` keep the allocation in [the history section](#history-earlier-counts). The 15 after it are placed
only where the PR body names the tool; the others stay unattributed.

| Attribution | Commits after `d6a2964` | Basis |
| --- | ---: | --- |
| Codex | 2 | `2b9b85e` PR #40 and `1a56e0d` PR #41; bodies say Codex applied the patch and made the documentation edit |
| Tirion | 1 | `594e551` PR #44; body says Tirion Build wrote the verifier and tests |
| Mixed Tirion and Codex | 1 | `ade36bd` PR #42; body says Tirion wrote the fixture delta and Codex prepared the data and documentation |
| Claude Code, by session | 3 | `69a3904` PR #49, `2768646` and `ecf16fc` PR #50; made in Claude Code sessions, which the git record and PR bodies do not show |
| Unattributed | 8 | `7b06dd3`, `c1cfe53`, `1ea9a33`, `5b3b31b` (PR #38), `48d2d77` (PR #39), `cb63c3e` (PR #43), `c5e3438` (PR #45), `00d9e3d` (PR #46); no tool named in the commit or PR body |
| **Total** | **15** | 94 non-merge minus 79 |

The parts sum to 94 (5 + 51 + 3 + 18 + 3 + 1 + 13). The 51 and the 13 inherit the method of
the `d6a2964` headline in the history section, so they are floors and counts of what the record does
not settle, not shares of the work.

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
initial scaffold. The first 13 commits (for example `5e3763e` "Reproduce the
proxy stall…", `0944ddc` "Run Tirion diagnosis and constrained repairs under
Omega…") are under the owner's account with no tool trailer, so git metadata
alone cannot attribute them; the owner attributes those 13 to Codex (see the
table above). Tirion's verified artefacts are the sessions, files, tests and
PRs in this section — 4 pure Tirion commits, 1 mixed commit, and
`test/guard.test.js` inside a Codex-attributed commit.

## Claude Code — verified role

Claude Code implemented substantial infrastructure and reporting. The README
states it "reviewed the repo and made the pull requests from #2 onward". Corroborating record:

| What | Evidence |
| --- | --- |
| PRs #2–#12: frozen regression baseline (#2), three-arm proof onto main (#3), portability (#4), 256-slot preflight (#5), Omega Detective/Fixer/Verifier processes (#6), SonarQube import workflow (#7), Tirion's own regression case (#8), gate-wait before draft ready (#9), evidence export (#10), Morning Report rework (#11), AI-tools disclosure (#12) | Each PR body ends "Generated with Claude Code". Note #8 is Claude Code building the harness that asks Tirion for a case — it is not Tirion-authored code |
| Crew decisions, held-out verification, recovery drill (#14); final freeze/demo audit (#34); README lead + Morning Handover (#36); demo re-edit (#37) | PR bodies end "Generated with Claude Code" |
| Commits authored by `Claude <noreply@anthropic.com>` with `Co-Authored-By: Claude Opus 5.5` trailers, including the #14 series (`51a329d`…`c97937a`: crew decisions, generalization suite, failure-injection drills, CI, gate experiment) and proof-merge commits (`4e720f1`, `9ba5b16`, `f98315c`, `9a0e590`) | Commit authors/trailers on main. The README records 13 such commits; that number is reported as metadata only |
| Later infrastructure/reporting PRs on `claude/*` branches (night01 evidence #17, second target/queue/Sonar loop #21, verifier red-team #24, night02 + judge report #26, judge drill #30, demo #32, and others) | Branch names plus the README's "pull requests from #2 onward" statement. Several of these PR bodies carry no Claude Code footer, so the footer record alone does not prove each one; the attribution rests on the README disclosure |

## Other tools, for completeness

- **OpenAI Codex**: the initial scaffold (first 13 commits on main, owner-attributed to Codex and git-unattributed), integration work in [PR #15](https://github.com/YashasviThakur/slow-burn/pull/15) (`codex/integrate-duet`), and the SB001/night03 work in [PR #35](https://github.com/YashasviThakur/slow-burn/pull/35), whose body assigns implementation to Codex.
- **Muse**: [PR #13](https://github.com/YashasviThakur/slow-burn/pull/13) (Morning Report redesign, judge audit, competitive analysis, README, demo package) on `muse/product-experience`, plus presentation/reporting work disclosed in the README.
- **Human owner**: every merge above was a human decision; the crew itself ends at human review and never merges.

## The honest summary

Tirion built parts of Slow Burn — the guard tests, the example guard, the h3
repair and reproduction fix, the report-heading fix, and the PR #23 Sonar fix —
and Tirion runs the live diagnosis and fix steps inside the crew. Claude Code
implemented the largest share of commits on main (at least 68 plus 3 by session of
133 non-merge commits in the current recount; the table is at the top), Codex built the whole first
build / initial scaffold (including 13 owner-attributed, git-unattributed
commits) and later integration/SB001 work, and Muse did presentation and
reporting work (3 counted commits, PR #13). That was the plain position put to the organisers; this page
is the evidence trail behind it, including where the trail runs out.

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
commit message): 4 pure commits — `a935915` PR #1 guard, `add42e7` PR #23
Sonar fix, `ee60320` PR #25 h3 candidate, `a1007f2` PR #27 headings — plus
`93bc498` PR #33 h3 reproduction (mixed; video/README changes in it are not
Tirion's) and the Tirion-authored forwarding tests in `9e63577`, which is one
of the 13 owner-attributed Codex scaffold commits and is counted there.

## SB001 publishing base

Tirion session `sess_7066758357ae5a12` (ChatGPT profile, `gpt-6.1-terra`, tools disabled) wrote the changes to `proof/sb001.js` and the regression assertions in `test/stretch.test.js`. Codex supplied the sources, corrected the patch header to point to the existing test file, applied the hunks and ran the checks. The new assertions failed against `ae85941` on the obsolete ref. With the fix, all five tests in `node --test test/stretch.test.js` passed. These are mocked publishing checks. They establish no live import or gate result.

The historical counts above are unchanged. The commit trailer identifies this session separately.

## Keep-alive comparison

Tirion session `sess_5767f9da4b7c16d1` wrote the isolated stock-timeout change in `proof/target.js` using the ChatGPT profile with tools disabled. It removed the lab override and its comment. The local experiment commit `0f5935b` carries the session trailer. The production fixture on main is unchanged. Codex varied the numeric seed in the experiment configuration, ran the matrix and prepared the [measured curves](keep-alive.md).

The two extended mini runs used live, tools-disabled Tirion turns. Their saved Detective and Fixer turn hashes are in the [run inventory](../evidence/keep-alive/inputs.csv). The stock runs stopped before a model turn. Preflight uses no model.

## Demo assembly

The current cut runs 2 min 57 s. A Claude Code session rebuilt it from the start: HyperFrames animation for every scene, the recorded PR #27 Tirion session at normal speed with cuts, and narration by Microsoft's `en-IN-NeerjaExpressiveNeural` voice through edge-tts. The 52-second intro at the top of the README comes from the same project.

The previous cut ran 2 min 56 s and is in git history at `0359178`. It was the 2 min 45 s cut with one change: the Tirion build shot (the PR #27 heading-fix session) plays at 1.6x and 1.4x instead of 2.3x and 2.0x, its captions were redrawn to match, and a 4.5 s card lists what Tirion wrote in this repository. The narration was unchanged; the added seconds were silent. A Claude Code session made this edit with ffmpeg. The previous 2 min 45 s file is in git history at `9257f7c`.

The 2 min 45 s cut combines existing HyperFrames animation, recorded build and recovery footage, and local Libra-TTS narration. The original queue drill, the live Fixer recovery on seed 172027 and the separate Sonar repair in PR #23 are labelled separately. Tirion sessions `sess_0e3d106e59b8b6c7` (assembly), `sess_f9c5db9bdc4e372c` (narration literals from Codex copy) and `sess_79ecc00c29c18085` (audio resampling) contributed to the offline edit. Codex selected the material, prepared the copy and checked the export. These are media sessions, separate from the historical source counts.

## Verifying live night exports

Tirion Build sessions `sess_ab5f9f20e41e2ec1` and `sess_3ee97a76c2e3cabf` wrote `proof/verify-night.js`, the explicit night option in `proof/verify-shift.js` and `test/verify-night.test.js`. Codex provided a partial export in a scratch checkout, reviewed the files and ran the checks. Six focused tests passed, including synthetic corruption cases. Both incomplete snapshots were rejected. The tests check verifier behavior only.

Use `npm run verify:shift -- --night03 <folder>` for a completed live export under `evidence/`. The verifier counts completed segments and reports the longest gap between arms. A pass cannot establish continuous unattended operation. The original `npm run verify:shift` still checks the distinct four-slot endurance run.

## The morning report page

[MORNING-REPORT.md](../MORNING-REPORT.md) was made after the run. A Claude Code session wrote `proof/wake.js`,
which draws it from the saved night01 traces. The spot-the-difference idea came from a Codex agent in a
discussion between Claude and Codex agents. No Omega or Tirion agent wrote the page.

## Morning Report in the demo

Tirion Build session `sess_a59c015789ca7c8d` wrote the offline PDF renderer.
Codex supplied the copy, checked the links, rendered the page and placed
the same page in the demo for ten seconds. Audio and all other scenes are
unchanged. The report summarizes night01. The fixture remains frozen.

Later, a Claude Code session changed one colour in that PDF: the Original arm's
256/256 busy slots now shows in amber, like its 35 queued and 35 timed out,
instead of green. Only that colour operator changed; text, numbers and links
are as rendered. The demo still shows the earlier colour.

## History: earlier counts

These counts at `d6a2964` came before the current count above and are kept for the record.

### Commit count on main (`d6a2964`) — corrected table

Admission headline (updated Duet count, superseding the earlier
correction): **79 counted commits — Tirion 4, Claude Code at least 51, Codex
16 including the whole first build, Muse 3, unmarked 5** (4 + 51 + 16 + 3 +
5 = 79). Within the Codex 16, the first 13 commits on main are
owner-attributed to Codex and unattributed in git metadata. That
headline is admitted plainly in the organiser and submission text and is not
understated there.

Git counts 112 commits including 33 merges at `d6a2964`. Run
`git rev-list --count --no-merges d6a2964` to reproduce 79. The older
subject filter retained `ccc673d` because its title begins with “Bring”.
That commit has two parents, `cceca72` and `9a0e590`. The table preserves
the original attributions under that filter. Neither breakdown assigns
later work or measures the fraction of code generated by a tool.

Independent recount from repo history at `d6a2964`, by the method in the
right-hand column, does not reproduce 79/51 exactly. It gives 112 commits in
total on main, 80 after filtering out subjects beginning with "Merge ", and the following exact breakdown of
those 80. The difference is counting method (merge commits, squash-merge
duplicates and pre-squash branch commits), not a dispute about the order of
magnitude: Claude Code is the majority either way, and Tirion has 4 pure
commits either way.

| Attribution | Subject-filtered commits | Basis (kept separate) |
| --- | ---: | --- |
| Claude Code | 47 (49 including 2 Claude-authored merge commits, `9ba5b16` and `f98315c`) | Git author `Claude <noreply@anthropic.com>`: 13 commits in total, 11 non-merge. `Co-authored-by: Claude` trailers: 22 commits in total including those 13. PR-body footer "Generated by/with Claude Code": PRs #2–#12, #14, #34, #36, #37. `claude/*` branch PRs with no footer (#16–#22, #24, #26, #28–#32): branch name plus the README disclosure that Claude Code made the PRs from #2 onward — docs disclosure, not a footer |
| Tirion (pure) | 4 | PR bodies: `a935915` PR #1 guard, `add42e7` PR #23 Sonar fix, `ee60320` PR #25 h3 candidate, `a1007f2` PR #27 headings. No Tirion-authored commit exists in git metadata; all four are under the owner's accounts |
| Codex — initial scaffold | 13 | Owner-attributed to Codex; git-unattributed (owner-account author, no trailer, no PR footer). The first 13 commits on main, `5e3763e` through `8ac7020`. `9e63577` in this set contains the Tirion-authored `test/guard.test.js`; the commit itself is counted here, not as a pure Tirion commit |
| Codex — later | 6 | PR #15 `codex/integrate-duet` (3 commits, branch name) and PR #35 (3 commits; body assigns implementation to Codex) |
| Muse | 3 | PR #13 `muse/product-experience` (3 commits, branch name and PR body) |
| Mixed Tirion + demo video | 1 | `93bc498` PR #33: Tirion h3 reproduction plus demo-video/README changes that are not Tirion's; counted in neither pure row |
| Direct commits not attributed by the repo record | 6 | `1459392`, `4a7032c`, `dfe39b2`, `0af53bb`, `cceca72`, `c0b40c0` — owner-account author, no trailer, no PR footer. The repo record alone does not attribute them, so they are not guessed here |
| **Total by subject** | **80** | 112 commits on main in total, minus 32 merge-subject commits |

Remainder, exactly: after Claude Code (47), Tirion pure (4) and the 13
owner-attributed Codex scaffold commits, the remaining 16 entries
are Codex later (6), Muse PR #13 (3), the mixed Tirion/video commit (1) and
the 6 direct commits above. The updated Duet headline allocates its 79 as
Tirion 4, Claude Code at least 51, Codex 16, Muse 3 and unmarked 5; the
recount above is the subject-filtered version, and the two differ by
counting method (merge/squash/pre-squash commits and how later Codex and
direct commits are grouped), not by who built what in substance.
