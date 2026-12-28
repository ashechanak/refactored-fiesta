CREATE TABLE classroom_notes(
 tenant TEXT NOT NULL,id TEXT NOT NULL,batch_id TEXT NOT NULL,student_id TEXT,author_id TEXT NOT NULL,kind TEXT NOT NULL,
 content TEXT NOT NULL,created_at TEXT NOT NULL,PRIMARY KEY(tenant,id),FOREIGN KEY(tenant,batch_id) REFERENCES batches(tenant,id),
 FOREIGN KEY(tenant,student_id) REFERENCES students(tenant,id),FOREIGN KEY(tenant,author_id) REFERENCES users(tenant,id)
) STRICT;
CREATE INDEX classroom_recipient ON classroom_notes(tenant,batch_id,student_id,created_at);
