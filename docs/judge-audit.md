# Slow Burn — Independent Judge Audit

**Audited:** early in the build, as a first-time judge. Historical snapshot: several items have since been done.

> Historical snapshot of the audited commit below. Statements that the SB001 import had never run describe that state; it has since run in a separate CI project. Current scope is in [sonar-import.md](sonar-import.md) and the SB001 evidence linked from the README.
**Repo:** `YashasviThakur/slow-burn`, main `c0b40c0f8e4cc1a85fc040fa170b0002e4e3f4a8`.
**Method:** copied the reconstructed tree at `~/workspace/slow-burn-fixes/` to an isolated
`~/workspace/slow-burn-audit/` (excluding `.orig`), spot-verified key files against GitHub
(`README.md`, `package.json`, `.nvmrc`, `assets/`, `evidence/Morning-Report.pdf` all exist on
main at that SHA; README/package.json content matches), fetched the official criteria from
<https://www.wemakedevs.org/hackathons/nightshift>, then followed the README literally.
No long soak was run. Nothing was written to GitHub.

**Official qualifying bar (as fetched for this audit):** public repo started during the hackathon;
SonarQube Cloud quality gate passing on main; agents on Omega running unattended ≥6 h with a
log; pull-the-plug recovery; demo video ≤3 min showing Tirion building the project, agents at
work, and pull-the-plug; feedback form. Scoring: Tirion+SonarQube 25, Omega 25, integration
20, real-world trust 20, demo 10. "Best" integration = Omega agents hand every code change to
Tirion and nothing merges until SonarQube passes it.

> **Headline verdict:** As it stands tonight this submission **does not qualify** — the repo is
> still private, there is no logged 6-hour unattended run, and there is no demo video. It would
> be filtered at Stage 01 before scoring. The score below (56/100) is what it would earn *if*
> scored anyway, on current evidence only, not potential. The engineering underneath is
> unusually honest and reproducible; the gaps are almost entirely the qualifying artefacts,
> plus thin visible evidence that Tirion *built* (rather than merely runs inside) the project.

---

## 1. Score (current state, deductions explicit)

| Category | Score | Why not higher |
| --- | ---: | --- |
| Tirion + SonarQube | **13 / 25** | See below |
| Omega | **15 / 25** | See below |
| Integration (tools together) | **12 / 20** | See below |
| Real-world: would a team leave it running? | **13 / 20** | See below |
| Demo video | **3 / 10** | See below |
| **Total** | **56 / 100** | Would not reach scoring today (qualifying failures) |

### Tirion + SonarQube — 13/25
Credit: Tirion is genuinely central at runtime — Detective and Fixer are live Tirion turns
(`--deny-tool '*'`, single request, 1,200-token cap, strict predicate grammar, raw output never
executed) and committed evidence `proof03` shows both turns succeeding on attempt 1 for
$0.0065 estimated. Tirion also wrote `test/guard.test.js`. The Sonar gate code is serious:
exact-revision binding, app-id/slug/name checks, fail-closed on neutral/stale verdicts
(`src/checks.js`, `src/gate.js`, `proof/draft.js`).
Deductions:
- **−5** No visible evidence Tirion was the *main build tool*. README discloses Claude Code made
  PRs #2 onward (the bulk of the current system); commits are authored by the owner. A Sonar
  judge sees assertion, not artefacts (no Tirion session log/screenshot/commit trail in repo).
- **−4** SonarQube gate passing on main is **not evidenced in the repo** (no screenshot, badge
  with live status, or recorded verdict; `evidence/pull.json` has no gate field at all) and,
  repo being private, a judge cannot verify the linked dashboard. Qualifying item, currently
  unverifiable.
- **−3** Agents never read SonarQube issues/findings and act on them (the "Better" tier). The
  SB001/Scout import into SonarQube Cloud is, by the repo's own honest account, prepared but
  **never run**, inert without secrets, on a separate CI project, and does not feed the gate.
  Honesty earns trust; it earns no integration points.

### Omega — 15/25
Credit: real Omega usage, not a wrapper sticker — `AgentWorkflowRunner` +
`FileWorkflowRunStore` journal + per-node checkpoints (`proof/run.js`, `src/cli.js`),
`evaluateSpendBudget` reservations before each Tirion turn, and an Omega SDK society
(`night-shift`) with Detective/Fixer/Verifier agent processes, per-member budgets, memory
appends, and a ground-truth receipt that must say `promote` before measurement
(`proof/crew.js`). Recovery is demonstrated, not claimed: `npm run drill` passes here, and
`evidence/crash-drill.jsonl` shows a real mid-Fixer SIGKILL → resume with one reservation,
two Fixer entries, one handoff.
Deductions:
- **−6** No 6-hour unattended run log — the single biggest Omega criterion ("long unattended
  run with a readable log") and a qualifying item. Longest committed trace (`proof03`) spans
  ~57 seconds. Planned at the time; not done, not claimed.
- **−2** The workflow itself is sequential tool-steps with `agents: []`; crew "handoffs" are
  file-mediated through `runs/<id>/*.json` orchestrated by `run.js`, not agent-to-agent.
  Detective/Fixer processes in the offline judge run finish in 7 ms wall time because the work
  is deterministic/recorded inside the Omega wrapper.
- **−2** `@future-agi/omega-memory` is installed but never imported by project code; memory use
  is `ctx.memory.append` only. A Future AGI judge will notice the unused headline package.

### Integration — 12/20
Credit: this is close to the "Best" pattern in structure — Omega orders Scout → measure →
Tirion diagnose → Tirion fix → independent Omega Verifier → replay → draft PR that waits up to
15 min for the SonarCloud check on the draft's exact head before marking ready; human merges.
Deductions:
- **−4** The loop is not closed through SonarQube: findings don't flow back into agents, the
  import is inert, and the gate gates *draft readiness*, with the only recorded draft (PR #1)
  predating the gate-wait and carrying no recorded gate verdict.
- **−2** Live integration is not judge-reproducible: it needs a local Tirion install with a
  configured ChatGPT provider profile; the offline path silently substitutes deterministic
  Detective + "recorded policy" Fixer (labelled in `morning.html`, not in the README quickstart).
- **−2** Two parallel systems (v1 four-slot replay/night in `src/`, v2 three-arm proof in
  `proof/`) blur which one is "the crew"; `docs/how-it-works.md` describes v1 and points
  elsewhere for v2.

### Real-world trust — 13/20
Credit: a real upstream bug (unjs/httpxy #199), real httpxy 0.5.6 pinned and hash-checked,
pre-registered protocol (`proof/protocol.md`), fresh-process arms, slope/R²/flatness criteria,
draft-only PRs, loopback-only, capped spend, and limits stated plainly (extended 60 s/3 h
upstream keepalive, 450 ms deadline, one seed, synthetic upstream). I reproduced the headline
numbers exactly (below).
Deductions:
- **−4** It is one known, reporter-diagnosed bug with a reporter-suggested guard, in a
  one-line predicate grammar. That is evidence-based repair of a known report (the docs admit
  this), not a recurring chore a team leaves running nightly on new work.
- **−2** Night profile is brittle by design: exact Node 26.2.0, clean checkout, AC power, lid
  open, one run at a time, new name after any code change.
- **−1** Scout's "3/3" is three labelled lines across four fixtures — correctly caveated, but
  near-zero evidence of detection value beyond the one case.

### Demo — 3/10
No demo video exists. Credit is for assets that will make one easy: five animated SVGs on
GitHub (demo, pipeline, quickstart, proof chart, pull-the-plug), a genuinely good Morning
Report (`evidence/morning.html` + one-page PDF), and a shot-by-shot script in `HANDOFF.md`.
None of that satisfies "≤3 min video showing Tirion building it, agents at work, pull-the-plug."

---

## 2. Setup friction log (exact commands, this machine: Linux x64, Node v24.22.1, npm 10.9.4, no Tirion)

| # | Command (as documented) | Result | Time |
| --- | --- | --- | ---: |
| 1 | `npm ci --ignore-scripts` | ✅ 154 packages; one deprecation warning (eslint 9.39.2 unsupported) | 4.2 s |
| 2 | `node --test` (full suite, tree **without** `.git`) | ❌ 53/57 pass, 4 fail — all four are `fatal: not a git repository` (`proof/store.js` `git rev-parse HEAD`, `src/cli.js` `git status`) | 12.0 s |
| 3 | `node --test` (after `git init` + commit in my audit copy, simulating a clone) | ✅ **57/57 pass**, 0 skipped | 53.6 s |
| 4 | `npm run proof -- judge01` | ✅ three arms exactly as README table: control slope 0/flat, original slope 1.00 R² 1.00 leak, candidate slope 0/flat; ends `human review runs/judge01/morning.html` | 47.7 s |
| 5 | `npm run regression -- judge01` | ✅ `{ oldPass: false, newPass: true, caseOld: false, caseNew: true }` | 0.3 s |
| 6 | `npm run drill` | ✅ SIGKILL mid-run, resume, 1/1 test pass — but note this drills the **v1** replay, not the three-arm proof | 8.3 s |
| 7 | `npm run replay -- v1check` | ✅ baseline FAIL busy 4, larger REJECT busy 4, guard/alternate PASS busy 0 | 5.5 s |
| 8 | `npm run preflight -- fill01` | ⚠️ exit 1, correctly: `FAIL Node … v24.22.1 (night needs v26.2.0)`, `FAIL Tirion found: Missing…`; but `ok Pool filled to 256 … busy 256, queued 35, slope 1.00, r2 1.000, 82 s` | 82.6 s |

Friction / confusion found:
1. **Zip-download judges break.** Anyone who downloads a ZIP (no `.git`) gets 4 test failures
   with raw git stack traces and no hint. README says clone, but judges do download ZIPs.
   One-line guard with a friendly error would fix it.
2. **"Seconds" is wrong.** `docs/how-it-works.md` cheat sheet says `npm test` takes "Seconds";
   it takes ~54 s (it embeds a full mini proof). README's "about a minute" for proof is right
   (47.7 s).
3. **Offline proof doesn't say it's recorded.** README quickstart implies the judge replay is
   the crew at work; only `morning.html` reveals Detective was deterministic and Fixer was
   "recorded policy". One clause in the README would pre-empt a "fake agents" accusation.
4. **Two systems, one README.** `replay`/`night`/`drill` (v1, four slots) vs `proof` (v2, six/
   256 slots) — a first-time judge must work out that `drill` doesn't drill the headline proof;
   the proof's own drill (`drill:fixer`) needs live Tirion and can't be run by a judge without it.
5. **Node version split is confusing:** ≥24 to try, exactly 26.2.0 for night, `.nvmrc` says
   26.2.0 — so `nvm use` gives a version most judges won't have, for a quickstart that works
   on 24. (`.nvmrc` also drives the inert Sonar workflow's setup-node.)
6. No `.env.example` (the official starter prompt suggests one; `.gitignore` even whitelists
   it). Minor, but it's a visible checklist item on the hackathon page.
7. Reconstructed-tree note (not a repo defect): my local copy lacked `assets/`, `.nvmrc`, and
   `evidence/Morning-Report.pdf`; all three **do exist on GitHub main** — verified, not scored.

## 3. Claims vs evidence

Supported: three-arm numbers (reproduced bit-for-bit in slope/R²/queue-35 terms); live Tirion
Detective+Fixer in `proof03` (usage files: 4,627 + 1,831 micro-USD ≈ $0.0065, matching the
report); mid-Fixer crash drill trace; 256-slot fill (reproduced in preflight, 82 s); budget/
reservation and grammar claims match `proof/fix.js`; Sonar-import inertness is stated
consistently in README, `docs/sonar-import.md`, `docs/evidence-and-limits.md`, `HANDOFF.md`,
and the workflow file itself — exemplary honesty, no inflation found.
Unsupported / misleading-by-omission:
- "Tirion is the main build tool" — asserted, with Claude Code's PRs #2+ disclosed right below
  it; the visible record supports "Tirion built the first version and runs inside it" better.
- README status ✅ list includes "Sonar gate check" — the *code* exists; no passing verdict on
  current main is shown anywhere a judge can see.
- "Soaks … overnight" (README intro, present tense) vs status ⏳ — the overnight soak has not
  happened yet; a skimming judge may read it as done. Same for the crew-pipeline animation.
- `evidence/` is flat `proof03` files, not the `evidence/<id>/` + `MANIFEST.json` layout the
  README describes for night runs — fine, but a judge looking for the manifest won't find one.
- Morning Report PDF is from `proof03` on superseded commit `8ac7020`, not current main —
  `HANDOFF.md` says so; the README link doesn't.

## 4. Missing evidence / rejection risks (in order of lethality)

1. **Private repo** — instant Stage-01 rejection; also blocks Sonar dashboard verification and
   PR #1 inspection. (Known; planned.)
2. **No 6-hour unattended log** — qualifying failure. The run is ~6 h 36 min nominal serial
   arms; a failed run leaves one backup slot and little slack before the deadline.
   Note the official page says save the log in `runs/`; the project exports to `evidence/<id>/`
   — make sure the submitted log is findable either way, with timestamps spanning ≥6 h.
3. **No demo video** — qualifying failure; must show Tirion *building*, agents working, and
   pull-the-plug in ≤3 min. The Tirion-building footage is the hardest to source honestly now.
4. **Sonar gate on main unverifiable** — qualifying item resting on a private dashboard link.
5. **Feedback form** — easy to forget; listed as a submission requirement.
6. Authorship optics: if Sonar judges conclude Claude Code, not Tirion, built the scored
   system, Tirion-category points collapse regardless of runtime use.

## 5. Prioritised improvements

### P0 — must do before the deadline (all fixable in time)
1. Run the 6-hour night shift (preflight first, AC, lid open), export, review, commit
   the log; keep a backup slot. Do not overlap runs.
2. Make the repo public; then verify from a logged-out browser: README renders (SVGs), Sonar
   dashboard link opens, gate shows passing **on main at the submitted SHA**, PR #1 visible.
3. Record the ≤3-min demo from the HANDOFF shot list, including genuine Tirion-building footage
   (even a short live Tirion session fixing/extending something real, labelled as such) and the
   recorded mid-Fixer kill. Submit feedback form.
4. Add one README clause: offline judge replay uses deterministic Detective + recorded guard;
   `--live` uses Tirion. Fix "`npm test` — Seconds" → "~1 min".

### P1 — high value, fixable before the deadline
5. Friendly error when `.git` is absent (tests + proof), telling ZIP users to clone.
6. Commit a Sonar gate artefact: screenshot or recorded verdict JSON for main at final SHA.
7. Either run the Sonar import experiment properly (separate CI project, per HANDOFF protocol)
   or keep it inert and unclaimed — do not half-enable it near the deadline. Note the known
   unpushed workflow token-scoping fix still needs applying by the owner if it is ever enabled.
8. Add `.env.example` (documenting `SLOW_BURN_TIRION` etc., no secrets) and align `.nvmrc`
   messaging (24 to try / 26.2.0 for night).
9. Label `drill` as the v1 drill in README, or add an offline proof-resume drill a judge can run.

### P2 — worthwhile, not all fixable before the deadline
10. Close the Sonar loop: agents read gate/issues and act (the "Better/Best" tier) — real work,
    risky this week; a read-only "gate status in Morning Report" is the safe subset.
11. Use `@future-agi/omega-memory` for real cross-restart crew memory, or drop the dependency.
12. Generalise beyond the one known bug (second chore/rule) — not fixable credibly before the deadline;
    don't fake it.
13. Retire or clearly archive the v1 `src/` path so judges see one crew.

---

*Audit workspace: `~/workspace/slow-burn-audit/` (my copy, with a local git commit added to
simulate a clone; run artefacts in `runs/judge01`, `runs/v1check`, `runs/fill01`).*
