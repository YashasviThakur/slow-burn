# Final audit and submission checklist (19 Dec 2026)

State of `main` `9a45d1d` before the freeze pull request. The 18 Dec audit this replaces is in git history.

> Historical snapshot: statements below describe that state. In particular, the separate Sonar import described as never run has since run in a separate CI project; current scope is in [sonar-import.md](sonar-import.md) and the SB001 evidence linked from the README.

## Checked on 19 Dec
- Repository is public and opens signed out.
- SonarQube Cloud main quality gate: **OK** on `9a45d1d`, read signed out from the public API.
- CI on `9a45d1d`: tests on Windows and Ubuntu (Node 24 and 26.2.0) and SonarCloud passed.
- `npm run verify:shift`: 36 windows, 4,320 probes, 6 h 10 m, longest probe gap 18.59 s.
- `npm test` on the freeze branch: 104 tests, 96 pass, 0 fail, 8 skipped (Unix-only, on Windows).
- Tracked files: no personal paths (the only matches are a Windows system path and a test fixture).
- Demo video `docs/slow-burn-demo.mp4`: 2:49, linked in the README.

## What a judge can fairly push on
1. **Two model turns in the night run.** `night01` ran about 6.5 hours unattended; Detective and Fixer each
   took one turn and the rest is deterministic measurement. `shift01` is endurance only.
2. **One lab assumption carries the result.** The upstream keep-alive is 3 h in the night run (60 s in the
   short proof). Stock timeouts can release slots before the pool fills.
3. **The separate Sonar import has never run.** Its workflow shows green because the scan steps are skipped
   without a token. The gate is real; importing our own findings is prepared, not proven.
4. **Narrow fix space.** One response-lifecycle predicate for a known upstream bug (httpxy #199), plus our
   own h3 reproduction, which is not an upstream report.
5. **One machine for the live nights.** Linux runs the tests, not the live night.
6. **CI has flaked.** Windows timing tests failed on 18 Dec and passed on re-run.
7. **No outside users or reviewers yet.**

## Checklist
- [x] Public repository and public SonarQube project
- [x] `night01` and `night02` evidence committed
- [x] README states the limits above (keep-alive, import not run)
- [x] Demo video under 3:00, showing Tirion building, agents working and the plug being pulled
- [ ] After the freeze pull request merges: gate and CI green on that exact commit, screenshot taken
- [ ] No further commits to `main` after that check
- [ ] Feedback form on the WeMakeDevs project page (owner)
- [ ] Submit by 23 Dec 20:00 IST (owner; hard deadline 23:59)
