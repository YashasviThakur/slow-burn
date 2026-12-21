# Final gate and mirror receipts

This local supplement follows the committed evidence. Adding it to the proposed branch would have changed the verified head.

[The one-off workflow](https://github.com/YashasviThakur/slow-burn/actions/runs/50874643546) ran from parent 9b5b5f2. It required the expected direct child on the same branch before checking out 51145f7ed9096eca68ef532772bc401a87ebbf86. [Scanner output](head-scan.txt) and [the CI analysis](final-slot.json) identify that child. The gate passed before the draft opened. [Seven checks](pr-59.json) passed on that same head before the owner-authorized [merge](merge.json).

[Restoration run](https://github.com/YashasviThakur/slow-burn/actions/runs/50876571268) used the original master mirror. [The public readback](restored.json) confirms 300a30cc and an OK gate. The approved temporary scans remain in the project history.

[The dictionary PR](pr-57.json) has its own seven checks and merge record. GitHub records omit account and time fields. Sonar records select gate conditions, open issues and revision identifiers. Verify this directory with `sha256sum -c SHA256SUMS`.

The initial local archive verification command failed before execution with “SyntaxError: missing ) after argument list”. Corrected quoting allowed the local checks to run without repeating any scan or live call.
