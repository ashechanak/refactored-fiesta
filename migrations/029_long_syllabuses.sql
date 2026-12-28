CREATE TABLE public_syllabuses_long (
  tenant TEXT NOT NULL,
  id TEXT NOT NULL,
  batch_id TEXT NOT NULL,
  board_id TEXT NOT NULL,
  state_name TEXT NOT NULL DEFAULT '' COLLATE NOCASE CHECK(length(state_name) <= 100),
  content TEXT NOT NULL CHECK(length(trim(content)) > 0),
  PRIMARY KEY(tenant,id),
  UNIQUE(tenant,batch_id,board_id,state_name),
  FOREIGN KEY(tenant,batch_id) REFERENCES batches(tenant,id),
  FOREIGN KEY(tenant,board_id) REFERENCES catalogue(tenant,id)
) STRICT;

INSERT INTO public_syllabuses_long (tenant,id,batch_id,board_id,state_name,content)
SELECT tenant,id,batch_id,board_id,state_name,content FROM public_syllabuses;

DROP TABLE public_syllabuses;
ALTER TABLE public_syllabuses_long RENAME TO public_syllabuses;
