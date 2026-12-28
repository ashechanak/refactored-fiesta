-- Atomic constraint relaxation. db.mjs verifies every foreign key before commit.
CREATE TABLE students_flex (
  tenant TEXT NOT NULL REFERENCES institutes(id), id TEXT NOT NULL, number TEXT NOT NULL,
  name TEXT NOT NULL, dob TEXT, email TEXT COLLATE NOCASE, phone TEXT NOT NULL DEFAULT '',
  guardian TEXT NOT NULL DEFAULT '', guardian_phone TEXT NOT NULL DEFAULT '',
  class_id TEXT, board_id TEXT, session_id TEXT,
  status TEXT NOT NULL CHECK(status IN ('active','suspended','withdrawn','completed')),
  admitted_on TEXT NOT NULL, user_id TEXT, school_name TEXT CHECK (length(trim(school_name)) BETWEEN 1 AND 150),
  PRIMARY KEY (tenant,id), UNIQUE(tenant,number), UNIQUE(tenant,user_id), UNIQUE(tenant,email),
  FOREIGN KEY (tenant,user_id) REFERENCES users(tenant,id),
  FOREIGN KEY (tenant,class_id) REFERENCES catalogue(tenant,id),
  FOREIGN KEY (tenant,board_id) REFERENCES catalogue(tenant,id),
  FOREIGN KEY (tenant,session_id) REFERENCES catalogue(tenant,id)
) STRICT;
INSERT INTO students_flex SELECT * FROM students;
DROP TABLE students;
ALTER TABLE students_flex RENAME TO students;

CREATE TABLE admissions_flex (
  tenant TEXT NOT NULL REFERENCES institutes(id), id TEXT NOT NULL, name TEXT NOT NULL,
  dob TEXT, email TEXT COLLATE NOCASE, phone TEXT NOT NULL, guardian TEXT NOT NULL,
  guardian_phone TEXT NOT NULL, class_id TEXT, board_id TEXT, session_id TEXT,
  batch_id TEXT, consent INTEGER NOT NULL CHECK(consent IN (0,1)),
  status TEXT NOT NULL CHECK(status IN ('pending','correction','rejected','approved')),
  note TEXT NOT NULL DEFAULT '', student_id TEXT, created_at TEXT NOT NULL,
  school_name TEXT CHECK(length(trim(school_name)) BETWEEN 1 AND 150), subject_id TEXT, stage TEXT NOT NULL DEFAULT 'Application received', requirements TEXT NOT NULL DEFAULT '', consultation TEXT NOT NULL DEFAULT '',
  PRIMARY KEY(tenant,id), UNIQUE(tenant,student_id),
  FOREIGN KEY(tenant,class_id) REFERENCES catalogue(tenant,id),
  FOREIGN KEY(tenant,board_id) REFERENCES catalogue(tenant,id),
  FOREIGN KEY(tenant,session_id) REFERENCES catalogue(tenant,id),
  FOREIGN KEY(tenant,subject_id) REFERENCES catalogue(tenant,id),
  FOREIGN KEY(tenant,batch_id) REFERENCES batches(tenant,id),
  FOREIGN KEY(tenant,student_id) REFERENCES students(tenant,id)
) STRICT;
INSERT INTO admissions_flex SELECT * FROM admissions;
DROP TABLE admissions;
ALTER TABLE admissions_flex RENAME TO admissions;

CREATE TABLE batches_flex (
  tenant TEXT NOT NULL REFERENCES institutes(id), id TEXT NOT NULL, name TEXT NOT NULL COLLATE NOCASE,
  class_id TEXT, subject_id TEXT, teacher_id TEXT,
  branch_id TEXT, session_id TEXT, capacity INTEGER CHECK(capacity > 0),
  fee_paise INTEGER CHECK(fee_paise >= 0), starts_on TEXT, ends_on TEXT,
  active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)), board_id TEXT,
  FOREIGN KEY (tenant,board_id) REFERENCES catalogue(tenant,id),
  CHECK(ends_on >= starts_on),
  PRIMARY KEY (tenant,id), UNIQUE(tenant,session_id,branch_id,name),
  FOREIGN KEY (tenant,class_id) REFERENCES catalogue(tenant,id),
  FOREIGN KEY (tenant,subject_id) REFERENCES catalogue(tenant,id),
  FOREIGN KEY (tenant,teacher_id) REFERENCES users(tenant,id),
  FOREIGN KEY (tenant,branch_id) REFERENCES catalogue(tenant,id),
  FOREIGN KEY (tenant,session_id) REFERENCES catalogue(tenant,id)
) STRICT;
INSERT INTO batches_flex SELECT b.*,NULL FROM batches b;
DROP TABLE batches;
ALTER TABLE batches_flex RENAME TO batches;

ALTER TABLE batches ADD COLUMN lifecycle TEXT NOT NULL DEFAULT 'active'
 CHECK(lifecycle IN ('draft','active','suspended','archived'));
UPDATE batches SET lifecycle='suspended' WHERE active=0;
CREATE TABLE registration_rules(
 tenant TEXT PRIMARY KEY REFERENCES institutes(id), settings TEXT NOT NULL CHECK(json_valid(settings))
) STRICT;
CREATE TABLE signup_secrets(
 tenant TEXT NOT NULL, application TEXT NOT NULL, address TEXT NOT NULL COLLATE NOCASE, password_hash TEXT NOT NULL,
 PRIMARY KEY(tenant,application), FOREIGN KEY(tenant,application) REFERENCES admissions(tenant,id)
) STRICT;
CREATE TABLE student_resets(
 tenant TEXT NOT NULL, user_id TEXT NOT NULL, digest TEXT NOT NULL UNIQUE, expires INTEGER NOT NULL,
 PRIMARY KEY(tenant,user_id), FOREIGN KEY(tenant,user_id) REFERENCES users(tenant,id)
) STRICT;
CREATE TABLE subject_requests(
 tenant TEXT NOT NULL, id TEXT NOT NULL, application TEXT, student_id TEXT, subject_id TEXT,
 label TEXT NOT NULL DEFAULT '', status TEXT NOT NULL CHECK(status IN ('Requested','Approved','Pending','Rejected','Enrolled','Completed','Withdrawn')),
 updated_at TEXT NOT NULL, PRIMARY KEY(tenant,id),
 CHECK(application IS NOT NULL OR student_id IS NOT NULL),
 FOREIGN KEY(tenant,application) REFERENCES admissions(tenant,id),
 FOREIGN KEY(tenant,student_id) REFERENCES students(tenant,id),
 FOREIGN KEY(tenant,subject_id) REFERENCES catalogue(tenant,id)
) STRICT;
CREATE UNIQUE INDEX requested_app ON subject_requests(tenant,application,ifnull(subject_id,''),label);
CREATE UNIQUE INDEX requested_profile ON subject_requests(tenant,student_id,ifnull(subject_id,''),label);
INSERT INTO subject_requests
 SELECT a.tenant,lower(hex(randomblob(16))),a.id,a.student_id,a.subject_id,'',
 CASE WHEN EXISTS(SELECT 1 FROM enrolments e JOIN batches b ON (e.tenant,e.batch_id)=(b.tenant,b.id)
 WHERE e.tenant=a.tenant AND e.student_id=a.student_id AND e.ends_on IS NULL AND b.subject_id=a.subject_id) THEN 'Enrolled'
 WHEN a.status='approved' THEN 'Approved' WHEN a.status='rejected' THEN 'Rejected' ELSE 'Requested' END,a.created_at
 FROM admissions a WHERE a.subject_id IS NOT NULL;
INSERT OR IGNORE INTO subject_requests
 SELECT DISTINCT e.tenant,lower(hex(randomblob(16))),a.id,e.student_id,b.subject_id,'','Enrolled',e.starts_on
 FROM enrolments e JOIN batches b ON (e.tenant,e.batch_id)=(b.tenant,b.id)
 LEFT JOIN admissions a ON (a.tenant,a.student_id)=(e.tenant,e.student_id)
 WHERE e.ends_on IS NULL AND b.subject_id IS NOT NULL;
CREATE TABLE registration_history(
 seq INTEGER PRIMARY KEY,tenant TEXT NOT NULL REFERENCES institutes(id), actor TEXT,
 application TEXT, student TEXT, event TEXT NOT NULL, created_at TEXT NOT NULL,
 FOREIGN KEY(tenant,actor) REFERENCES users(tenant,id),
 FOREIGN KEY(tenant,application) REFERENCES admissions(tenant,id),
 FOREIGN KEY(tenant,student) REFERENCES students(tenant,id)
) STRICT;
CREATE INDEX registration_feed ON registration_history(tenant,seq DESC);
CREATE TRIGGER registration_log_update BEFORE UPDATE ON registration_history BEGIN SELECT RAISE(ABORT,'Append only'); END;
CREATE TRIGGER registration_log_delete BEFORE DELETE ON registration_history BEGIN SELECT RAISE(ABORT,'Append only'); END;
