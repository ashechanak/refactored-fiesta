CREATE TABLE learning_goals (
  tenant TEXT NOT NULL, student_id TEXT NOT NULL, id TEXT NOT NULL, title TEXT NOT NULL,
  target_day TEXT NOT NULL, created_on TEXT NOT NULL, completed_on TEXT,
  PRIMARY KEY(tenant,student_id,id),
  FOREIGN KEY(tenant,student_id) REFERENCES students(tenant,id)
) STRICT;
