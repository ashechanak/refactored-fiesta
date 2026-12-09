CREATE TABLE ai_usage (
  tenant TEXT NOT NULL, id TEXT NOT NULL, actor_id TEXT NOT NULL, day TEXT NOT NULL,
  model TEXT NOT NULL, state TEXT NOT NULL CHECK(state IN ('started','complete','failed')),
  prompt_tokens INTEGER, completion_tokens INTEGER,
  PRIMARY KEY(tenant,id), FOREIGN KEY(tenant,actor_id) REFERENCES users(tenant,id)
) STRICT;
CREATE INDEX ai_daily_usage ON ai_usage(tenant,day);
