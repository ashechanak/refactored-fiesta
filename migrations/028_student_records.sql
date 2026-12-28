-- Display numbers are not the internal student or login keys.
CREATE TABLE student_number_history (
 tenant TEXT NOT NULL, student_id TEXT NOT NULL, former_number TEXT NOT NULL,
 PRIMARY KEY(tenant,former_number), FOREIGN KEY(tenant,student_id) REFERENCES students(tenant,id)
) STRICT;
INSERT INTO student_number_history SELECT tenant,id,number FROM students WHERE number GLOB 'VZ-[0-9][0-9][0-9][0-9]-[0-9]*';
UPDATE students SET number='AP-'||substr(number,4) WHERE (tenant,id) IN (SELECT tenant,student_id FROM student_number_history);

CREATE TABLE student_photos (
 tenant TEXT NOT NULL, student_id TEXT NOT NULL, content BLOB NOT NULL CHECK(length(content) BETWEEN 1 AND 300000),
 changed_at TEXT NOT NULL, PRIMARY KEY(tenant,student_id),
 FOREIGN KEY(tenant,student_id) REFERENCES students(tenant,id)
) STRICT;
CREATE TABLE class_delivery (
 tenant TEXT NOT NULL, session_id TEXT NOT NULL, actor TEXT NOT NULL, recorded_at TEXT NOT NULL,
 PRIMARY KEY(tenant,session_id), FOREIGN KEY(tenant,session_id) REFERENCES class_sessions(tenant,id),
 FOREIGN KEY(tenant,actor) REFERENCES users(tenant,id)
) STRICT;
