CREATE TABLE contributions (
 tenant TEXT NOT NULL, id TEXT NOT NULL, student_id TEXT NOT NULL, batch_id TEXT NOT NULL, title TEXT NOT NULL,
 content TEXT NOT NULL, created_at TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN ('Submitted','Returned','Reviewed','In editorial review')),
 feedback TEXT NOT NULL DEFAULT '', PRIMARY KEY(tenant,id), FOREIGN KEY(tenant,student_id) REFERENCES students(tenant,id),
 FOREIGN KEY(tenant,batch_id) REFERENCES batches(tenant,id)
) STRICT;
