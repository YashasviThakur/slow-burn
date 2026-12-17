<div align="center">

# 🔥 Slow Burn

**Some bugs only show up after hours. We use the night to find them.**

![Cancelled requests exhaust a proxy pool and a healthy request hangs; after the verified guard, healthy requests keep flowing](assets/slow-burn-demo.svg)

<img alt="Node.js 24 or newer" src="https://img.shields.io/badge/Node-%E2%89%A524-339933?logo=node.js&logoColor=white">
<img alt="Omega agents" src="https://img.shields.io/badge/Agents-Omega-f0883e">
<img alt="Tirion fixer" src="https://img.shields.io/badge/Fixer-Tirion-8957e5">
<img alt="SonarQube Cloud gate" src="https://img.shields.io/badge/Gate-SonarQube_Cloud-4e9bcd">
<img alt="Night Shift hackathon" src="https://img.shields.io/badge/Night_Shift-Hackathon-e3b341">

</div>

A client hangs up. A socket is never returned. The pool quietly fills —
until every healthy request waits forever, with no error logged
([unjs/httpxy #199](https://github.com/unjs/httpxy/issues/199)).

Slow Burn soaks a real httpxy 0.5.6 pool overnight, measures the failure,
lets Tirion propose a constrained fix, and replays it under fresh controls
to prove it. **Proof by morning, not claims.**

![Animated pipeline: Omega checkpoints, soak, Tirion fixes, verifier replays, morning report](assets/crew-pipeline.svg)

## ▶️ Try it

![Animated terminal: clone, install, test, replay, open the morning report](assets/quickstart-terminal.svg)

```bash
git clone https://github.com/YashasviThakur/slow-burn.git
cd slow-burn
npm ci --ignore-scripts   # Node ≥ 24, tested on 26.2.0
npm test
npm run replay -- shift1  # then open runs/shift1/morning.html
```

## 📉 The proof

![Animated chart: healthy requests decline as the pool exhausts, and stay flat after the guard](assets/proof-chart.svg)

|  | Result |
| --- | --- |
| ❌ Unchanged proxy | Slots leak, healthy request hangs |
| ⚠️ Doubled pool | Only delays the hang |
| ✅ Pre-dispatch guard | Slots return, requests flow |

## 🔌 Pull the plug

![Animation: killed mid-stage, the shift resumes from Omega checkpoints](assets/pull-the-plug.svg)

```bash
npm run drill   # kills a real process mid-stage, verifies recovery
```

## 🌙 Run the night

```bash
npm run night -- short1 --smoke              # compressed rehearsal
npm run night -- rehearsal01 --live --smoke  # + live Tirion turns
npm run night -- shift01 --live              # the 6-hour shift (AC power)
```

Reuse the same name to resume. Use a new name after code changes —
finished stages are cached.

## 🛡️ The rules the crew lives by

- 🤖 **Tirion proposes, never grades itself** — tools disabled, strict parser, no generated code evaluated
- ✅ **Independent verifier** replays against fresh controls, held-out trials stay held out
- 🚦 **SonarQube Cloud gate** must pass at the exact measured commit
- 👤 **Human decides** — no automatic merges, no auto-pushed evidence
- 🏠 **Loopback only** — it never load-tests anyone else's service

## 📍 Status

✅ Lab · replay · recovery drill · endurance windows · live Tirion handoff · Sonar gate check
⏳ Logged 6-hour unattended shift · public repo — still to demonstrate before submission

<div align="center">

**[📖 How it works, in detail](docs/how-it-works.md)** ·
**[🐛 The upstream issue](https://github.com/unjs/httpxy/issues/199)**

Built for **Night Shift** — leave the crew running overnight, wake up to proof. ☀️

</div>
