# Importing Slow Burn's findings into SonarQube Cloud

The main project uses SonarQube Cloud's automatic analysis, and its gate is the check
the draft flow waits on. Automatic analysis cannot read external reports, so the leak
finding (SB001) and the Scout ESLint report would be imported by a separate CI
analysis instead. **That import is prepared but has never run**: it is inert until the
secrets below exist, and its results do not feed the main project's quality gate.

`.github/workflows/sonar-import.yml` runs a fresh mini proof and hands both reports to the
scanner:

- `runs/sonar-ci/eslint.json`: Scout's marker on the dispatch line.
- `runs/sonar-ci/sonar-external.json`: rule SB001 "Resource retention in proxy middleware",
  a high reliability impact on `fixtures/forward.js` line 3 with the measured busy slots and
  queue. It is empty when the control or growth proof fails.

The workflow skips itself until it is set up, so it never changes the main gate.
The analysis token is scoped to the scanner step only; checkout, install and proof
steps never see it.

## Turning it on (owner only)

1. In SonarQube Cloud, create a second project for this repository (for example
   `YashasviThakur_slow-burn-ci`) and set its analysis method to CI, not automatic.
2. Create an analysis token.
3. In the GitHub repository settings, add the secret `SONAR_TOKEN`, and the variables
   `SONAR_CI_PROJECT` (the new project key) and `SONAR_ORGANIZATION` (the organization key).

Then run the workflow from the Actions tab. Following the plan in HANDOFF.md, record the
analysis ID, the imported rule count, the gate metric it moved and the verdict, run it again
to check the issue count stays the same, and only then claim the gate reacts.
