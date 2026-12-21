# Slow Burn: evidence, scorecard and limits

A proxy can stop serving healthy requests while its upstream still works. Slow Burn investigates resource retention over time. The supported case is **socket-pool exhaustion in one Node proxy integration**. The supplied lab is local only. It neither measures production impact nor claims a heap leak.

## Run a judge replay

Use Node 24 or newer, Git and npm. The night profile refuses anything but Node 26.2.0, the version the evidence was recorded on, and every run records the Node version in its meta.json. Git, gh and Tirion are found in the usual install folders or on PATH; set SLOW_BURN_GIT, SLOW_BURN_GH or SLOW_BURN_TIRION to an absolute path to choose one. Dependencies include the two dev fixtures. From a clean checkout run:

    npm ci --ignore-scripts
    npm run proof -- judge01
    npm run regression -- judge01

Open runs/judge01/morning.html. This is an accelerated six-slot, three-arm replay with a recorded guard. Allow about a minute after installation. No credentials required. Change the name to collect fresh evidence. See [the one-page report](../evidence/Morning-Report.pdf), [recorded fallback](../evidence/morning.html) and [measurement protocol](../proof/protocol.md).

For the live path, configure the ChatGPT provider in Tirion and set SLOW_BURN_TIRION if Tirion is not on PATH. Use one run at a time.

    npm run proof -- demo01 --live
    npm run drill:fixer
    npm run proof -- overnight01 --live --night

The first command runs the accelerated live case. The second kills a real coordinator after the candidate was staged but before Omega committed the Fixer step. It verifies unchanged hashes, a single model reservation and one handoff. The third requires a clean checkout and AC power. Repeat the original command to resume. The pre-v2 shift01 is separate endurance evidence and must never be labelled as this experiment.

## What the evidence means

- Control uses the same schedule with no disconnects. Original and candidate replay the same cancellations in separate processes with independent pools. Local upstream keepalive is deliberately long. Default idle timeouts can release slots before saturation. A 450 ms client deadline bounds the claim.
- The reference is [httpxy #199](https://github.com/unjs/httpxy/issues/199). The original reporter supplied the underlying finding and suggested a guard. The agents get selected counts, a code line and a hypothesis task. They never receive issue text, repository access, tests or tools. The fix space is explicitly constrained to response lifecycle predicates. This is evidence-based repair of a known report, not independent discovery.
- The [release commit](https://github.com/unjs/httpxy/commit/b81fd733d77e3adecccb3385efe83d91100ca9c9) is paired with locked npm 0.5.6 and a verified SHA-256 of the executed distribution. We consume the MIT dependency from npm. Credit Pooya Parsa and contributors. No upstream code is vendored. Fastify 5.12.8 and h3 1.15.11 are MIT dev fixtures, used only as source for Scout.
- One ESLint rule ranks response lifecycle risks. Its labels include [Fastify #7325](https://github.com/fastify/fastify/issues/7325) and [h3 #1610](https://github.com/h3js/h3/issues/1610). It checks these specific patterns. Risk-site precision on the four fixtures does not measure production leak precision. Normal response-local listeners are not proof of retention.
- Axios fresh-module loading is synthetic and deferred. Apollo, Rakazo, additional rules and a leaderboard are out of scope.

## Scorecard and trust

| Criterion | Inspect |
|---|---|
| Tirion and SonarQube · 25 | Tirion-authored guard tests, investigator rank and constrained Fixer. Main repository gate on the actual SHA. |
| Omega · 25 | AgentWorkflowRunner, FileWorkflowRunStore journal, per-node checkpoints, evaluateSpendBudget reservations and redacted omega-trace.jsonl. |
| Integration · 20 | Omega orders the deterministic Scout step, serial measurement, diagnosis, patch, independent regression, replay and approval. Detective, Fixer and Verifier are the Omega agent processes; Scout is not. GH checks bind Sonar's verdict to a commit. |
| Team value · 20 | One-line diff, blocked test edits, local-only traffic, time limits, receipt and draft-only PR. |
| Demo · 10 | Single-page report, recorded trace and reproducible mid-Fixer interruption. |

The immutable baseline is fixtures/forward.js. The example file starts byte-equivalent. Only example/forward.js may change in an automated draft. Raw model output never runs. A parser verifies one allowed predicate, and only that grammar-checked predicate, reconstructed from a fixed template, is executed, alongside an exact reconstructed diff. The old and reconstructed new modules run the same assertion. During traffic the target applies the equivalent parsed predicate. The original [integration guard](../src/guard.js) remains in the v1 replay.

Use --draft only for this repository; the draft step refuses any other repository, public or private. Or use npm run draft -- demo01 after a verified live run on the same clean commit. Requires authenticated gh with branch and PR write access. Check the deterministic branch, diff and existing PR before creating. After the draft opens, the crew waits up to 15 minutes for the SonarCloud Code Analysis check on the draft's own head commit. Only a finished, successful check on the latest run for that commit marks the draft ready for review; a failed or unfinished check keeps a draft a draft (and is reported accurately if the PR was already ready), and the Morning Report says which. Never merge automatically or write upstream. Reuse the same command after network loss. No model turn has GitHub access.

### Gate ownership

[Slow Burn main](https://sonarcloud.io/dashboard?id=YashasviThakur_slow-burn&branch=main) is the submission gate. An analysis on a different revision does not approve the candidate. Run npm run replay -- check01 and npm run review -- check01 on the measured main revision. A neutral result blocks review. The draft and proof-v2 have independent status, and the draft's own check is recorded in pull.json. No exclusions, automatic merges or Vortex requirement.

The current integration uses GitHub's Sonar check. Scout exports eslint.json and the confirmed finding uses a stable rule/location in sonar-external.json, overwritten per run. These local files do not establish Cloud ingestion or a gate change. The separate CI import ([docs](sonar-import.md)) has run: the leak finding was imported into a separate SonarQube Cloud CI project and read back as one open SB001 on line 3 of the frozen fixture; Tirion, tools disabled, proposed adding `res.closed`, Omega verified the candidate, and both the automatic gate on main and the separate import gate passed at `bbfe3af3` ([evidence](../evidence/sb001-bbfe3af3/)). The frozen fixture stays unchanged and SB001 stays open. The prompt disclosed the guard the example already had, so this is live-loop proof, not blind discovery. Imported findings do not feed this gate. Do not run automatic and CI analysis concurrently. See [handoff](../HANDOFF.md).

### Limits and recovery

- Up to four single-request turns, 1,200 output tokens and 60 seconds each. Each turn is reserved and budget-checked before it spawns, charged with actual recorded usage where available and a $0.05 estimate where not, against a $0.20 total estimated allowance. Omega member budgets are accounted after a call returns, so a breach stops the process then; nothing can interrupt an in-flight external model call. Provider accounting can differ. This is a hard call cap and an estimated spend policy, not a provider billing ceiling. The report uses returned cost estimates. An interrupted reservation counts. No automatic paid-provider switch.
- Crash or upstream death stops the arm. Each sample is appended and flushed. On restart a dead process cannot recover live sockets. Preserve the segment and start just that arm over. Never splice windows. Check heartbeat.json, trace.jsonl and checkpoint.json. A long scheduling gap aborts the arm. Keep Windows awake on AC with the lid open.
- Disk reserve 128 MiB, no heap dumps. If disk fills, preserve raw evidence and free space elsewhere before restart. Provider timeout or exit 75 consumes a reservation. Diagnosis can fall back to a deterministic rank. After three unsuccessful fixes report “found, not fixed”. Cloud outage blocks review, local measurements survive. Check candidate, source, cost and raw samples manually.
