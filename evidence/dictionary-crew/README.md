# Comparing null-prototype dictionaries

The locked CommonJS build of fast-deep-equal 3.1.3 threw on two equal dictionaries made with Object.create(null). A plain object pair returned true. See [the measured input](packet.json) and [the original](original.txt) under its [MIT license](LICENSE).

Run dictionary-one used the [night-shift roster](crew.json) at 3b592ad. Its generic assignment labels still mention busy slots and a guard. The [Detective prompt](detective.prompt.txt) and [Fixer prompt](try1.prompt.txt) show the actual job. Each used one tools-disabled Tirion request. The Detective identified a missing method. The Fixer received that diagnosis and explicit instructions to guard the two method calls. Its [two lines](try1.turn.json) went unchanged into the [scratch candidate](candidate.txt).

[Omega](verdict.json) recorded five exceptions before the change, eight passing controls and all thirteen cases passing afterward. Its verifier promoted the scratch candidate. This covers the listed examples only. It does not establish symmetry for arbitrary custom methods, exercise the upstream template or suite, or change the installed package. No upstream PR was sent.

## Check the snapshot

Run `sha256sum -c SHA256SUMS` here. For a local comparison, copy original.txt and candidate.txt to an empty directory, copy equal-check.mjs.txt there as check.mjs, create runs/replay under it and run `node check.mjs replay` there. Compare runs/replay/verification.json with the report in verdict.json. This reruns the cases only.

The archived drivers show the live calls and scratch setup. Codex wrote the harness and tests. The worker copy adjusts relative imports and retains the first session reference from result JSON. Structured records omit internal process identifiers. Timestamped reservations and event streams stay local.

The initial packaging command failed to parse with “SyntaxError: missing ) after argument list” before file creation. Correcting its quoting required no repeat of the crew run.
