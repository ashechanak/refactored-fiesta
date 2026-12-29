# Aptilore • Unified academic workspace

**Local release candidate | 29 December 2026 | ₹0 spent | No production deployment**

## What changed

Students and linked guardians can open My Classroom immediately below Overview. This brings identity, current date and time, daily classes, upcoming class countdown, routine, subject homework, lesson notes, attendance, assessments, announcements and resources into one view. Existing enrolment dates and family links determine the records. An empty timetable stays empty.

The portal keeps the welcome animation, logo, profile shortcuts, student ID, registration, family services, fees, receipts, syllabus downloads, Innovation Showcase, Challenge Arena, Learning Passport, Learning and Notifications. The new routes reuse existing records. Both references showed the current Aptilore interface. The written classroom order guided the new screen. Desktop places the weekly routine beside homework. Smaller screens stack the cards with quick jumps. The screenshots use a temporary database of fictional records, independent of the references and production.

**This is a partial implementation of the five-phase master plan.** No phase has final production sign-off. The table below records the remaining scope per section. CLASSROOM_MATRIX.csv includes the individual source requirements with their section evidence. A section's tests indicate which workflow ran and do not certify every statement in that section.

## Using the new controls

1. In **Timetable**, schedule a class or series. Open **Lesson details** to enter the chapter, topic, instructions, class type, mode and access-controlled HTTPS links. After attendance or **Mark conducted**, open **Class diary** to publish notes, recording, next steps and the teacher's syllabus coverage. An owner or administrator can add a calendar event or holiday. Existing classes must be explicitly moved or cancelled before declaring a holiday.
2. In **Learning**, publish a material, assignment or exam to an assigned batch. Students can write a private draft, see deadlines, attach work, review feedback and revise. **Review work** supports grading or returning ungraded work for correction. **Excuse student** handles an outstanding assignment. Grades publish immediately. Objective exams run on the server's deadline. A published opening and closing window restricts the attempt. Incorrect answers can deduct marks and the overall score has a floor of zero.
3. Use **My Classroom → Weekly routine** for date navigation, print to PDF or an ICS file of scheduled classes. **Academic Performance** provides marks, material completion, coverage and historical results. **My notes** stays private to the student. **Aptilore Recall** schedules each card after a review. **Aptilore Scholar** shares targets with Learning Passport. **Doubt Resolution** is restricted to the student, assigned faculty and authorised administrators. **Certificates** issues printable recognition.
4. In **Students → Promote**, the owner selects new batches in the same destination class and session and confirms the change. Review the destination carefully. This takes effect on the institute's current day and closes all current enrolments. The system refuses same-day or future enrolments that cannot be safely closed, marked attendance that would conflict, active exams, duplicate enrolments and invalid destinations. Existing records and a pre-change snapshot are retained. This is an individual operation. There is no automated reversal or mass promotion.

## Data and permissions

The existing Node 24 HTTP service serves browser modules and a single SQLite database. Credentials, session cookies and account mappings continue to use the existing authentication layer. New endpoints use the existing request-origin and authenticated role checks. Record-level checks include tenant, batch, dated enrolment, parent link, student and staff assignment. The server retains exam keys. Private downloads use authenticated requests with attachment disposition. Teacher journal updates, draft saves, study notes, question replies and review actions check revisions where applicable. Session promotion uses an owner-only transaction, approval flag and retry reference.

Migration **035_unified_classroom.sql** is additive and runs via the existing transactional migration runner. It creates 12 tables. Lesson journal, calendar events and learning details store teaching records. Answer drafts, coursework files and homework log store private work and decisions. Study cards, personal learning and student questions store student activities. Notice reads, learning awards and academic transitions support personal status and history. The migration adds scoped indexes for enrolments by scheduled class, questions, coursework, events, audit lookups, homework and awards. No production rows or deployment settings were accessed or changed for the academic upgrade.

Private coursework files have separate limits from syllabus and portrait uploads. The current policy allows up to four attachments, 5 MiB per source, 12 MiB of prepared files together and 64 MiB of coursework storage per institute. Photographs are rasterised in the browser, resized to at most 1100 pixels on the longer side and rebuilt as PNG on the server. PDF and DOCX use the existing isolated document reader. Scans without readable text can fail. Use photographs for handwritten pages. Original documents can still contain unsafe content. No malware scanner or retention automation has been activated. Files are attached on submission. Drafts save text only.

## Calculations and synchronisation

- Attendance is present plus late divided by eligible marks. Cancelled, unmarked and excused classes are excluded. An absent denominator displays a dash. A finished time slot alone does not confirm that a lesson was conducted.
- Insight plots the latest 12 graded assessments in submission order when at least two exist. Expand a topic to see the underlying records. The lowest current topic percentage below 100 generates a review suggestion. This simple rule makes no prediction about the student.
- Marks are weighted by possible marks on graded work. Coverage averages the latest teacher reports for batches with reports. Material completion is self-reported. A goal streak counts consecutive completion days starting today or yesterday.
- The clock uses the institute timezone. The classroom refreshes visible records every 60 seconds and on reconnection, pauses during dialog editing and keeps private records out of the service-worker shell. Countdowns update locally. The displayed sync time comes from a successful response. Offline edits are not guaranteed after leaving the page. Files and official records require a connection.
- The core classroom window runs from 180 days before today through 185 days ahead. The routine can request a different day, week, month or academic year. There is no full-scale load benchmark. Avoid treating local speed as a production guarantee.

## Verification

- All **118 Node tests passed**, including ten new tests covering lesson and meeting access, substitute conflicts, cancellation, holiday exceptions, calendar export, sibling isolation, draft conflicts, attachment authorisation, exam windows and objective formats, revision cards, teacher answers, promotion, restore, homework and certificates.
- **Production build passed** with a fresh SQLite schema. **Both headless Chrome workflows passed** against local HTTP servers. The existing regression suite exercised public admissions, roles, fees, study tools, goals, exams, family results, photos and registration. The classroom suite exercised timetable navigation, two themes, database-backed schedules, search, network interruption, photo submission, draft recovery, grading visibility, notes, question and reply, cards, notice read state, teacher diary and certificate issuance.
- Screen widths were 1600, 820, 390 and 320 CSS pixels. Each fit within the viewport. The classroom captures cover desktop, tablet and phone, plus routine, homework and performance details. The full regression also checked 1440 and 768. A tablet header crowding issue and a teacher landing-page regression were corrected. The reconnect test detected and verified a fix for a focus-related refresh delay.
- This evidence is local. The suite does not establish every browser, screen reader, provider, concurrency, user role permutation, all grades or every individual control. No production account was used.

## Rollback and operating costs

The local rehearsal created a populated schema 034 fixture, backed it up, restored to a fresh location and applied 035. It compared every original application table with the pre-upgrade records, checked foreign keys and SQLite integrity, then reopened it to verify repeatability. The current production release was left alone. Before any future release, verify a new encrypted production backup, available storage and zero-cost authority. Rehearse on a separate restored copy. If necessary revert application traffic to the previous release while retaining the additive tables. Validate compatibility on a copy first. Never discard data recorded since a snapshot. If full recovery is needed, pause writes, make a separate current snapshot, restore into a different path with sessions invalidated, reconcile later writes and verify before switching. Do not drop tables or replace a running database.

All work used the existing local toolchain. No subscription, cloud build, AI request, external notification or payment was activated. Existing Railway trial hosting is unchanged and does not establish permanent free hosting. External cost is undetermined until a provider, quota and usage are chosen. This is an integration inventory, not a purchase proposal.

| Integration | Current availability and dependencies |
| --- | --- |
| AI Guru | Existing optional loopback model adapter only. Requires a locally approved model, enable flag, base URL, model ID, credentials if required and daily budget. No inference verified here. |
| Meetings and recordings | Teacher-provided HTTPS links. Use host access controls. No provider account, native recording, API key, streaming or video storage is included. |
| Coursework and backups | SQLite on the existing volume. Files increase storage, backup and transfer usage. Check headroom and recovery time before release. |
| Email and push | In-app only. A future email sender needs verified sender identity and credentials. Web push needs consent, signing keys, subscriptions and delivery handling. No external delivery tested. |
| Payments | Existing ledgers and receipts only. Online gateways would require an approved merchant account and verified callbacks. No card collection introduced. |
| Discovery | Existing local experiments. New third-party simulations require permission, access review and separate cost verification. |

## Scope by requirement

| No. | Feature | Status | Scope and limitations |
| --- | --- | --- | --- |
| 1 | Preservation | In progress | Existing records compared field by field on a restored fictional database. No live migration or live backup access in this phase. |
| 2 | Student overview | In progress | Welcome, work counts, class countdown, marks, streak and coverage added. Full live class and award lists are on dedicated pages. |
| 3 | Sidebar | In progress | Classroom immediately follows Overview. Collapsible sections and mobile shortcuts. AI link explains configuration in Passport. Practice uses existing Studio. |
| 4 | Unified My Classroom | Tested | Core unified view tested with linked fixtures. History defaults to 180 days back and 185 ahead. See separate rows for extended requirements. |
| 5 | Daily schedule | In progress | Timings, classroom, mode, duration, status, substitute and future countdown. Teacher photos and provider attendance callbacks absent. Ended differs from confirmed conducted. |
| 6 | Routine and calendar | In progress | Day, week, month, session year, search and print. Holiday creation requires rescheduling conflicts. No event edit UI or full calendar history browser. ICS exports scheduled classes only. |
| 7 | Homework diary | In progress | Subject, status, keyword and deadline range supported. Assigned date lacks a separate range control. Full history begins with 035. |
| 8 | Submissions and review | In progress | Private text drafts only. File submission supports photographs, readable PDFs and DOCX. No malware scanner. Corrections are textual. Review publishes immediately. |
| 9 | Class diary | In progress | Teacher writes structured topic, chapter and coverage plus a combined narrative. Homework and shared materials are grouped by batch, without per-session item tags. |
| 10 | Subject learning | In progress | Batch, subject, chapter and topic labels, bookmarks, private notes and material completion. No complete ordered chapter curriculum, topic progress engine or position resume. |
| 11 | Live and recorded classes | Requires owner configuration | Configure restricted HTTPS meeting and recording links per class. Native video delivery, playback history and automatic recording absent. |
| 12 | Library and resources | In progress | Access-controlled files and references plus existing catalogue. Full classification, edit/version controls and institutional copyright workflow incomplete. |
| 13 | Attendance | In progress | Daily, weekly, monthly, subject and total rates. Excused is the existing leave category. No new leave application workflow. |
| 14 | Examination Centre | In progress | Choice, multi-select, boolean, blank, number, assertion and case choice. Missing matching, diagram, subjective grading, manual result release and post-release explanations. Review flags are per attempt window. |
| 15 | Upcoming exams | In progress | Uses shared exam windows. Untimed availability is labelled Open. Reporting time, external venues and offline exams pending. |
| 16 | Practice and competition | In progress | Existing challenges preserved. Adaptive item banks, leaderboard controls, rewards and personalised practice remain. |
| 17 | Aptilore Insight | In progress | Subject bars, assessment line chart, expandable topic breakdowns, lowest-score revision suggestion and print. Further period comparisons, objective accuracy and adaptive recommendations remain. |
| 18 | AI Guru | Requires owner configuration | Existing loopback mentor is disabled unless configured. No new AI calls. Class context, image understanding, exam lockout and moderation review remain. |
| 19 | Aptilore Recall | In progress | Private flashcards and scheduled review intervals. No automatic import from weak answers or exam-aware optimisation. |
| 20 | Aptilore Scholar | In progress | Existing dated targets and streak share a page with routine, assignments and exams. Study session timer, adaptive allocation and granular reminders pending. |
| 21 | Doubt Resolution | In progress | Private academic text questions, response, clarification status, resolution and reopening. No question attachments, threaded clarification, abuse reporting or moderation queue. |
| 22 | Discovery Lab | In progress | Existing interactive experiments retained. Complete level mapping and practical scoring are pending. |
| 23 | Innovation Showcase | In progress | Existing project and feedback features preserved. Rich private multimedia, exhibition, rubric and project-linked awards still need work. |
| 24 | Learning Passport | In progress | Authorised awards and print to PDF. No public verification, automated skill badges or complete linked course history. |
| 25 | Educator controls | In progress | Faculty manage assigned lessons, grading, resources, awards and questions. Official timetable edits stay with owner and administrator. Per-student targeted publishing and subjective grading incomplete. |
| 26 | Owner controls | In progress | Role controls preserved. No comprehensive new feature switches, bulk academic console or AI provider settings page. |
| 27 | Guardian monitoring | In progress | Linked children only. No student drafts or private notes. Stronger identity verification for linking and guardian notification preferences pending. |
| 28 | Institute services | In progress | Core services preserved. Expanded privacy, language controls and payment gateway not introduced. |
| 29 | Class-level adaptation | In progress | Larger foundation controls and grade-aware study shortcuts. Distinct learning paths and testing across all ten grades remain. |
| 30 | Session progression | In progress | Owner-only immediate move to selected new-session batches. No bulk rollover, scheduled activation, session close or promotion reversal UI. |
| 31 | Smart notifications | In progress | In-app activity reminders with account-specific reads. Some earlier alerts are derived from current state. Preferences, configurable intervals, attendance, fee and push/email alerts incomplete. |
| 32 | Synchronisation | In progress | Visible pages poll every 60 seconds, reconnect and tick locally. No guaranteed offline queues, full real-time subscriptions, all-page autosave or multi-device concurrency audit. |
| 33 | Design and accessibility | In progress | Semantic headings, native controls, keyboard focus, responsive layout and print. Formal assistive technology and contrast audit, text sizing and application-wide search remain. |
| 34 | Installable app | In progress | Extended shell v17. Device installation and update lifecycle across operating systems unverified. Push not enabled. |
| 35 | Security and privacy | In progress | No independent penetration audit, attachment malware scanner or new consent and retention review. Review stored document risks before deployment. |
| 36 | Export and recovery | In progress | Browser print for timetable, reports and certificates. No new full homework or audit export. Live backup required before release. |
| 37 | Reliability and scalability | In progress | Single Node process and SQLite remain. Payloads may grow with attempts and files. Load tests, quotas, pagination and production monitoring still required. |
| 38 | Integrations and spending | Requires owner configuration | Local implementation cost ₹0. No plan selected or changed. Pricing and enforceable caps must be checked for any future provider. |
| 39 | Phased execution | In progress | All five phases have work represented. No phase is certified complete. |
| 40 | End-to-end verification | In progress | Key workflows pass. All-device, assistive, provider and every-control coverage pending. |
| 41 | Requirements audit | Implemented | All numbered sections indexed. Partial rows need further acceptance before sign-off. |
| 42 | Implementation report | Implemented | Local status only. No production readiness claim. |
| 43 | Visual reference policy | In progress | Both supplied images show the existing interface. The classroom follows the written priorities and original design. Full accessibility review pending. |

## File inventory

- `public/app.js`
- `public/family.js`
- `public/index.html`
- `public/learning.js`
- `public/passport.js`
- `public/sw.js`
- `public/views.js`
- `scripts/browser-smoke.mjs`
- `server.mjs`
- `src/core.mjs`
- `src/family-learning.mjs`
- `src/learning.mjs`
- `src/validation.mjs`
- `migrations/035_unified_classroom.sql`
- `public/desk.css`
- `public/desk.js`
- `public/study.js`
- `scripts/desk-smoke.mjs`
- `src/coursework.mjs`
- `src/unified.mjs`
- `test/unified.test.mjs`
