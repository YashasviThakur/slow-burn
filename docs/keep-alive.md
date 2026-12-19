# How the upstream idle timeout changes the result

In [night01](../evidence/night01/), the original filled 256 slots. The queue peaked at 35. Separately, 35 requests timed out at 450 ms. The design set the first 130 minutes without errors. Deterministic measurement took 4 h 24 m, the Detective and Fixer took 27 s and the guarded arm took 2 h 12 m.

## What changed in the accelerated runs

With Node’s stock 5 s upstream keep-alive, the original reached five busy sockets out of six, then dropped to two. With the lab’s 60 s setting it filled all six and stayed full. Both seeds gave the following six-slot curve. The last two columns measure different things. Each queue entry can also contribute a timeout.

| Cycle index | Stock busy | Lab busy | Lab queue peak | Lab timeouts in cycle |
|---:|---:|---:|---:|---:|
| 0–1 (warm-up) | 0 | 0 | 0 | 0 |
| 2 | 1 | 1 | 0 | 0 |
| 3 | 2 | 2 | 0 | 0 |
| 4 | 3 | 3 | 0 | 0 |
| 5 | 4 | 4 | 0 | 0 |
| 6 | 5 | 5 | 0 | 0 |
| 7 | 5 | 6 | 5 | 5 |
| 8 | 4 | 6 | 10 | 5 |
| 9 | 3 | 6 | 20 | 10 |
| 10 | 2 | 6 | 35 | 15 |

Stock had zero queued and zero timed out. Both stock proofs returned inconclusive (exit 1). Neither produced a guard. Running regression on those IDs returned `Guard must be a string` (exit 1). In both lab runs Tirion proposed the same guard. Regression failed on the frozen original and passed on the guard, including all lifecycle scenarios. Both guarded arms had zero timeouts.

## Preflight with 256 slots

| Upstream keep-alive | Seed | Peak busy | Final busy | Peak queue | Timed out at 450 ms | Preflight |
|---|---:|---:|---:|---:|---:|---|
| Stock 5 s | 172026 | 19 | 16 | 0 | 0 | Failed to fill |
| Stock 5 s | 172027 | 19 | 16 | 0 | 0 | Failed to fill |
| Lab 3 h | 172026 | 256 | 256 | 35 | 35 | Filled |
| Lab 3 h | 172027 | 256 | 256 | 35 | 35 | Filled |

Direct probes stayed healthy across all original arms. Preflight measures only the original at a nominal 250 ms interval. The mini uses 1.1 s cycles. Neither profile estimates the delay to failure in production.

## Reproduction and data

Start from `ae85941` on Windows with Node 26.2.0 and httpxy 0.5.6. Use separate clean checkouts. Set the seed in `proof/plan.json` to 172026 or 172027. For stock only, remove the upstream keep-alive override in `proof/target.js` and leave the client deadline unchanged. Commit local input changes for the clean-checkout check. Run these commands with unique IDs and a configured Tirion.

1. `npm run proof -- <id> --live`
2. `npm run regression -- <id>`
3. `npm run preflight -- fill-<id>`

The runs shared one host with other local work, including two independent night controls. Each condition ran once per seed. Stock preflight exited 1 and lab preflight exited 0. The contrast shows sensitivity to socket lifetime in this fixture.

[Cycle tables and run inventory](../evidence/keep-alive/) contain the original arm observations for all eight runs. In each CSV, `peak` is the maximum queue depth during a cycle and `queued` is the snapshot at its end. The [summary](../evidence/keep-alive/curve.json) hashes the original local JSONL files. The [inventory](../evidence/keep-alive/inputs.csv) hashes supporting files from the local experiment checkouts. Local revisions identify inputs and may be absent from the remote. The SHA-256 manifest covers the published extracts.
