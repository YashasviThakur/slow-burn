# Importing Slow Burn's findings into SonarQube Cloud

The main project uses SonarQube Cloud's automatic analysis, and its gate is the check
the draft flow waits on. Automatic analysis cannot read external reports, so the leak
finding (SB001) and the Scout ESLint report go to a separate CI project.
[The import for PR #48](https://github.com/YashasviThakur/slow-burn/actions/runs/50796950864)
passed. The CI project still reports SB001 on the frozen fixture after the reviewed
change to the forwarding example. Imported findings do not feed the automatic gate.

`.github/workflows/sonar-import.yml` runs a fresh mini proof and hands both reports to the
scanner:

- `runs/sonar-ci/sonar-eslint.json`: Scout's warnings, without node_modules and without the
  warning at the same location as SB001, so one defect is reported once.
- `runs/sonar-ci/sonar-external.json`: rule SB001 "Resource retention in proxy middleware",
  a high reliability impact on `fixtures/forward.js` line 3. Its message is fixed text, so
  re-imports of the same evidence are byte-identical and never churn issues. It is empty when the control or growth proof fails.

The workflow skips itself until it is set up, so it never changes the main gate.
The analysis token is scoped to the scanner step only (the job sees only whether it exists);
checkout, install and proof steps never see it.

## Turning it on (owner only)

1. In SonarQube Cloud, create a second project for this repository (for example
   `YashasviThakur_slow-burn-ci`) and set its analysis method to CI, not automatic.
2. Create an analysis token.
3. In the GitHub repository settings, add the secret `SONAR_TOKEN`, and the variables
   `SONAR_CI_PROJECT` (the new project key) and `SONAR_ORGANIZATION` (the organization key).

Then run the workflow from the Actions tab. Following the plan in HANDOFF.md, record the
analysis ID, the imported rule count, the gate metric it moved and the verdict, run it again
to check the issue count stays the same, and only then claim the gate reacts.

## The gate experiment

Whether imported reports move a quality gate is not obvious: SonarQube Cloud's default gate
judges new code, and a report on an unchanged line may not count as new. So no claim is made
until `.github/workflows/sonar-experiment.yml` has run. It needs the same three settings, runs
only by hand, refuses the main project, and analyses one commit four times:

| Arm | External SB001 | Scout ESLint |
|---|---|---|
| baseline | none | none |
| eslint | none | yes, not deduplicated |
| sb001 | yes | none |
| both | yes | yes, deduplicated (what a normal run imports) |

After each analysis, `proof/sonar-experiment.js record` reads back the analysis ID, the gate
status and its conditions, and the open issue count per external rule, into
`runs/sonar-experiment/<arm>/record.json`, uploaded as the `sonar-experiment` artifact. Compare
the four gate results. If the gate is the same in every arm, the imports are visible issues but
do not gate; say exactly that. Run it twice to check the issue counts stay the same.

A successful import alone does not show that SB001 changes the CI gate verdict.
