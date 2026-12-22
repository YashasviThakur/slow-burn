# Slow Burn demo package

Draft for review. No social posts have been sent.

## night01 — all 256 slots filled

Deterministic measurement took 4 h 24 m across the control and original arms. Tirion’s Detective and Fixer took 27 s in two turns. The guarded arm then ran for 2 h 12 m.

The original pool reached 256/256 busy sockets. The queue peaked at 35. Separately, 35 normal requests timed out at the 450 ms client deadline. These counts must never be added. The first 130 minutes without errors were set by the experiment design. Direct probes stayed healthy. The control and guarded arms had zero busy sockets at sampling, zero queued and zero timed out.

Built with Tirion, Claude Code, Codex and Muse; agents run on Omega 1.5.0; gated by SonarQube Cloud.

At `d6a2964`, the disclosed 79-commit count assigns Tirion 4, Claude Code at least 51, Codex 16 including the initial build, Muse 3 and unmarked 5. The separate recount of 80 commits by subject line gives Claude Code 47, Tirion 4, Codex 19, Muse 3, mixed Tirion/video 1 and unattributed 6. The subject filter includes merge ccc673d. Git counts 79 non-merge commits.

Current recount:

| Attribution, by the record (non-merge commits) | Commits |
| --- | ---: |
| Tirion | 14 |
| Claude Code | at least 67, plus 3 by session |
| Codex | 19 |
| Muse | 3 |
| Mixed Tirion and Codex | 2 |
| Unattributed | 24 |
| **Total** | **132** |
See [authorship evidence](authorship-evidence.md) for both methods.

## 1. Demo script

A client disconnects while middleware is waiting. The proxy still dispatches upstream. Repeat that cancellation and every slot in the pool can stay busy while direct probes remain healthy. The reporter of [httpxy #199](https://github.com/unjs/httpxy/issues/199) identified the issue.

In our local experiment the original exhausted all 256 slots. The queue peaked at 35. Separately, 35 requests timed out at 450 ms. The guarded replay finished with zero timeouts. The lab holds idle connections open for three hours. Traffic and pool size determine the delay before saturation.

Tirion saw a restricted packet and proposed a one-line guard. The verifier tested it against the frozen example. The crew handed the result to a reviewer. The separate [Sonar fix](https://github.com/YashasviThakur/slow-burn/pull/23) has its own gate history.

## 2. Storyboard

| Shot | Source | Caption |
|---|---|---|
| Opening | Animation scenes, numbers from [night01](../evidence/night01/) | 35 timed out, 0 with the guard; 256 slots fill; 130 quiet minutes are by design. Narration is Microsoft's Neerja voice through edge-tts; yellow karaoke subtitles are burned in |
| Pool and healthy direct probes | [night01](../evidence/night01/) | 256 busy, queue peak 35. Separately, 35 timed out at 450 ms. |
| Crew decisions | [Trace](../evidence/night01/trace.jsonl) | 4 h 24 m measuring → 27 s Detective and Fixer → 2 h 12 m guarded |
| Review decision | [Handover](../evidence/night01-Morning-Handover.pdf) | Local guard, human review |
| Interrupted Fixer | [Separate drill](../evidence/crash-drill.jsonl) | One reservation and one handoff |
| Supervised kill | [night04](../evidence/night04/) | Killed during a Fixer call, resumed, call not sent again, reply lost |
| Sonar loop | [SB001](../evidence/sb001-bbfe3af3/) | Guard shown to Tirion, verified, fixture stays open |
| Second Sonar loop | [runner-import](../evidence/runner-import/) | Unused import removed, issue closed, gate OK before and after. Not in the video |
| Second target | [dictionary-crew](../evidence/dictionary-crew/) | `fast-deep-equal` null-prototype dictionaries, 5 exceptions then 13 of 13 cases pass in a scratch copy. Not in the video |
| Guarded endurance | [shift01](../evidence/shift01/) | Separate four-slot run, 4,320 probes |

Keep offline replays, dry runs and mock checks separate from live evidence.

### SB001 live loop at `bbfe3af3` · 24 seconds

Use this as a separate insert after the review decision. Keep `bbfe3af3` visible throughout. The times below are edit timings. The recorded model call took about 14 seconds.

| Time | Picture | Voice |
| --- | --- | --- |
| 00–05 | Start on the [CI project](../evidence/sb001-bbfe3af3/ci-gate.png). Hold on `master` and `bbfe3af3`, then cut to [SB001 at line 3](../evidence/sb001-bbfe3af3/sb001-issue.png). | “Slow Burn sent the leak to Sonar and read it back on line three.” |
| 05–10 | Highlight the existing guard in the [prompt](../evidence/sb001-bbfe3af3/prompt.txt). Match it to the [live reply](../evidence/sb001-bbfe3af3/proposal.json). | “Tirion saw the example’s guard and proposed the same three checks for the fixture.” |
| 10–15 | Show [both regressions](../evidence/sb001-bbfe3af3/verification.json). Hold on the two false-to-true pairs. | “The original failed both tests. The candidate passed both.” |
| 15–19 | Show eight passing lifecycle checks, six held out. Cut to [Omega’s receipt](../evidence/sb001-bbfe3af3/verifier.omega.json) and highlight `promote`. | “Omega verified all eight scenarios and promoted the candidate.” |
| 19–24 | Pair the [guarded example](../evidence/sb001-bbfe3af3/example.txt) with the open fixture issue. End on “No new draft · SB001 open”. | “The example already had the guard. We kept the fixture open for testing.” |

The [earlier PR #48](https://github.com/YashasviThakur/slow-burn/pull/48) added the closed-only test. In this live reply, both `destroyed` and `closed` were true. Keep those cases distinct. The [automatic gate on main](../evidence/sb001-bbfe3af3/automatic-gate.png) and the import gate on the mirror both passed at the measured revision.

## 3. Hackathon submission description (draft)

In `night01`, 35 normal requests timed out at 450 ms on the original and zero on the guarded arm. The queue peak of 35 is a separate measurement. The initial 130 minutes without errors follow from the test design. Deterministic measurement took 4 h 24 m, Detective and Fixer took 27 s and the guarded arm ran for 2 h 12 m.

An Omega crew (`night-shift` society: Detective, Fixer, model-free Verifier,
each with its own budget and memory scope, every stage checkpointed) soaks a
real httpxy 0.5.6 pool in three serial arms — healthy control, original,
candidate — with identical seeded traffic and a fresh pool per arm. A
deterministic ESLint Scout flags the risky dispatch line. Tirion's Detective
ranks the cause from a measured evidence packet (tools disabled, no repo
access); Tirion's Fixer proposes a single response-lifecycle predicate
through a strict grammar — raw model output never runs, only the
grammar-checked predicate rebuilt from a fixed template. The Verifier
re-runs the frozen regression in a scratch copy and Omega's ground-truth
receipt must say `promote` before the candidate is measured. SonarQube
Cloud's quality gate must pass at the exact measured commit before the
resulting draft PR is marked ready; merging is always a human decision.
Model spend is hard-capped at four reserved, budget-checked turns.

Recorded accelerated proof (`proof03`, six slots): control 0 busy / 0
queued / 0 timed out; original climbs to 6/6 busy, queue peak 35, 35 of 60 normal requests timed out at 450 ms with the upstream healthy throughout; Tirion's one-line
guard (`if (res.destroyed || res.writableEnded) return;`) returns every arm
metric to zero, with the same lifecycle test red before and green after. A
recorded mid-Fixer SIGKILL drill resumes from Omega checkpoints with one
model reservation and one handoff. Judges can replay the whole pipeline
offline (`npm run judge`, no tokens) or run
it live with Tirion.

Honest limits: this is evidence-based repair of a known, reporter-diagnosed
issue, not independent discovery; the accelerated profile is not the
overnight run (the 256-slot `night01` result is in `evidence/night01`: one machine, one seed, a 3 h lab upstream keep-alive); the
four-slot endurance run in `evidence/shift01` soaks the guarded proxy and
does not test the leak; a separate SonarQube CI project imported SB001 and the Scout report.
PR #48 changed the forwarding example. SB001 remains open on the frozen fixture.
The draft flow checks automatic analysis at the exact commit.

Built with Tirion, Claude Code, Codex and Muse; agents run on Omega 1.5.0; gated by SonarQube Cloud.

## 4. Social drafts (do not publish yet)

**X**

> Slow Burn reproduced httpxy #199 locally. In night01 all 256 slots filled. Queue peak was 35. Separately, 35 requests timed out at 450 ms. The guarded replay had zero timeouts. [REPO URL] #NightShift

**LinkedIn**

> The upstream was healthy, but a proxy had no sockets left. In our local night01 run the original filled all 256 slots. The queue peaked at 35. Separately, 35 requests timed out at 450 ms. The guarded replay had zero timeouts.
>
> The test design set the first 130 minutes without errors. We measured for 4 h 24 m, Tirion’s Detective and Fixer took 27 s, then the guarded arm ran for 2 h 12 m. We reproduced a known issue using an extended upstream keep-alive. [REPO URL]
>
> Built with Tirion, Claude Code, Codex and Muse; agents run on Omega 1.5.0; gated by SonarQube Cloud.

## 5. Sponsor feedback (honest draft — builder's own words to confirm)

**Tirion.** What worked: tools-disabled, single-request turns are exactly
the right shape for a constrained repair step — the Detective ranked
"dispatch" with high confidence from counts alone, and the Fixer's predicate
passed the grammar on attempt 1 in `proof03`. Tirion also wrote the guard tests.
Friction: locating the binary needs the usual-install-folders/PATH search
plus a `SLOW_BURN_TIRION` override — a documented, stable discovery path
(or a `--version`/health probe) would remove a whole class of setup failure.
Usage reporting (`*.usage.json` micros) made budget accounting possible;
a documented schema for it would help. `[Confirm/adjust from build notes
before sending.]`

**Omega.** What worked: checkpointed stages + journal made kill-and-resume
boring in the best way — the mid-Fixer drill reused the staged candidate
with a single reservation, and per-member budgets/memory scopes in a society
mapped cleanly onto Detective/Fixer/Verifier. The ground-truth `promote`
receipt is a genuinely useful trust primitive. Friction: member spend is
recorded after a call returns, so a budget breach cannot interrupt an
in-flight external model call — we had to build pre-call reservation and
budget checks ourselves; a pre-call budget hook in the harness would close
that gap. Receipts landing as files we can commit as evidence is great;
a documented receipt schema would make them easier to verify independently.

**SonarQube Cloud.** The draft flow checks automatic analysis on the exact PR head.
We used a second project to import SB001 and the Scout report. Its default branch was
`master`, while GitHub used `main`. We aligned the mirror at `bbfe3af3` and
[verified the returned issue](../evidence/sb001-bbfe3af3/). Showing the analyzed SHA
beside both branch names would have made the mismatch easier to spot.

## 6. Twenty difficult judge questions

1. **Did your agents discover this bug?** No. The httpxy #199 reporter found
   it and suggested the guard. Slow Burn is evidence-based repair of a known
   report; the agents never see the issue text, repo, tests or tools
   (`docs/evidence-and-limits.md`).
2. **Is the six-slot mini proof just a toy?** It's the accelerated profile of
   a registered protocol (`proof/protocol.md`): same arms, seed and decision
   rules, 6 slots/~1.1 s cycles instead of 256/30 s. We label it accelerated
   everywhere and never as the overnight result.
3. **Where is the 6-hour unattended run?** Two different things. Done: a
   four-slot guarded endurance run, 36 windows and 4,320 / 4,320 probes in
   6 h 10 m, with per-window hashes (`npm run verify:shift`); it shows the
   guarded proxy stays healthy, not that agents worked for six hours. Not
   done: the 256-slot control / original / repaired night `night01`
   (about 6 h 36 m, 264 cycles per arm): control 0 busy and 0 timed out;
   original 256 of 256 busy, queue peak 35. Separately, 35 normal requests timed out at 450 ms with a
   healthy upstream; repaired 0 / 0 / 0 across 256 cancellations. Its
   evidence folder is `evidence/night01/` with hashes.
4. **Why should I believe the queue numbers?** Raw per-cycle JSONL for all
   three arms is committed in `evidence/`, with seed, Node version, lockfile
   and module hashes in `meta.json`; `packet.json` shows busy 1→6 and queue
   0→35. Replay it: `npm run judge`.
5. **Was the upstream just down?** No — direct probes stayed healthy in every
   arm (`directHealthy: true`), which is a required condition in the
   protocol's decision rule.
6. **Doesn't a bigger pool fix this?** It delays exhaustion; each
   cancellation still retains a slot (slope 1.00 busy slots/trigger, R² 1.00
   in `proof03`). The v1 lab demonstrates the doubled-capacity case.
7. **What stops Tirion from running arbitrary code?** Tools disabled, and the
   Fixer can only express allowed response-lifecycle conditions; a strict
   parser rebuilds the predicate from a fixed template. Raw model output
   never executes.
8. **Isn't the verifier grading its own homework?** The Verifier is
   model-free, re-runs the frozen `fixtures/forward.js` regression in a
   scratch copy the candidate can't rewrite, and Omega's receipt must say
   `promote` before measurement. Sonar and a human sit after that.
9. **What exactly does Omega add vs a shell script?** Checkpointed stages
   with a journal, agent processes with per-member budgets and memory
   scopes, ground-truth receipts, and resume semantics proven by the
   mid-Fixer SIGKILL drill (two Fixer entries, one reservation, one handoff).
10. **What happens if it crashes at 3 a.m.?** Re-running the same command
    resumes from checkpoints; finished stages aren't repeated. A crashed arm
    restarts with a fresh pool — live sockets can't be recovered and windows
    are never spliced.
11. **How much can it spend while you sleep?** At most four single-request
    turns, each reserved and budget-checked before spawning; `proof03` used
    two turns ≈ $0.0065 estimated. It's a hard call cap plus estimated spend
    policy, not a provider billing ceiling — we say so.
12. **Can a budget breach stop a runaway call mid-flight?** No — member spend
    is recorded after a call returns. The pre-call protection is the
    reservation + budget check; this limitation is documented, not hidden.
13. **Is the Sonar gate real, or decorative?** The draft flow waits up to 15
    minutes for the SonarCloud check on the draft's exact head commit and
    only marks ready on a finished, successful, latest run. Stale/neutral/
    failed keeps it a draft, and the report says which.
14. **Did Sonar ingest your SB001 leak finding?** Yes. The separate CI project
    [imported one issue](../evidence/sb001-bbfe3af3/scan-excerpt.txt) at `bbfe3af3`.
    Both gates passed while SB001 stayed open on the frozen fixture.
15. **Scout precision 3/3 — production-ready?** No. That's labelled lines
    across four fixtures (the lab, Fastify, h3). It ranks response-lifecycle
    risk sites; it does not measure production leak precision.
16. **Your keepalive assumption rigs the result, doesn't it?** It's stated
    and it matters: 60 s (mini) / 3 h (night) upstream idle timeout; with
    stock keepalive, slots can release before saturation. The protocol
    records this and the 450 ms client deadline bounds the claim — a bounded
    timeout isn't proof of an infinite hang.
17. **Why not just fix httpxy upstream?** The guard lives in the application
    integration (`example/forward.js`), following the reporter's suggestion;
    no upstream code is vendored and no upstream PR is opened by the crew.
    Draft PRs are this repo only — the draft step refuses any other repo.
18. **What did AI write here?** See the historical counts above and the [file and PR evidence](authorship-evidence.md). See the separate session records for later changes.
19. **How do I replay it offline?** Use Node ≥ 24,
    `npm ci --ignore-scripts`, then `npm run judge`. No
    accounts or tokens for the recorded replay; live mode needs a configured
    Tirion (set `SLOW_BURN_TIRION` if it isn't on PATH).
20. **What would you do with another week?** `[Owner to confirm.]` Candidates
    already scoped in the docs: isolate whether imported findings change
    the CI gate verdict; more Scout rules/fixtures before claiming
    precision; additional leak classes beyond socket-pool exhaustion. Not
    claimed as done anywhere in this package.
