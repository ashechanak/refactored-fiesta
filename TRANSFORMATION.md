# Academy transformation review
Baseline: deployed revision 64eaa18 on local master, four commits ahead of the previously fetched origin/master. Develop on feature/academy-transformation. The production database and credentials are outside this checkout.

## Phase 1 · audit and recovery
- [x] Inspected Node 24 HTTP routes, server-rendered public pages, private JS workspace, SQLite migrations, permissions, catalogue, admissions, learning and ledger workflows. See ARCHITECTURE.md, FEATURES.md and SECURITY.md.
- [x] Reviewed the Docker build, Railway startup mount checks, HTTPS configuration, session cookies, maintenance, retention and restore scripts. Production uses one writable instance.
- [x] Baseline: 38 tests passed. Rehearsed backup to a new file and restore to a different path with 32 fictional students, integrity OK and zero restored sessions.
- [ ] Independent encrypted off-volume backup and restore exercise. Daily same-volume snapshots alone cannot recover from loss of that volume.
- [ ] Before deployment, review branch changes and reconcile origin/master by fast-forward or reviewed merge. Take a fresh snapshot and verify it on an isolated volume. Deploy first to a separately approved staging environment. Never start with a copy of the real database in demo mode.
- [ ] Rollback: redeploy the previous application image. Preserve the volume and any post-release admissions or payments. Restore a snapshot into a NEW destination only after reconciling subsequent writes.

## Phase verification
2. Public identity, homepage and navigation — in progress.
3. Institutional pages and contact — in progress.
4. Content management and media — in progress.
5. Resources and community publishing — in progress.
6. Role dashboards — existing features retained; new workflows pending.
7. Discovery Lab and Universe Explorer — pending.
8. Mentor, Passport and challenges — pending.
9. Accessibility, multilingual UI, PWA, privacy and performance measurements — pending.
10. Integrated verification and release review — pending.

Owner inputs: actual founder identity, photo, signature, qualifications, dates, educator biographies, public contact details, approved policies and permissions for each identifiable student contribution. Paid providers, new hosting and a production release require separate approval.
