-- Older records stay unrecorded until an authorised correction.
ALTER TABLE admissions ADD COLUMN gender TEXT CHECK (gender IN ('Female','Male','Non-binary','Other'));
ALTER TABLE students ADD COLUMN gender TEXT CHECK (gender IN ('Female','Male','Non-binary','Other'));
