CREATE TABLE scholarship_requests (
 tenant TEXT NOT NULL, student_id TEXT NOT NULL, slug TEXT NOT NULL, statement TEXT NOT NULL, applied_at TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'Submitted', PRIMARY KEY(tenant,student_id,slug),
 FOREIGN KEY(tenant,student_id) REFERENCES students(tenant,id)
) STRICT;
