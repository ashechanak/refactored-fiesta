# Working on VEDZORA AI

Use Node.js 24.x, version 24.15 or newer. Start with the Phase 1 workflows in README.md and the status table in FEATURES.md. Keep the working database and user credentials out of source control. Develop with fictional records.

Keep new schema changes in forward-only, transaction-safe migrations. Scope every private query by institute and check the actor’s role and resource relationship on the server. Store INR as integer paise, preserve append-only ledger entries and verify retries.

Run `node --test` after backend changes and `node scripts/browser-smoke.mjs` after workflow or interface changes. Document remaining scope explicitly. External services should use opt-in configuration, verified authorization and test credentials during development.

## Permanent Aptilore operating rules

Additional spending authority is ₹0. Do not trigger any possible additional charge, even ₹1, including metered use, builds, trials, renewals, upgrades, billing changes, autoscaling or paid APIs. Check existing plan, usage and enforceable caps first. Alerts are not caps. When uncertain, defer that operation and continue free work.

For any proposal verify official prices. Give the owner purpose, provider, necessity, immediate, monthly, annual, renewal and variable fees, GST, conversion and bank charges in original currency and INR, known limits and maximum risk, allowances and restrictions, free alternatives, cancellation, auto-renewal, effect of rejection and recommendation. Offer APPROVE, REJECT, FREE ALTERNATIVE or DEFER. Require explicit service, amount, frequency and limit. Reapprove changes. Record in FINANCIAL_APPROVALS.md. Never interpret silence as permission.

Read PROJECT_STATUS.md first. Keep other editing sessions paused. Preserve all accounts, files, secrets, content, private history and database paths. Work on a separate branch. Master can trigger a Railway release. Check backups and verify restore before live changes. High-risk or irreversible production operations require specific owner approval. Never log confidential details. Update status and tests at checkpoints.
