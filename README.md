<div align="center">

# 🔥 Slow Burn

**Some bugs only show up after hours. We use the night to find them.**

<a href="https://cdn.jsdelivr.net/gh/YashasviThakur/slow-burn@85cd261dd04cb1d1531b2f23cf46896b02be07ef/docs/slow-burn-intro.mp4"><picture><source media="(prefers-reduced-motion: reduce)" srcset="assets/slow-burn-intro-still.webp"><img width="880" alt="52-second intro: a healthy-looking server stops answering after 2 h 10 min, the crew finds the leak and fixes it, the plug is pulled halfway, and the run finishes with nothing stuck" src="assets/slow-burn-intro.webp"></picture></a>

<sub>🔇 Plays without sound. Click it to watch with sound.</sub>

<img alt="Node.js 24 or newer, night run on 26.2.0" src="https://img.shields.io/badge/Node-%E2%89%A524-339933?logo=node.js&logoColor=white">
<img alt="Omega agents" src="https://img.shields.io/badge/Agents-Omega-f0883e">
<img alt="Tirion fixer" src="https://img.shields.io/badge/Fixer-Tirion-8957e5">
<img alt="SonarQube Cloud gate" src="https://img.shields.io/badge/Gate-SonarQube_Cloud-4e9bcd">
<img alt="Night Shift hackathon" src="https://img.shields.io/badge/Night_Shift-Hackathon-e3b341">
<a href="https://sonarcloud.io/summary/new_code?id=YashasviThakur_slow-burn"><img alt="Live SonarQube Cloud quality gate" src="https://sonarcloud.io/api/project_badges/measure?project=YashasviThakur_slow-burn&metric=alert_status"></a>

</div>

**[▶️ Watch the complete demo, 2 min 57 s](https://cdn.jsdelivr.net/gh/YashasviThakur/slow-burn@85cd261dd04cb1d1531b2f23cf46896b02be07ef/docs/slow-burn-demo.mp4)** · [Previous cut, 2 min 49 s](docs/slow-burn-demo-fallback.mp4) · **[Read the one-page judge report](docs/judge-report.md)**

## ☀️ Morning report

<a href="MORNING-REPORT.md"><img width="720" alt="Two canteens of 256 stools that differ by one stool. Which one would you have paged someone for?" src="assets/morning-report.svg"></a>

**[Find the empty stool, then read the report](MORNING-REPORT.md)**: what ran, the one line the Fixer proposed, what went wrong and what needs you.

**What Tirion built.** The guard regression test [`test/guard.test.js`](test/guard.test.js); the SonarQube fixes in [PR #23](https://github.com/YashasviThakur/slow-burn/pull/23) and [PR #27](https://github.com/YashasviThakur/slow-burn/pull/27) (the PR #27 session is the build shot in the demo); the h3 repair in [PR #25](https://github.com/YashasviThakur/slow-burn/pull/25) and its deterministic reproduction in [PR #33](https://github.com/YashasviThakur/slow-burn/pull/33); the night-export verifier and its tests in [PR #44](https://github.com/YashasviThakur/slow-burn/pull/44); and the offline Morning Report PDF renderer. In live runs every Detective and Fixer turn is a Tirion turn, including the SB001 candidate. Other tools built more of the code by commit count; [who built what](docs/authorship-evidence.md) has the evidence.

**Your upstream is healthy. Your proxy has run out of sockets.**

A client hangs up and a socket is never returned
([unjs/httpxy #199](https://github.com/unjs/httpxy/issues/199)). A five-minute test never sees it, so
Slow Burn soaks a real httpxy 0.5.6 pool overnight. In `night01`, deterministic measuring ran
4 h 24 m (control and original arms, 2 h 12 m each); the Detective and Fixer then took 27 s
(two Tirion turns), and the guarded arm ran 2 h 12 m after that — 6 h 36 m of arms in total.
The original code filled all 256 sockets and 35 normal requests timed out at the 450 ms
client deadline — all 35 in the final 2 minutes of that arm, after 130 minutes with zero
errors. That 130 minutes is design-set, not a natural failure time (see below). Queue peak 35
is a separate count, never added to the 35 timed out. The same cancellations with the
one-line guard Tirion proposed produced zero timed out. The healthy control stayed flat, and a human decides
whether to merge. This is a lab setting: the upstream keep-alive is held at 3 hours. With Node's stock 5 s
default the 256-slot preflight filled only 19 slots ([sensitivity](docs/keep-alive.md)). [Inspect the raw traces and the exact guard yourself](docs/evidence-inspectability.md).

**[Morning Report](MORNING-REPORT.md)** · [one-page PDF](evidence/night01-Morning-Handover.pdf) (re-rendered from the unchanged run;
[original](evidence/night01-Morning-Report.pdf)) · **[Overnight log](evidence/night01/trace.jsonl)**

**Continuity check.** From the first to the last sample of the three completed `night01` arms, 792 observations span 6 h 35 m 49.907 s. The largest gap is 49.364 s. The [segment list](evidence/night01/segments.json) also records an earlier interrupted launch. [Two additional runs](docs/recovery-report.md) test recovery across a shutdown and are reported separately.

**Pull the plug yourself.** `git clone` this repository (not the ZIP), install Node 24 or newer, then run
`npm ci --ignore-scripts` and `npm run judge`. No API keys.

| Newest proof | What ran | Result | Limit |
| --- | --- | --- | --- |
| [night04](evidence/night04/) | 256-slot soak; the coordinator was killed during a live Fixer call | Resumed without sending that call again. A second call proposed the guard, it passed verification, and the guarded arm held 0 busy and 0 timed out | The first reply was lost. Same lab keep-alive setting |
| [Second Sonar loop](evidence/runner-import/) | Sonar reported an unused import; Tirion, tools disabled, proposed deleting it; Omega promoted it | The issue closed as fixed. The gate passed before and after | A lint finding, not the leak. The gate did not change state |
| [Second target](evidence/dictionary-crew/) | `fast-deep-equal` 3.1.3 threw on two equal null-prototype dictionaries; the same crew with two tools-disabled Tirion calls | 5 exceptions before; 13 of 13 cases pass after, in a scratch copy | Listed cases only. No upstream PR, installed package unchanged |

## 🔁 From finding to merged fix

Two real runs, each shown only as far as it went.

```mermaid
flowchart LR
  subgraph A["Sonar loop, merged"]
    direction LR
    a1[Sonar finding] --> a2[Tirion proposal] --> a3[Gate and CI pass] --> a4["PR #23 merged"]
  end
  subgraph B["SB001 loop, verified"]
    direction LR
    b1[SB001 finding] --> b2[Tirion proposal] --> b3[Omega verification] --> b4[Gates pass] --> b5["Guard already in PR #48"]
  end
```

[PR #23](https://github.com/YashasviThakur/slow-burn/pull/23) had no Omega step. In [SB001](evidence/sb001-bbfe3af3/) the prompt disclosed the guard, so it is not a blind discovery. No new PR was opened, the fixture is unchanged and the finding stays open.

The newest proofs are in the table near the top of this page.

## 📉 The proof, up front

![Schematic chart: healthy requests decline as the pool exhausts, and stay flat after the guard](assets/proof-chart.svg)

Three arms, same seeded traffic, each in its own process with a fresh pool.
Recorded live run **`proof03`** (accelerated six-slot profile, Node v26.2.0,
seed 172026 — raw data in [`evidence/`](evidence/)):

|  | Busy slots | Queue peak | Timed out at the 450 ms deadline |
| --- | --- | --- | --- |
| ✅ Control, no cancellations | 0 every cycle | 0 | 0 / 60 |
| ❌ Original proxy | climbs 1 → **6 of 6**, one per cancellation | **35** | **35 / 60** |
| ✅ Tirion's one-line guard | 0 every cycle | 0 | 0 / 60 |

The guard is one line — `if (res.destroyed || res.closed || res.writableEnded) return;` —
and the same lifecycle test fails on the original integration and passes on
the guarded one ([`evidence/fixer.json`](evidence/fixer.json): `oldPass: false`,
`newPass: true`). The upstream stayed healthy throughout (direct probes OK),
so this is pool exhaustion, not an outage. A bigger pool only delays the
hang. How the numbers are decided: [measurement protocol](proof/protocol.md).

📄 **Read the result like a human:** [Morning Report](MORNING-REPORT.md) · [HTML sample](evidence/morning-report.html) ·
[recorded `proof03` report](evidence/morning.html) (clone to open the HTML pages) ·
[evidence, scorecard and limits](docs/evidence-and-limits.md)

## 🌃 The real night: `night01` (256 slots)

Live run on the pinned commit `4dc6715` (Node v26.2.0, Windows, AC power): three arms back to back,
264 cycles of 30 s per arm (2 h 12 m each), about 6 h 36 m of arms in total. Raw data and hashes: [`evidence/night01/`](evidence/night01/). Read the report: [PDF](evidence/night01-Morning-Report.pdf) (the HTML is stored as [`morning.html.txt`](evidence/night01/morning.html.txt), same bytes, so static analysis does not count its template as duplicated code; rename to `.html` to open).

|  | Busy slots (max) | Queue peak | Timed out at the 450 ms deadline | Upstream |
| --- | --- | --- | --- | --- |
| ✅ Control, no cancellations | 0 | 0 | 0 | healthy |
| ❌ Original proxy | **256 of 256** | **35** | **35** | healthy |
| ✅ Tirion's guard (256 cancellations) | 0 | 0 | 0 | healthy |

![Occupancy chart from the raw night01 logs: original busy slots climb 1 to 256 of 256; control and guard stay at 0](assets/night01-occupancy.svg)

Arms ran **sequentially** (264 × 30 s = 2 h 12 m each; the original arm above is 2 h 12 m of the
6 h 36 m total). Errors by cycle, from the raw logs — cycles 0–259: **0 errors in all three arms**;
original arm cycles 260–263: **5, 5, 10, 15** (35 timed out at the 450 ms deadline in the final 2 minutes), busy 256 of 256,
queue 5 → 10 → 20 → 35. Queue peak 35 (requests waiting) and 35 timed out (total timeout errors) are separate
counts, never added. Raw traces:
[control](evidence/night01/control-1797543196921.jsonl) ·
[original](evidence/night01/before-1797551113554.jsonl) ·
[guard](evidence/night01/after-1797559057705.jsonl).
Exact guard, at `fixtures/forward.js` line 3:
`if (res.destroyed || res.closed || res.writableEnded) return;`
([candidate](evidence/night01/candidate.js)). That timing is design-set, not a natural failure time: one cancellation per 30 s cycle into
256 slots, after 5 warmup cycles, fills the pool at cycle 260 by construction; what the run
proves is that nothing errors before then and the guard arm never fills. Full decision record, separate-artefact labels
(crash drill, PR #23) and replay-vs-Sonar roles:
[docs/evidence-inspectability.md](docs/evidence-inspectability.md).

The Detective ranked the dispatch line as the cause from measured counts; the Fixer's first attempt, `if (res.destroyed || res.closed || res.writableEnded) return;`, passed independent
verification (frozen regression red→green, 7 / 7 lifecycle checks, 0 held-out failures). The split,
plainly: 4 h 24 m of deterministic measuring (control, then original), 27 s of Detective and Fixer
(two Tirion turns, about $0.013 estimated), then the 2 h 12 m guarded arm. Ends at **human review,
no merge**. Caveats: one machine, one seed, a 3 h lab upstream keep-alive, and a known upstream bug.
An earlier interrupted launch (0 rows) is recorded as such in `segments.json`; it is not the 27 s above. One Omega internal log (`crew/promotion/decisions.jsonl`) holds the local temp path,
so it is left out of the export and listed with its hash under `omitted` in the manifest.

## 🧺 A second target, a work queue and a Sonar loop

```bash
npm run queue -- night02            # offline replay of both targets; add --live for Tirion
```

- **h3 1.15.11:** a node middleware that returns without `next()` for an already-gone client leaves its
  promise unsettled forever (measured: control 0 retained, original 20 of 20, repaired 0). The repair is a
  different shape, `if (res.destroyed) return next();`. Reproduced here on a small fixture; it is not a
  reported upstream bug. This target uses a compact in-process measurement, not the long soak protocol.
- **Lesson memory:** guards the Verifier rejects are kept in Omega's hash-chained event log
  (`runs/memory/`) and not verified again on a later run.
- **Sonar loop:** `npm run sonar:loop -- s1 --pr N [--open]` hands open findings to Tirion and opens a
  draft PR that the gate judges. It cannot edit tests, the verifier, the grammar, fixtures or CI. It is
  unit-tested with stand-ins and has run live on one real finding ([draft PR 23](https://github.com/YashasviThakur/slow-burn/pull/23): gate passed, 0 new issues). Findings in HTML are skipped.

## 🛡️ We attacked our own verifier

`npm run redteam` runs every guard the grammar admits (1,582) against both verifiers
([results](evidence/redteam.json)). A guard's result depends only on where it skips, so the real
verifier runs once per distinct behaviour.

| Target | Pass what the Fixer is told | Then rejected by hidden checks | Accepted |
|---|---:|---:|---:|
| httpxy | 330 | 264 | 66 |
| h3 | 330 | 94 | 236 |

The first attack found a hole in our own checks: guards using `req.destroyed` passed, although they
drop a live request whose body was already read. Both verifiers gained that case. "Accepted" means
these checks pass, not that the guard is proven correct. Runs recorded before this change used the
smaller check set.

`npm run night -- <id> --live --night --draft` restarts a queue that dies without a person, and ends a
verified repair as a draft pull request that the Sonar gate judges. After a machine shutdown, an operator must restart the command. [See the two recovery traces](docs/recovery-report.md).

## ▶️ Judge quick-start (about 5 min, no accounts or tokens)

![Animated terminal: clone, install, test, run the three-arm proof, open the morning report](assets/quickstart-terminal.svg)

```bash
git clone https://github.com/YashasviThakur/slow-burn.git
cd slow-burn
npm ci --ignore-scripts        # Node 24 or newer; the night run needs 26.2.0 (.nvmrc)
npm run proof -- judge01       # three-arm replay, about a minute
npm run regression -- judge01  # same test: red on original, green on guard
npm run judge                  # pull the plug mid-run and watch it resume, about 3 minutes
npm test                       # optional: the full suite, 5 to 6 minutes on CI
```

Open `runs/judge01/morning.html`. Expected: control flat at 0, original
climbs to 6/6 busy with a growing queue, guarded arm back to 0 — ending at
**human review, no automatic merge**. Use a new run name to collect fresh
evidence; reuse a name only to resume the same run.

## 🌙 How the night crew works

Before the Fixer is asked, the run saves a small leak test (`runs/<id>/leakcheck.mjs`) that must fail on the
original code; the same file must pass on the verified guard (`leak-before.json`, `leak-after.json`). The
`night01` and `night02` evidence was recorded before this step existed and does not contain it.

![Animated pipeline: Omega checkpoints, soak, Tirion fixes, verifier replays, morning report](assets/crew-pipeline.svg)

| Who | Job | Guardrail |
| --- | --- | --- |
| 🔭 **Scout** | Deterministic ESLint rule flags the risky dispatch line | Not an agent, no budget — same input, same output |
| 🧪 **Soak** | Control vs original vs candidate, serially, fresh pool per arm | Loopback only; never load-tests anyone else's service |
| 🤖 **Tirion Detective** | Ranks the cause from measured counts | Tools disabled; sees an evidence packet, not the repo or credentials |
| 🛠️ **Tirion Fixer** | Proposes one response-lifecycle predicate | Strict grammar; **raw model output never runs** — only the grammar-checked predicate rebuilt from a fixed template executes |
| ✅ **Verifier** | Re-runs the frozen regression in a scratch copy | Model-free; Omega's ground-truth receipt must say `promote` before the candidate is measured |
| 🚦 **SonarQube Cloud** | Quality gate on the committed code | Must pass at the **exact measured commit** before a draft is marked ready; stale or neutral verdicts block |
| 👤 **Human** | Reads the Morning Report, decides | Draft PRs only, no automatic merges, ever |

**Omega** is the shift supervisor: Detective, Fixer and Verifier run as
Omega agent processes in a `night-shift` society, each with its own budget
and memory scope, and every stage is checkpointed to a journal
(`runs/<id>/omega.json`, receipts in `runs/<id>/*.omega.json`). Kill the
process mid-stage and the same command resumes without redoing finished
work — or re-spending on it.

### SB001 live loop at [`bbfe3af3`](evidence/sb001-bbfe3af3/)

Slow Burn [imported the leak finding](https://github.com/YashasviThakur/slow-burn/actions/runs/50801897060)
into a separate SonarQube Cloud CI project and read back [one open SB001 on line 3 of the frozen fixture](evidence/sb001-bbfe3af3/sb001-issue.png).
The poll checked the same revision before and after the query.

[PR #48](https://github.com/YashasviThakur/slow-burn/pull/48) had already added `res.closed` to the example and a closed-only regression test.
The [live prompt](evidence/sb001-bbfe3af3/prompt.txt) showed Tirion that guard.
Tirion returned the same three checks for the fixture in one tools-disabled call.

```js
if (res.destroyed || res.closed || res.writableEnded) return;
```

The frozen regression and Tirion’s case both failed on the original and passed on the candidate.
[All eight lifecycle checks passed](evidence/sb001-bbfe3af3/verification.json), including six held out.
[Omega promoted the candidate](evidence/sb001-bbfe3af3/verifier.omega.json).
The example already had the guard, so no new draft opened. The frozen fixture stays unchanged and SB001 stays open.

Both [automatic analysis on main](evidence/sb001-bbfe3af3/automatic-gate.png) and the
[separate import gate on master](evidence/sb001-bbfe3af3/ci-gate.png) passed at `bbfe3af3`.
The main gate also [passed at `4b0b305c`](evidence/sonar-gate-4b0b305c.png), the commit just before that screenshot was added.
The draft flow checks the automatic gate at the exact PR head. [How the projects differ](docs/sonar-import.md).

## 🎞️ Live vs recorded — know which you're watching

| Mode | Command | Model calls | What it proves |
| --- | --- | --- | --- |
| **Recorded replay** (judge path) | `npm run proof -- judge01` | None — replays the recorded guard | The measurement and verification pipeline, end to end, offline |
| **Live, accelerated** | `npm run proof -- demo01 --live` | ≤ 4 Tirion turns, reserved + budget-checked | Fresh Tirion diagnosis and fix, same controls |
| **Live night shift** | `npm run proof -- overnight01 --live --night` | Same cap, spread over 6 h+ | 256 slots, 30 s cycles, unattended — see status below |

Spend is capped hard: at most four single-request turns, each reserved and
budget-checked *before* it spawns, charged at recorded usage where available
and an estimate where not (`proof03` used 2 turns, ≈ $0.0065 estimated).
Member spend is recorded after a call returns, so a budget breach stops the
process then — nothing can interrupt an in-flight model call. This is a hard
call cap and an estimated spend policy, not a provider billing ceiling.

## 🔌 Pull the plug (crash-recovery demo)

![Animation: killed mid-stage, the shift resumes from Omega checkpoints](assets/pull-the-plug.svg)

**One command for judges** (offline, no tokens): `npm run judge` starts a proof run, kills it during the leak
measurement, starts it again, and checks that finished work was not repeated.

```bash
npm run drill            # SIGKILL mid-measurement; resumes, finished stages not repeated
npm run drill:fixer      # live: SIGKILL after Tirion's candidate, before Omega commits it
```

The recorded mid-Fixer drill ([`evidence/crash-drill.jsonl`](evidence/crash-drill.jsonl))
shows the interesting case: the Fixer stage is entered twice, but there is
**one** model reservation and **one** handoff — the staged candidate is
reused, not re-bought. That drill is separate from `night02`, which was killed by hand
during its control arm and restarted by hand; the mid-Fixer kill is the drill, not `night02`. A dead process can't recover live sockets, so a
crashed arm restarts with a fresh pool; windows are never spliced.

## 🌃 Run the full night

```bash
npm run preflight -- fill01                 # ~2 min, no model calls: fills all 256 slots, checks Node, fd limit, Tirion, clean tree
npm run proof -- overnight01 --live --night # 256 slots, 30 s cycles, 6 h+ (clean checkout, AC power, lid open)
```

Re-run the same command to resume after a crash. New runs stay out of git
(the `night01` log is committed in [`runs/night01-log/`](runs/night01-log/));
when a night run ends it copies itself into `evidence/<id>/` with a
`MANIFEST.json` of SHA-256 hashes, refusing anything that looks like a
credential or a private machine path, and never overwriting an existing
evidence folder. Review it, then commit. For any other run:
`npm run export -- demo01` (add `--replace` to redo deliberately).

## ⚠️ Limits, stated plainly

- **Known bug, not a discovery.** The issue reporter found the leak and
  suggested the guard; Slow Burn is evidence-based repair of a known report.
  The agents never see the issue text, the repo, tests or tools — and the
  fix space is deliberately constrained to response-lifecycle predicates.
- **Accelerated ≠ overnight.** `proof03` is six slots at ~1.1 s cycles. The
  256-slot, 30 s-cycle night profile is the same protocol at real scale —
  the 256-slot night is shown separately above (`night01`); the four-slot endurance run in
  [`evidence/shift01/`](evidence/shift01/) is not that experiment. We will not label the mini run as the night.
- **A later live run stopped at the Fixer.** `night03` measured the control and the leak over 264 cycles each, then the Fixer got no model reply because the provider usage limit was reached. Result `found, not fixed`; no after arm and no supervised kill. Details and hashes: [`evidence/night03/`](evidence/night03/). [`night04`](evidence/night04/) later completed the kill, resume and verified guard.
- **Assumptions that matter.** The local upstream keeps idle connections
  open (60 s mini / 3 h night); stock keepalive can release slots before
  saturation. See the [two-seed keep-alive comparison](docs/keep-alive.md). A 450 ms client deadline bounds the claim — a bounded timeout
  is not proof of an infinite hang. One local service, one seed.
- **Scout's precision is fixture-scoped.** 3/3 labelled lines across four
  fixtures is not production leak precision.
- **The two Sonar projects are separate.** Imported findings do not feed
  the automatic gate that the draft flow checks.

## 🧯 Troubleshooting

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| Results don't change after editing code | Finished stages are cached under the run name | Use a new run name |
| Run won't resume / inputs rejected | Prior summary hashes don't match changed inputs | Investigate, then start a new name |
| `Missing supported installation of tirion` | Tirion not on PATH or in a usual install folder | Set `SLOW_BURN_TIRION` to its absolute path (no machine-specific fallback exists) |
| Draft stays a draft / review on hold | Sonar check missing, stale, neutral or failed at that commit | Wait for analysis at the exact head commit; use a new name per revision |
| Night run stops early | Machine slept or lost power | AC power, sleep disabled, lid open; resume with the same name and flags |
| Two processes, same run name | One process per name is required | Stop the duplicate before resuming |

Tirion, `gh` and `git` are found in the usual install locations or on PATH;
override any of them with `SLOW_BURN_TIRION`, `SLOW_BURN_GH` or
`SLOW_BURN_GIT` set to an absolute path.

## 🧰 How it was built

Built with Tirion, Claude Code, Codex and Muse; agents run on Omega 1.5.0; gated by SonarQube Cloud.

- 🛠️ **Tirion** built parts of this project and works inside the crew: in live runs the Detective and Fixer are Tirion turns, and Tirion wrote `test/guard.test.js`. The recount below credits Tirion with 14 commits and lists two mixed contributions separately.
- 🤖 **Claude Code** implemented most of the changes in that snapshot, including the frozen regression baseline, the three-arm proof, the 256-slot preflight, the Omega crew, the SonarQube import workflow and the Morning Report rework. After the run it also built the [spot-the-difference morning report](MORNING-REPORT.md); the idea came from a Codex agent.
- 🧑‍💻 **OpenAI Codex** built the initial scaffold, integrated the proof in PR #15 and implemented SB001 and night03 in PR #35. The owner attributes the first 13 commits to Codex. Git metadata leaves them unattributed.
- 🎨 **Muse** did presentation and reporting work: 3 counted commits, PR #13 (Morning Report redesign, judge audit, README and demo package).
- 🎬 **Demo video:** HyperFrames (animation), ffmpeg (editing) and Microsoft's Neerja voice through edge-tts (voice over).
- ⚙️ **GitHub Actions** runs the tests on Windows and Ubuntu.
- 🧾 **Evidence trail:** [who built what, with citations](docs/authorship-evidence.md) — verified Tirion sessions/files/tests/PRs, and Claude Code's, Codex's and Muse's roles, including where the record runs out.

| Attribution, by the record (non-merge commits) | Commits |
| --- | ---: |
| Tirion | 14 |
| Claude Code | at least 69, plus 3 by session |
| Codex | 19 |
| Muse | 3 |
| Mixed Tirion and Codex | 2 |
| Unattributed | 24 |
| **Total** | **134** |

- 🚦 **SonarQube Cloud** checks pull requests. Slow Burn's own draft flow waits for a passing gate on the exact head commit before marking a draft ready; merging is always a human decision.

## 📍 Status (after night01)

✅ Three-arm proof (`proof03`, recorded above) · offline mini proof in tests · kill-and-resume drills ·
live Tirion diagnosis and guard · Sonar gate check · draft PR flow ([PR #1](https://github.com/YashasviThakur/slow-burn/pull/1), one line, human review) ·
**original four-slot endurance run: 36 windows, 4,320 / 4,320 probes passed, 6 h 10 m, longest gap between probes 18.59 s** —
raw log and per-window hashes in [`evidence/shift01/`](evidence/shift01/), re-checkable with `npm run verify:shift`
(this run soaks the *guarded* proxy; it is endurance evidence, not the leak experiment) ·
256-slot preflight passed · **256-slot live night `night01`: control 0, original 256 busy / queue peak 35 / 35 timed out at the 450 ms deadline (separate counts), repaired 0** ([`evidence/night01/`](evidence/night01/))
✅ Public repo
✅ Demo video ([docs/slow-burn-demo.mp4](docs/slow-burn-demo.mp4))

<div align="center">

**[📖 How it works](docs/how-it-works.md)** ·
**[🧾 Evidence, scorecard and limits](docs/evidence-and-limits.md)** ·
**[🎬 Demo package](docs/demo-package.md)** ·
**[🐛 The upstream issue](https://github.com/unjs/httpxy/issues/199)**

Built for **Night Shift**: leave the crew running overnight, wake up to proof. ☀️

MIT licensed — see [LICENSE](LICENSE).

</div>
