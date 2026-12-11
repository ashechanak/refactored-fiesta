# Verification and security review

9 December 2026. All application writes in these checks used fictional records in isolated local databases. This review covers the transformation branch. It does not certify Railway, an external provider, or legal compliance.

## Family learning release on 11 December 2026

Railway deployment `3d61690c-2d57-447f-a82f-01f099d8b1a2` reached SUCCESS on the existing production service. It serves commit `2cfe5ac` from `feature/family-learning`. Startup confirmed the volume at `/app/data` and a verified SQLite recovery snapshot before migration 022.

All 54 automated tests and the production build passed. Local Chromium tests used fictional records for the student and parent workflows, with dashboard layout checks at 320, 390 and 430 CSS pixels. Tests exercised a shared class with two separate families, a multi-child parent, an unlinked parent and a second institute. The live check verified the public login pages at 390 CSS pixels, the installation manifest, health, eight released JavaScript assets and authentication on three private routes. Private production records were not used. The GitHub publishing credential was unavailable, so the release was uploaded directly to Railway. The connected GitHub branch still needs to be reconciled before a GitHub-triggered deployment.

## Mobile production release on 9 December 2026

The owner approved publishing to the existing Railway service. Revision 4755602 was uploaded directly from the reviewed source using the authenticated Railway CLI. Deployment 1d0c47a7-d910-4bfc-9042-e3cfa309e01f reached SUCCESS. GitHub master was not updated. Before a future GitHub-triggered release, reconcile the mobile release branch into the connected branch by a reviewed merge.

Fifty automated tests and the local browser smoke suite passed. A synthetic migration from version 10 to 21 verified matching data fingerprints across all 27 pre-existing application tables. The Railway startup logs confirmed the mount at /app/data and a fresh verified pre-upgrade SQLite snapshot before migration. Public HTTPS health, homepage, admission form, educator and student sign-in, library, Discovery Lab, and Universe Explorer were checked. A 390-pixel Chromium session loaded these pages without horizontal overflow and validated the install manifest. Anonymous editorial and passport API requests returned 401. Live checks did not submit applications or use real credentials.

## Results from the pre-release review

| Check | Result | Evidence |
|---|---|---|
| Baseline | Pass | 38 existing Node tests on revision 64eaa18. |
| Integrated tests | Pass | 49 passed, zero failed. Run `node --test` in this checkout. Eleven new tests cover editorial history, isolation, recovery, learning goals, family notes, feedback, the programming language, scholarships and layout, projects and resources, optional tutoring, scheduled challenges, and HTTP access. Several checks are grouped in individual tests. |
| Production package | Pass | `node --run build` assembled the application, syntax-checked runtime scripts, resolved server imports and applied all migrations to a fresh database. |
| Browser workflows | Pass | Extended `node scripts/browser-smoke.mjs` exercised public registration through approval, account creation and first sign-in, class/board syllabuses, course filters, studios, educator document import, sign-out, staff roles, examination submission, family results and receipts. |
| New browser workflows | Pass | Owner created a page, previewed and published it, then opened its public URL. A student created and completed a goal. The browser exercised enquiries, a pendulum, binary conversion, program execution, solar-system controls and the Hindi enquiry form. The worker precached its offline page; its cache inventory excluded private APIs and editorial images. |
| Responsive behaviour | Pass for tested layouts | Desktop, tablet and mobile Chromium layouts. Header symmetry tested from 320 to 1920 CSS pixels. Mobile registration, sign-in and workspace sign-out remained reachable. Desktop home and mobile screenshots are under ignored work/. |
| Persistence and restore | Pass locally | Publications survived reopening. Real SQLite snapshot/restore recovered a synthetic publication and private goal. Integrity and foreign keys passed. Sessions were removed from the restored database and remained present in its source. |
| Production approval | Open | No new production deployment or paid resource. The owner should review actual content, provider safeguards, staging and recovery before promotion. |

Run browser smoke with Chrome in its standard location or set CHROME_PATH to the Chromium executable. On this Windows host the standard Chrome crash reporter failed to start under the sandbox. The test passed with the existing isolated headless shell, VEDZORA_ISOLATED_BROWSER=1, restricted to loopback. Native iOS Safari and Android device behaviour remain unverified.

## Security findings and fixes

- Checked the original authentication, hashed passwords, portal-role routing, HTTP origin checks, session invalidation, role gates and tenant/child/batch restrictions. Editorial writes are reserved for owners and administrators. Student publications and testimonials go through a distinct draft and publication step.
- Verified that an anonymous reader and an enrolled student cannot access the editorial queue. Verified that a draft image returns HTTP 404 to a reader, that its exposed bytes form a PNG after consented publication, and that withdrawing the reference denies access again. Images are resized and reconstructed from bounded pixels. Readers who already received an image can retain a copy. Operators need a retention policy for editorial revisions, images and backups.
- Verified that parent links and active enrolments constrain private family messages and student material bookmarks. Staff-only notes remained private. Attempts, questions, answers and student identifiers are excluded from public pages. Scope is enforced at the server.
- Tested updated draft ordering, restored revisions, scheduling, conflicts, state-board syllabus navigation and database persistence. The most recent eligible revision wins, so an older scheduled change cannot supersede a newer published withdrawal.
- Corrected a syllabus-library variable collision found by the original suite, a precision issue in initial range control values, and the enquiry form’s behaviour before its JavaScript handler attached. The public enquiry form now uses POST and enables submission when ready. Synthetic callback numbers were checked with and without valid digits.
- Verified loopback-only Mentor provider selection, explicit enablement, student restrictions, request budgets, unavailable responses and the absence of account identifiers in the provider payload. Tests used a synthetic provider contract. Model quality and the adequacy of its moderation require separate evaluation with an approved real provider. Questions from the last 30 days are eligible for display; old rows are pruned on the next tutoring request. Backup retention is separate.
- Verified application-level consent controls. The operator still needs a process for verifying guardian authority, consent withdrawal, deletion/export requests and handling backups. An owner checkbox alone cannot establish that permission was legally obtained.

## Local performance measurements

Twenty sequential warm GET requests per route followed one warm-up. Measurements include receiving the complete HTML response from the local fictional installation. They exclude internet latency, images, simultaneous users and Railway infrastructure.

| Route | HTTP | HTML bytes | Median | 95th percentile |
|---|---|---:|---:|---:|
| / | 200 | 42,642 | 2.0 ms | 2.3 ms |
| /library | 200 | 9,539 | 1.1 ms | 1.2 ms |
| /explore | 200 | 6,339 | 1.0 ms | 1.2 ms |
| /universe | 200 | 8,786 | 1.0 ms | 1.1 ms |
| /contact?lang=hi | 200 | 7,935 | 1.0 ms | 1.3 ms |

The original hero illustration is a 149,685-byte JPEG. In one local 1440-pixel Chromium navigation, the early homepage sample recorded an 88 ms largest contentful paint, 64 ms load event and zero cumulative layout shift at sampling time. Field Web Vitals, Lighthouse, peak examination load and a complete assistive-technology audit are outstanding.

## Release and review

See TRANSFORMATION.md for the phase checklist, owner inputs, dependency costs, provider setup, deployment and rollback. The local branch can be reviewed with `git diff 64eaa18...feature/academy-transformation`.

## Changed-file inventory

- .env.example
- migrations/011_publication_desk.sql
- migrations/012_editorial_media.sql
- migrations/013_passport.sql
- migrations/014_mentor.sql
- migrations/015_challenges.sql
- migrations/016_resource_shelf.sql
- migrations/017_contributions.sql
- migrations/018_home_order.sql
- migrations/019_scholarships.sql
- migrations/020_feedback.sql
- migrations/021_classroom_notes.sql
- public/academy.css
- public/academy.js
- public/app.js
- public/classroom.js
- public/discovery.js
- public/editor.js
- public/learning.js
- public/logic-playground.js
- public/manifest.webmanifest
- public/observatory.jpg
- public/offline.html
- public/passport.js
- public/projects.js
- public/pwa.js
- public/reading-format.js
- public/styles.css
- public/sw.js
- public/universe.js
- public/views.js
- README.md
- REVIEW-TESTS.md
- scripts/browser-smoke.mjs
- server.mjs
- src/classroom-notes.mjs
- src/collections.mjs
- src/contributions.mjs
- src/editorial-media.mjs
- src/editorial.mjs
- src/feedback.mjs
- src/home-layout.mjs
- src/learning.mjs
- src/locales.mjs
- src/mentor.mjs
- src/passport.mjs
- src/public-sections.mjs
- src/scholarships.mjs
- src/universe.mjs
- src/website.mjs
- test/transformation.test.mjs
- TRANSFORMATION.md
