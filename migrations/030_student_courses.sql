-- Supply the upcoming intake without renaming any existing session or moving a student.
INSERT INTO catalogue (tenant,id,kind,name)
SELECT i.id,lower(hex(randomblob(16))),'session','2027–2028' FROM institutes i
WHERE NOT EXISTS (
  SELECT 1 FROM catalogue c WHERE c.tenant=i.id AND c.kind='session'
    AND replace(replace(replace(replace(c.name,' ',''),'–','-'),'—','-'),'/','-') IN ('2027-28','2027-2028')
);

-- Reference the published edition rather than copying its text into each profile.
-- Changes to enrolments, board, publication or withdrawal apply at the next read.
CREATE VIEW student_syllabuses AS
SELECT DISTINCT s.tenant,s.id AS student_id,b.id AS batch_id,b.class_id,b.subject_id,b.session_id,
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
