CREATE TABLE editorial_images(tenant TEXT NOT NULL REFERENCES institutes(id),id TEXT NOT NULL,content BLOB NOT NULL,PRIMARY KEY(tenant,id)) STRICT;
ALTER TABLE website_revisions ADD COLUMN extras TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(extras));
ALTER TABLE website_enquiries ADD COLUMN phone TEXT NOT NULL DEFAULT '';
