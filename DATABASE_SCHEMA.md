# Database schema

The SQL files in `migrations/` are the executable schema. Startup applies each missing migration in filename order, in its own immediate transaction. The migration ledger records completed versions. Database connections enable foreign keys and a busy timeout. Database files use write-ahead logging.

| Tables or views | Relationship and purpose |
| --- | --- |
| institutes, catalogue | Institute settings and typed reference items for classes, boards, sessions, subjects, rooms and branches. |
| users, auth_sessions | Tenant-scoped roles, password hashes and expiring sessions indexed by token digest. |
| admissions, students | Approval copies the applicant’s school and parent details to the student and assigns a sequential institute number. School name may be null on records created before migration 006. |
| parent_links, student_access | Many-to-many family links and a database view of the student IDs visible to each learner or guardian. |
| batches, enrolments | A batch belongs to a class, session, subject and branch. Multiple dated enrolments can refer to one student. End dates are exclusive. |
| class_sessions, attendance | One dated occurrence per class and one mark per student per session. Bulk changes and correction audits commit together. |
| invoices, fee_credits | One monthly charge per student and batch with separate append-only discounts or waivers. Amounts use integer paise. |
| payments, allocations, reversals | Receipts preserve the original collection. Append-only allocations link one student’s payment to that student’s invoices. A full reversal invalidates its allocations. |
| invoice_balances, payment_balances | Computed views for charges, credits, allocations, outstanding balances and advances. |
| expenses | Internal cash expense records with category, date, amount and recording operator. |
| notices, audit | Audience-scoped notices and immutable operator events, including old and new attendance values. |
| counters, schema_migrations | Transactional number sequences and schema version state. |
| ai_usage | Owner briefing requests, model identifiers, status and token counts when supplied. |
| admin_grants, portal_users | Explicit administrator grants projected over underlying user identities for login and server authorisation. |
| public_admission_sources | Origin, submission time and consent text version for public admission records. |
| learning_items, learning_submissions, exam_attempts | Batch-scoped study texts, assignments, graded replies and timed examinations. Each student has at most one attempt per exam. Keys stay on the server. |

Composite foreign keys include the institute identifier. Partial indexes enforce one open membership per student and batch and unique non-empty payment references per method. Balance checks, immutable-record triggers and transactional receipt numbering protect ledger invariants. The annual register groups allocated amounts by invoice month and the configured start of the fee year.

## Migration 026 · independent registration

Preserve all original columns. Rebuild students, admissions and batches within a write transaction to permit missing academic fields. Add the batch board reference and lifecycle. Retain existing single-subject values and backfill subject_requests for applications and open enrolments. Unique indexes cover per-application and per-student requests. registration_rules stores institute configuration. signup_secrets stores pending salted password hashes. student_resets stores expiring code digests. registration_history is append-only.

Run through openStore only. It checks for unexpected custom indexes or triggers on the rebuilt tables, validates row counts, foreign keys and integrity before commit and restores FK enforcement afterwards. Stop on any failure. Keep a verified snapshot separate from the volume before a release.
