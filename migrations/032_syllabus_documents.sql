-- Older publications retain their reading text and receive a generated PDF on demand.
CREATE TABLE syllabus_documents (
  tenant TEXT NOT NULL,
  publication_id TEXT NOT NULL,
  filename TEXT NOT NULL CHECK(length(filename) BETWEEN 1 AND 240),
  format TEXT NOT NULL CHECK(format IN ('pdf','doc','docx')),
  content BLOB NOT NULL CHECK(length(content)>0),
  PRIMARY KEY(tenant,publication_id),
  FOREIGN KEY(tenant,publication_id) REFERENCES public_syllabuses(tenant,id) ON DELETE CASCADE
) STRICT;
