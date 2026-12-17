# 🔥 Slow Burn

> This page describes the first four-slot replay lab (`npm run replay`, `npm run night`). The three-arm v2 proof that the README leads with is described in [Evidence, scorecard and limits](evidence-and-limits.md) and [the measurement protocol](../proof/protocol.md).

### Can a healthy request still get through after downstream cancellations?

![Slow Burn animation: cancelled requests exhaust a four-slot proxy pool and a healthy request hangs; after the verified guard, healthy requests keep flowing through the night shift](../assets/slow-burn-demo.svg)

<p align="center">
  <img alt="Node.js 24 or newer, tested on 26.2.0" src="https://img.shields.io/badge/Node-%E2%89%A524-339933?logo=node.js&logoColor=white">
  <img alt="Omega agent framework" src="https://img.shields.io/badge/Agents-Omega-f0883e">
  <img alt="Tirion coding agent" src="https://img.shields.io/badge/Fixer-Tirion-8957e5">
  <img alt="SonarQube Cloud quality gate" src="https://img.shields.io/badge/Quality_gate-SonarQube_Cloud-4e9bcd">
  <img alt="Night Shift hackathon" src="https://img.shields.io/badge/Night_Shift-Hackathon-e3b341">
</p>

Some bugs only appear after hours of running. A client hangs up, a socket is
never returned, a pool quietly fills — and eventually every healthy request
waits forever, with no error logged. A five-minute test never sees it.

**Slow Burn uses the night as the instrument.** A small crew of agents soaks a
real service under repeated cancellations, measures the failure, asks Tirion
to diagnose and propose a constrained fix, then replays the candidate under
fresh controls to prove it — all checkpointed by Omega so the shift survives
being killed mid-job. In the morning you get a Morning Report, not a claim.

> **Status (17 Dec 2026):** the regression lab, replay/recovery drill,
> endurance windows, live Tirion handoff and SonarQube review check are
> working. A logged six-hour unattended agent shift and making this
> repository public are still to be demonstrated before submission. This
> README says plainly what is proven and what is not.

## Contents

- [The problem](#the-problem)
- [How the crew works](#how-the-crew-works)
- [Quick start](#quick-start)
- [Command cheat sheet](#command-cheat-sheet)
- [Replay and recovery](#replay-and-recovery)
- [Endurance checks](#endurance-checks)
- [Live investigation and repair](#live-investigation-and-repair)
- [Review against SonarQube Cloud](#review-against-sonarqube-cloud)
- [The Morning Report](#the-morning-report)
- [Safety and trust boundaries](#safety-and-trust-boundaries)
- [Current limits](#current-limits)
- [Troubleshooting](#troubleshooting)
- [Updating the demo animation](#updating-the-demo-animation)
- [Acknowledgements](#acknowledgements)

## The problem

This is a loopback regression lab based on
[unjs/httpxy #199](https://github.com/unjs/httpxy/issues/199): when a client
disconnects while the server is still doing work before proxying, the request
to the upstream is still dispatched and its socket is never handed back. After
enough abandoned requests (256 in the reported configuration), every later
request waits forever.

Slow Burn uses **real httpxy 0.5.6** with a reduced four-slot pool and a
simulated downstream close, so the failure is observable in minutes instead of
hours. It compares three cases side by side:

| Case | What it shows |
| --- | --- |
| Unchanged proxy | Cancelled requests consume slots; a healthy request can no longer get through. |
| Doubled capacity | A bigger pool only delays exhaustion — it does not fix the leak. |
| Local pre-dispatch guard | Dead responses are stopped before dispatch, so slots return and healthy requests flow. |

The mitigation follows the issue reporter's suggestion. No upstream changes
are made, and nothing here opens a pull request on the upstream project.

## How the crew works

```mermaid
flowchart LR
    A["🌙 Omega<br/>checkpoints every stage"] --> B["🧪 Soak<br/>repeated cancellations<br/>+ healthy probes"]
    B --> C["📏 Measure<br/>late dispatches, latency,<br/>healthy-probe counts"]
    C --> D["🤖 Tirion investigator<br/>diagnoses from counts"]
    D --> E["🛠️ Tirion fixer<br/>isolated, tools disabled"]
    E --> F["✅ Independent verifier<br/>fresh controls, two timings"]
    F --> G["☀️ Morning Report<br/>morning.html / morning.md"]
    G --> H["👤 Human review<br/>SonarQube gate must pass"]
```

| Role | Responsibility | Guardrail |
| --- | --- | --- |
| **Omega** | Runs the shift as checkpointed stages, journals results, resumes after interruption. | Incomplete stages restart with a fresh pool; finished results are hash-checked. |
| **Tirion investigator** | Diagnoses the failure from measured counts. | Tool-disabled session; it sees evidence, not credentials. |
| **Tirion fixer** | Proposes a small response-lifecycle predicate. | Isolated session; a strict parser converts only allowed conditions. Raw model output never runs — only the grammar-checked predicate reconstructed from a fixed template is executed. |
| **Verifier** | Replays the candidate against fresh controls under two timings. | Never given to the candidate worker; held-out trials stay held out. |
| **SonarQube Cloud** | Quality gate on the committed code. | Exact-revision match required; a stale or missing verdict blocks review. |
| **Human** | Reviews the Morning Report and decides. | No automatic merges, ever. |

The client disconnects after middleware starts. The "late" counter measures
`proxyReq` dispatches, not deliveries to the upstream. Each case uses a fresh
local pool.

## Quick start

### Prerequisites

- **Node.js ≥ 24** (developed and tested on **26.2.0**) with npm.
- Git, for cloning.
- Only for the live Tirion workflow: a configured **Tirion** installation
  (see [Live investigation and repair](#live-investigation-and-repair)).
- Only for the SonarQube review check: a SonarQube Cloud project analysing
  this repository, or an authenticated GitHub CLI (`gh`).

### Setup

```bash
git clone https://github.com/YashasviThakur/slow-burn.git
cd slow-burn
npm ci --ignore-scripts
npm test
```

`npm ci --ignore-scripts` installs exactly what `package-lock.json` pins —
httpxy 0.5.6 and the Omega packages — without running install scripts.

### Your first run (about a minute)

```bash
npm run replay -- shift1
```

Then open the generated report in your browser:

```text
runs/shift1/morning.html
```

Drag the slider to inspect each measured cancellation, and expand the
timeline to see restart boundaries. The SHA-256 fingerprint in the report
refers to the adjacent `summary.json`, so the evidence can be checked rather
than trusted.

### Try the pull-the-plug drill

```bash
npm run drill
```

This kills a real process in the second stage and verifies that the shift
recovers from its checkpoints instead of starting over.

## Command cheat sheet

| Command | What it does | Time |
| --- | --- | --- |
| `npm test` | Runs the full test suite (`node --test`). | Seconds |
| `npm run replay` | Omega runs four local checks and saves results in `runs/`. | ~1 minute |
| `npm run replay -- shift1` | Starts a named run. Reuse the name after interruption to resume. | ~1 minute |
| `npm run drill` | Kills a real process mid-stage and verifies recovery. | Seconds |
| `npm run night -- short1 --smoke` | One compressed endurance window with eight additional probes. | Minutes |
| `npm run night -- night1` | 36 isolated endurance windows. Allow over six hours, on AC power. | 6+ hours |
| `npm run night -- rehearsal01 --live --smoke` | Compressed full handoff, including two live Tirion turns. | Minutes |
| `npm run night -- shift01 --live` | The six-hour live version. Reuse the same name and flags to resume. | 6+ hours |
| `node src/cli.js case01 live` | One live investigation-and-repair cycle. | Minutes |
| `npm run review -- check1` | Read-only SonarQube Cloud gate check for a finished run. | Seconds |

Run names matter: finished results are cached, so **use a new name to measure
code changes**, and reuse a name only to resume the same run.

## Replay and recovery

- `npm run replay` — Omega runs four local checks and saves their results in
  `runs/`.
- `npm run replay -- shift1` — start a named run. Reuse the name after
  interruption.
- `npm run drill` — kill a real process in the second stage and verify
  recovery.

Omega checkpoints and journals each stage. Incomplete stages get a new pool
on restart. Finished results are cached, so use a new name to measure code
changes. Replay is deterministic. See the live workflow below for the
non-deterministic, model-driven path.

## Endurance checks

- `npm run night -- short1 --smoke` runs one compressed window with eight
  additional probes.
- `npm run night -- night1` schedules 36 isolated windows. Each window uses
  fresh control pools and two guarded trials with 60 healthy probes each,
  five seconds apart. Allow over six hours.
- Repeat the command with the same name to resume after a stop. Run one
  process per name. A stopped stage restarts with a new pool. Samples include
  the process ID.
- `runs/<name>/shift.json` records hashes of completed windows. Adjacent
  window folders contain `samples.jsonl`, `trace.jsonl`, `summary.json` and
  `morning.html`. No evidence is pushed automatically.

This is repeated local endurance testing. It does not represent a continuous
six-hour pool, live model activity or a qualifying hackathon submission — the
live shift below is the path that aims at that, and it still has to be
demonstrated end to end.

## Live investigation and repair

Run `node src/cli.js case01 live` with a configured Tirion installation
(`src/binaries.js` checks `SLOW_BURN_TIRION` first, then the usual install
folders, then the absolute entries on PATH).

This uses two model turns. Omega measures the failure and the capacity
control, sends the counts to a Tirion investigator, then sends the diagnosis
to an isolated Tirion fixer. Both sessions have tools disabled. A strict
parser converts a small set of allowed response-lifecycle conditions into a
predicate. Raw model output never runs; only the grammar-checked predicate reconstructed from a fixed template is executed. The verifier checks a completed
request and a closed response, then replays the candidate under two timings.
Open `runs/case01/morning.html` for the trace and the proposed guard.

A live result is a **proposal**. The GitHub quality gate covers committed code
only, and a human reviews before anything is included.

On 17 December the `livepilot` run proposed a destroyed-or-ended response
guard. It passed both trials and was reviewed before inclusion in
`src/guard.js`. Tirion also wrote `test/guard.test.js` in a tool-disabled
session; it was reviewed before execution.

### Run the full handoff

Use `npm run night -- rehearsal01 --live --smoke` for a compressed cycle, or
`npm run night -- shift01 --live` for the six-hour version on AC power. The
pilot uses two Tirion turns once per shift. Each Omega window replays the
validated predicate against fresh controls without paying for another model
call. Reuse the same name and flags to resume. The coordinator checks prior
summary hashes and rejects changed inputs. A failed model turn needs a new
name after investigation.

## Review against SonarQube Cloud

From a clean Git checkout, run `npm run replay -- check1`. After your
project's main analysis finishes, set `SONAR_PROJECT_KEY` and `SONAR_TOKEN`
in the environment, then run `npm run review -- check1`. The read-only check
requires an exact revision match and an OK quality gate for that analysis ID.
It updates `morning.html`. A missing revision, stale result or unavailable
service blocks review. No automatic merges. Use a new name for each new
revision.

Without `SONAR_TOKEN`, review reads the GitHub check through an authenticated
`gh` CLI. Only the SonarQube Cloud app on this project, on `main`, at the
measured commit can approve. A neutral check or missing verdict keeps the
report on hold.

> Never commit `SONAR_TOKEN` or any other credential. `.env*` files are
> git-ignored for a reason — keep secrets in your environment, not the repo.

## The Morning Report

Every run writes its evidence under `runs/<name>/`:

```text
runs/<name>/
├── morning.md      # shift index: healthy-probe counts, p95 latency, links
├── morning.html    # interactive report with slider and timeline
├── summary.json    # fingerprinted (SHA-256) results
├── samples.jsonl   # per-probe samples, including process ID
└── trace.jsonl     # stage journal, including restart boundaries
```

Open `runs/<name>/morning.md` for the shift index, healthy-probe counts,
95th-percentile latency and links to the live diagnosis and window reports.
Keep runs private until the logs have been reviewed.

The three-arm proof (`npm run proof`) writes its own `morning.html`. Under the charts
it reads like a note left for the morning shift, built only from the saved files:

- **The crew's night:** one line each for Scout (a deterministic ESLint step, not an agent process), Detective, Fixer, Verifier and SonarQube.
- **What went wrong tonight:** restarts, rejected Tirion turns, fresh target segments,
  control alarms, failed requests, missing cost records and a failed gate. A clean night
  says so, without claiming that nothing happened between samples.
- **Needs your attention:** the one decision that is yours, then anything that makes the
  run unfit as evidence.
- **What this run can't tell you:** the limits of one local service and one seed.

## Repository layout

```text
src/
├── lab.js        # the httpxy regression lab (four-slot pool, cancellations)
├── checks.js     # the four local checks Omega runs
├── cli.js        # replay / live entry point
├── night.js      # endurance windows and the full live shift
├── repair.js     # Tirion investigator → fixer handoff, strict parser
├── guard.js      # the reviewed pre-dispatch guard
├── gate.js       # SonarQube quality-gate verification
├── review.js     # read-only review check for a finished run
├── report.js     # Morning Report generation
├── report.html   # interactive report template
└── binaries.js   # absolute paths for git / gh / tirion (override, install folders, PATH)
test/             # node --test suite, including the recovery drill
assets/           # README animation
runs/             # generated evidence (git-ignored, never auto-pushed)
```

## Safety and trust boundaries

- **The agent never grades itself.** Tirion proposes; an independent verifier
  replays against fresh controls; SonarQube gates committed code; a human
  decides.
- **Raw model output never runs.** The fixer can only express a small set
  of allowed response-lifecycle conditions, converted by a strict parser into
  a predicate reconstructed from a fixed template; that reconstruction is the
  only thing executed.
- **Least privilege.** Candidate workers never receive the verifier, held-out
  trials, repository credentials or the gate token. Use a separate isolated
  workspace for generated candidates.
- **Local only.** The lab runs on loopback against a local pool. It does not
  load-test anyone else's service.
- **No automatic merges, no automatic pushes of evidence.** Reports wait for
  human review.

## Current limits

- The guard is a reference implementation based on the original issue.
- A logged six-hour unattended agent shift remains to be demonstrated.
- Public submission still requires a public repository and an actual
  unattended run.
- Endurance windows are repeated isolated trials, not one continuous
  six-hour pool.
- Executables are always resolved to absolute paths; set `SLOW_BURN_TIRION`,
  `SLOW_BURN_GH` or `SLOW_BURN_GIT` when an install is somewhere unusual.

## Troubleshooting

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| Results don't change after editing code | Finished stages are cached under the run name | Use a new run name |
| Run won't resume / inputs rejected | Prior summary hashes don't match changed inputs | Investigate, then start a new name |
| `Missing supported installation of tirion` | Tirion not on PATH or in a usual install folder | Install Tirion or set `SLOW_BURN_TIRION` to its absolute path |
| Review stays "on hold" | Missing revision, stale analysis, or neutral Sonar check | Wait for main analysis at the measured commit; use a new name per revision |
| Night run stops early | Machine slept or lost power | Run on AC power with sleep disabled; resume with the same name and flags |
| Two processes, same run name | One process per name is required | Stop the duplicate before resuming |

## Updating the demo animation

The animation at the top is `assets/slow-burn-demo.svg` — an animated SVG, so
it plays in the README like a GIF while staying small and crisp at any size.
To replace it with a real screen recording as a GIF:

1. Record a short run (for example `npm run replay -- demo1`, then open
   `runs/demo1/morning.html`), keeping it under ~15 seconds.
2. Convert the recording to a GIF and optimise it to under 5 MB so the README
   loads quickly, e.g. with `ffmpeg` or `gifski`.
3. Save it as `assets/demo.gif`.
4. Swap the image line near the top of this README to:

   ```markdown
   ![Slow Burn demo: a healthy request hangs after cancellations exhaust the pool, then flows again after the verified guard](../assets/demo.gif)
   ```

5. Keep the alt text descriptive — it is what screen readers and anyone on a
   slow connection get instead of the animation.

Only publish recordings whose logs you have reviewed, and never include
tokens, local paths you consider private, or unreviewed run evidence.

## Acknowledgements

- [unjs/httpxy](https://github.com/unjs/httpxy) and the reporter of
  [issue #199](https://github.com/unjs/httpxy/issues/199), whose diagnosis and
  suggested mitigation this lab is built around.
- **Omega** (Future AGI) for the checkpointed agent workflow.
- **Tirion** (Sonar) for the investigator/fixer sessions.
- **SonarQube Cloud** for the quality gate that keeps the crew honest.

Built for the **Night Shift** hackathon: leave the crew running overnight, and
wake up to proof.
