# refactored-fiesta

## VEDZORA Academy

VEDZORA Academy has a public course catalogue and online admission form connected to a private institute-management application. Staff manage admissions, batches, attendance, fees and learning activities. Students take timed examinations and submit assignments. Parents see linked students’ work and results.

## Transformation review branch

See [the transformation checklist](TRANSFORMATION.md) for the local preview, website editor, learning tools, release status and the Railway review procedure. [Verification and security findings](REVIEW-TESTS.md) cover the tested workflows and remaining checks.

## Find a syllabus

Under **Find your class**, select a class and board, then open **Syllabus** on the subject card. Read the topics directly on the academy website. Choose another board in the reader to compare its course. A newly configured academy shows the syllabus library for Classes VI–XII and accepts applications before it schedules its first batch.

From **Educator login → Settings → Public course syllabuses**, publish or edit the full academy syllabus for a batch. For **Other state boards**, enter the exact state board name. Published text appears on the public course page immediately. **Withdraw** removes the academy text from public view.

Use **Upload syllabus document** to import a text-based PDF, Word DOC or DOCX up to 5 MB into the draft. Review the text, including formulas, lists and tables, and select **Publish syllabus**. The reader shows the published text. Original files are discarded. Image-only scans need OCR before import. Use **Sign out** next to your initials in the dashboard header to end your session.

## Owner sign-in

Open [the academy homepage](http://127.0.0.1:3000/) and select **Educator login** at the top right. In the local fictional academy choose **Educator** under **Fictional demo academy**. Alternatively enter `owner@vedzora.example` and `VedzoraDemo!2026`, then choose **Sign in**. The **Command centre** is the owner dashboard. [Direct Educator login](http://127.0.0.1:3000/login/owner)

For a private academy with your own email and password, open PowerShell in the extracted project directory and run the following launcher. It prompts for your credentials on first use, uses a separate database, and starts your private site on port 3001. Run it again to reopen your academy.

```powershell
.\scripts\start-private.ps1
```

Open [private Educator login](http://127.0.0.1:3001/login/owner) after starting the launcher. The homepage is at [private academy](http://127.0.0.1:3001/). Configure your classes, boards, academic sessions and batches under **Settings** and **Batches**. Your password belongs in the local prompt. The private database contains only the records you enter.

## Approve a student and give them access

1. Families can apply immediately by choosing a class, board and requested subject. Sign in through **Educator login** to see the applications. To enrol a student, create a matching teaching group under **Batches → New batch**. If the branch or academic session is missing, add it first under **Settings → Academic catalogue → Add item**.
2. Ask the family to use **Student registration** on the public homepage. Once submitted, the application appears as **Pending** under **Admissions**. Submission reserves no seat and creates no login.
3. In **Admissions**, select **Review** beside the applicant. Check the school, parent contact, class, subject and consent. If the application is awaiting a batch, choose a matching batch with an available seat. Select **Approve and enrol → Save decision**. Approval creates the student record, assigns its admission number and enrols it in the chosen batch. An administrator may also approve applications.
4. As owner, select **Create student login** in the approved application. To return here later, use **Admissions → Details**. Check the child's admission number and class. Enter the student's unique sign-in email and a unique password of at least 12 characters, then select **Create student login**. The account is linked to the child shown in the dialog. The admission number identifies the record; the email is the login ID.
5. Give the family the **Student login** link and sign-in email privately. Give the password directly through a private channel. The academy does not send credentials by email, SMS or WhatsApp. Parents who need independent access can have a separate **Parent** account linked to their own child or children through **Settings → User accounts → Create account**.

## Run the fictional academy on Windows

Extract the source archive and open PowerShell in the folder containing `server.mjs`. Install Node.js 24.15 or newer within the 24.x line. The application uses built-in SQLite and document readers installed with npm. [Node.js downloads](https://nodejs.org/en/download)

```powershell
node --version
npm ci --omit=dev --ignore-scripts
node scripts/bootstrap.mjs demo
node server.mjs
```

Open [the local workspace](http://127.0.0.1:3000/portal) or use the role-specific login links on the homepage. Restricted staff can sign in via Administrator login as `accounts@vedzora.example` or `reception@vedzora.example` using the demo password. The demo administrator is `admin@vedzora.example`.

Run bootstrap once per new database. On subsequent starts, run only `node server.mjs`. In the working project created during development, the demo database is already initialised. Press Ctrl+C to stop the server. Records persist in `data/vedzora.sqlite`.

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

Classes VI–XII, board options and subjects are available at setup. Add the academy’s academic session, branch and rooms under **Settings → Academic catalogue**, then publish its actual batches under **Batches**. Registration lists current and upcoming batches for the selected class, board and session. For CBSE Classes VI–X, publish a Science batch covering Physics, Chemistry and Biology. ICSE applicants can select individual science subjects as well.

## Configuration and tests

Use `.env.example` as a template. Node reads an environment file when started with `node --env-file=.env server.mjs`. Use the same database setting for bootstrap, backup and startup. Port 3000 and the current directory’s `data/` folder are the defaults.

```powershell
node --test
node scripts/browser-smoke.mjs
```

The browser test looks for Chrome in its standard Windows location and accepts an alternative executable via `CHROME_PATH`. It creates a separate in-memory institute and stores its browser evidence under `work/`.

Read [feature coverage](FEATURES.md), [test results](TESTING.md), [deployment and adapters](DEPLOYMENT.md) and [known limitations](KNOWN_LIMITATIONS.md) for release scope and operating instructions.

## Academic work and operations

- A parent submits the public application at `/admissions`. An owner or administrator can approve it in the private admissions queue. Older pending applications can be edited to complete the required details before approval. After approval the owner provisions the student and linked parent accounts.
- Faculty publish text-based study materials, assignments and multiple-choice examinations in **Learning**. Students can resume an open exam, save answers and submit. The server enforces the deadline and scores the last accepted answers. Assignment feedback and marks are visible to the student and linked parents.
- One database snapshot per local calendar day is retained for 30 days. Backups default to a sibling `backups` directory next to the database. A monthly financial CSV is generated at the first maintenance run after month end and appears in **Reports**.
- The local web server uses loopback. The separate [cloud deployment guide](deploy/PRODUCTION.md) describes custom-domain HTTPS, persistent volumes, private owner bootstrap and remaining production verification.
