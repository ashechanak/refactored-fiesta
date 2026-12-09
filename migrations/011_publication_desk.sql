CREATE TABLE website_revisions (
 id INTEGER PRIMARY KEY, tenant TEXT NOT NULL REFERENCES institutes(id), slug TEXT NOT NULL,
 revision INTEGER NOT NULL, kind TEXT NOT NULL, title TEXT NOT NULL, summary TEXT NOT NULL, body TEXT NOT NULL,
 position INTEGER NOT NULL, visible INTEGER NOT NULL CHECK(visible IN (0,1)), publish_at TEXT, created_at TEXT NOT NULL,
 actor_id TEXT NOT NULL, UNIQUE(tenant,slug,revision), FOREIGN KEY(tenant,actor_id) REFERENCES users(tenant,id)
) STRICT;
CREATE INDEX website_publication ON website_revisions(tenant,slug,publish_at,revision);
CREATE TABLE website_enquiries (
 tenant TEXT NOT NULL REFERENCES institutes(id), id TEXT NOT NULL, name TEXT NOT NULL, email TEXT NOT NULL,
 purpose TEXT NOT NULL, message TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'New', created_at TEXT NOT NULL,
 PRIMARY KEY(tenant,id)
) STRICT;
