# VEDZORA Academy transformation review

Review branch `feature/academy-transformation`. Baseline `64eaa18`. Review date 9 December 2026. The branch uses the existing Node.js 24 application, SQLite database, Railway container and role portals. The owner approved this release on 9 December 2026. Railway is serving the mobile release from commit 4755602 at https://refactored-fiesta-production-74e294ab.up.railway.app/. See the production verification entry in REVIEW-TESTS.md.

## Try the review build

1. Open the local preview at http://127.0.0.1:3012/. Select **Educator login → Educator** to try the owner workflow with fictional records.
2. Open **Institute → Website editor**. Edit **The Mind Behind VEDZORA**, enter the founder’s details, and optionally upload a photograph or signature. Under **Preview current text**, check the result. Save a draft, schedule the page or publish. Publishing a photograph requires a description and publication permission. Review previous revisions through the same edit dialog.
3. Use **Homepage layout** to adjust the order or visibility of sections. Edit a page’s navigation label, visibility, metadata, Hindi or Bengali edition in its editor. Contact and institute identity settings are under the owner’s **Settings**.
4. From the homepage select **Resources** for the searchable public library, **Explore** for simulations and astronomy, or **Contact** to send an enquiry. A public registration remains a separate admission application.
5. Sign out and try **Student login → Student**. In **Learning Passport**, save and complete a revision goal. In **Learning**, bookmark an assigned material. **Challenge Arena** shows the student’s batch challenges. **Innovation Showcase** accepts a project for educator review. **Classroom notes** lets educators and linked parents exchange feedback.
6. To recreate the preview, use Node 24.15 or later in the 24.x line, install the locked dependencies, set `VEDZORA_DB` to a new local file, and follow the demo bootstrap instructions in README.md. The review database and downloaded browser are excluded from source control.

## Phase checklist

| Phase | Delivered on this branch | Remaining acceptance work |
|---|---|---|
| 1. Audit and recovery | Reviewed public and private routes, institute scope, authentication, finance ledger, curriculum, backup code, migrations and Railway startup. Baseline 38 tests passed. Restored a duplicate of 32 fictional student records and verified database integrity and cleared sessions. | Verify the operator’s independent backup destination and a restore there. |
| 2. Brand and homepage | Navy, ivory and gold observatory hero, original illustrative artwork, four hero actions, editable institutional cards, grouped desktop and mobile navigation, system/light/dark appearance. Existing registration and portal controls remain at the top. | Owner visual acceptance and review with the academy’s own photography. |
| 3. Institutional pages | Story, founder, name, vision, core values, advantage, methodology, editable faculty profiles, admissions FAQ, contact and callback requests. | Complete the founder profile, real faculty, contact details and institutional milestones. |
| 4. Publishing | Owner/admin editing, paragraph and heading formatting, lists, emphasis, live text preview, history, optimistic version checking, drafts, scheduling, withdrawal, reusable images, text import from PDF/DOC/DOCX, section ordering, search metadata and menu controls. | Independent favicon upload, native video hosting, complete visual page preview and large media-library management. |
| 5. Resources and community | Searchable public collections, articles with author, reading time, related reading and sharing; moderated feedback, consent-gated photographs, project review, bulletins with calendar, dated articles, scholarships and application status. Private material bookmarks and recent reading are scoped to current enrolment. | Native private file downloads/PDF viewer, album management, editorial taxonomy and richer resource recommendations. |
| 6. Role dashboards | Private revision planner, parent–educator messages, staff lesson/remedial plans, class projects and scholarships. Existing attendance, fees, academic records, assignments, examinations and results retained. | Real educator usability review, advanced mastery analytics, personal certificates and reusable question banks. |
| 7. Discovery and space | Nineteen adjustable models across physics, mathematics, chemistry and computing; small arithmetic programming language; eight-planet distance comparison, orbital time control, three mission milestones, NASA and JPL attribution. | Remaining requested experiments, interactive moon/deep-sky/satellite modules, authentic licensed in-page media and subject-teacher sign-off. |
| 8. Mentor, Passport and Arena | Gated loopback tutoring adapter, three response languages, learning modes, private recent history, short document import, request and token caps. Goal completion and study streaks. Class-specific daily, weekly and monthly challenges with server-enforced schedule, timer and results. | Evaluate a real approved model, instructional accuracy and moderation. Adaptive challenge difficulty, annotated solutions, badges, mastery and certificates remain open. |
| 9. Access, search and PWA | Semantic public pages, canonical and social metadata, sitemap, reduced motion, keyboard menus, adjustable public text, Hindi/Bengali contact and optional authored article translations, public offline fallback and an update prompt. | Full three-language workspace/UI coverage, command palette, screen-reader audit, real-device/offline install testing, Lighthouse and field Web Vitals. |
| 10. Release | Production build, 49 automated tests, extended Chromium workflow checks, local response measurements and isolated restore. Reviewed branch and deployment procedure. | Owner acceptance, independent privacy/accessibility review, staging and peak-load rehearsal before promoting. |

## Scope by brief section

Sections 2–10 and 31–34 are implemented through the hero, institutional pages, editable content, FAQs, navigation, footer and admissions office. The operator must supply real policies and contact channels. An enquiry about a demonstration is tracked by staff. It does not reserve a time slot.

Sections 11–12 use consented profiles, the existing class/board syllabus reader and directory filters for class, board, subject, session and availability. Public teacher, course type and teaching-mode filters and richer individual course pages still need course metadata and implementation.

Sections 13–15 and 20–21 are covered by the Discovery Lab, Universe Explorer, Mentor, Passport and Arena. The initial lab set includes pendulum, force, fields, induction, refraction, heat, interference, wave motion, Ohm’s law, pH, atomic counts, graphs, trigonometry, calculus, probability, vectors, logic and binary numbers. The playground supports numeric assignments, arithmetic, parentheses and output. The solar-system diagrams are computed illustrations with explicit model assumptions. The homepage image is original illustrative artwork. Links to NASA retain the original image credits at source. Neither the models nor the hero are observational photographs.

Sections 16–19 and 22–28 have publication categories or dedicated workflows. Public Knowledge Vault and Open Classroom entries can contain authored text, imported text and approved external resource links. Wall of Excellence, gallery, educator and testimonial entries require publication permission. A teacher reviews an Innovation Showcase project before an owner/admin creates its editorial draft. Submitted feedback can omit the author’s name. A scholarship needs a published programme before an enrolled student can apply. Curiosity entries can be scheduled and searched. Factual sources and current eligibility require editorial verification. Categories are hidden while empty.

Sections 29–30 and 35–42 are tracked above. Account management, admissions, finances, family isolation, role grants and backups use the original application. Check FEATURES.md for the operational baseline and REVIEW-TESTS.md for the verification evidence and security review.

## Information required from the owner

- Approved founder name, qualifications, biography, specialisations, dates, introduction, professional photo, signature and rights to publish.
- Consented educator profiles, courses, schedules, contact channels and office hours.
- For each student contribution or identifiable photograph, permission from the appropriate rights holder and guardian. Retain the evidence outside the public CMS.
- Confirmed calendar dates, scholarship rules, availability and the person responsible for responses.
- Approved privacy, copyright, accessibility, terms and refund text, retention periods and contact for access/deletion requests.
- Target region, recovery objectives, independent backup destination, staging capacity and any approved AI provider/budget.

## Dependencies, services and costs

No new runtime package or paid subscription was added. Existing document imports use unpdf, word-extractor and yauzl from the lockfile. Media uses built-in Node zlib and the browser canvas. Images, editorial revisions and private learning records live in SQLite on the existing persistent volume. Storage and backup usage can grow. The editorial raster allowance is 256 MiB per institute. Source documents are extracted and discarded. Video and external references remain links.

The optional student mentor is off by default. To evaluate one, use a separately approved, school-appropriate OpenAI-compatible model at a server loopback address. Configure VEDZORA_AI_BASE, VEDZORA_AI_MODEL, and VEDZORA_AI_KEY only if the local provider requires it. Explicitly set VEDZORA_MENTOR_ENABLED=1 and a daily tenant allowance using VEDZORA_MENTOR_DAILY_LIMIT. Each student can ask at most five questions per day, with at most 500 output tokens per reply. Keys stay server-side. No paid model call was made. No automatic email/SMS delivery was introduced. Off-volume storage, hosted models, streaming, domains or staging may incur charges and require approval.

## Railway promotion and rollback

1. Review the diff from 64eaa18 and the changed-file inventory. Reconcile the four baseline commits ahead of the previously fetched origin/master without force-pushing. Approve the branch before merging to the connected production branch.
2. Rehearse with a staging database on a separate, approved writable volume. Never point a second application or a demo bootstrap at the live volume. Use a fresh backup and restore to a new file. Verify integrity, foreign keys and the records required by the academy.
3. Use the existing Dockerfile and [Railway configuration](.railway/README.md). Keep one writable replica, the mount at /app/data and its database at /app/data/academy/vedzora.sqlite. Startup validates the volume and applies forward migrations transactionally. Verify the configured HTTPS origin, domain, health route and persistent backup folder. Preserve the existing owner account and credentials.
4. Rehearse student registration through approval and sign-in, teacher/family scope, publishing and withdrawal, fee receipts, backup and restoration. Inspect production logs for errors only. Obtain release approval before directing public traffic to the new revision.
5. For an application rollback, redeploy the prior image while preserving the volume. Migrations 011–021 introduce new tables and additive columns to new tables. Verify prior workflows using an isolated copy first. Reconcile admissions, payments and other writes since a backup before any database recovery. Restore only to a new destination and retain the original. The restore tool invalidates copied sessions.
6. Monitor health, free disk, failed requests and backup completion after a reviewed release. Read deploy/PRODUCTION.md for the original service instructions.
