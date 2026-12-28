-- NULL preserves the distinction between historical records and schools supplied on a new application.
ALTER TABLE admissions ADD COLUMN school_name TEXT CHECK (length(trim(school_name)) BETWEEN 1 AND 150);
ALTER TABLE students ADD COLUMN school_name TEXT CHECK (length(trim(school_name)) BETWEEN 1 AND 150);

CREATE VIEW standard_catalogue(id, kind, name, sort_order) AS VALUES
  ('vi','class','Class VI',6), ('vii','class','Class VII',7), ('viii','class','Class VIII',8),
  ('ix','class','Class IX',9), ('x','class','Class X',10), ('xi','class','Class XI',11), ('xii','class','Class XII',12),
  ('cbse','board','CBSE',1), ('icse','board','ICSE',2), ('isc','board','ISC',3),
  ('wb','board','West Bengal Board',4), ('nios','board','NIOS',5), ('other-state','board','Other state boards',6),
  ('science','subject','Science',1), ('physics','subject','Physics',2), ('chemistry','subject','Chemistry',3),
  ('biology','subject','Biology',4), ('math','subject','Mathematics',5), ('computer','subject','Computer',6),
  ('english','subject','English',7);

INSERT INTO catalogue(tenant,id,kind,name)
SELECT i.id, CASE WHEN EXISTS (SELECT 1 FROM catalogue c WHERE c.tenant=i.id AND c.id=d.id)
                  THEN lower(hex(randomblob(16))) ELSE d.id END, d.kind, d.name
FROM institutes i CROSS JOIN standard_catalogue d
WHERE NOT EXISTS (SELECT 1 FROM catalogue c WHERE c.tenant=i.id AND c.kind=d.kind AND c.name=d.name);
