-- Only links that the owner explicitly publishes appear on the website.
ALTER TABLE institutes ADD COLUMN facebook_url TEXT NOT NULL DEFAULT '';
ALTER TABLE institutes ADD COLUMN instagram_url TEXT NOT NULL DEFAULT '';
ALTER TABLE institutes ADD COLUMN youtube_url TEXT NOT NULL DEFAULT '';
ALTER TABLE institutes ADD COLUMN whatsapp_url TEXT NOT NULL DEFAULT '';

-- An applicant may check their own application stage. This is not a portal login.
CREATE TABLE admission_identities (
  tenant TEXT NOT NULL,
  admission_id TEXT NOT NULL,
  provider TEXT NOT NULL CHECK (provider IN ('google','facebook')),
  subject_hash TEXT NOT NULL,
  PRIMARY KEY (tenant,admission_id),
  FOREIGN KEY (tenant,admission_id) REFERENCES admissions(tenant,id)
) STRICT;
CREATE INDEX admission_identity_lookup ON admission_identities(tenant,provider,subject_hash);
