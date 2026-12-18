# Integrate Test 1 into the portal

## Audit acceptance

- Keep the portal storage key and existing version-1 records. Use a browser lock and a saved snapshot to prevent a stale tab from overwriting newer data.
- Apply a 2 MB UTF-8 limit to saves and backups. Keep recovery, export, confirmed import and reset usable when browser storage fails.
- Update Vite to the existing audited version and verify the audit changes on their own.

On Node 24.24.0, the audit changes passed formatting, design-system checks, lint, types, 30 unit tests, the baseline packet verifier and the build. The standard browser step was blocked from binding its loopback port. All 35 browser journeys passed with the installed Chrome and a temporary Playwright configuration. The review confirmed the single portal storage key, snapshot protection and version-1 compatibility.
