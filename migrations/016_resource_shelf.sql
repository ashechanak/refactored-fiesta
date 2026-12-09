CREATE TABLE learner_resources (
 tenant TEXT NOT NULL, student_id TEXT NOT NULL, item_id TEXT NOT NULL, last_seen TEXT, saved INTEGER NOT NULL DEFAULT 0 CHECK(saved IN (0,1)),
 PRIMARY KEY(tenant,student_id,item_id), FOREIGN KEY(tenant,student_id) REFERENCES students(tenant,id),
 FOREIGN KEY(tenant,item_id) REFERENCES learning_items(tenant,id)
) STRICT;
