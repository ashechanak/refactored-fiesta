# Aptilore verification | 28 December 2026

## Student Overview · local · 29 December 2026

All 126 Node tests, the local production build, the standard Chrome workflow and the classroom Chrome workflow passed using fictional accounts. The checks cover active and newly enrolled students, sign-in animation and reduced motion, switching dates, opening the matching timetable day, opening the selected subject, all four shortcuts, search, signed-in syllabus access, and the existing family and staff workflows. The home page was checked at 320, 390, 768, 820 and 1600 pixels with additional light-mode previews. The 768-pixel check now compares the document width with the available viewport excluding scrollbars. No live verification or migration was performed for this local redesign.

## Production release 036 · 29 December 2026

The fresh Windows-encrypted backup was independently restored in memory twice, including from the extracted toolkit. Migration 036 preserved all earlier rows and field values in rehearsal. SQLite integrity and foreign-key checks passed. The approved build had 126 passing Node tests and two Chrome workflows. Production health, trusted HTTPS on seven paths per host, 21 matching public files on both hosts and 19 signed-out access denials passed. Private account workflows used fictional local accounts only.

## Academic update 036 · local · 29 December 2026

Build, 126 Node tests, full Chrome suite and expanded classroom workflow passed. The latter checks the reader from three signed-in pages, study sessions, individual publication, written exams, grading, practice and Recall. Migration rehearsals from 034 and 035 compared stored rows, integrity and foreign keys. Fixtures are fictional. Live HTTPS checks on seven paths per host passed. No 036 production change.

## Production release 035 · 29 December 2026

The pre-release backup was sealed with Windows user protection and verified on an independent in-memory restore. All 34 migration entries matched. Migration 035 on a disposable restored database preserved every original row and field, created 12 empty tables and 8 indexes and passed SQLite integrity and foreign key checks. The verification toolkit also passed after extraction. The memory-only key was revoked, its absence confirmed and the CLI signed out.

Railway reported SUCCESS for 0412a92. Startup logs for this deployment confirmed live database and daily snapshot integrity, a verified pre-upgrade-035 recovery copy and successful server startup. Health and 14 private endpoint denial checks passed. All 18 tested static files matched Git on both addresses. Fresh TLS checks on home, admissions, portal, owner, teacher, parent and student sign-in passed on both domains with www redirecting to the same path on the apex. No production student login or synthetic write was performed.

Encrypted backup SHA-256 · 754EC0F89F84662D15D6AC36E949C672AAE527AE740F870B0054D4C8D15622D2

## Unified classroom · 29 December 2026 · local

All 118 tests passed with Node 24.24. The production build and both browser runs passed. Use node scripts/browser-smoke.mjs for regression and node scripts/browser-smoke.mjs --classroom for the classroom workflow. The second run checks 1600, 820, 390 and 320 px, light and dark modes, teacher updates, grade visibility, a network interruption, photo transfer, private drafts, personal notes, teacher answers, certificate issue and topic charts. The schema 034 restore rehearsal compared the original application tables after two opens at 035 and checked SQLite and foreign keys. No production records were used. See CLASSROOM_REPORT.md for exclusions.

## Photo upload production verification · 29 December 2026

Before deployment, the encrypted backup passed an independent restore comparison, checksum, SQLite integrity and foreign key checks, all 34 migration entries and the daily recovery check. The temporary SSH key was revoked and removed and the CLI signed out. The packaged checker passed again after deployment.

Railway marked 553519e successful and verified the live SQLite database and daily recovery point. Both domains passed TLS, with www redirecting to the same path on the apex domain for home, admissions and student sign-in. The production files matched the reviewed release. Health, registration and signed-out access checks passed. Authenticated uploads were tested locally only.

## Student photo shortcuts · local

All 108 Node tests, Chrome workflow and local production build passed using fictional accounts. The student opened the photo form from the top bar, sidebar, mobile menu and My profile. Chrome accepted a 15 MiB PNG, refused a file one byte larger, submitted only a photo for review and withdrew it. The educator saved an updated photo through Student Accounts. Approved photos were verified in the header, sidebar, profile and ID card. Session and HTTP tests confirmed the photo is unavailable before approval and unauthenticated access is denied. Layout checks passed at 320, 390, 768 and 1440 pixels.

## Production release 034 · 29 December 2026

Before publishing 96ae514, a fresh encrypted backup passed checksum and isolated restore checks with 53 additional files, including 30 verified SQLite copies. Migration 034 ran on a separate in-memory copy. Per-row comparisons confirmed all prior values were preserved. The empty request table and both indexes were present and foreign keys and SQLite integrity passed. The memory-only backup key was revoked and rechecked, and the CLI signed out.

The successful deployment logged live database verification, a daily recovery point and a verified pre-upgrade snapshot for 034. Both HTTPS hosts passed home, registration and student sign-in checks with path-preserving www redirects. The seven changed browser files matched the tested release byte for byte from both hosts. The health check passed and signed-out profile requests returned 401. The authenticated workflow used fictional accounts locally only.

## Student profile requests · 034 · local

All 107 Node tests passed. Chrome opened My profile from the header initials and sidebar name, submitted a photo, name, sign-in email and contact email, verified the old name while pending, approved as owner, signed in with the new email and original password, and verified the updated welcome, profile, decision and ID portrait. Profile, edit and review dialogs fit at 320 CSS pixels. The production build passed.

Additional checks covered role, tenant and student isolation, pending photo privacy, conflicts, duplicate sign-in addresses, reset and login invalidation, withdrawal, decline, and keeping contact changes independent of sign-in. A fictional file-backed SQLite database preserved a request and then the approved profile over two restarts with clean integrity and foreign-key checks. No live data was used.

## Student welcome · 29 December 2026 · production

Release 769c508 passed the health check. Both domains passed HTTPS checks for home, admissions and student sign-in. The www hostname keeps the path and redirects to the apex. The live app, views, stylesheet and service worker matched the tested commit byte for byte on both hostnames. Required Gender, session controls and signed-out access protection passed. Student logins were exercised locally with fictional records only.

The independent encrypted backup passed a restore check before deployment. The volume archive contained the main database plus 51 additional files, including 30 verified SQLite snapshots. All 33 migrations matched. The temporary SSH key was revoked and its absence rechecked. The CLI signed out. No migration ran for this release.

## Student welcome · 29 December 2026 · local

Production packaging and the full Chrome workflow passed with fictional accounts. The student greeting, emblem, halo and stars animated on sign-in. Returning from Learning did not repeat the animation. A second student saw a corrected name with reduced motion and no animation. The parent view kept the selected child's name. The student ID card and print workflow passed. The offline preview replayed and finished all animations, and a 150-character name wrapped at 320, 390, 768 and 1440 pixels. A standalone rendering check confirmed name escaping.

## Production verification · 031–033 · 28 December 2026

Before the release, a fresh independent encrypted copy passed checksum, SQLite integrity, foreign-key and isolated restore checks. All previous column values were compared across the three rehearsed migrations with per-row digests. Existing students and applications retained their records with no gender inferred. Syllabus subjects matched the associated batches. Storage headroom exceeded eight database copies plus 64 MiB. The temporary key was confirmed absent and the CLI signed out.

Railway reported a successful deployment of a2a7daf and logged a verified pre-upgrade snapshot for 031. The root, admissions and student sign-in pages passed TLS checks on both hostnames, with a permanent redirect from www. Chrome confirmed the visible required Gender dropdown and blank value rejection at 1440 and 390 pixels. No live application was submitted. Health, public assets, security headers and signed-out access checks passed.

## Student Accounts and gender · 033 · local

All 105 tests passed across the full run and targeted reruns. The first run hit the eight-attempt limit in one HTTP test. The missing-gender case was moved to a separate fixture without changing throttling. All 13 tests in that file passed on rerun. A separate migration check confirmed that existing students and pending applications have no inferred gender and that a corrected name and gender survive restart with the original login.

The packaged build and local headless Chrome workflow passed. Chrome checked the public required selection and optional staff entry, approved an application, opened the account editor from Operations, changed the name and gender, checked the saved fields through Details, then signed in with the original credentials and verified the corrected name. Tests used fictional data.

## Syllabus originals and reading copies · 032 · local

All 104 Node tests, the local production build and Chrome workflow passed with fictional data. A packaged worker produced a three-page reading copy. Rendered pages were inspected for page flow, headings, footers and mixed-script text.

The tests compared original PDF and DOCX download bytes, including a browser upload over 5 MB. Checks covered separate editable online text, persistence across restart, role restrictions, invalid replacement, inactive batches, withdrawal, older text-only publications, and four concurrent PDF requests for the same Word edition. The student portal exposed Read online and Download PDF. Chrome reported no layout overflow at 320, 390, 768 and 1440 pixels. No live student record or production database was used.

## Editable syllabus subjects and student details · 031 · local

All 103 Node tests, the local production build and headless Chrome workflow passed with fictional data. Chrome chose English for a Mathematics batch, read the public English edition, edited it to Science and verified that the original Mathematics batch was unchanged. A student followed the separately labelled English syllabus from the portal. Further checks covered subject-specific uniqueness, board restrictions, duplicate rejection, scope, enrolment stability, migration of prior editions, SQLite integrity and restart.

The owner opened Edit profile from a student record, saved the name, phone, date of birth, contact email and guardian contacts, then reopened the profile. Tests also confirmed that the linked login name follows the profile, that the original sign-in credentials and student number still work, and that invalid edits and unauthorized access are rejected. The database update has not run on production.

## Student courses and registration · schema 030 · local

All 101 Node tests, the Chrome workflow and the local build passed. All accounts and test records were fictional.

- Chrome imported a 5,519,974-byte DOCX through the owner form, selected a batch, checked its class and subject, published it and reopened it for editing. The HTTP test imported a separate 5,521,930-byte DOCX with 5,520,880 characters and verified its text through editing and public reading. The PDF test covered 15 pages.
- Staff admission retained the chosen session. An additional session could be created, approved and changed without automatically assigning one to a general account. Public applications selected 2027–2028. The first-visit popup displayed that intake.
- Student and linked parent cards opened. The student print handler copied the batch to the printable card and invoked a test substitute for the print dialog. No physical print or operating-system PDF save was performed. Mobile screens were checked at widths of 320, 390 and 430 pixels.
- The student opened the course syllabus, reached the scheduled timetable and submitted homework. Tests covered multiple enrolled subjects, board matching, rollback of invalid publication, access controls, edits and withdrawal. Migration rehearsals retained existing student numbers, sessions and published text, avoided a duplicate 2027-28 term and added the new choice in an empty session list.

No production deployment or customer database migration was performed.

## Long syllabuses · fictional data only

All 98 tests passed on Node 24. The local Chrome workflow imported a 276,044-character DOCX, checked the unbounded textarea, published with an edit and confirmed the complete text on the public page. The HTTP tests also read a 15-page PDF above 30,000 characters, combined both texts, checked multilingual edits and HTML escaping, and confirmed the smaller request ceiling on unrelated operations. The migration rehearsal preserved both editions exactly, retained uniqueness, foreign keys and nonempty validation, and reopened a new long syllabus successfully. The production build passed locally. No live migration or deployment took place.

## Pre-deployment verification

The encrypted backup of schema 026 passed an independent, in-memory restore. Both approved migrations were rehearsed privately on that copy. All prior application table values matched with the intended AP number mapping. SQLite integrity, foreign keys, active owner and historical database checks passed. Temporary key removal was verified.

## Academic records · local review

97 of 97 Node tests passed on Node 24.24.0. Production build passed locally. Chromium browser smoke passed. Focused Chrome and Edge registration checks covered Overview navigation, consent and image upload, ID rendering, report filters, access recovery and optional active batches. Responsive checks included 320, 390, 768 and 1440 CSS pixels.

A separate fictional migration rehearsal from schema 026 to 028 compared every original column of 894 rows across 54 application tables. Only the 32 expected student number prefixes changed. Each prior number mapped to the same internal student key. SQLite integrity and foreign key checks passed. Existing owner, faculty, parent and student logins worked after restart, as did student ID login. No real data or production restore was used.

The sample workbook had seven readable XML worksheets and 88 register entries. An assignment scored 8/10 and exam scored 3/3 produced 85% for owner and both family roles. Tests cover unsubmitted exams, hidden photos, consent, access across students, report periods, manual confirmation, cancellation, unmarked attendance, repeat confirmation and rejected passwords. No live deployment, physical printing or host load test was performed.

## Deployment record

Release 3325d80 on Railway production passed startup, mount, SQLite and latest daily backup integrity and owner checks. The deployment and GitHub status reported success. The public origin was https://refactored-fiesta-production-74e294ab.up.railway.app. A follow-up corrects the standalone portal directory heading. Verify the deployed commit before relying on that correction.

| Scope | Result | Evidence and limits |
|---|---|---|
| Baseline and revised suite | PASSED | 70 before, 74 after. Node 24.24.0 on Windows, all tests, no skips. Local release packaging passed. Docker build on Railway also passed for 3325d80. |
| Dependency and secret checks | PASSED | npm audit reported zero advisories. A pattern scan of tracked files found no matching private key headers or common provider token formats. Neither check covers all vulnerabilities or Git history. |
| Local branding, navigation and SEO | PASSED | 48 sitemap pages, 163 local references checked with a synthetic institute. Legacy profile and editorial display without rewriting rows. Tests cover redirect targets, unknown hosts, no-store, noindex and 404s. |
| Chrome and Edge on Windows | PASSED | Isolated local profiles with synthetic data. Header and layout widths from 320 to 1920 CSS pixels, light and dark menu checks, pop-up, slideshow, forms, board filters, library, learning tools, 41 models, student and educator workflows, attendance, exam results, receipts and publishing. No uncaught exceptions in the completed runs. |
| Local performance | PASSED | One Chrome sample recorded 402 ms load, 880 ms observed LCP and 0.0084 CLS. Edge sample 400 ms, 480 ms and 0.0167. Local samples only. No field score or performance guarantee. |
| Accounts and storage | PASSED | Fixture login, role rejection, logout, parent scope, owner recovery, secure startup, migrations, backup and restore. No migration added. No live account created or changed by this work. |
| Public Railway URL | PASSED | HTTPS and health 200. Public HTML used Aptilore. All 48 live sitemap URLs had distinct titles, current canonicals and no matching previous identity. Icon, CSS and share image matched local bytes. Manifest and worker version passed. Signed-out session showed demo off, no user or demo access. Student and educator sign-in pages and portal returned noindex, nofollow. 404 returned a branded page. |
| External learning links | PASSED | 20 public NASA, IUPAC, OpenStax and tsunami information URLs returned HTTP 200 to HEAD requests. No assertions about third-party content quality. |
| Custom domain | FAILED | The apex HTTPS request timed out. HTTP apex sent a 302 to HTTP www, which sent a 301 to HTTPS www. The latter returned 200 on Namecheap parking. No working Aptilore custom host. |
| Domain SSL and callbacks | PENDING | Verify both certificates, renewals, HTTP-to-HTTPS and www-to-apex paths after routing is authorised. Application redirect logic passed locally. |
| Data preservation and independent restore | UNVERIFIED | Same volume and schema, live integrity check passed. No comparison of individual records, original documents or private histories. No off-volume copy or production restore test confirmed. |
| Real accounts and devices | UNVERIFIED | No production logins, admissions submissions or student data used. Safari, Firefox, physical phones, tablets, screen readers and full WCAG review outstanding. |
| New mail, OTP, tracking, payments, remote AI | NOT APPLICABLE | No activation. Social sign-up is optional, provider tests simulated. No verified self-service password email or MFA in the existing app. |
| Ownership, privacy and security | PENDING | Owner account exists, owner control and recovery factors need private verification. Confirm guardian consent, rights, retention, child privacy, uploaded assets, incident response and independent backup before expanding processing. |

Check [LAUNCH.md](LAUNCH.md) for operations and rollback. Public verification does not authorise student-data testing, any paid service or automatic releases outside the tested workflow.

## Domain transition · 28 December 2026

75/75 Node 24 tests and production packaging passed locally. New coverage for both default origins, public canonical links, authenticated route protection, cross-origin rejection, redirects and unknown hosts. Check live certificates, redirects and ownership separately.

## Registration and account management · local review build

Node 24.24.0 passed 87 tests with zero failures or skips, including 12 registration tests. Used only fictional records. The original application created a schema 25 database with 757 rows across 49 application tables. After migration 026 all values in the original columns matched. Integrity and foreign key checks passed. Owner, faculty, student and parent logins succeeded after reopening. A separate test exercises an existing pending application and account-only approval.

Run node --test, node scripts/build.mjs and node scripts/browser-smoke.mjs. For registration run node scripts/registration-smoke.mjs with CHROME_PATH pointing to Chrome or Edge. Both browsers passed this workflow, including width checks at 320, 390, 768 and 1440 pixels, multiselect, a name-only draft, account approval, a student without a batch, a later subject request, a password change, owner-assisted reset and a fresh login. The broader Chrome suite and local production build passed. No live data, physical devices, Safari, Firefox, load tests or production deployment were involved. Review release requirements in DEPLOYMENT.md.

## Homepage admissions welcome

All 88 Node tests passed, including the homepage response with public registration open and closed. The local production build and broad Chrome workflow passed. Chrome and Edge verified first visit, section-link bypass, Escape, focus return, reload suppression, manual reopening and the link to the registration form. Screenshots cover 390, 768 and 1440 pixels. A 320 pixel dialog overflow check also passed. No live application submission or production release.

## Release through migration 026

89 tests passed. The browser registration workflow confirmed that both subjects arrived on one application, blank forms can be paused, a batch can resume after changing pages and student recovery works. SQLite rehearsal compared 757 synthetic rows across 49 tables, then verified four existing role logins after restart.
