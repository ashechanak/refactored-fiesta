-- An applicant can request a subject before an academic session or teaching batch exists.
-- Copy both related tables in the migration transaction, keeping all original IDs and consent receipts.
CREATE TABLE admissions_next (
  tenant TEXT NOT NULL REFERENCES institutes(id), id TEXT NOT NULL, name TEXT NOT NULL,
  dob TEXT, email TEXT COLLATE NOCASE, phone TEXT NOT NULL, guardian TEXT NOT NULL,
  guardian_phone TEXT NOT NULL, class_id TEXT NOT NULL, board_id TEXT NOT NULL, session_id TEXT,
  batch_id TEXT, consent INTEGER NOT NULL CHECK(consent IN (0,1)),
  status TEXT NOT NULL CHECK(status IN ('pending','correction','rejected','approved')),
  note TEXT NOT NULL DEFAULT '', student_id TEXT, created_at TEXT NOT NULL,
  school_name TEXT CHECK(length(trim(school_name)) BETWEEN 1 AND 150), subject_id TEXT,
  PRIMARY KEY(tenant,id), UNIQUE(tenant,student_id),
  FOREIGN KEY(tenant,class_id) REFERENCES catalogue(tenant,id),
  FOREIGN KEY(tenant,board_id) REFERENCES catalogue(tenant,id),
  FOREIGN KEY(tenant,session_id) REFERENCES catalogue(tenant,id),
  FOREIGN KEY(tenant,subject_id) REFERENCES catalogue(tenant,id),
  FOREIGN KEY(tenant,batch_id) REFERENCES batches(tenant,id),
  FOREIGN KEY(tenant,student_id) REFERENCES students(tenant,id)
) STRICT;
INSERT INTO admissions_next
SELECT a.*, b.subject_id FROM admissions a LEFT JOIN batches b ON (b.tenant,b.id)=(a.tenant,a.batch_id);

CREATE TABLE admission_sources_next (
  tenant TEXT NOT NULL, admission_id TEXT NOT NULL, received_at TEXT NOT NULL,
  consent_version TEXT NOT NULL, PRIMARY KEY(tenant,admission_id),
  FOREIGN KEY(tenant,admission_id) REFERENCES admissions_next(tenant,id)
) STRICT;
INSERT INTO admission_sources_next SELECT * FROM public_admission_sources;
DROP TABLE public_admission_sources;
DROP TABLE admissions;
ALTER TABLE admissions_next RENAME TO admissions;
ALTER TABLE admission_sources_next RENAME TO public_admission_sources;
