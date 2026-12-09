CREATE TABLE website_layout (
 tenant TEXT PRIMARY KEY REFERENCES institutes(id), revision INTEGER NOT NULL, blocks TEXT NOT NULL CHECK(json_valid(blocks))
) STRICT;
