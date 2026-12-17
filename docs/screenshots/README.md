# Screenshots — not captured (tooling unavailable)

Attempted 17 Dec 2026 in the build environment:

- `chromium` / `google-chrome` / `playwright`: not installed; Python
  Playwright module absent.
- Bundled Chromium payload (`/opt/meta-chromium/chrome`): refuses direct
  headless startup ("Hatch WebGL domain policy is required") — not bypassed.
- Downloading `chrome-headless-shell` via `@puppeteer/browsers`: required an
  approval that timed out; not retried.

To capture once a browser is available:

    chromium --headless --window-size=1440,1200 \
      --screenshot=docs/screenshots/morning-report-desktop.png \
      evidence/morning-report.html
    chromium --headless --window-size=390,1000 \
      --screenshot=docs/screenshots/morning-report-mobile.png \
      evidence/morning-report.html
