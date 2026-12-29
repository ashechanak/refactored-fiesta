-- Additive only. An absent audience means the existing batch-wide publication.
CREATE TABLE item_audience (
 tenant TEXT NOT NULL,item_id TEXT NOT NULL,student_id TEXT NOT NULL,
 PRIMARY KEY(tenant,item_id,student_id),FOREIGN KEY(tenant,item_id) REFERENCES learning_items(tenant,id),
 FOREIGN KEY(tenant,student_id) REFERENCES students(tenant,id)
) STRICT;
CREATE INDEX audience_lookup ON item_audience(tenant,student_id,item_id);
CREATE TABLE exam_options (
 tenant TEXT NOT NULL,item_id TEXT NOT NULL,category TEXT NOT NULL,difficulty TEXT NOT NULL,
 release TEXT NOT NULL CHECK(release IN ('automatic','review')),mode TEXT NOT NULL,
 location TEXT NOT NULL,report_at TEXT,syllabus TEXT NOT NULL,ranking INTEGER NOT NULL DEFAULT 0,
 PRIMARY KEY(tenant,item_id),FOREIGN KEY(tenant,item_id) REFERENCES learning_items(tenant,id)
) STRICT;
CREATE TABLE exam_reviews (
 tenant TEXT NOT NULL,item_id TEXT NOT NULL,student_id TEXT NOT NULL,author_id TEXT NOT NULL,
 grading TEXT NOT NULL CHECK(json_valid(grading)),feedback TEXT NOT NULL,revision INTEGER NOT NULL,
 updated_at TEXT NOT NULL,published_at TEXT,
 PRIMARY KEY(tenant,item_id,student_id),
 FOREIGN KEY(tenant,item_id,student_id) REFERENCES exam_attempts(tenant,item_id,student_id),
 FOREIGN KEY(tenant,author_id) REFERENCES users(tenant,id)
) STRICT;
CREATE VIEW released_exams AS SELECT r.* FROM exam_attempts r
 LEFT JOIN exam_options o ON (o.tenant,o.item_id)=(r.tenant,r.item_id)
 LEFT JOIN exam_reviews g ON (g.tenant,g.item_id,g.student_id)=(r.tenant,r.item_id,r.student_id)
 WHERE r.submitted_at IS NOT NULL AND (coalesce(o.release,'automatic')='automatic' OR g.published_at IS NOT NULL);
CREATE TABLE exam_progress (
 tenant TEXT NOT NULL,item_id TEXT NOT NULL,student_id TEXT NOT NULL,flags TEXT NOT NULL,revision INTEGER NOT NULL,
 PRIMARY KEY(tenant,item_id,student_id),FOREIGN KEY(tenant,item_id,student_id) REFERENCES exam_attempts(tenant,item_id,student_id)
) STRICT;
CREATE TABLE academic_preferences (
 tenant TEXT NOT NULL,user_id TEXT NOT NULL,settings TEXT NOT NULL CHECK(json_valid(settings)),
 PRIMARY KEY(tenant,user_id),FOREIGN KEY(tenant,user_id) REFERENCES users(tenant,id)
) STRICT;
CREATE TABLE learning_policy (
 tenant TEXT PRIMARY KEY REFERENCES institutes(id),settings TEXT NOT NULL CHECK(json_valid(settings))
) STRICT;
CREATE TABLE playback (
 tenant TEXT NOT NULL,student_id TEXT NOT NULL,session_id TEXT NOT NULL,recording TEXT NOT NULL,
 seconds INTEGER NOT NULL,bookmark INTEGER NOT NULL,updated_at TEXT NOT NULL,
 PRIMARY KEY(tenant,student_id,session_id),FOREIGN KEY(tenant,session_id) REFERENCES class_sessions(tenant,id),
 FOREIGN KEY(tenant,student_id) REFERENCES students(tenant,id)
) STRICT;
CREATE TABLE study_sessions (
 tenant TEXT NOT NULL,student_id TEXT NOT NULL,id TEXT NOT NULL,day TEXT NOT NULL,subject TEXT NOT NULL,
 minutes INTEGER NOT NULL,notes TEXT NOT NULL,PRIMARY KEY(tenant,student_id,id),
 FOREIGN KEY(tenant,student_id) REFERENCES students(tenant,id)
) STRICT;
CREATE INDEX study_days ON study_sessions(tenant,student_id,day);
CREATE TABLE study_targets (
 tenant TEXT NOT NULL,student_id TEXT NOT NULL,period TEXT NOT NULL,anchor TEXT NOT NULL,minutes INTEGER NOT NULL,
 PRIMARY KEY(tenant,student_id,period,anchor),FOREIGN KEY(tenant,student_id) REFERENCES students(tenant,id)
) STRICT;
CREATE TABLE calendar_changes (
 tenant TEXT NOT NULL,event_id TEXT NOT NULL,revision INTEGER NOT NULL,actor_id TEXT NOT NULL,
 previous TEXT NOT NULL,hidden INTEGER NOT NULL,updated_at TEXT NOT NULL,
 PRIMARY KEY(tenant,event_id,revision),FOREIGN KEY(tenant,event_id) REFERENCES calendar_events(tenant,id),
 FOREIGN KEY(tenant,actor_id) REFERENCES users(tenant,id)
) STRICT;
CREATE VIEW academic_events AS SELECT e.*,coalesce(c.revision,0) revision,coalesce(c.hidden,0) hidden
 FROM calendar_events e LEFT JOIN calendar_changes c ON (e.tenant,e.id)=(c.tenant,c.event_id)
 AND c.revision=(SELECT max(x.revision) FROM calendar_changes x WHERE x.tenant=e.tenant AND x.event_id=e.id);
CREATE TABLE scheduled_changes (
 tenant TEXT NOT NULL,session_id TEXT NOT NULL,revision INTEGER NOT NULL,actor_id TEXT NOT NULL,
 previous TEXT NOT NULL,updated_at TEXT NOT NULL,PRIMARY KEY(tenant,session_id,revision),
 FOREIGN KEY(tenant,session_id) REFERENCES class_sessions(tenant,id),FOREIGN KEY(tenant,actor_id) REFERENCES users(tenant,id)
) STRICT;
CREATE TABLE learning_edits (
 tenant TEXT NOT NULL,item_id TEXT NOT NULL,revision INTEGER NOT NULL,actor_id TEXT NOT NULL,
 previous TEXT NOT NULL,edited_at TEXT NOT NULL,PRIMARY KEY(tenant,item_id,revision),
 FOREIGN KEY(tenant,item_id) REFERENCES learning_items(tenant,id),FOREIGN KEY(tenant,actor_id) REFERENCES users(tenant,id)
) STRICT;
CREATE TABLE doubt_messages (
 tenant TEXT NOT NULL,id TEXT NOT NULL,question_id TEXT NOT NULL,actor_id TEXT NOT NULL,body TEXT NOT NULL,
 format TEXT,attachment BLOB,reported_at TEXT,reviewed_at TEXT,created_at TEXT NOT NULL,
 PRIMARY KEY(tenant,id),FOREIGN KEY(tenant,question_id) REFERENCES student_questions(tenant,id),
 FOREIGN KEY(tenant,actor_id) REFERENCES users(tenant,id)
) STRICT;
CREATE INDEX doubt_thread ON doubt_messages(tenant,question_id,created_at);
