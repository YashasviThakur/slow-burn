<div align="center">

# 🔥 Slow Burn

**Some bugs only show up after hours. We use the night to find them.**

![Cancelled requests exhaust a proxy pool and a healthy request hangs; after the verified guard, healthy requests keep flowing](assets/slow-burn-demo.svg)

<img alt="Node.js 24 or newer, night run on 26.2.0" src="https://img.shields.io/badge/Node-%E2%89%A524-339933?logo=node.js&logoColor=white">
<img alt="Omega agents" src="https://img.shields.io/badge/Agents-Omega-f0883e">
<img alt="Tirion fixer" src="https://img.shields.io/badge/Fixer-Tirion-8957e5">
<img alt="SonarQube Cloud gate" src="https://img.shields.io/badge/Gate-SonarQube_Cloud-4e9bcd">
<img alt="Night Shift hackathon" src="https://img.shields.io/badge/Night_Shift-Hackathon-e3b341">

</div>

A client hangs up. A socket is never returned. The pool quietly fills —
until every healthy request waits forever, with no error logged
([unjs/httpxy #199](https://github.com/unjs/httpxy/issues/199)).

Slow Burn soaks a real httpxy 0.5.6 pool overnight next to a healthy control,
measures the failure, lets Tirion propose a constrained one-line fix, and
replays it under fresh controls to prove it. **Proof by morning, not claims.**

![Animated pipeline: Omega checkpoints, soak, Tirion fixes, verifier replays, morning report](assets/crew-pipeline.svg)

## ▶️ Try it

![Animated terminal: clone, install, test, replay, open the morning report](assets/quickstart-terminal.svg)

```bash
git clone https://github.com/YashasviThakur/slow-burn.git
cd slow-burn
npm ci --ignore-scripts      # Node 24 or newer; the night run needs 26.2.0 (.nvmrc)
npm test                     # includes a full offline mini proof
npm run proof -- judge01     # three-arm replay, about a minute
npm run regression -- judge01
```

Open `runs/judge01/morning.html`. No accounts or tokens needed.
Prefer to read first? See the [one-page Morning Report](evidence/Morning-Report.pdf).

## 📉 The proof

![Animated chart: healthy requests decline as the pool exhausts, and stay flat after the guard](assets/proof-chart.svg)

Three arms, same seeded traffic, each in its own process with a fresh pool
(recorded run `proof03`, accelerated six-slot profile):

|  | Busy slots | Queued requests | Failed normal requests |
| --- | --- | --- | --- |
| ✅ Control, no cancellations | 0 every cycle | 0 | 0 |
| ❌ Original proxy | climbs 1 → 6 of 6, one per cancellation | grows to 35 | 35 |
| ✅ Tirion's one-line guard | 0 every cycle | 0 | 0 |

The same lifecycle test fails on the original integration and passes on the
guarded one. A bigger pool only delays the hang (`npm run replay -- v1check`).
How the numbers are decided: [measurement protocol](proof/protocol.md).

## 🔌 Pull the plug

![Animation: killed mid-stage, the shift resumes from Omega checkpoints](assets/pull-the-plug.svg)

```bash
npm run drill            # SIGKILL mid-measurement, resumes without repeating finished stages
npm run drill:fixer      # live: SIGKILL right after Tirion's candidate, before Omega commits it
```

The recorded mid-Fixer drill is in [`evidence/crash-drill.jsonl`](evidence/crash-drill.jsonl):
one model reservation, two Fixer entries, one handoff.

## 🌙 Run the night

```bash
npm run preflight -- fill01                 # ~2 min, no model calls: fills all 256 slots and checks Node, fd limit, Tirion, clean tree
npm run proof -- demo01 --live              # accelerated, with live Tirion turns
npm run proof -- overnight01 --live --night # 256 slots, 30 s cycles, 6 h+ (clean checkout, AC power)
```

Re-run the same command to resume after a crash. Use a new name after code changes.

`runs/` stays out of git. When a night run ends, Slow Burn copies it into `evidence/<id>/` with a
`MANIFEST.json` of every file and its SHA-256, and refuses to copy anything that looks like a
credential or a private machine path. It never overwrites an existing evidence folder on its
own. Review the folder and commit it. For any other run, copy it yourself:

```bash
npm run export -- demo01                    # runs/demo01 -> evidence/demo01 (add --replace to redo)
```

## 🛡️ The rules the crew lives by

- 🤖 **Tirion proposes, never grades itself.** Tools disabled, one predicate grammar. Raw model output never runs: only a grammar-checked predicate reconstructed from a fixed template is executed.
- ✅ **Independent verifier.** The frozen `fixtures/forward.js` stays the "before" side; the candidate replays under fresh controls.
- 👥 **A real Omega crew.** Detective, Fixer and a model-free Verifier run as Omega agent processes in a `night-shift` society, each with its own budget and memory scope. Scout is a deterministic ESLint step before them, not an agent process, and has no budget. Member spend is recorded after a call returns, so a budget breach stops the process then — it cannot interrupt an in-flight model call; the pre-call protection is the reservation and budget check before each Tirion turn. The Verifier re-runs the frozen regression in a scratch copy, and Omega's ground-truth receipt must say `promote` before the candidate is measured. Receipts land in `runs/<id>/*.omega.json`.
- 🚦 **SonarQube Cloud gate** must pass at the exact measured commit before a draft is marked ready. The SB001 leak finding and Scout's report can be imported by a separate CI analysis ([how](docs/sonar-import.md)) — that import is prepared but has never run, is inert without secrets, and does not feed the gate the draft flow waits on.
- 👤 **Human decides.** Draft PRs only, no automatic merges.
- 💸 **Capped spend.** At most four single-request turns. Each is reserved and budget-checked before it spawns, charged with actual recorded usage where available and an estimate where not.
- 🏠 **Loopback only.** It never load-tests anyone else's service.

## 🧰 How it was built

- 🛠️ **Tirion** is the main build tool for this project. It also works inside the crew: in live runs the Detective and Fixer are Tirion turns, and Tirion wrote `test/guard.test.js`.
- 🤖 **Claude (Claude Code)** also helped. From Dec 17 it reviewed the repo and made the pull requests from #2 onward, among them the frozen regression baseline, bringing the three-arm proof onto main, running on any machine, the 256-slot preflight, the Omega crew, Tirion's own regression case, the SonarQube import workflow, the gate wait on draft PRs, the evidence export and the Morning Report rework. The pull requests were prepared with Claude Code; the commits on main are authored under the repository owner's account.
- 🚦 **SonarQube Cloud** checks pull requests. Slow Burn's own draft flow waits for a passing gate on the exact head commit before marking a draft ready; merging is always a human decision.

## 📍 Status

✅ Three-arm proof · offline mini proof in CI tests · kill-and-resume drills · live Tirion diagnosis and guard · Sonar gate check · draft PR flow
⏳ Logged 6-hour unattended night run · public repo · demo video

<div align="center">

**[📖 How it works](docs/how-it-works.md)** ·
**[🧾 Evidence, scorecard and limits](docs/evidence-and-limits.md)** ·
**[🐛 The upstream issue](https://github.com/unjs/httpxy/issues/199)**

Built for **Night Shift**: leave the crew running overnight, wake up to proof. ☀️

MIT licensed — see [LICENSE](LICENSE). Tirion is found in the usual install locations or on
PATH; set `SLOW_BURN_TIRION` to its absolute path anywhere else (there is no
machine-specific fallback).

</div>
