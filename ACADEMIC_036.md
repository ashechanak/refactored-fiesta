# Aptilore academic update 036

**Local release candidate · 29 December 2026 · ₹0 spent · Live version remains 035**

## Student experience

The older student shell linked to the public course catalogue and public syllabus pages. Those pages presented sign-in buttons even when the portal session was valid. The new Overview, My Classroom, My Subjects and Digital Library open the authorised publication in a portal dialog. Closing it returns to the same screen. PDF and retained original file downloads remain available. A real session expiry still requires authentication. A meeting, video host or external worksheet may still have its own access rules.

The ten latest visual references informed a more compact navy welcome banner, responsive subject and attendance cards, upcoming lessons, progress bars, continue reading, eight quick actions and five mobile navigation destinations. Desktop keeps the sidebar. The original logo, arrival animation, profile controls and gold highlights remain. The chapter page shows attached PNG material when available, with a branded reading illustration otherwise. It groups real materials, class notes, homework and assessments by batch and chapter. The chart uses months containing published marks. No personal information from screenshots is used as content.

Coverage on Overview is the mean of the latest available educator percentages. A missing report stays unavailable. Subject completion counts groups whose tracked activities are complete. Chapter activity counts include present or late attendance, submitted or excused work, completed materials and submitted tests. A report score divides total marks earned by total possible marks. Objective accuracy counts fully correct objective responses on closed released papers. Study hours come from the student's own log.

## Architecture and data

The existing Node 24 application, SQLite store, role sessions, static shell, user links, previously published files, ledgers and domain configuration remain in place. No new service, runtime dependency or external content provider is required. The service worker advances to shell v18. API responses and student files stay outside the static shell. Classroom reads use dated enrolments. The new reader rechecks student access and the selected publication. The site still supports the public syllabus independently.

Migration 036 adds audience records, exam options, response revisions, reviews and released results, academic preferences, learning policy, playback markers, study sessions and targets, calendar and class revision history, teaching material edits and question messages. It introduces two views and lookup indexes. It drops no prior tables. Existing items remain batch-wide and prior exam results retain their release behaviour. Private marking drafts are excluded from student and parent summaries and academic registers. Retroactive reconstruction of missing historical activity is outside this migration.

## Main new routes

| Access | Routes and purpose |
| --- | --- |
| Student and linked parent | GET /api/my-syllabus/:id, /api/chapter-image/:id, /api/desk with optional library and GET or POST /api/academic-settings |
| Student | POST /api/study-log, /api/playback/:id and question practice through the released paper reader |
| Assigned educator or administration | GET /api/teaching-roster, GET or POST /api/material/:id and POST /api/exam-paper/:id |
| Learner or assigned staff | GET /api/exam-paper/:id and /api/question-file/:id, POST /api/question-thread/:id. Reviews of reported messages require administration. |
| Administration | GET or POST /api/calendar-admin to manage dates and see prior values |
| Owner | GET /api/history/homework.csv, /api/history/audit.csv and GET or POST /api/mentor-controls |

Existing publication and submission endpoints validate recipients, multiple batches, question types, marking, deadlines and revision numbers. Whole-batch distribution validates every batch in one transaction. Selected publication requires at least one currently enrolled recipient. Teacher review is mandatory for written responses. Published marks lock. Private rank requires at least five released results and a closed examination window. A recording position is bound to the exact current recording. Direct video uses browser playback after user action. Question attachments reuse file validation, size and rate controls.

## Verification and preservation

- Local build and 126 Node tests passed. Migration rehearsals copied, restored and reopened populated fictional databases starting at 034 and 035, compared every prior application table, checked integrity and checked foreign keys. No production data was used.
- Chrome exercised the signed-in reader from Overview, My Subjects and My Classroom, account-bound navigation, offline reconnect, timetable, draft recovery, study preferences, publishing to selected recipients, written marking, student results, practice and Recall. The broader smoke run covers admissions, roles, parent links, fees, labs, profile, original PDF and unrelated public areas.
- Visual checks used 320, 390, 820 and 1600 pixel viewports and both themes. References 1–3 and 8 guided the home and menus. References 4–6 and 10 guided subject rows and chapter breakdowns. References 7 and 9 guided performance and tools. The mobile menu remains at the top to preserve the five bottom destinations. Screenshots use fictional records. They are local previews.
- HTTPS verified on both hosts for the root, admissions, portal and four role login paths. The root domain returned 200. The www address redirected with 301 to the same HTTPS path on the root domain. The public check validates release 035 only.

## Release and operating limits

No production access to the database, new backup, migration, DNS operation or deployment was performed. Prior authorisation covered 035. Before a release of 036, obtain specific production approval under AGENTS.md, confirm enforceable zero billing again and take a fresh encrypted independent backup. Verify its restore, compare record counts, run migration against a copy, check foreign keys, then deploy and verify both hosts. Keep the earlier build and the original database snapshot. For a regression, pause new writes, capture the post-release state, and validate the earlier build against a copy. Preserve post-release writes and reconcile them before any database restoration. Do not overwrite the live volume with an older copy.

Railway reported a non-invoiced trial with zero current and projected bill. Permanent free hosting is unresolved. This release adds zero subscriptions and no paid API calls. Files, database growth, bandwidth and builds use host allowances. No ongoing hosting price is assumed. The tutor needs a separately approved loopback model and settings. Meeting and recording links require host access. Email, push, external malware scanning, payment processing and managed video are inactive or unconfigured. No price is quoted or spending authorised for them.

## Requirement coverage

See ACADEMIC_MATRIX_036.csv for the 43 numbered sections and 1,042 detail rows, including requirements and explanatory text. Status labels are conservative and test evidence is grouped by section. Row totals are not a completion percentage. A tested path does not certify every case in its section. Keep CLASSROOM_REPORT.md and CLASSROOM_MATRIX.csv as the earlier 035 baseline.

| Section | Feature | Status | Evidence and remaining limits |
| --- | --- | --- | --- |
| 1 | Preservation | In progress | Restore rehearsals start at 034 and 035. Local migration only. A fresh production backup is required. |
| 2 | Student overview | In progress | Live account data drives cards, coverage, upcoming classes, shortcuts and continue learning. Published history determines score availability. |
| 3 | Sidebar | In progress | Student navigation uses the signed-in shell, including library, practice and lab. Top menu expands on mobile. External meeting and resource hosts may require separate access. |
| 4 | Unified My Classroom | Tested | Teaching, subject and student records are scoped on the server. Classroom links now open syllabuses directly. The main window spans 180 previous and 185 future days. |
| 5 | Daily schedule | In progress | Timings, classroom, mode, duration, status, substitute and future countdown. Teacher photos and provider attendance callbacks absent. Ended differs from confirmed conducted. |
| 6 | Routine and calendar | In progress | Administrators can edit, withdraw and restore events. History shows the latest 100 changes of each kind since 036. ICS covers scheduled classes. |
| 7 | Homework diary | In progress | Assigned and due ranges, status, subject and text filters. The diary only has historical events from when logging began. |
| 8 | Submissions and review | In progress | Private text drafts only. File submission supports photographs, readable PDFs and DOCX. No malware scanner. Corrections are textual. Review publishes immediately. |
| 9 | Class diary | In progress | Classes and learning items are grouped by batch and chapter name. No explicit assignment to a single class meeting. |
| 10 | Subject learning | In progress | Subject and chapter views, protected syllabus text, original files where retained and progress. Completion derives from attendance and coursework. Unlabelled items are grouped together. No formal curriculum sequencing editor. |
| 11 | Live and recorded classes | Requires owner configuration | A student can save position and bookmark a shared recording. The native player needs a direct supported HTTPS URL. Third-party pages use an external link and manual timestamp. No hosted streaming or automatic recordings. |
| 12 | Library and resources | In progress | In-portal reader and library, material text edits with previous versions, bulk distribution and student targeting. Binary file version editing and automated classification remain. |
| 13 | Attendance | In progress | Daily, weekly, monthly, subject and total rates. Excused is the existing leave category. No new leave application workflow. |
| 14 | Examination Centre | In progress | Matching, written responses, text diagrams, private grading with revision checks, release, explanations, flags and clock recovery. No graphical drawing editor, invigilation or multiple official attempts. |
| 15 | Upcoming exams | In progress | Reporting time, venue, type, level and syllabus added to exam windows. Offline-only exam administration remains. |
| 16 | Practice and competition | In progress | Released question practice, optional rank after closure for groups of five or more, revision cards and interactive studios. No sourced past-paper bank, public leaderboard or automatic competition awards. |
| 17 | Aptilore Insight | In progress | Monthly weighted scores, objective accuracy on closed papers, topic review and logged study time. Graphs show months with data. No predictive model. |
| 18 | AI Guru | Requires owner configuration | Owner pause and daily limits, exam lockout, board and grade context. No activation. Image tutoring, safety moderation review and a configured local provider remain. |
| 19 | Aptilore Recall | In progress | Private cards and spaced reviews include optional conversion of released questions after practice. Full exam-aware scheduling remains. |
| 20 | Aptilore Scholar | In progress | Private sessions and timer, study notes, period goals and homework-based allocation. Timer needs the dialog kept open. Adaptive revision and recurring reminders remain. |
| 21 | Doubt Resolution | In progress | Threaded follow-ups, one validated attachment per follow-up, reports and admin review. Most recent 200 active questions. No automatic abuse detection or malware scanner. |
| 22 | Discovery Lab | In progress | Existing interactive models and notebook now also run inside the portal. Grade mapping and automatic practical assessment remain. |
| 23 | Innovation Showcase | In progress | Existing project and feedback features preserved. Rich private multimedia, exhibition, rubric and project-linked awards still need work. |
| 24 | Learning Passport | In progress | Authorised awards and print to PDF. No public verification, automated skill badges or complete linked course history. |
| 25 | Educator controls | In progress | Selective and multi-batch publishing, scoped exam evaluation, calendar and materials history. Administrators retain official schedule control. |
| 26 | Owner controls | In progress | Tutor pause and daily cap, calendar edits, history and owner exports. Full switchboard for every module and mass rollover remain. |
| 27 | Guardian monitoring | In progress | Linked-child scoping and personal in-app reminder controls. Enhanced guardian identity checks are pending. |
| 28 | Institute services | In progress | Account settings, internal privacy guidance and student profile controls. No new payment gateway or full language switch. |
| 29 | Class-level adaptation | In progress | Larger foundation controls and grade-aware study shortcuts. Distinct learning paths and testing across all ten grades remain. |
| 30 | Session progression | In progress | Owner-only immediate move to selected new-session batches. No bulk rollover, scheduled activation, session close or promotion reversal UI. |
| 31 | Smart notifications | In progress | Personal in-app reminders with timing, fee, attendance and material preferences. No background push or email. |
| 32 | Synchronisation | In progress | Revision checks cover exam responses, marking, calendar events and materials. Existing periodic sync remains. No complete offline queue. |
| 33 | Design and accessibility | In progress | Overview search covers active academic records. Classroom text size, responsive layout and theme controls added. Independent accessibility audit pending. |
| 34 | Installable app | In progress | Updated shell v18. Device installation and background notification delivery not certified. |
| 35 | Security and privacy | In progress | Access checked for selected students, course files, grades, linked children, question attachments and exports. External security review and malware scanning remain. |
| 36 | Export and recovery | In progress | New owner homework history and audit summary CSV. Review records are retained. Recovery rehearsed only on synthetic copies. |
| 37 | Reliability and scalability | In progress | Lookup indexes and lazy loading for recording content and chapter images. Production volume, load and latency tests pending. |
| 38 | Integrations and spending | Requires owner configuration | No paid services activated. Hosting is still on trial. No permanent free-hosting guarantee. |
| 39 | Phased execution | In progress | Local milestone 036 includes work across phases. No phase certified fully complete. |
| 40 | End-to-end verification | In progress | Automated tests and two real-browser workflows. No live user records, external provider or physical device tests. |
| 41 | Requirements audit | Implemented | Original 43-section inventory retained with updated evidence. Broad items remain open where partial. |
| 42 | Implementation report | Implemented | See ACADEMIC_036.md for current checkpoint, scope and verification. |
| 43 | Visual reference policy | In progress | Ten more references reviewed. Signed-in reader, responsive home, subjects, chapter details, quick access and Insight checked in Chrome. No student records copied from reference images. |

## Changed files

- ACADEMIC_036.md
- ACADEMIC_MATRIX_036.csv
- FINANCIAL_APPROVALS.md
- PROJECT_STATUS.md
- TEST_REPORT.md
- migrations/036_academic_tools.sql
- public/app.js
- public/desk.css
- public/desk.js
- public/discovery.js
- public/family.js
- public/journey.js
- public/lab-notebook.js
- public/learning.js
- public/passport.js
- public/registration.js
- public/study.js
- public/sw.js
- public/ui.js
- public/views.js
- scripts/browser-smoke.mjs
- scripts/desk-smoke.mjs
- server.mjs
- src/academics.mjs
- src/core.mjs
- src/coursework.mjs
- src/family-learning.mjs
- src/learning.mjs
- src/mentor.mjs
- src/unified.mjs
- test/unified.test.mjs
