CREATE TABLE mentor_requests(
 tenant TEXT NOT NULL, student_id TEXT NOT NULL, id TEXT NOT NULL, day TEXT NOT NULL, created_at TEXT NOT NULL,
 subject TEXT NOT NULL, question TEXT, answer TEXT,
 PRIMARY KEY(tenant,student_id,id), FOREIGN KEY(tenant,student_id) REFERENCES students(tenant,id)
) STRICT;
CREATE INDEX mentor_daily ON mentor_requests(tenant,day,student_id);
