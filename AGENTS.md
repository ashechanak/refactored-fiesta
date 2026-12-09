# Working on VEDZORA AI

Use Node.js 24.x, version 24.15 or newer. Start with the Phase 1 workflows in README.md and the status table in FEATURES.md. Keep the working database and user credentials out of source control. Develop with fictional records.

Keep new schema changes in forward-only, transaction-safe migrations. Scope every private query by institute and check the actor’s role and resource relationship on the server. Store INR as integer paise, preserve append-only ledger entries and verify retries.

Run `node --test` after backend changes and `node scripts/browser-smoke.mjs` after workflow or interface changes. Document remaining scope explicitly. External services should use opt-in configuration, verified authorization and test credentials during development.
