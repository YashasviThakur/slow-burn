# SB001 live loop at `bbfe3af3`

On 21 December 2026, Slow Burn retrieved an existing SB001 finding from SonarQube Cloud and sent it to Tirion. Omega promoted the proposed guard in an isolated workspace. **No new draft was needed.** The [example](example.txt) already contained that guard, and the [frozen fixture](fixture.txt) intentionally keeps the faulty dispatch.

## Follow the evidence

1. [Workflow 50801897060](https://github.com/YashasviThakur/slow-burn/actions/runs/50801897060) [imported one issue](scan-excerpt.txt). GitHub `main` and the CI mirror `master` pointed to [bbfe3af33f45c095e821931e1d53f3757cbfa8e4](https://github.com/YashasviThakur/slow-burn/commit/bbfe3af33f45c095e821931e1d53f3757cbfa8e4). [Analysis 3cae6080-4136-4175-aa79-87d20443dbb2](analysis.json) passed the [CI gate](ci-gate.json). Compare [the CI screenshot](ci-gate.png) with [automatic analysis](automatic-gate.png).
2. The [poll](poll.json) checked the CI revision [before](branch-before.json) and [after](branch-after.json) the [public query](page-1.json). The only result was [external_slow-burn:SB001](sb001-issue.png), issue `AaKVDHdVJ7EgO8WE2XYo`, open on `fixtures/forward.js` line 3. The issue predates the scan.
3. The [prompt](prompt.txt) disclosed the example guard. In one tools-disabled call, Tirion [returned the same guard](try1.turn.json) with medium confidence and a case where both `destroyed` and `closed` were true. The [proposal file](proposal.json) contains the reply text verbatim. The verifier calls this handoff [manual input](staged.json) because it reads a file. The [closed-only test](closed-only.txt) came from [PR #48](https://github.com/YashasviThakur/slow-burn/pull/48).
4. Both the frozen regression and Tirion’s case [failed on the original and passed on the candidate](verification.json). All eight lifecycle scenarios passed, including six held out. [Omega recorded a passing receipt and `promote`](verifier.omega.json). That decision applies to the [candidate](candidate.txt). SB001 remains open on the fixture.

## Verify offline

From the repository root, run `node --test test/sb001-evidence.test.js`. It checks the [manifest](SHA256SUMS), revision and poll hashes, the prompt and response, the candidate and the saved verdicts. It makes no model or network calls.

This snapshot retains the public Sonar responses byte for byte so the poll hashes remain verifiable. The automatic gate summary omits author details. The Omega receipt omits internal process and assignment IDs. Local scripts, workspace files and the raw archive are excluded. The candidate and log excerpts are plain text.
