# Aptilore

## Academic records

- **Students → Profile → Upload photo** lets the owner or administrator confirm permission and add or replace a portrait. The same controls are available under **Operations → Student Accounts → Add photo** or **Change photo**. Choose a PNG, JPEG or WebP up to 15 MB. The browser previews a centre crop and sends pixels. The server saves a private 240 × 240 PNG. Allow up to 300 KB per photo plus database overhead in capacity planning and backups. **ID card → Print / Save as PDF** includes the institute watermark and displays initials when a photo is missing.
- Student accounts sign in with email or the AP number on the student login page. An ID alone does not activate an account. New, changed and reset passwords require 6–20 characters with upper and lower case, a digit and a symbol. No spaces. Several common patterns are rejected. Encourage unique passwords at least 15 characters long. Existing password hashes are preserved.
- **Batches** can be created with all fields left blank. Add enrolments, session and subject details as they become known. In **Timetable**, schedule classes and use **Roster** for attendance or **Mark conducted** after a class starts. Confirmation locks the schedule. Staff can still record attendance. Class hours use the timetabled duration of each class counted as conducted.
- **Reports → Academic register** gives the owner calendar day, Monday–Sunday week, month, quarter, year, custom inclusive dates or all records. Filter by student or batch. **Full academic report** always covers all students and dates. The preview shows the first 25 classes. The XLSX includes the whole selection. The CSV contains the attendance register. Keep downloaded files private.
- **Overview → Weekly progress** allows students and linked parents to choose a week, download the same formats for that student only and view the ID. Downloads are on demand. The profile and batch details reflect the current directory. Class rows and enrolments use the selected dates. Scores use submission dates and are weighted by possible marks, excluding ungraded work. Attendance counts present and late among marked classes, excluding excused absences. An empty percentage means there was no eligible denominator.

Read [current release status](PROJECT_STATUS.md), [verification](TEST_REPORT.md), [launch and recovery](LAUNCH.md) and [financial rules](AGENTS.md) first. The target domain is aptilore.com.

Aptilore has a public course catalogue and online admission form connected to a private institute-management application. Staff manage admissions, batches, attendance, fees and learning activities. Students take timed examinations and submit assignments. Parents see linked students’ work and results.

## Earlier release history

See [the transformation checklist](TRANSFORMATION.md) for the local preview, website editor, learning tools, release status and the Railway review procedure. [Verification and security findings](REVIEW-TESTS.md) cover the tested workflows and remaining checks.

## Registration and student access

Open **Student Accounts → New registration**. Select an academic session or enter a new one. Leave both blank to defer it. The upcoming 2027–2028 session is available without changing existing assignments. A batch with a session must match the student. Staff can also select the session when approving an application.

In the student or linked parent overview, **Student ID card** opens the printable card with the student's enrolled batch names. The underlying account number is unchanged. **My subjects** shows class, teacher and published syllabus links. **View routine** goes to the next 30 days of scheduled classes. **Homework** shows upcoming work and missed deadlines this week. Open **Learning** for older assignments, exams, submissions and results.

## Student profile requests

Use the camera beside **Sign out** or the one beside your name at the bottom of the sidebar to request just a new photo. In **My profile**, choose **Add photo** or **Change photo** beside your name. Choose a PNG, JPEG or WebP up to 15 MB, check the square crop and confirm permission before sending. Only the 240 × 240 crop is sent. The approved picture replaces the initials in both locations and appears on the ID card. A pending request leaves the current picture in place.

Students can open **My profile** from their initials or picture next to **Sign out**, their name in the sidebar or **My registration** on Overview. **Edit profile & photo** lets a student propose a new picture, name, sign-in email, contact email, gender, phone, school or date of birth. The square photo preview uses the same crop as the ID card. Confirm permission before submitting. One request can be pending at a time. It can be withdrawn and replaced. Use the Learning Passport link to see goals and milestones.

The institute owner can open **Operations → Student Accounts → Profile requests → Review changes**. Compare the proposed values with the current ones, choose **Approve changes** or **Decline request**, optionally add a note and select **Save decision**. The decision covers the entire request. If a proposed field has changed in the meantime, decline and ask for a new request. Students can reopen **My profile** to see the latest decision and note.

Verify changes to sign-in email directly with the student or guardian. The verification checkbox records your confirmation. The website sends no verification email. A new sign-in email ends the student's current sessions and invalidates existing reset codes. The same password and student number still work. A change to contact email alone leaves sign-in unchanged. Unapproved changes stay separate from the student record. After a decision the request keeps its status and note while the proposed values and temporary picture are cleared.

## Correct a student profile

Owners can open **Students → Edit profile**. Owners and administrators can also use **Operations → Student Accounts → Edit name & gender** directly on an account or from **Details**. Correct the name, gender, student phone, contact email, date of birth, school, guardian contacts and academic fields, then select **Save changes**. The name appears on the ID card and student account. The login email and student number stay unchanged. The original application remains a historical record.

Student registration requires a gender selection. Staff may leave gender blank on a new admission. Existing records show **Not recorded** until corrected. To correct a pending application, use **Edit name & gender** on its Student Accounts card and save the application.

## Find a syllabus

Under **Find your class**, select a class and board, then open **Syllabus** on the subject card. Read the topics directly on the academy website. Choose another board in the reader to compare its course. A newly configured academy shows the syllabus library for Classes VI–XII and accepts applications before it schedules its first batch.

From **Educator login → Settings → Public course syllabuses**, publish or edit the full academy syllabus for a batch. The selected batch supplies its class and default subject. Use **Subject** to choose a different subject for this publication or select **Edit** to correct a published syllabus. An established batch retains its subject and student enrolments. If the batch has no class or subject, the first publication fills in the missing details after checking the enrolments. To keep two subjects for the same board, publish a separate syllabus for each. A student sees only the matching published board editions in their course list. For **Other state boards**, enter the exact state board name. Published text appears on the public course page immediately. **Withdraw** removes the academy text from public view.

Use **Upload syllabus document** to attach a PDF, Word DOC or DOCX. Publishing makes the complete file, including metadata, available on the public course page. Check it for private information first. The syllabus form has no fixed character count or 5 MB file restriction. Very large documents can exceed available memory, processing time or hosting limits. The reader still checks PDF page count and Word archive expansion. Review the text, including formulas, lists and tables, and select **Publish syllabus**. For an image-only PDF, enter the reading text manually. Editing the online text keeps the original unchanged. To restore the layout of an older text-only publication, use **Edit** and attach its original once.

Students can open **My subjects → Read online** or **Download PDF**. PDF uploads download unchanged. Word uploads also have an original Word download. For Word and text-only publications the PDF is generated from the online text, so layout and illustrations may differ. **Withdraw** disables the public download links. Use **Sign out** next to your initials in the dashboard header to end your session.

## Owner sign-in

Open [the academy homepage](http://127.0.0.1:3000/) and select **Educator login** at the top right. In the local fictional academy choose **Educator** under **Fictional demo academy**. Then choose **Sign in**. The **Command centre** is the owner dashboard. [Direct Educator login](http://127.0.0.1:3000/login/owner)

For a private academy with your own email and password, open PowerShell in the extracted project directory and run the following launcher. It prompts for your credentials on first use, uses a separate database, and starts your private site on port 3001. Run it again to reopen your academy.

```powershell
.\scripts\start-private.ps1
```

Open [private Educator login](http://127.0.0.1:3001/login/owner) after starting the launcher. The homepage is at [private academy](http://127.0.0.1:3001/). Configure your classes, boards, academic sessions and batches under **Settings** and **Batches**. Your password belongs in the local prompt. The private database contains only the records you enter.

## Approve a student and give them access

1. A family opens **Student registration**. The default form requires the student’s name, a parent or guardian’s name and phone, and consent. A family can select several catalogue subjects or decide later. Enter a unique email and a password of 12–128 characters to prepare a login. Save the private application reference.
2. Under **Educator login → Student Accounts → Pending**, choose **Review & approve**. Check identity and guardian consent. Use **Approve account only → Save decision** to create one profile without enrolling or billing. The family’s prepared login activates on approval. For an application without a password the owner can set up sign-in during review or choose **Create student login** later. An approved profile still marked **Needs login** cannot sign in yet.
3. Open **Subjects** to approve all outstanding requests or decide separately. Use **Assign batch** once per subject. Leave **Transfer from** empty to keep existing enrolments. Class materials remain protected until the relevant access checks pass. Use **Approve and enrol in batch** only when ready to enrol. **Keep pending**, **Request corrections** and **Reject application** are separate decisions.
4. Under **Batches → Create batch** save a name-only draft. When ready, give the batch a class and subject and choose **Active**. A blank monthly fee leaves the price undecided. Enter zero for a free batch. Editing a public batch requires publication review again.
5. In **Settings → Registration and Administrative Requirements**, choose registration and approval rules. Manual approval is the default. Keep it enabled when identity requires personal verification. Document and consultation checks are offline confirmations. Review notifications inside Aptilore.
6. Under **Student Accounts → Reset access**, first verify the family privately. Deliver the one-time code privately. The student uses **Student login → Reset password** within 15 minutes. No automatic delivery service is involved. Never request a student's current password. Parent logins remain separate and must be linked by the owner.

## Run the fictional academy on Windows

Extract the source archive and open PowerShell in the folder containing `server.mjs`. Install Node.js 24.15 or newer within the 24.x line. The application uses built-in SQLite and document readers installed with npm. [Node.js downloads](https://nodejs.org/en/download)

```powershell
node --version
npm ci --ignore-scripts
node scripts/bootstrap.mjs demo
node server.mjs
```

Open [the local workspace](http://127.0.0.1:3000/portal) or use the role-specific login links on the homepage. Use the local fictional role buttons to test administrator, reception and accounts access.

Run bootstrap once per new database. On subsequent starts, run only `node server.mjs`. Press Ctrl+C to stop the server. Records persist in `data/vedzora.sqlite`.

## Try an end-to-end workflow

1. Open **Admissions → New admission**. Enter the fictional student’s name, school, parent’s name and parent’s phone number. Select a class, board, academic session and matching subject batch, then record parent consent.
2. Open **Review**, approve the application and find the new ID in **Students**. Use **Enrol** to add another compatible batch or transfer an enrolment.
3. Open **Timetable → Schedule class**. Choose a batch, date, times and room. Enter the number of weekly occurrences. If one occurrence conflicts, the entire change rolls back.
4. In **Attendance**, open the dated session, mark the roster and save. Open the same session again to correct an entry.
5. In **Fees & receipts**, generate invoices for the month. Record money already received by the institute. Open the receipt and choose **Print / Save as PDF**.
6. In **Settings → Create account**, select a student or parent role and link the relevant students. Sign in to that account to inspect its family view.
7. In **Reports**, download the Excel or CSV register, or use PDF to preview the print layout. In **Overview → Recent activity → Daily briefing**, open the totals calculated from institute records.

## Initialise an empty institute

Select a new database path. Supply an owner name, email and private password. The following PowerShell example reads the password interactively and clears it from the environment after bootstrap.

```powershell
$env:VEDZORA_DB = 'data/my-academy.sqlite'
$env:VEDZORA_OWNER_NAME = Read-Host 'Owner name'
$env:VEDZORA_OWNER_EMAIL = Read-Host 'Owner email'
$secret = Read-Host 'Owner password (12–128 characters)' -AsSecureString
$env:VEDZORA_OWNER_PASSWORD = [System.Net.NetworkCredential]::new('', $secret).Password
try { node scripts/bootstrap.mjs owner } finally { Remove-Item Env:VEDZORA_OWNER_PASSWORD }
node server.mjs
```

Classes VI–XII, board options and subjects are available at setup. If needed, add an academic session, branch and rooms under **Settings → Academic catalogue**, then publish its actual batches under **Batches**. Registration lists current and upcoming batches for the selected class, board and session. For CBSE Classes VI–X, publish a Science batch covering Physics, Chemistry and Biology. ICSE applicants can select individual science subjects as well.

## Configuration and tests

Use `.env.example` as a template. Node reads an environment file when started with `node --env-file=.env server.mjs`. Use the same database setting for bootstrap, backup and startup. Port 3000 and the current directory’s `data/` folder are the defaults.

```powershell
node --test
node scripts/browser-smoke.mjs
```

The browser test looks for Chrome in its standard Windows location and accepts an alternative executable via `CHROME_PATH`. It creates a separate in-memory institute and stores its browser evidence under `work/`.

Read [feature coverage](FEATURES.md), [test results](TESTING.md), [deployment and adapters](DEPLOYMENT.md) and [known limitations](KNOWN_LIMITATIONS.md) for release scope and operating instructions.

## Academic work and operations

- A parent submits the public application at `/admissions`. An owner or administrator can approve it in the private admissions queue. Older pending applications can be edited to complete the required details before approval. Prepared student logins activate on approval. The owner can create missing logins and linked parent accounts.
- Faculty publish text-based study materials, assignments and multiple-choice examinations in **Learning**. Students can resume an open exam, save answers and submit. The server enforces the deadline and scores the last accepted answers. Assignment feedback and marks are visible to the student and linked parents.
- One database snapshot per local calendar day is retained for 30 days. Backups default to a sibling `backups` directory next to the database. A monthly financial CSV is generated at the first maintenance run after month end and appears in **Reports**.
- The local web server uses loopback. The separate [cloud deployment guide](deploy/PRODUCTION.md) describes custom-domain HTTPS, persistent volumes, private owner bootstrap and remaining production verification.

### Pause a form without submitting it

Owners and authorized educators can use **Save for later** when starting an admission, batch, timetable entry, notice or classroom note. All fields may be blank at this stage. Resume from the banner within this tab. Reloading, closing the tab or signing out clears these temporary forms. Choose **Save batch** with a batch name and Draft status for a persistent draft. Guardian consent, access, financial and scheduling checks still apply when submitting.
