-- All additions are applied together by openStore. Existing applications and batches retain their IDs.
ALTER TABLE admissions ADD COLUMN stage TEXT NOT NULL DEFAULT 'Application received';
ALTER TABLE admissions ADD COLUMN requirements TEXT NOT NULL DEFAULT '';
ALTER TABLE admissions ADD COLUMN consultation TEXT NOT NULL DEFAULT '';
UPDATE admissions SET stage=CASE status WHEN 'approved' THEN 'Admission confirmed' WHEN 'rejected' THEN 'Cancelled' WHEN 'correction' THEN 'Correction requested' ELSE stage END;

CREATE TABLE admission_tracking (
 tenant TEXT NOT NULL, admission_id TEXT NOT NULL, digest TEXT NOT NULL,
 PRIMARY KEY(tenant,digest), UNIQUE(tenant,admission_id),
 FOREIGN KEY(tenant,admission_id) REFERENCES admissions(tenant,id)
) STRICT;
CREATE TABLE demo_bookings (
 tenant TEXT NOT NULL, id TEXT NOT NULL, student TEXT NOT NULL, school TEXT NOT NULL, board TEXT NOT NULL,
 level TEXT NOT NULL, subject TEXT NOT NULL, mode TEXT NOT NULL, preferred TEXT NOT NULL, scheduled TEXT NOT NULL DEFAULT '',
 decision TEXT NOT NULL DEFAULT 'Requested', revision INTEGER NOT NULL DEFAULT 1, consent_at TEXT NOT NULL,
 PRIMARY KEY(tenant,id), FOREIGN KEY(tenant,id) REFERENCES website_enquiries(tenant,id)
) STRICT;
CREATE UNIQUE INDEX demo_times ON demo_bookings(tenant,scheduled) WHERE decision IN ('Approved','Rescheduled') AND scheduled<>'';
CREATE TABLE web_settings (
 tenant TEXT PRIMARY KEY REFERENCES institutes(id), slots TEXT NOT NULL, modes TEXT NOT NULL,
 tools TEXT NOT NULL, revision INTEGER NOT NULL
) STRICT;
CREATE TABLE programme_publications (
 tenant TEXT NOT NULL, batch_id TEXT NOT NULL, mode TEXT NOT NULL, category TEXT NOT NULL,
 objectives TEXT NOT NULL, schedule TEXT NOT NULL, syllabus TEXT NOT NULL, live INTEGER NOT NULL CHECK(live IN (0,1)),
 revision INTEGER NOT NULL, PRIMARY KEY(tenant,batch_id),
 FOREIGN KEY(tenant,batch_id) REFERENCES batches(tenant,id)
) STRICT;
CREATE TABLE public_files (
 tenant TEXT NOT NULL REFERENCES institutes(id), id TEXT NOT NULL, kind TEXT NOT NULL,
 content BLOB NOT NULL, search_text TEXT NOT NULL, created TEXT NOT NULL,
 PRIMARY KEY(tenant,id)
) STRICT;
CREATE TABLE library_activity (
 tenant TEXT NOT NULL, user_id TEXT NOT NULL, kind TEXT NOT NULL, item TEXT NOT NULL, modified TEXT NOT NULL,
 PRIMARY KEY(tenant,user_id,kind,item), FOREIGN KEY(tenant,user_id) REFERENCES users(tenant,id)
) STRICT;
