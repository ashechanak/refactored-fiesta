# Aptilore · Production release 036

29 December 2026 • https://aptilore.com • https://www.aptilore.com

Commit 7a90d01 deployed successfully through the existing production branch after explicit owner approval. Migration 036 ran during startup after the live database, daily recovery point and a separate pre-upgrade snapshot were verified. No domain or subscription changes. The updated student portal, classroom, syllabus reader and academic tools are live. The wider academic roadmap remains open. See RELEASE_036.md, ACADEMIC_036.md and ACADEMIC_MATRIX_036.csv.

## Verification

The fresh Windows-encrypted backup was independently restored in memory twice, including from the extracted toolkit. Migration 036 preserved all earlier rows and field values in rehearsal. SQLite integrity and foreign-key checks passed. The approved build had 126 passing Node tests and two Chrome workflows. Production health, trusted HTTPS on seven paths per host, 21 matching public files on both hosts and 19 signed-out access denials passed. Private account workflows used fictional local accounts only. The www hostname redirects to the same path on aptilore.com. The seven paths cover the home page, admissions, portal, owner, teacher, student and parent sign-in pages. Startup reached the listening state after opening the persistent store and applying pending migrations. No post-release export of private records was made.

## Recovery

The independent pre-upgrade archive Aptilore-before-036-20261229-192627.dpapi includes a consistent SQLite snapshot and 59 other volume files. Archive SHA-256 is EC11CE0C0BB1D6660974F91CD3326A7E8E8D9CFDD3E109AF53FC2A3332074A4C. The archive and Aptilore-verify-036.zip are in the local outputs directory. Keep the archive private and retain the original Windows user profile. See README.txt inside the toolkit. Hosting secrets and DNS settings are separate. Temporary backup access was revoked, zero SSH keys remained, and CLI sign-out was confirmed. The private SSH key was held in memory only.

The previous production commit was 0412a92. For recovery, preserve any new writes, verify a fresh copy, and test the earlier version on a separate restore. Reconcile post-release records before restoring any volume. Do not replace live data with the pre-release archive.

## Cost

The owner approved release 036 at zero additional cost. Railway reported an existing non-invoiced trial before and after deployment, current bill 0 and projected bill 0. No new services, changes to billing or subscription upgrades. Ongoing free hosting remains unconfirmed.
