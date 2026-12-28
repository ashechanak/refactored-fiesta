-- Each publication owns its subject. A legacy batch with no subject keeps its original text.
DROP VIEW student_syllabuses;
CREATE TABLE syllabuses_by_subject (
  tenant TEXT NOT NULL,
  id TEXT NOT NULL,
  batch_id TEXT NOT NULL,
  board_id TEXT NOT NULL,
  state_name TEXT NOT NULL DEFAULT '' COLLATE NOCASE CHECK(length(state_name) <= 100),
  content TEXT NOT NULL CHECK(length(trim(content)) > 0),
  subject_id TEXT,
  PRIMARY KEY(tenant,id),
  UNIQUE(tenant,batch_id,subject_id,board_id,state_name),
  FOREIGN KEY(tenant,subject_id) REFERENCES catalogue(tenant,id),
  FOREIGN KEY(tenant,batch_id) REFERENCES batches(tenant,id),
  FOREIGN KEY(tenant,board_id) REFERENCES catalogue(tenant,id)
) STRICT;

INSERT INTO syllabuses_by_subject (tenant,id,batch_id,board_id,state_name,content,subject_id)
SELECT p.tenant,p.id,p.batch_id,p.board_id,p.state_name,p.content,b.subject_id
FROM public_syllabuses p JOIN batches b ON (b.tenant,b.id)=(p.tenant,p.batch_id);

DROP TABLE public_syllabuses;
ALTER TABLE syllabuses_by_subject RENAME TO public_syllabuses;

CREATE VIEW student_syllabuses AS
SELECT DISTINCT s.tenant,s.id AS student_id,b.id AS batch_id,b.class_id,coalesce(p.subject_id,b.subject_id) AS subject_id,b.session_id,
       p.board_id,p.state_name,p.id AS publication_id
FROM students s
JOIN enrolments e ON (e.tenant,e.student_id)=(s.tenant,s.id)
JOIN batches b ON (b.tenant,b.id)=(e.tenant,e.batch_id)
JOIN public_syllabuses p ON (p.tenant,p.batch_id)=(b.tenant,b.id)
WHERE s.status='active' AND b.active=1 AND e.ends_on IS NULL
  AND (s.board_id IS NULL OR s.board_id=p.board_id)
  AND (b.board_id IS NULL OR b.board_id=p.board_id)
  AND (s.class_id IS NULL OR s.class_id=b.class_id)
  AND (s.session_id IS NULL OR b.session_id IS NULL OR s.session_id=b.session_id);
