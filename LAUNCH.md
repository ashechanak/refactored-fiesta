# Aptilore release guide

Use [Project status](PROJECT_STATUS.md) before this guide and check [spending authority](FINANCIAL_APPROVALS.md). Never assume publication is free. Keep private settings, receipts, student identities and database copies outside Git.

## Architecture and ownership

- The existing [GitHub repository](https://github.com/ashechanak/refactored-fiesta) contains the Node 24 HTTP service, SQLite schema, server-rendered site, role portals, editor and test fixtures. Railway deploys master from the Dockerfile and starts scripts/railway-start.mjs. Preserve a single writer and the existing /app/data mount. Names of internal environment variables, tenant IDs, existing admission numbers, backups, calendar event IDs, cookies and migration files remain stable. The public name is Aptilore.
- [Railway dashboard](https://railway.com/dashboard) → patient-reverence → production → refactored-fiesta. Confirm workspace and permissions. The owner should control the repository, hosting, registrar and recovery mail. Use separate MFA and recovery codes stored offline. No password, client secret, token or reset ID belongs in a commit or screenshot.
- [Namecheap Domain List](https://ap.www.namecheap.com/domains/list/) → aptilore.com → Manage. Check expiry and auto-renewal there. Renewal is a separate purchase, subject to financial approval. Registration stays with Namecheap.

## Making a change

Ask Codex to read AGENTS.md and PROJECT_STATUS.md, check for new activity on master and changes from other sessions, make a fresh recovery branch, and test locally with fictional data. Run npm ci --ignore-scripts including dev dependencies, node --test, node scripts/build.mjs and node scripts/browser-smoke.mjs in Node 24.15+ within 24.x. Use a separate CHROME_PATH to test Edge. No production database on a development machine. Review screenshots, audit results and git diff before pushing a named branch.

Confirm the active Railway source, project usage, volume space, recovery point and lack of staged changes before any merge. A merge to master is a deployment. The image now runs the test suite before removing dev dependencies and packaging. Railway checks /health before routing. Keep the previous deployment available. A volume-backed restart may briefly interrupt service.

Verify the deployed commit, mount, database and recovery-point checks and readiness in Deployments → Logs. Check /health for HTTP 200 and the ok response, then inspect the homepage, course directory, reading material, manifest, sitemap and login screen in a private window. Check Metrics and Usage for rising disk, CPU, memory, errors or costs. No external monitoring subscription. Stop new releases if figures or permissions are unclear.

## Domain cutover

Target https://aptilore.com with permanent www redirects. On the existing Railway production service, with no explicit VEDZORA_ORIGIN, both known HTTPS origins can serve requests during transition. Public metadata points to https://aptilore.com. Origin checks and callback URLs follow each exact host. The generated address remains a usable fallback. An explicit origin ends transition mode. Never set the primary origin while the only working URL is the Railway service address. Check [current plan restrictions](https://docs.railway.com/pricing/free-plan) and [domain verification](https://docs.railway.com/networking/domains/working-with-domains). Trial support alone is not a permanent routing plan.

1. Verify registrant contact and snapshot **all** host, redirect, mail, DNSSEC, certificate and nameserver settings privately. Track each included HTTPS route separately. Trial routes require a continuation plan. Changing nameservers or introducing a new processor requires review and owner approval.
2. At the chosen host, read exact per-host targets and verification TXT records. Never infer a target from the old URL. At Namecheap use Advanced DNS → Host Records only if Namecheap is authoritative. Resolve conflicts only for the web host being switched. Preserve mail, unrelated TXT, verification and service records. Confirm TLS issuance and redirects with a reversible cutover plan. Keep the previous address operational until the new route passes.
3. If Google or Facebook application sign-up is enabled, register the new https://aptilore.com/api/public/signup/google/callback or https://aptilore.com/api/public/signup/facebook/callback before switching. Keep old registrations through rollback. Test using authorised test identities. No social provider is needed for portal login.
4. For direct hosting, set VEDZORA_ORIGIN to https://aptilore.com only when the routing and certificate prerequisites are satisfied. The server allows only the canonical origin for mutations and redirects GET/HEAD on www and the previous service address. Test HTTP → HTTPS at the edge, query paths, unknown host rejection, /health, secure cookies, sitemap, Open Graph and private noindex headers. A different proxy architecture requires reviewing trust boundaries and callback handling first. Sign in again on the new origin. Never copy cookies.
5. Verify the site from another connection. Submit the verified sitemap only after the new site is ready. Keep the technical address for health checks. Historic search results and external caches can lag.

## Recovery

Daily SQLite snapshots and monthly report exports share the application volume. Daily snapshots age out after 30 calendar days when maintenance runs. Pre-migration copies are distinct. Before any schema change take a consistent new backup and check SQLite integrity and foreign keys. Production startup now verifies the existing database and latest daily snapshot on this established service. That check cannot protect against loss of the volume itself.

For an application regression use the last verified Railway deployment with a compatible schema. Preserve the existing mount. If necessary revert the code with a new commit after reviewing pending work and cost. For DNS failures restore the exact saved settings, canonical origin and callbacks. Never roll back the database solely because an image changed.

For data loss isolate writes, preserve the current volume, obtain owner approval and reconcile recent enrolments, payments and marks. Use scripts/backup.mjs restore with the secured snapshot and a **new** private destination. Never overwrite the source. Verify integrity, row counts, linked family permissions, uploaded documents and login in isolation. Restore clears sessions. Obtain explicit approval before changing production storage. Retain an encrypted independent copy in owner-controlled storage when a zero-cost destination, retention policy and access controls are confirmed. Test monthly and before migrations. Do not email a database.

For migration retain Git and domain ownership, validate a compatible Node 24 single-writer host with persistent disk, test a protected restore, reconcile writes during a planned freeze and verify HTTPS, headers, callbacks, backup jobs and access rights. Keep the previous host recoverable until validation and owner approval.

## Brand and content

Use the rising A and star in public/icon.svg, transparent wordmarks logo-light.svg and logo-dark.svg, app icons at 192 and 512 pixels and share.png. Rebuild with scripts/create-icons.mjs using a separate artwork directory as documented there. Use navy #0A2139 and cream #FFFDF9 with mint #72E2CC on navy, teal #0B635F on light backgrounds and amber #FFD492 for emphasis. Georgia heads, Segoe UI or Arial controls. Keep clear space around the mark, preserve its proportions and use visible keyboard focus. Public styles live in public/aptilore.css.

Use Educator login → Website editor for reviewed drafts, published revisions and scheduling. Use Settings for website links and syllabuses, Batches for teaching groups and Learning for materials and exams. Check publication rights and consent before posting. Keep individual results private. The existing admissions notices are limited in scope. Review retention, contact information, parental authority, data transfers and incident procedures before expanding real student processing. Do not assume legal compliance.
