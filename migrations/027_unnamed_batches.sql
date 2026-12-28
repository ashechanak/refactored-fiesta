-- Allow an unspecified batch name without inventing a name.
CREATE TABLE batches_unnamed (
tenant TEXT NOT NULL REFERENCES institutes(id),
id TEXT NOT NULL, name TEXT COLLATE NOCASE,
class_id TEXT, subject_id TEXT, teacher_id TEXT,
branch_id TEXT, session_id TEXT, capacity INTEGER CHECK(capacity > 0),
fee_paise INTEGER CHECK(fee_paise >= 0), starts_on TEXT, ends_on TEXT,
active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)), board_id TEXT,
lifecycle TEXT NOT NULL DEFAULT 'active' CHECK(lifecycle IN ('draft','active','suspended','archived')),
CHECK(ends_on >= starts_on),
PRIMARY KEY (tenant,id), UNIQUE(tenant,session_id,branch_id,name),
FOREIGN KEY (tenant,board_id) REFERENCES catalogue(tenant,id),
FOREIGN KEY (tenant,class_id) REFERENCES catalogue(tenant,id),
FOREIGN KEY (tenant,subject_id) REFERENCES catalogue(tenant,id),
FOREIGN KEY (tenant,teacher_id) REFERENCES users(tenant,id),
FOREIGN KEY (tenant,branch_id) REFERENCES catalogue(tenant,id),
FOREIGN KEY (tenant,session_id) REFERENCES catalogue(tenant,id)
) STRICT;
INSERT INTO batches_unnamed SELECT tenant,id,name,class_id,subject_id,teacher_id,branch_id,session_id,capacity,fee_paise,starts_on,ends_on,active,board_id,lifecycle FROM batches;
DROP TABLE batches;
ALTER TABLE batches_unnamed RENAME TO batches;
