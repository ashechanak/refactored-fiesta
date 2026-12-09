CREATE TABLE public_feedback(
 tenant TEXT NOT NULL REFERENCES institutes(id),id TEXT NOT NULL,source TEXT NOT NULL,feedback TEXT NOT NULL,display_name TEXT NOT NULL DEFAULT '',
 consent INTEGER NOT NULL CHECK(consent IN (0,1)),status TEXT NOT NULL DEFAULT 'Received',created_at TEXT NOT NULL,
 PRIMARY KEY(tenant,id)
) STRICT;
