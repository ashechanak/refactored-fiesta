# Aptilore | 29 December 2026

## Student Overview redesign · local · 29 December 2026

The aptilore/student-home branch adds a personalised space illustration, four study shortcuts, a seven-day class picker and direct subject links. Empty progress cards and the zero-day streak are omitted from the welcome area. No database, infrastructure or domain changes. The live site remains on release 036. Deployment requires owner approval for this redesign, a ₹0 check and fresh verified backup.

## Production release 036 · 29 December 2026

Commit 7a90d01 deployed successfully through the existing production branch after explicit owner approval. Migration 036 ran during startup after the live database, daily recovery point and a separate pre-upgrade snapshot were verified. No domain or subscription changes. The updated student portal, classroom, syllabus reader and academic tools are live. The wider academic roadmap remains open. See RELEASE_036.md, ACADEMIC_036.md and ACADEMIC_MATRIX_036.csv.

## Academic update 036 · local · 29 December 2026

Student portal and academic update 036 is prepared locally on aptilore/academic-completion. Overview, classroom and subject syllabus links remain signed in. See ACADEMIC_036.md and ACADEMIC_MATRIX_036.csv for the release scope. Production is still on 035. A separate approval, zero billing check and verified fresh encrypted restore are required before release.

## Unified classroom · live · migration 035

Release 0412a92 is live on Railway. My Classroom shares enrolments, schedules, homework, diary entries, attendance, materials and exams with linked family accounts. The owner approved release 0412a92 and migration 035 at ₹0. The fresh encrypted backup Aptilore-before-035-20261229-144045.dpapi and Aptilore-verify-035.zip are in the local outputs folder. Railway verified a separate pre-upgrade snapshot before migration. Both HTTPS addresses passed the release checks. CLASSROOM_REPORT.md and CLASSROOM_MATRIX.csv document the pre-release scope and remaining requirements. The five-phase plan remains incomplete.

## Student photo shortcuts · live

The student header, sidebar and My profile have direct camera controls. The owner and administrator can also update a student's picture directly from Student Accounts. Photo inputs accept up to 15 MB and use the existing cropped photo and approval workflow. No migration or new dependency. The previous release ran 553519e. The fresh encrypted backup Aptilore-before-photo-20261229-012816.dpapi and verification toolkit Aptilore-verify-photo.zip are in the local outputs directory. The live database passed the startup check and both HTTPS addresses serve the tested photo controls.

## Student profile requests · 034 · live

Students can use the header and sidebar controls to open their profile, request changes and check the owner's decision. Operations → Student Accounts shows pending requests to the owner. Migration 034 adds a separate request table and indexes. Release 034 ran at 96ae514. The encrypted Aptilore-before-034-20261229-011604.dpapi snapshot and Aptilore-verify-034.zip recovery toolkit are in the local outputs directory. The migration rehearsal preserved every original field and row. Railway verified the live database and a second snapshot before migration. Both HTTPS addresses serve the tested profile files.

## Student sign-in welcome · 29 December 2026 · live

The student Overview greets the student by the full name shown on the portal. A brief animation runs once per successful student sign-in. Reduced motion keeps the greeting still. Navigating back to Overview does not replay it. Parent and staff views are unchanged. No database migration or new dependency. The previous release ran 769c508. The independent backup Aptilore-before-welcome-20261229-010233.dpapi and Aptilore-verify-welcome.zip are in the local outputs folder. Both HTTPS addresses serve the reviewed welcome files.

## Released 031–033 · 28 December 2026

Release 033 was deployed at a2a7daf. Operations → Student Accounts offers Edit name & gender. The public form requires a gender selection. Profile and syllabus edits, original document storage, online reading and PDF downloads are live. Old text-only publications need their original file attached to recover the original layout. The historical local checkpoints below predate deployment.

The encrypted pre-release archive Aptilore-before-033-20261228-205813.dpapi and verification toolkit are in the local outputs directory. The restore and migration rehearsal passed before the production branch advanced. Railway also verified its on-volume snapshot before upgrade. Both domains passed HTTPS registration checks. The current hosting plan remains a trial.

## Student Accounts and registration gender · 033 · local

Student Accounts labels each student name and gender and opens the editable fields from the account or Details. Owners and administrators can correct approved profiles. Public registration requires a gender selection. Staff can record it later. Migration 033 adds nullable fields for applications and student accounts without guessing any values. Approval copies gender to the student profile. Subsequent profile corrections preserve the admission record, account number and credentials.

Changes 031–033 remain local. Any release requires explicit approval, a fresh verified backup and a zero-cost check.

## Original syllabus downloads · 032 · local

Migration 032 adds an optional original document to each published syllabus. Students and linked parents can read the editable text or download the PDF. The public syllabus reader also offers the file, so the publishing form warns owners to review document metadata. For Word uploads, the original file is available alongside the PDF generated from the online text. Old publications still work with no file. Reattach an original to recover its layout.

031 and 032 remain local pending explicit release approval, a fresh verified backup and confirmation of sufficient storage and zero additional cost.

## Editing syllabus subjects and student profiles · 031 · local

Production baseline 030 was released at 1e0d8ab. This local change keeps the default batch subject and enrolment history intact while allowing one published syllabus per subject, board and state edition in each batch. Migration 031 copies existing publication IDs and text with the original subject, then updates the student syllabus view. If a legacy batch had no subject, its publication text remains available in Settings. Any live release requires approval, a new verified backup and a zero-cost check.

Owners and administrators can edit contact details and student names. A corrected name updates the linked student account display name. Student numbers, sign-in emails, access, original admission forms and passwords are preserved.

## Student courses and syllabuses · local only

Release candidate 030 includes migration 029 for long syllabuses and 030 for the 2027–2028 intake and student syllabus view. The view joins each student’s current enrolments to publications by institute, batch and board. It avoids storing duplicate text. Staff can set a session during registration and approval. Cards show batch names. My subjects links to the syllabus, class routine and homework.

This replaces the earlier local upload settings. The syllabus route uses available memory instead of a fixed file size or text length. The PDF page count, Word archive expansion, parser process, resource and timeout safeguards remain. Other uploads keep their own restrictions.

The owner deferred deployment. Production remains on schema 028. Automatic updates and hosting rehearsals are separate. A later release needs explicit approval, a fresh verified backup and a zero-cost check.

## Academic register · approved for release

This release includes two migrations. Version 027 allows partial and blank active batches. Version 028 maps prior student numbers to AP, preserves the private number history and adds student photos and class confirmations. Both sidebar entries open Overview. The owner and linked family accounts have different report permissions. The sample workbook uses only demo records.

The owner approved the reviewed application and migrations 027 and 028 at ₹0 only. GitHub and Railway matched the approved base. A fresh independent encrypted backup passed checksum, SQLite integrity, foreign key and restore checks. Both migrations passed a private in-memory rehearsal against the restored copy with all original values preserved apart from the intended ID prefix mapping. Temporary backup key revocation was verified. No upgrade or new paid service was authorized. Verify the resulting deployment and both HTTPS hostnames before treating the release as live.

## Initial audit before implementation

- GitHub public repository ashechanak/refactored-fiesta. One fetched branch master at 9e3fd0de57a603e185ac4189be1470d88d2923e2, no tags or pull requests found. Clean checkout, 168 files. Latest release added sign-up privacy help after mobile, social and Railway changes. No Aptilore commits or matching files. No earlier local Academy checkout or accessible unpublished Work mode edits found. Keep other editors paused.
- Server-rendered Node 24, browser ES modules, native SQLite and 25 migrations. Published revisions override editorial defaults. Portal roles include owner, administrator, teacher, family and restricted staff. Admissions, classes VI–XII, resources, syllabus imports, exams, attendance, grades, reports, labs and offline shell already exist. Preserve them. Google and Facebook application sign-up and loopback AI are optional. No new integrations needed.
- Railway reported success for the current master through GitHub. No push Actions run found for that commit. Docker, one writer, /app/data volume defined as 500 MB. A master push can release immediately without test gating. No live volume, logs, restore, usage, subscription or owner verification yet. Dashboard requires sign-in. No production data accessed or copied.
- DNS still points www at Namecheap parking. No release target issued here. Preserve mail routing. No live changes until costs, backups, privacy and domain ownership are checked.
- Baseline on Node 24.24.0 with dev dependencies installed passed 70 tests. Runtime-only install omitted the SDK required by the Railway config suite. npm audit reported zero advisories. unpdf and yauzl have newer releases. Review compatibility separately.
- Key issues include mixed old identity in public copy, login and exports, persisted profile and editorial text, old icon and cache, crowded entry screen, single-origin host rejection, generic metadata and raw JSON browser errors. Review existing media and contact details privately before publication. Guardian verification, account recovery and retention need owner review.

## Priorities

1. [x] Verify source rollback by restoring a complete bundle in a second directory and running git fsck.
2. [x] Update public identity, portal, search, sharing, mobile layout and branding compatibility without a database migration.
3. [x] Test production packaging, role isolation, storage, public links, browser workflows and redirects using fixtures.
4. [ ] Railway cost exposure, deployment, volume, snapshot log and provider switch names checked. Verify independent recovery, private content, owner login and registrar settings.
5. [ ] Existing service released. After clearance, connect both domains and verify HTTPS, canonical paths and accounts. Recheck launch checklist before announcing.
6. [ ] Defer optional AI, billing, new exams, mobile apps, mailboxes, advanced analytics, new roles and bulk editorial tools.

## Live on Railway, domain pending as of 28 December 2026

Local Node 24.24.0 packaging and 74/74 automated tests passed, including 48 sitemap pages and 163 local references. Isolated Chrome and Edge workflows passed on desktop, tablet and phone widths. No database migration, no service rename. The previous mount and daily snapshot presence were confirmed in Railway logs. The production startup check now verifies the live database and latest daily snapshot before opening the application. Production restore, physical devices, Safari, Firefox, MFA, full accessibility and account privacy audits remain unverified.

3325d80 went live and passed public and recovery checks. See [test record](TEST_REPORT.md). The portal directory heading fix also passed the 74 tests and the local Chrome suite. Confirm the current Railway commit before any further release. Next, verify registrant contact, check trial expiry and confirm a safe independent backup. Then inspect the complete DNS zone before deciding on routing. See LAUNCH.md. The custom domain still needs a durable host route, registrar access, full DNS snapshot, confirmed cost and certificate checks. No approved paid service. Keep the generated Railway endpoint until both names can be served securely. Status in older review files is historical. Check the latest release record before repeating any deployment.

## Custom domain transition · 28 December 2026

3f81c41 passed live checks. Registrar settings saved privately, existing trial reports zero bill. Railway issued root routing and ownership records. This release prepares the application to serve the verified production endpoint and aptilore.com simultaneously during DNS and certificate provisioning. Recheck the actual DNS and certificate states, www coverage, the generated address and trial continuation before claiming launch. Do not buy an upgrade.

## Registration update · review branch only

The recovery reference is 812e9a4. This branch separates profile approval, sign-in, subject decisions and enrolment. It adds minimal registration, conditional requirements, batch drafts and owner-controlled recovery. No production database or DNS changes. Release requires explicit authorization, a fresh verified backup and a new cost check. See README and TEST_REPORT for the workflow and evidence.

## Homepage admissions welcome

Restored the automatic welcome on the first unanchored homepage visit per tab session. The New admissions link also opens it on demand. Closing public registration suppresses the automatic prompt and directs manual enquiries to Contact. Release remains paused. No new schema changes.

## Authorized registration release

The release includes the homepage welcome, multiple subjects, account-only approval, optional administrative details and migration 026. The separate changes for clicking the portal logo and creating unnamed active batches require separate approval. Do not publish migration 027 as part of this release.
