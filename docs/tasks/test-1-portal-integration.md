# Integrate Test 1 into the portal

## Audit acceptance

- Keep the portal storage key and existing version-1 records. Use a browser lock and a saved snapshot to prevent a stale tab from overwriting newer data.
- Apply a 2 MB UTF-8 limit to saves and backups. Keep recovery, export, confirmed import and reset usable when browser storage fails.
- Update Vite to the existing audited version and verify the audit changes on their own.

On Node 24.24.0, the audit changes passed formatting, design-system checks, lint, types, 30 unit tests, the baseline packet verifier and the build. The standard browser step was blocked from binding its loopback port. All 35 browser journeys passed with the installed Chrome and a temporary Playwright configuration. The review confirmed the single portal storage key, snapshot protection and version-1 compatibility.

## Test 1 acceptance

- The BrightLabs AI Operations Specialist offer explains the optional task. The employer assigns it from the existing applicant record. The candidate writes, saves and explicitly submits the three responses from the existing application record.
- The employer sees submitted evidence, criteria, and the invitation or closure form before the supporting materials. The candidate never sees employer reasoning or private interview notes. Other offers and AIPH personas keep their existing flows.
- The portal uses one HTML entry and one scenario key. Settings import ordinary older Test 1 backups after confirmation and reject moderator session files while retaining the current scenario.
- Keep the prepared task instructions and sample inputs, and omit prewritten answers and the study workflow from the release branch and participant bundle.

## Integration verification and review

- On Node 24.24.0, `./scripts/verify` passed formatting, design-system checks, lint, types, 34 unit tests, the baseline packet verifier and the build. Sandbox restrictions blocked the standard browser server. All 39 browser journeys passed in the installed Chrome with a temporary Playwright configuration.
- At 1280 and 390 CSS pixels, the candidate typed the responses and saved and resumed a partial draft. The recruiter invited the candidate and continued the process. Keyboard checks covered tab selection, invalid-field focus and the focus target after recording an action. A 320 px check verified that long submitted text stayed within the record sheet.
- Reviewed the labels, field hints, shared controls and visual hierarchy against the Poster People catalog at both widths. The catalog, reference listing and reference offer rendered on port 8952. The integrated offer rendered in the dev server on port 3001.
- Confirmed that the portal imports an ordinary older Test 1 backup after confirmation. The archived moderator file was rejected without replacing the current save. The build contained only `index.html`. The built JavaScript and the baseline participant packet excluded the comparison, moderator materials and autofill controls.
