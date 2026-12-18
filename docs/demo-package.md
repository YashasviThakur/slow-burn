# 🎬 Slow Burn — demo package

> **Status: draft, do not publish yet.** Nothing in this file has been posted.
> Before recording or posting, update the bracketed items: `[REPO URL]`,
> `[DEMO VIDEO URL]`, and — **only if it has actually been measured** — the
> 256-slot night-run result. As of 18 Dec 2026 the repo is private, the
> 256-slot night run (`night01`) **has run** (control 0 / original 256 busy,
> queue 35, 35 failed / repaired 0; `evidence/night01/`), and a separate **four-slot guarded endurance run** (`shift01`: 36 windows,
> 4,320 / 4,320 probes, 6 h 10 m, longest probe gap 18.59 s; re-check with
> `npm run verify:shift`) is committed in `evidence/shift01/`. That run is
> endurance evidence, not the leak experiment; never describe it as the night.
> Every other number below is from the recorded accelerated run `proof03`
> unless a shot is explicitly labelled live or overnight.

**One-line pitch:** Some bugs only show up after hours — Slow Burn leaves an
Omega crew soaking a real proxy overnight, lets Tirion propose a constrained
one-line fix, gates it with SonarQube at the exact commit, and hands you a
Morning Report with proof, not claims.

**Numbers you may say on camera (verified in `evidence/`):** original arm
climbs 1 → 6 of 6 busy slots, queue peak 35, 35/60 normal requests failed;
control and guarded arms 0 busy, 0 queued, 0 failed; upstream healthy
throughout; guard `if (res.destroyed || res.writableEnded) return;`, same
test red before / green after; `proof03` used 2 Tirion turns, ≈ $0.0065
estimated; crash drill = two Fixer entries, one model reservation, one
handoff. **Numbers you may not say yet:** any 256-slot / 6-hour result,
"production-proven", "discovered the bug" (the httpxy #199 reporter did),
or that the Sonar external-issue import works (prepared, never run, inert).

---

## 1. The 170-second demo script

Total 2:50. Record the terminal and report shots in advance; only the
pull-the-plug moment benefits from being visibly live. Keep a recorded
fallback of every shot and label recorded footage on screen.

| Time | Scene | Say (voiceover / to camera) |
| --- | --- | --- |
| **0:00–0:18** | **The outage hook.** Split screen: direct probe to upstream ✅, normal request through proxy ⏳ timing out. Busy-slot counter ticking 1→6. | "The upstream is fine. The proxy is answering nothing. No error, no log — healthy requests just wait forever. This is a real httpxy bug: every client that hangs up keeps a socket it never returns, until the pool is gone. A five-minute test never sees it. So we gave it the night." |
| **0:18–0:45** | **The proof.** Morning Report three-arm chart; highlight control flat, original climbing, guarded flat. Numbers appear: 6/6, queue 35, 35/60 failed → 0. | "Slow Burn runs three arms with identical seeded traffic: a control with no cancellations, the original proxy, and the candidate fix — each in its own process, fresh pool. Control: zero. Original: all six slots busy, queue peak thirty-five, thirty-five of sixty normal requests failed. And the upstream stayed healthy the whole time — this is exhaustion, not an outage." |
| **0:45–1:15** | **The crew (sponsor integration).** Pipeline animation, then quick cuts: Scout flag on `fixtures/forward.js:3`, evidence packet, Tirion Detective/Fixer turns, Verifier receipt, Sonar check on the commit. | "An Omega crew runs the shift. Scout — a deterministic ESLint step, not an agent — flags the risky line. Tirion's Detective ranks the cause from measured counts, tools disabled, seeing evidence, not the repo. The Fixer can only propose one response-lifecycle predicate through a strict grammar — raw model output never runs. A model-free Verifier re-runs the frozen regression in a scratch copy, and Omega's receipt has to say 'promote'. Then SonarQube's gate must pass at the exact measured commit before any draft is marked ready." |
| **1:15–1:40** | **The fix.** One-line diff; same test red → green; guarded arm replay flat at zero. Draft PR #1, still draft/human-review. | "The fix is one line: if the response is already destroyed or ended, don't dispatch. The same test fails before and passes after, and under the identical cancellation traffic the guarded arm stays at zero. It lands as a draft pull request. No automatic merge — a human decides." |
| **1:40–2:05** | **Pull the plug (recovery demo).** Terminal: `npm run drill:fixer`, SIGKILL lands mid-Fixer, re-run same command, trace resumes; zoom on one reservation / one handoff. Label: "recorded drill, `evidence/crash-drill.jsonl`". | "Overnight means unattended, so it has to survive dying. We kill the coordinator after Tirion's candidate is staged but before Omega commits it. On restart, Omega resumes from its checkpoints: the Fixer stage is entered twice, but there's one model reservation and one handoff — finished work isn't redone, and the fix isn't re-bought." |
| **2:05–2:30** | **The Morning Report.** Scroll the one-page report: verdict, three arms, crew's night, what went wrong, needs-your-attention, limits. | "What you wake up to is a Morning Report: the verdict, the three arms, what each crew member did, what went wrong tonight, the one decision that's yours — and what this run can't tell you. One local service, one seed, accelerated profile. It says so on the page." |
| **2:30–2:50** | **The night + close.** Preflight filling 256 slots; night command; status card. `[IF MEASURED: replace with the real overnight log and numbers. IF NOT: keep the honest version below.]` | "The same protocol scales to the real night: 256 slots, thirty-second cycles, six hours unattended, capped at four model turns. `[Honest version until measured:]` That logged run is our next step — the mini proof you just saw is the accelerated version, and we label it as such. Slow Burn: leave the crew running overnight, wake up to proof." |

**Delivery notes:** speak the numbers slowly; they are the demo. Never say
"overnight" over mini-profile footage without the word "accelerated" on
screen. If a live Tirion turn stalls during recording, cut to the recorded
`proof03` turn and label it — do not re-shoot until it "looks live".

## 2. Scene-by-scene storyboard

| # | Shot | Source / command | On-screen label | Fallback |
| --- | --- | --- | --- | --- |
| 1 | Split screen: direct probe OK vs proxied request timing out; slot counter 1→6 | Recorded `proof03` data / report animation | "Recorded run `proof03` · accelerated 6-slot profile" | `assets/slow-burn-demo.svg` illustration |
| 2 | Three-arm chart + results table (6/6, queue 35, 35/60 → 0/0/0) | `evidence/morning.html`, `evidence/packet.json` | "Same seed 172026 · fresh pool per arm" | README proof table |
| 3 | Pipeline animation (Omega → soak → Tirion → verifier → report) | `assets/crew-pipeline.svg` | — | README crew table |
| 4 | Scout flag `fixtures/forward.js:3`; evidence packet JSON | `evidence/scout.json`, `evidence/packet.json` | "Scout = deterministic ESLint, not an agent" | Terminal `cat` of both files |
| 5 | Tirion Detective hypothesis + Fixer predicate; grammar note | `evidence/detective.json`, `evidence/fixer.json` | "Tools disabled · raw model output never runs" | Live `--live` run, pre-recorded |
| 6 | Verifier receipt / regression red→green | `npm run regression -- judge01` | "Frozen baseline, scratch copy" | `fixer.json` `oldPass/newPass` |
| 7 | SonarQube check bound to exact commit; draft stays draft until pass | GitHub check on PR head `[verify at record time]` | "Exact-revision gate · import prepared, never run" | `docs/sonar-import.md` honesty card |
| 8 | One-line diff + draft PR #1 | PR #1 `[confirm still draft/open]` | "Draft only · human decides" | `example/forward.js` vs `fixtures/forward.js` |
| 9 | Kill mid-Fixer, resume, one reservation/one handoff | `npm run drill:fixer` / `evidence/crash-drill.jsonl` | "Recorded drill — separate run, not spliced" | `assets/pull-the-plug.svg` + trace excerpt |
| 10 | Morning Report scroll: verdict → arms → crew → limits | `evidence/morning-report.html` sample | "Sample from `proof03`" | `evidence/morning.html` |
| 11 | Preflight 256 slots; night command; status card | `npm run preflight -- fill01` | "Endurance: 36 windows, 4,320 probes, 6 h 10 m (`evidence/shift01`) · 256-slot night: control 0 · original 256 busy, queue 35, 35 failed · repaired 0 (`evidence/night01`)" | README status section |
| 12 | End card: repo URL, quick-start command, MIT | — | "`npm run proof -- judge01` — under 5 min, no tokens" | — |

**Recording checklist:** fresh checkout dry run first; terminal font ≥ 16 pt;
hide tokens, private paths and unrelated tabs; no unreviewed run evidence on
screen; captions on; export ≤ 170 s; keep the raw recording and the exact
commit it was made from.

## 3. Hackathon submission description (draft)

**Slow Burn — proof by morning, not claims.**

Some bugs only show up after hours. In unjs/httpxy #199, a client that
disconnects while middleware is still working leaves its upstream socket
never returned; after enough abandoned requests the pool is exhausted and
every healthy request waits forever, with no error logged. Slow Burn turns
the night into the instrument for exactly this class of slow resource leak.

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
queued / 0 failed; original climbs to 6/6 busy, queue peak 35, 35/60 normal
requests failed with the upstream healthy throughout; Tirion's one-line
guard (`if (res.destroyed || res.writableEnded) return;`) returns every arm
metric to zero, with the same lifecycle test red before and green after. A
recorded mid-Fixer SIGKILL drill resumes from Omega checkpoints with one
model reservation and one handoff. Judges can replay the whole pipeline
offline in under five minutes (`npm run proof -- judge01`, no tokens) or run
it live with Tirion.

Honest limits: this is evidence-based repair of a known, reporter-diagnosed
issue, not independent discovery; the accelerated profile is not the
overnight run (the 256-slot `night01` result is in `evidence/night01`: one machine, one seed, a 3 h lab upstream keep-alive); the
four-slot endurance run in `evidence/shift01` soaks the guarded proxy and
does not test the leak; the SonarQube
external-issue import (SB001 + Scout report) is prepared but has never run
and does not feed the gate — the working gate is automatic analysis bound to
the exact commit.

Built with Tirion (main build tool; also Detective/Fixer in live runs and
author of `test/guard.test.js`), Claude Code (review and PRs #2 onward from
17 Dec), Omega and SonarQube Cloud. MIT licensed. `[REPO URL]` ·
`[DEMO VIDEO URL]`

## 4. Social drafts (do not publish yet)

**X (single post):**

> Some bugs only show up after hours. 🔥 Slow Burn leaves an Omega crew
> soaking a real proxy overnight, lets Tirion propose a one-line fix, gates
> it with SonarQube — and you wake up to proof, not claims. 6/6 slots
> exhausted, queue 35 → 0. [REPO URL] #NightShift

**X (optional follow-up):**

> The honest bits: known httpxy bug (reporter gets the credit), accelerated
> proof labelled as such, raw model output never runs, draft PR only — a
> human decides. Replay it yourself in <5 min, no tokens:
> `npm run proof -- judge01`

**LinkedIn:**

> 🔥 Slow Burn — my Night Shift hackathon build.
>
> A client hangs up. A socket is never returned. The pool quietly fills —
> until every healthy request waits forever, with no error logged. That is
> unjs/httpxy #199, and a five-minute test never sees it.
>
> So I gave it the night. An Omega crew soaks a real httpxy pool next to a
> healthy control and measures the failure (6/6 slots busy, queue peak 35,
> 35/60 normal requests failed — upstream healthy throughout). Tirion
> diagnoses from the evidence and proposes a constrained one-line guard;
> raw model output never runs. An independent verifier replays it under
> fresh controls, SonarQube Cloud gates the exact commit, and the result
> lands as a draft PR for a human to decide. Kill it mid-fix and Omega
> resumes from checkpoints without re-buying the model turn.
>
> What you wake up to is a Morning Report: verdict, evidence, what went
> wrong, and what the run can't tell you.
>
> Honest limits, on the record: known bug, reporter-diagnosed; the proof
> above is the accelerated profile; the 256-slot night run left the original at
> 256 of 256 busy with 35 failed requests and the guarded arm at zero;
> the Sonar external-issue import is prepared but not yet run.
>
> Try the replay (under 5 minutes, no tokens): [REPO URL]
> Demo: [DEMO VIDEO URL]
>
> Built with Tirion, Omega, SonarQube Cloud and Claude Code for the
> WeMakeDevs Night Shift hackathon. #NightShift #WeMakeDevs

## 5. Sponsor feedback (honest draft — builder's own words to confirm)

**Tirion.** What worked: tools-disabled, single-request turns are exactly
the right shape for a constrained repair step — the Detective ranked
"dispatch" with high confidence from counts alone, and the Fixer's predicate
passed the grammar on attempt 1 in `proof03`. Tirion was also the main build
tool, and it wrote `test/guard.test.js` in a tool-disabled session.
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

**SonarQube Cloud.** What worked: automatic analysis + the GitHub check
gave us an exact-revision gate we could bind a draft-PR flow to — "pass at
this commit or stay a draft" is a clean, enforceable rule. Friction:
automatic analysis cannot ingest external reports, so our measured SB001
finding and Scout ESLint report need a second, CI-analysed project to
import — that split (and not being able to run both analyses on one
project) is the main reason the import is still prepared-but-never-run
rather than demonstrated. A supported path to attach external issues to an
automatically analysed project, or clearer guidance on the two-project
pattern, would directly help tools like this one.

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
   (about 6 h 36 m, 264 cycles per arm): control 0 busy and 0 failed;
   original 256 of 256 busy, queue 35, 35 normal requests failed with a
   healthy upstream; repaired 0 / 0 / 0 across 256 cancellations. Its
   evidence folder is `evidence/night01/` with hashes.
4. **Why should I believe the queue numbers?** Raw per-cycle JSONL for all
   three arms is committed in `evidence/`, with seed, Node version, lockfile
   and module hashes in `meta.json`; `packet.json` shows busy 1→6 and queue
   0→35. Replay it: `npm run proof -- judge01`.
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
14. **Did Sonar ingest your SB001 leak finding?** Not yet. Automatic analysis
    can't read external reports; the CI import is prepared, inert without
    secrets, has never run, and doesn't feed the gate
    (`docs/sonar-import.md`). We claim the gate binding, not the import.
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
18. **What did AI write here?** Disclosed in the README: Tirion was the main
    build tool (and wrote `test/guard.test.js`; Detective/Fixer in live
    runs); Claude Code reviewed and made PRs #2 onward from 17 Dec; commits
    are authored under the owner's account.
19. **Can I run this on my machine in five minutes?** Yes — Node ≥ 24,
    `npm ci --ignore-scripts`, `npm test`, `npm run proof -- judge01`. No
    accounts or tokens for the recorded replay; live mode needs a configured
    Tirion (set `SLOW_BURN_TIRION` if it isn't on PATH).
20. **What would you do with another week?** `[Owner to confirm.]` Candidates
    already scoped in the docs: run the Sonar CI import end-to-end and verify
    the gate actually moves; more Scout rules/fixtures before claiming
    precision; additional leak classes beyond socket-pool exhaustion. Not
    claimed as done anywhere in this package.
