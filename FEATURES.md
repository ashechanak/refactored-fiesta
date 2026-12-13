# Feature completion tracker

| Area | Status | Delivered scope or remaining work |
| --- | --- | --- |
| Local persistence, migration and backup | Tested | File-backed SQLite, incremental SQL migrations, consistent snapshot, restore into a new file and session invalidation. |
| Identity and permissions | Tested | Owner, faculty, student, parent, receptionist and accountant. Session cookies, role checks, tenant keys and family-scoped reads. |
| Academy pages | Locally tested | Seven About chapters plus dedicated programme, booking, application, FAQ, learning and library routes. CMS edits override defaults. |
| Course publication and tracking | Locally tested | Website editor controls published batch details, fees, capacity and availability. Existing board syllabuses can remain public on their own. Applications get a private tracking reference. |
| Demonstrations | Locally tested | The calendar supports requests, manual approval, rescheduling and cancellation. Staff contact each family directly. |
| Resource desk | Locally tested | Permission-checked original document downloads and text search, metadata filters, personal bookmarks and optional recent searches. Public resources are independent of class files. |
| Discovery and astronomy | Locally tested | 41 classroom models and a schematic interactive tour with credited spacecraft images. No live sky positioning. |
| Studio | Partial | Graphing, calculator, whiteboard, resistor networks, quiz, flashcards, daily challenge and links to the lab and Passport. An embedded periodic table is pending. Practice scores stay in the tab. |
| Public enquiries and study material | Tested | The homepage opens an admissions dialog once per tab session. Demo and callback requests go to Website editor → Enquiries. Staff confirm demo times by phone. Public practice and published Knowledge Vault and Open Classroom entries are available at /free-study-material. |
| Admissions | Tested | Families can apply before batches are scheduled. Applications require school, parent contact, class, board, a subject or subject batch, and consent. Staff can review, assign a matching batch before approval, request corrections and print registers, profiles and identity cards. |
| Batches and enrolment | Tested | Owner-managed catalogue, capacity, multiple enrolments, dated transfer and rollback. |
| Timetable | Tested | Day, week and month lists, weekly series, reschedule, cancel, substitute, clash checks and ICS. |
| Attendance | Tested | Dated roster, bulk marks, corrections with audit history, family history and monthly Excel/CSV/print registers. |
| Monthly fees | Tested | Idempotent invoicing, paise arithmetic, partial collections, credits, advances, later allocations, reference checks, full reversals and academic-year register. |
| Payment receipts | Tested | Unique receipt number, verification reference, balance at collection, printable preview, PDF through browser print, family access checks. |
| Owner command centre | Tested | Current roster, monthly financial trends, admissions, classes, attendance, recent operations, reporting month and segment filters. |
| Family learning dashboards | Implemented | My Day opens the next class, due assignment and saved material or goal. My Child This Week, lesson questions and the progress timeline use the selected linked child. Educators publish English, Hindi and Bengali question-and-explanation pairs from Classroom notes. |
| Discovery Lab notebook | Implemented | A signed-in student records a prediction, changes a model parameter and saves the result and explanation to Learning Passport. Assessed assignments with feedback can be revised before the deadline. |
| Portals | Tested | Student records and multi-child parent switching, scoped schedules, attendance, invoices, receipt history and notices. |
| In-app notifications | Tested | Owner-authored announcements and role-based audience selection. |
| Exports | Tested | Excel workbooks, CSV, calendar files and browser-generated PDFs. Eight register types. |
| Branding and appearance | Implemented | Original logo, configurable institute profile, logo URL, accent, timezone and fee-year start. Light/dark themes and responsive navigation. |
| Staff accounts and institute catalogue | Implemented | Owner UI for setting up access, family links and academic reference data. |
| Development academy | Simulated | Explicitly fictional people, tuition activity and schedules. Demo buttons appear for a seeded demo database. |
| Owner briefing | Partially implemented | Live aggregate database summary and opt-in local OpenAI-compatible chat adapter. The adapter contract, privacy boundary and daily limit were tested with a fake provider. |
| Local model inference | Blocked by external requirements | A local model and compatible model server are needed for a real completion. |
| Installable and offline interface | Partially implemented | Icons, manifest and static-shell service worker. Private records require a live server. Device installation and offline edits remain unverified. |
| Public website and registration | Tested | Server-rendered homepage, responsive course directory, rotating Maths, Physics, Chemistry, AI and Coding studios, role-specific login links, SEO metadata, sitemap and public applications awaiting staff approval. |
| Academic management | Tested | Batch-scoped text study materials, assignments, teacher grading and feedback, timed multiple-choice examinations, autosave, scoring and private family results. |
| Public syllabuses | Tested | One Syllabus link per course. Native topic guides by class, board and subject for 2026–27, with board switching and educator-published course text. A fresh academy shows a library for Classes VI–XII. Historical West Bengal IX–X material is labelled. West Bengal Computer through Class X and individual boards under Other state boards require academy publication. |
| Staff access | Tested | Dedicated administrator account, role-checked login paths, owner-controlled staff deactivation and session revocation. |
| Maintenance | Tested | Daily SQLite snapshots, rolling retention and monthly finance CSV creation. |
| Cloud deployment package | Partially implemented | Single-host Docker Compose, canonical HTTPS origin, Caddy, dedicated volumes, startup checks and fresh private owner bootstrap. Public hosting and disaster-recovery infrastructure are pending. |
| Advanced academic tools, CRM and delivery | Planned | Descriptive exams, lesson planning, OCR, automated enquiry follow-up, approved email and WhatsApp integration. |
| External payments and connected calendars | Planned | Gateway sandbox, signed webhooks, OAuth, consent records and provider verification. |
| Advanced analytics, simulation and expansion | Planned | Forecasts, academic passports, readiness indicators, lab simulations, production multi-branch operations and offline conflict resolution. |

The required evidence and remaining boundaries are described in [testing](TESTING.md) and [known limitations](KNOWN_LIMITATIONS.md).
