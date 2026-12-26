-- What a signed-in student's other devices load: courses, sections, own evals and profile.
-- There are no grades or marks here. src/core/account.ts lists every field, and anything else is refused.
CREATE TABLE items (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,             -- course, eval or me
  id TEXT NOT NULL,
  seq INTEGER NOT NULL,           -- goes up on every change, per person
  body TEXT NOT NULL,             -- JSON, or '' once removed
  PRIMARY KEY (user_id, kind, id)
) WITHOUT ROWID;
CREATE INDEX items_seq ON items(user_id, seq);
