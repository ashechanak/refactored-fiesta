CREATE TABLE admin_grants (
  tenant TEXT NOT NULL, user_id TEXT NOT NULL,
  PRIMARY KEY(tenant,user_id), FOREIGN KEY(tenant,user_id) REFERENCES users(tenant,id)
) STRICT;
CREATE TABLE public_admission_sources (
  tenant TEXT NOT NULL, admission_id TEXT NOT NULL, received_at TEXT NOT NULL,
  consent_version TEXT NOT NULL, PRIMARY KEY(tenant,admission_id),
  FOREIGN KEY(tenant,admission_id) REFERENCES admissions(tenant,id)
) STRICT;
CREATE TABLE learning_items (
  tenant TEXT NOT NULL, id TEXT NOT NULL, batch_id TEXT NOT NULL, author_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('material','assignment','exam')), title TEXT NOT NULL, body TEXT NOT NULL,
  due_at TEXT, max_marks INTEGER NOT NULL CHECK(max_marks>=0), minutes INTEGER NOT NULL CHECK(minutes>=0),
  questions TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(questions)), created_at TEXT NOT NULL,
  PRIMARY KEY(tenant,id), FOREIGN KEY(tenant,batch_id) REFERENCES batches(tenant,id),
  FOREIGN KEY(tenant,author_id) REFERENCES users(tenant,id)
) STRICT;
CREATE INDEX learning_batch ON learning_items(tenant,batch_id,created_at);
CREATE TABLE learning_submissions (
  tenant TEXT NOT NULL, item_id TEXT NOT NULL, student_id TEXT NOT NULL,
  body TEXT NOT NULL, marks INTEGER, feedback TEXT NOT NULL DEFAULT '', submitted_at TEXT NOT NULL,
  PRIMARY KEY(tenant,item_id,student_id), FOREIGN KEY(tenant,item_id) REFERENCES learning_items(tenant,id),
  FOREIGN KEY(tenant,student_id) REFERENCES students(tenant,id)
) STRICT;
CREATE TABLE exam_attempts (
  tenant TEXT NOT NULL, item_id TEXT NOT NULL, student_id TEXT NOT NULL, started_at TEXT NOT NULL,
  expires_at TEXT NOT NULL, submitted_at TEXT, answers TEXT NOT NULL CHECK(json_valid(answers)),
  score INTEGER NOT NULL DEFAULT 0, max_marks INTEGER NOT NULL CHECK(max_marks>0),
  PRIMARY KEY(tenant,item_id,student_id), FOREIGN KEY(tenant,item_id) REFERENCES learning_items(tenant,id),
  FOREIGN KEY(tenant,student_id) REFERENCES students(tenant,id)
) STRICT;
CREATE INDEX exam_deadlines ON exam_attempts(tenant,expires_at) WHERE submitted_at IS NULL;
CREATE INDEX student_submissions ON learning_submissions(tenant,student_id);
CREATE INDEX student_attempts ON exam_attempts(tenant,student_id);
CREATE VIEW portal_users AS SELECT u.tenant,u.id,u.name,u.email,u.password,u.active,
 CASE WHEN g.user_id IS NOT NULL THEN 'administrator' ELSE u.role END AS role
 FROM users u LEFT JOIN admin_grants g ON g.tenant=u.tenant AND g.user_id=u.id;
