-- Keep a decision history without retaining replaced photos or proposed contact details.
CREATE TABLE profile_requests (
  tenant TEXT NOT NULL,
  id TEXT NOT NULL,
  student_id TEXT NOT NULL,
  requester TEXT NOT NULL,
  created_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','declined','withdrawn')),
  proposed TEXT NOT NULL,
  previous TEXT NOT NULL,
  portrait BLOB CHECK(length(portrait) BETWEEN 1 AND 300000),
  note TEXT NOT NULL DEFAULT '',
  decided_at TEXT,
  decided_by TEXT,
  PRIMARY KEY(tenant,id),
  FOREIGN KEY(tenant,student_id) REFERENCES students(tenant,id),
  FOREIGN KEY(tenant,requester) REFERENCES users(tenant,id),
  FOREIGN KEY(tenant,decided_by) REFERENCES users(tenant,id)
) STRICT;
CREATE UNIQUE INDEX one_open_profile_request ON profile_requests(tenant,student_id) WHERE status='pending';
CREATE INDEX profile_history ON profile_requests(tenant,student_id,created_at DESC);
