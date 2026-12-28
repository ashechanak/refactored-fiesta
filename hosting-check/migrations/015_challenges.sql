CREATE TABLE academic_challenges (
 tenant TEXT NOT NULL, item_id TEXT NOT NULL, category TEXT NOT NULL, opens_at TEXT NOT NULL, closes_at TEXT NOT NULL,
 PRIMARY KEY(tenant,item_id), FOREIGN KEY(tenant,item_id) REFERENCES learning_items(tenant,id), CHECK(opens_at<closes_at)
) STRICT;
