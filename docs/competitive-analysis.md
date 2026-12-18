# Night Shift — Competitive Analysis for Slow Burn

**Snapshot:** 17 Dec 2026, ~23:40 IST (end of Day 1 of 7). Submissions close 23 Dec 2026, 11:59 PM IST.
**Slow Burn baseline:** httpxy socket-pool exhaustion regression lab; Omega-checkpointed crew; Tirion investigator→fixer handoff with tools disabled + strict parser; independent verifier; SonarQube Cloud exact-revision gate; Morning Report; committed three-arm evidence. Status 18 Dec: still private; a four-slot guarded endurance run is logged (`evidence/shift01`, 36 windows, 4,320 probes, 6 h 10 m) and the 256-slot night run completed (`evidence/night01`).

> **Headline finding:** The field is already large and, at the top, already *finished-looking*. Three competitors claim a verified 6+ hour run on Day 1, one already has a demo video committed, and one (Interleave) occupies almost Slow Burn's exact conceptual niche — deterministic concurrency fuzzing with a Tirion patch crew. Slow Burn's three-arm controlled evidence and tools-disabled fixer remain genuinely differentiating, but only if the 6-hour log, public repo, and passing SonarQube Cloud gate land. Without those, Slow Burn does not qualify at all, let alone win.

---

## 1. Methodology

- **Official criteria:** fetched https://www.wemakedevs.org/hackathons/nightshift directly (crawled 17 Dec 18:07 UTC).
- **GitHub repository search** (via the GitHub connector's `search_repositories`, batched, results cached locally): six queries, all `created:>=2026-12-15` — `night shift tirion` (55 hits), `omega sonarqube` (80), `tirion omega` (102), `wemakedevs nightshift` (8), `"morning report" omega` (10), `future-agi omega night` (5). Deduplicated: **106 candidate repositories**.
- **Deep inspection:** 34 candidates screened by root file listing + commit history (30 commits each); 20 then read in depth (README + `package.json` dependency check for real `@future-agi/omega-*` usage); evidence directories (`runs/`, `evidence/`, `reports/`, `demo/`) listed for the 14 strongest to verify that claimed logs/reports actually exist in-repo.
- **Web/social:** `browser.search` (web, X/LinkedIn-targeted) and `social.search` (Instagram/Facebook/Threads). As of Day 1 these surfaced only organizer/sponsor promotion (WeMakeDevs, Kunal Kushwaha) — **no competitor project posts found yet**. The social-prize race has effectively not started; that is an opportunity (see §7).
- **Implemented vs claimed:** a capability is marked *verified* only if there is in-repo evidence (committed log/report/proof file, dependency in `package.json`, commit history showing the work, CI workflow). README assertions without artifacts are marked *claimed*. No competitor code was copied; this is observation only.
- **Limits:** private repos (like Slow Burn itself) are invisible — the true field is larger. Day-1 state will change fast; re-run this sweep ~21 Dec and again 23 Dec morning. SonarQube Cloud gate status was taken from in-repo badges/links, not independently re-queried per project.

### Field shape (106 repos)

| Signal | Count |
|---|---|
| Created 17 Dec | 62 |
| Created 16 Dec (mostly after 18:31 UTC = hacking start 00:01 IST 17 Dec) | 41 |
| Created 15 Dec (pre-start — eligibility question if submitted as-is) | 3 |
| No language detected (empty/README-only) | 27 |
| Theme: SonarQube tech-debt backlog crew (the organisers' suggested idea #1) | ~36 |
| Theme: flaky-test / mutation / test-quality | ~20 |
| Theme: issue triage | ~23 (overlaps) |
| Theme: dependency updates/migrations | ~8 |

The modal entry is a "Scout reads SonarQube issues → Tirion fixes → gate → morning report" crew, exactly the starter prompt's shape. Originality is scarce; evidence quality is the real separator so far.

---

## 2. Official criteria (from the hackathon page)

**Qualify (all required, checked by WeMakeDevs):**
1. Public GitHub repo started during the hackathon, README explains agents + how to run.
2. Built with Tirion; repo connected to SonarQube Cloud; **quality gate passing on `main`**.
3. Agents run on Omega, unattended **≥6 hours**, with a run log.
4. **Pull-the-plug test:** stop mid-job, restart, carries on from last saved step (judges re-run this themselves for top finalists).
5. Demo video ≤3 min showing Tirion building, agents working, and the pull-the-plug test.
6. Feedback form on Tirion/Omega. (X + LinkedIn posts only for the social bonus.)

**Scoring (100 pts, finalists):** Tirion+SonarQube use 25 (Sonar) · Omega use 25 (Future AGI) · Integration 20 (both; tie-break) · Real-world trustworthiness 20 (WeMakeDevs) · Demo 10 (WeMakeDevs). Best Morning Report judged separately: clear, useful, **honest about what went wrong**, fun to read.

**Integration ladder (explicit on the page):** Good = built with Tirion, runs on Omega. Better = Omega agents read SonarQube results and act. **Best = Omega agents hand every code change to Tirion and nothing merges until SonarQube passes.** Tip given: `tirion --prompt` headless + Omega cookbook Recipe 52 (coding agent as worker). Several top competitors already cite Recipes 52/59 by number — Slow Burn must be visibly at the "Best" rung, not merely claim it.

**Prizes:** Best use of both tools $1,500 · Best Tirion $1,000 · Best Omega $1,000 (one cash prize per team; bonuses stack) · Best Morning Report: AirPods 5 per member · Best social post: Keychron · HomeView draw for starring Omega.

---

## 3. Competitor table (20 inspected in depth)

Threat = judged against Slow Burn's two target prizes (Both Tools + Morning Report), Day-1 state.

| # | Project | Chore / originality | Tirion+SonarQube | Omega | Recovery | Demo/evidence | Threat |
|---|---|---|---|---|---|---|---|
| 1 | [FlakeLedger](https://github.com/loktrishal-05/flakeledger) | Flaky-test hunter with seeded replay proof — suggested idea, executed hardest | Live: Tirion patched 3/3 flakes, draft PRs on a demo repo, gate OK (claimed, receipts linked) | omega-core; hunt/replay/ledger/verify agents | **Verified 6h run** (`runs/official-6h-2026-12-17`), real memory-pressure kill + auto-resume, 0 duplicate effects | Effects ledger, morning reports, red-team file, 30+ commits | **Critical** |
| 2 | [Next Tuesday](https://github.com/chankrelune/next-tuesday) | Local-time calendar-scheduling regression lab — closest in spirit to Slow Burn's lab approach | Live SonarQube Cloud gate on `main` (linked), gate-pass **and gate-hold** runs | omega-core/sdk/memory; 4 LLM agents + 3 deterministic tools | **Verified 6h+ continuous shift** + paired SIGKILL recovery on same frozen revision, `npm run verify` | Bilingual offline Morning Report, evidence dirs per claim | **Critical** |
| 3 | [Dawn Ledger](https://github.com/mevlanayalcin/nightshift) | SonarQube snapshot-diff "can I merge this?" ledger — generic chore, superb evidence | Tirion primary tool; **but archived SonarQube evidence is local server, not Cloud** (qualification risk) | omega-core; Scout/Reviewer | 6h10m unattended shift log (120 KB) + SIGKILL recovery test in CI | **Demo MP4 already committed** (2.7 MB), offline HTML morning report w/ checksums, SHA256SUMS | **High** |
| 4 | [Interleave](https://github.com/itsolaph/interleave) | Deterministic async schedule-fuzzer + concurrency-patch crew — **direct conceptual rival** | Headless Tirion via Recipe 52, fail-on-ask, isolated worktrees; SonarQube radar + SHA-bound gate (Recipe 59 proof receipts); honest `AWAITING_LIVE_GATE` offline | Omega 1.4.2 primitives: durable journal, mailbox, negative-learning, proof-receipt stores | SIGKILL pull-plug script + `runs/resume-proof.json`; **no 6h log yet** | Morning report MD+HTML w/ "Overnight Obituaries", "Refused to Guess" | **High** |
| 5 | [Night Audit](https://github.com/Ishaan2053/night-audit) | Deep verification of the day's merges: mutation + SonarQube on changed lines | Tirion fixer via Omega; gatekeeper waits for CI+gate before merge; SonarCloud org linked | omega-core/sdk, checkpointed per commit/stage, idempotency keys | Checkpoint resume claimed; retry/failure-classification tickets T24–T31 | 19.6 KB README, acceptance docs, demo forks; only 1 small report so far | **High** |
| 6 | [Break It](https://github.com/sagarrathi16/break-it) | Adversarial "picky judge" attack packs vs silent failures, on a pinned fork of a real repo (sift) | Tirion headless R52, 7-gate Bailiff verifier, SonarQube badge, Vortex checked live (not enabled — disclosed) | omega-core/sdk/memory + code-worker-adapter | PID-lock reclaim + SQLite WAL checkpoints; offline judge pull-plug script | 92.4% coverage claimed; `runs/`+`reports/` still empty — no 6h log | **High** |
| 7 | [DawnOps](https://github.com/baggashivansh/dawnops-night-shift) | Bounded repair w/ deterministic verifier + hardened human approval | Real SonarQube analysis bound to analysed SHA (local Community Build), Vortex optional | omega-core supervisor; SIGKILL recovery tests | Implemented + tested (stubs→real Tirion worker M3–M5) | Evidence bundle per milestone, clean-clone verification records, static Morning Report; very honest status table | **High** |
| 8 | [Graveyard Shift (YashSoni)](https://github.com/YashSoni998265/graveyard-shift) | Mutation-proven test writing before SonarQube fixes ("only where tests would catch its mistakes") | Tirion Writer/Prover via PRs #2–#4, SonarQube fixes in commits | omega-core/sdk/memory spike + night log/clock | Checkpointing in design docs; 600 s gate-wait | 24 KB design doc, no README yet, no run evidence | Medium-High |
| 9 | [Graveyard Shift (Farhan)](https://github.com/Farhan7-tech/graveyard-shift) | Java PIT mutation crew on Apache Commons Validator fork | Tirion session evidence recorder (configured vs served models) | omega-core/sdk/memory, SQLite ledger | Recovery drill, 3 SIGKILL points, one Windows run recorded | Honest implemented/planned table; Triager/Verifier/Auditor still planned | Medium |
| 10 | [NightCoke](https://github.com/alivinshiva/nightcoke) | Dependency crew, one package at a time, refuse-to-merge discipline | `tirion --prompt` fixer in worktree, scanner + gate poll before commit, SHA-pinned CI actions | omega-core `runAgent` Scout/Reporter w/ provider fallback | Checkpoint per step, resume retrieval hardened | `runs/` empty except README — no 6h log yet | Medium |
| 11 | [Landing Crew](https://github.com/Dakshhhhh-ops/landing-crew) | Finishes major-version migrations dependency bots leave red (real target: seerr, tsc 76→8) | Tirion makes every edit; SonarQube external-issues export (72 findings); **gate not built yet (admitted)** | omega + omega-core durable tool journal, idempotent batches | **Resumes in-flight Tirion session after kill** (session capture) — rare | Honest Day-1 log w/ model-limit notes; small README | Medium |
| 12 | [Catburglar](https://github.com/rohanjain1648/catburglar) | Security crew as heist narrative: casing→break-in→locksmith; strongest branding | Tirion Locksmith, SONAR_TOKEN kept out of Tirion (spec'd) | omega-core/sdk/memory workflows | Worktree isolation, Inspector timeout tests | Demo "corner shop" fixture; no README/run log yet | Medium (Morning Report / social threat) |
| 13 | [StreamCheck / Morrow](https://github.com/Nivedh555/streamcheck) | Replay interrupted shopping chats across AI SDK versions; live Vercel demo | Tirion-built, optional live-AI via Tirion CLI | omega-core/sdk/memory, deterministic providers | Ctrl+C checkpoint resume, server recovers pending jobs | **Live deployed demo** + storefront polish; chore is demo-ish, not a real dev job | Medium (Demo 10 pts) |
| 14 | [NightCrew](https://github.com/NeetigyaShah/nightshift) | Nine intake adapters (issue/sonar/deps/flaky/incident/docs/PR/alert/config), one graph | Tirion repairs in worktrees; publication gates very strict | omega-core graph runtime | Fenced ownership, guarded publication | README explicitly does **not** assert tests passed / E2E shown — breadth over proof | Medium-Low |
| 15 | [Nightmare](https://github.com/markandray/nightmare) | Duplicate-payment replay regression lab (MoonCart) — lab-style like Slow Burn | Tirion primary; **automated repair + SonarQube verification pending (admitted)** | omega-core/sdk/memory checkpoints | Process-termination test in CI | Small, honest, early | Medium-Low |
| 16 | [Phage](https://github.com/Arthur-101/phage) | Scoped mutation testing / coverage-gap closer | Tirion + SonarQube Cloud CI workflow | omega-core/sdk/memory, atomic checkpoint + git isolation | Phase-2 checkpoint recovery committed | 1 KB README, no run evidence | Medium-Low |
| 17 | [Night Crew (DKAnbu)](https://github.com/DKAnbu/night-crew) | Self-maintaining repo crew, 10–15 min cycles | Headless `tirion --prompt`, reads Cloud gate, never merges on red | Omega CLI agent per cycle (no omega-* deps in package.json) | Atomic state write, resume mid-cycle | 16 small commits, evidence/ dir; no 6h log | Low-Medium |
| 18 | [Night Watchman](https://github.com/bhaumikbisht-lab/night-watchman) | Textbook SonarQube-issue crew w/ allowlist triager | Tirion fixer, proof-gated PRs; admits Copilot OAuth unusable, demo issue seeding planned | omega-core checkpoint/resume | Implemented core | Early; gate green on near-empty main (judges penalise this) | Low |
| 19 | [SonarGate Night Crew](https://github.com/edwin98-tech/sonargate-night-crew) | 4-agent generic crew, security issues held for humans | Tirion fixer on isolated branch, draft PR + gate poll | omega-core/sdk/memory, AgentWorkflowRunner briefer | Atomic `TIRION_RUNNING` state, crash-resume tests, `demo:crash` script | 2 commits (one giant feat) — thin history | Low-Medium |
| 20 | [Dawnproof](https://github.com/sudeepreddygowni/dawnproof) | CI-failure watchtower/diagnosis, read-only stage 3 | Tirion-developed; verdict capped at `fixture_local_pass_remote_unverified` | omega-core/sdk, checkpoint IDs, duplicate suppression | Resume-by-reinvoke, checksummed checkpoints | Honest limits section; one-shot host, no scheduler/6h run | Low |

**Screened out as non-threats (Day 1):** empty repos with strong descriptions (DevJarvis11/moonlighter, urooj-vX/Noxx), README-only (DKJager, Iamritupatil/Sedena — 14.9 KB README, zero code), single-scaffold-commit starters (akshutgoyal, MohanaKrishna090033, kavyan256), licence-only (DataSage-Parth/Rewind), and ~27 language-less repos. Their descriptions are marketing; nothing behind them yet. They may still ship by 23 Dec — another reason to re-sweep.

---

## 4. Implemented vs marketing — the patterns

1. **Evidence-first leaders are real.** FlakeLedger, Next Tuesday and Dawn Ledger have committed run artifacts whose sizes/timestamps are consistent with their claims (120 KB shift log; `runs/shift-v2/` + `cut/` + `gate-pass/` + `gate-hold/`; `runs/official-6h-2026-12-17/` + effects ledger). These are not README fiction.
2. **The middle tier is architecture-complete, evidence-empty.** Break It, NightCoke, Night Audit: real Omega deps, real Tirion invocation code, tests, CI — but `runs/` is `.gitkeep`. They have 6 days to produce the log; assume they will.
3. **Honesty is the house style of the leaders** — status tables (implemented/planned), admitted gaps (Landing Crew: no gate yet; Nightmare: repair pending; Dawn Ledger: local SonarQube; Break It: Vortex not enabled). Judges scoring "would a real team leave this running" will reward this. Slow Burn's evidence-and-limits doc fits right in — keep that register everywhere, especially the Morning Report ("admits what went wrong" is literally in the criteria).
4. **Recipe-number fluency:** Interleave, Break It and FlakeLedger cite Omega Recipes 52/59 and use `CommandSubagentRunner`/proof receipts. Future AGI judges will recognise native Omega usage vs a hand-rolled checkpoint file. Slow Burn should name its Omega primitives just as precisely.
5. **Tirion-as-worker is table stakes at the top.** Headless `tirion --prompt` (often `--prompt-permission-mode fail-on-ask`) in isolated worktrees, with the crew — not the human — invoking it. Slow Burn's tools-disabled fixer + strict parser is a *stronger* safety story than fail-on-ask, but it must be framed that way explicitly or judges will score it as equivalent.

---

## 5. Top-5 threats, deep dive

### 1. FlakeLedger — the one to beat
Seeded flaky-test classification (pass+fail on same test; runner error ≠ flake), Tirion fixer in worktree, verifier replays failing **and fresh** seeds in a clean worktree, intent-ledger publisher opening draft PRs, SonarQube gate OK, 3/3 flakes patched live, verified official 6h run with a genuine unplanned kill (memory pressure) and autonomous resume, zero duplicate publishing effects. This hits every rubric line and the integration "Best" rung with receipts. *Better than Slow Burn today:* qualification complete (public, 6h, live PRs). *Slow Burn's edge:* controlled three-arm comparison (nobody else has an ablation), a real upstream regression (httpxy) vs a fixture shop, tools-disabled fixer. FlakeLedger's chore is a suggested idea; Slow Burn's is not.

### 2. Next Tuesday — the lab twin
Calendar-scheduling regression lab: checks returned UTC instants, reduces failures to minimal reproducers, offline Tirion repair via Omega, 6h+ continuous shift, paired SIGKILL recovery on the *same frozen revision*, live gate-pass **and gate-hold** runs (proving the gate actually blocks), bilingual offline Morning Report, one-command evidence verification. Structurally the closest to Slow Burn's "lab + evidence" identity — and it's already qualified. *Better:* gate-hold negative control; verify-it-yourself command. *Slow Burn's edge:* three-arm design, downstream-cancellation realism, socket-pool exhaustion is a production incident class, not a calendar edge case. **Steal the shape, not the code:** a gate-hold run and a single `verify` command are cheap and judge-pleasing.

### 3. Dawn Ledger (mevlanayalcin/nightshift) — Morning Report favourite
"Can I merge this in the morning?" Snapshot-diff ledger that refuses to call a disappeared issue "fixed" (`absent (unverified)`), 6h10m shift, demo MP4 committed, offline HTML report with per-round evidence, checksums verified in CI, AI-tooling disclosure. *Weakness:* SonarQube evidence is from a **local server** — if the Cloud gate on `main` isn't passing by submission, it fails qualification despite the polish. *Slow Burn's edge:* exact-revision Cloud gate (once public) + a report tied to a real incident narrative. For the Morning Report prize specifically, this and Interleave's "Overnight Obituaries" set the bar: honest, browsable, a little literary.

### 4. Interleave — the conceptual collision
Deterministic async interleaving fuzzer (fast-check scheduler) hunting TOCTOU/lost-update/double-charge races, shrinking violations to minimal replays, Tirion patch crew in worktrees, promotion only after 1,000+ unseen schedules + SHA-bound gate, Omega negative-learning store quarantining rejected patches ("Refused to Guess"). If a judge reads both, Slow Burn must not look like "the narrower Interleave." *Better than Slow Burn:* native Omega primitives breadth, negative learning, report voice. *Missing:* 6h log (only resume-proof), live gate still `AWAITING_LIVE_GATE` offline. *Slow Burn's edge:* real sockets/real pool/real upstream version regression vs modelled schedules; three-arm evidence; endurance windows. **Positioning line:** Interleave proves schedules; Slow Burn proves a production failure mode end-to-end, with cancellations, over hours.

### 5. Night Audit / Break It / DawnOps — the verification maximalists
Night Audit (mutation + SonarQube on the day's merge lines, gatekeeper merge policy, 30+ ticketed commits), Break It (attack packs on a real pinned fork, 7-gate Bailiff, 92.4% coverage, offline judge pull-plug), DawnOps (deterministic verifier, candidate-identity binding, hardened approval, clean-clone verification records). All three out-engineer Slow Burn on verifier ceremony; none has the 6h log yet. *Slow Burn's edge:* none of them has a controlled comparison showing the crew beats baselines — the three-arm evidence is the moat. Protect it: make it the centrepiece of README, demo and report.

---

## 6. What competitors do better than Slow Burn (today)

1. **They are public and qualified.** Three have 6h logs; several have live Cloud gates/badges; one has a demo video. Slow Burn (18 Dec) is private, has logged endurance and 256-slot night runs but no demo video — still failing qualification until it is public with a video.
2. **Judge-runnable verification:** `npm run verify -- runs/shift-v2`, offline pull-plug scripts needing no tokens (Break It), checksums in CI (Dawn Ledger).
3. **Negative controls:** gate-hold run (Next Tuesday), "absent (unverified)" semantics (Dawn Ledger), refused/escalated buckets (Interleave, Landing Crew).
4. **Native Omega vocabulary:** Recipes 52/59, durable journal/mailbox/proof-receipt stores, negative learning.
5. **Report craft:** offline single-file HTML, per-round evidence links, print view, bilingual (Next Tuesday), obituaries/refusals (Interleave).
6. **Live surfaces:** deployed demo (StreamCheck), draft PRs on a demo repo (FlakeLedger), demo forks (Night Audit).

## 7. How Slow Burn outperforms — concrete recommendations

**Qualification first (non-negotiable, in order):**
1. Make the repo public and get the SonarQube Cloud gate passing on `main` *before* the 6h run, so the run's log can reference the exact gated revision (Dawn Ledger's local-SonarQube gap is the cautionary tale).
2. (18 Dec: the four-slot endurance log is committed in `evidence/shift01`; the 256-slot night log is in `evidence/night01`.) For any rerun, commit the log with timestamps, heartbeat gaps, and the revision SHA. Add a paired SIGKILL pull-plug run on the same revision (Next Tuesday pattern) — judges re-run this for finalists, so also ship a no-token `verify`/pull-plug script a judge can run in 5 minutes.
3. Demo ≤3 min: Tirion building (real footage), crew working, pull-plug, Morning Report. Dawn Ledger already has an MP4; don't be the finalist without one.

**Differentiation (where the points are):**
4. **Lead with the three-arm evidence everywhere** — README hero, demo minute one, Morning Report header. No competitor inspected has a controlled ablation; it is the single strongest "real-world trust" (20) and integration (20) argument.
5. **Frame the tools-disabled fixer as beyond fail-on-ask:** competitors let Tirion run with tools and ask-mode; Slow Burn's fixer cannot touch the filesystem and its output passes a strict parser + independent verifier. One diagram, one sentence, repeated.
6. **Add the cheap negative controls:** a gate-hold demonstration (crew refuses to promote when gate is red) and explicit "refused / needs human / unverified" buckets in the Morning Report. Honesty is scored; make it visible.
7. **Speak Omega natively:** name the exact Omega primitives/recipes used, show checkpoint contents and `duplicated_work: 0`-style counters after SIGKILL, and log handoffs between named roles (Omega 25 pts: clear roles, handoffs, no repeated work, readable log).
8. **Morning Report as a browsable artifact:** single-file offline HTML + Markdown, honest failures section, links from each claim to its evidence file/line, a little voice (the pool "slow burn" metaphor writes itself) without sacrificing auditability. This is the AirPods bar set by Dawn Ledger/Interleave.
9. **Position against Interleave explicitly** (one README paragraph): real sockets, real upstream regression, downstream cancellations, endurance over hours — not modelled schedules.
10. **Social prize is uncontested:** no competitor X/LinkedIn posts found on Day 1. Post early (build-in-public thread + LinkedIn), tag Sonar/Future AGI/WeMakeDevs, reuse demo stills; a second post at submission with the Morning Report.
11. **AI-tools disclosure + feedback form:** leaders disclose Claude/Codex/Cursor assistance plainly; do the same (already drafted) and file specific Tirion/Omega feedback — sponsors read it.
12. **Re-sweep competitors on 21 Dec and 23 Dec morning** (same queries); watch especially FlakeLedger, Next Tuesday, Interleave, Night Audit, Break It for 6h logs and demo videos, and the 27 empty repos for late entries.

**Do not:** chase breadth (NightCrew's nine adapters), add a dashboard instead of evidence, weaken the gate, or claim the 6h run before it exists. The leaders' shared trait is receipts; Slow Burn wins by having the best receipts, not the most features.
