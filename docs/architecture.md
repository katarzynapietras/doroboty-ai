# Architecture

One React/TypeScript application is built by Vite into static files. HashRouter renders routes under /#/; route parameters created in the browser require no hosting rewrites. The running app currently uses local CSS tokens, Timeless font and Base UI primitives. New and changed UI must follow the accepted Poster People [design system](design-system/README.md), adapted into the existing stack; installing its reference did not convert runtime styles. There is no server data/API layer.

## Data flow

JSON marketplace/person fixtures → initialState → PrototypeProvider → feature views. Local operations go through transition with shared Zod schemas and explicit role/ownership/transition checks for coherent simulation. All roles still have access to the same browser data; these checks are not security.

Candidate source notes, generated draft and approved application are distinct fields. Submission snapshots CV, candidate name, job title, scenario score and summary. Employer stage events are appended, with private-in-the-UI notes. Profile/job edits do not rewrite submitted records.

The BrightLabs AI Operations Specialist exercise uses the same candidate and employer application routes. A draft belongs to the assigned exercise. Submission freezes the responses, and the employer records an invitation or closure in the stage history. The employer sees the criteria and any private interview note.

The portal uses one versioned localStorage key. Import validates schema/version, unique IDs, cross-references and stage history before replacing state. Save and export use the same compact JSON with a 2 MB limit in UTF-8 bytes. An edit above that limit leaves the current scenario in place. Settings can download an unreadable original save, import a valid file or explicitly reset.

Settings can restore an ordinary older Test 1 backup into the portal. The import discards the old scenario marker and preserves answers, drafts with text and decisions. Moderator session files are rejected before the current scenario is replaced.

## Features

src/features/prototype owns model/storage/state and page compositions. src/features/jobs retains reusable presentation/filter/description logic; src/components/ui owns Base UI controls. Keep changes small.

LocalStorage is origin-specific. Each write acquires a Web Lock for its key and compares the stored value with the tab's last known snapshot. A conflict or unavailable browser storage leaves the tab's changes in memory for export. Browsers without Web Locks also work in memory. Reload reads the latest successful save. Another browser, device or port starts separately. Hash links use records in the receiving browser.

## Evidence and distribution

The baseline historical CSV and JSON are separate from interactive state. Future evidence must arrive in a separately reviewed package. package:participant copies only explicit allowed files/directories, including the complete docs/design-system guide/kit, and omits docs/source, historical task notes, agent run history and .git. A packet verifier checks the baseline data; packaging also verifies a pristine file/hash manifest. Ordinary checks permit participants to edit code and generate build/test output without invalidating a distribution fingerprint. Instructor repository history is never participant-safe.

## Checks

npm run check and ./scripts/verify run formatting, design-system reference integrity/example checks, lint, types, unit tests, build and Playwright against the static preview. Playwright checks external requests, complete workflows, error/recovery behavior, keyboard controls and mobile layout. No test starts system services. npm run dev only starts Vite.
