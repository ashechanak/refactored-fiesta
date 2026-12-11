CREATE TABLE home_questions (
 tenant TEXT NOT NULL, session_id TEXT NOT NULL, translations TEXT NOT NULL CHECK(json_valid(translations)),
 revision INTEGER NOT NULL CHECK(revision>0), PRIMARY KEY (tenant,session_id),
 FOREIGN KEY (tenant,session_id) REFERENCES class_sessions(tenant,id)
) STRICT;
CREATE TABLE lab_reflections (
 tenant TEXT NOT NULL, student_id TEXT NOT NULL, id TEXT NOT NULL, model TEXT NOT NULL,
 prediction TEXT NOT NULL, initial_values TEXT NOT NULL, final_values TEXT NOT NULL, observation TEXT NOT NULL,
 explanation TEXT NOT NULL, created_at TEXT NOT NULL, PRIMARY KEY(tenant,student_id,id),
 FOREIGN KEY(tenant,student_id) REFERENCES students(tenant,id)
) STRICT;
CREATE INDEX reflection_history ON lab_reflections(tenant,student_id,created_at DESC);
ALTER TABLE contributions ADD COLUMN reviewed_at TEXT;
ALTER TABLE learning_submissions ADD COLUMN graded_at TEXT;
CREATE TABLE assignment_revisions (
 tenant TEXT NOT NULL,item_id TEXT NOT NULL,student_id TEXT NOT NULL,id TEXT NOT NULL,
 prior_body TEXT NOT NULL,prior_marks INTEGER NOT NULL,prior_feedback TEXT NOT NULL,
 prior_graded_at TEXT,revised_body TEXT NOT NULL,revised_at TEXT NOT NULL,
 PRIMARY KEY(tenant,item_id,student_id,id),
 FOREIGN KEY(tenant,item_id,student_id) REFERENCES learning_submissions(tenant,item_id,student_id)
) STRICT;
CREATE INDEX revision_history ON assignment_revisions(tenant,item_id,student_id,revised_at DESC);
