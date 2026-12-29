-- Additive. Session and learning tables retain their original keys and shapes.
CREATE TABLE lesson_journal (
 tenant TEXT NOT NULL, session_id TEXT NOT NULL, batch_id TEXT NOT NULL,
 revision INTEGER NOT NULL, author_id TEXT NOT NULL, updated_at TEXT NOT NULL, details TEXT NOT NULL CHECK(json_valid(details)),
 PRIMARY KEY(tenant,session_id), FOREIGN KEY(tenant,session_id) REFERENCES class_sessions(tenant,id),
 FOREIGN KEY(tenant,batch_id) REFERENCES batches(tenant,id), FOREIGN KEY(tenant,author_id) REFERENCES users(tenant,id)
) STRICT;
CREATE TABLE learning_details (
 tenant TEXT NOT NULL, item_id TEXT NOT NULL, chapter TEXT NOT NULL, topic TEXT NOT NULL, reference TEXT NOT NULL,
 late INTEGER NOT NULL CHECK(late IN (0,1)), PRIMARY KEY(tenant,item_id),
 FOREIGN KEY(tenant,item_id) REFERENCES learning_items(tenant,id)
) STRICT;
CREATE TABLE answer_drafts (
 tenant TEXT NOT NULL, item_id TEXT NOT NULL, student_id TEXT NOT NULL, revision INTEGER NOT NULL,
 answer TEXT NOT NULL, saved_at TEXT NOT NULL, PRIMARY KEY(tenant,item_id,student_id),
 FOREIGN KEY(tenant,item_id) REFERENCES learning_items(tenant,id), FOREIGN KEY(tenant,student_id) REFERENCES students(tenant,id)
) STRICT;
CREATE TABLE study_cards (
 tenant TEXT NOT NULL, student_id TEXT NOT NULL, id TEXT NOT NULL, subject TEXT NOT NULL, prompt TEXT NOT NULL, answer TEXT NOT NULL,
 due TEXT NOT NULL, streak INTEGER NOT NULL DEFAULT 0, reviews INTEGER NOT NULL DEFAULT 0,
 PRIMARY KEY(tenant,student_id,id), FOREIGN KEY(tenant,student_id) REFERENCES students(tenant,id)
) STRICT;
CREATE TABLE student_questions (
 tenant TEXT NOT NULL, batch_id TEXT NOT NULL, student_id TEXT NOT NULL, id TEXT NOT NULL, question TEXT NOT NULL,
 response TEXT NOT NULL DEFAULT '', status TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 1, updated_at TEXT NOT NULL,
 PRIMARY KEY(tenant,id), FOREIGN KEY(tenant,student_id) REFERENCES students(tenant,id),
 FOREIGN KEY(tenant,batch_id) REFERENCES batches(tenant,id)
) STRICT;
CREATE INDEX question_batch ON student_questions(tenant,batch_id,updated_at);
CREATE INDEX question_student ON student_questions(tenant,student_id,updated_at);
CREATE TABLE calendar_events (
 tenant TEXT NOT NULL, id TEXT NOT NULL, day TEXT NOT NULL, title TEXT NOT NULL, kind TEXT NOT NULL,
 PRIMARY KEY(tenant,id), FOREIGN KEY(tenant) REFERENCES institutes(id)
) STRICT;
CREATE INDEX event_date ON calendar_events(tenant,day);
CREATE INDEX class_by_batch_date ON class_sessions(tenant,batch_id,date);
CREATE INDEX audit_class_changes ON audit(tenant,entity,entity_id,action);

CREATE TABLE coursework_files (
 tenant TEXT NOT NULL, id TEXT NOT NULL, item_id TEXT NOT NULL, student_id TEXT, format TEXT NOT NULL,
 bytes BLOB NOT NULL, PRIMARY KEY(tenant,id), FOREIGN KEY(tenant,item_id) REFERENCES learning_items(tenant,id),
 FOREIGN KEY(tenant,student_id) REFERENCES students(tenant,id)
) STRICT;
CREATE INDEX coursework_scope ON coursework_files(tenant,item_id,student_id);
CREATE TABLE notice_reads (
 tenant TEXT NOT NULL, user_id TEXT NOT NULL, item TEXT NOT NULL, read_at TEXT NOT NULL,
 PRIMARY KEY(tenant,user_id,item), FOREIGN KEY(tenant,user_id) REFERENCES users(tenant,id)
) STRICT;

CREATE TABLE academic_transitions (
 tenant TEXT NOT NULL, student_id TEXT NOT NULL, id TEXT NOT NULL, effective_on TEXT NOT NULL,
 previous TEXT NOT NULL CHECK(json_valid(previous)), destination TEXT NOT NULL CHECK(json_valid(destination)), approved_by TEXT NOT NULL,
 PRIMARY KEY(tenant,student_id,id), FOREIGN KEY(tenant,student_id) REFERENCES students(tenant,id),
 FOREIGN KEY(tenant,approved_by) REFERENCES users(tenant,id)
) STRICT;

CREATE TABLE homework_log (
 seq INTEGER PRIMARY KEY, tenant TEXT NOT NULL, item_id TEXT NOT NULL, student_id TEXT NOT NULL, actor_id TEXT NOT NULL,
 state TEXT NOT NULL, message TEXT NOT NULL, marks INTEGER, recorded_at TEXT NOT NULL,
 FOREIGN KEY(tenant,item_id) REFERENCES learning_items(tenant,id), FOREIGN KEY(tenant,student_id) REFERENCES students(tenant,id),
 FOREIGN KEY(tenant,actor_id) REFERENCES users(tenant,id)
) STRICT;
CREATE INDEX homework_student ON homework_log(tenant,item_id,student_id,seq);

CREATE TABLE learning_awards (
 tenant TEXT NOT NULL, id TEXT NOT NULL, student_id TEXT NOT NULL, batch_id TEXT NOT NULL, author_id TEXT NOT NULL,
 title TEXT NOT NULL, description TEXT NOT NULL, awarded_on TEXT NOT NULL, recipient TEXT NOT NULL,
 PRIMARY KEY(tenant,id), FOREIGN KEY(tenant,student_id) REFERENCES students(tenant,id),
 FOREIGN KEY(tenant,batch_id) REFERENCES batches(tenant,id), FOREIGN KEY(tenant,author_id) REFERENCES users(tenant,id)
) STRICT;
CREATE INDEX student_awards ON learning_awards(tenant,student_id,awarded_on);
CREATE TABLE personal_learning (
 tenant TEXT NOT NULL, student_id TEXT NOT NULL, item_id TEXT NOT NULL, notes TEXT NOT NULL, completed INTEGER NOT NULL CHECK(completed IN (0,1)),
 revision INTEGER NOT NULL, PRIMARY KEY(tenant,student_id,item_id), FOREIGN KEY(tenant,student_id) REFERENCES students(tenant,id),
 FOREIGN KEY(tenant,item_id) REFERENCES learning_items(tenant,id)
) STRICT;
