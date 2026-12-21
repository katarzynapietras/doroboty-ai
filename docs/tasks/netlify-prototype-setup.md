# Configure Netlify for the AIPH3 prototype

## Intent

Make the AIPH3 prototype reproducible on Netlify using the existing static Vite build.

## Acceptance criteria

- Netlify uses Node 24 from `.nvmrc`, runs `npm run build` at the repository root, and serves `dist`.
- Git ignores local Netlify project state. The CLI can associate a checkout with the dedicated prototype project.
- The publish directory includes the baseline CSV and synthetic CVs and excludes repository history and instructor source documents.
- Connect the GitHub repository on `main` after first release approval. Before sharing the URL, verify HTTPS, direct hash links and reloads, downloads, and the candidate-to-employer scenario on desktop and mobile.

## Review

Reviewed `FEATURES.md`. The hosting configuration has no application behavior impact and requires no register update.
