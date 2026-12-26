-- Seating plans for an exam, from anyone signed in. The files are in R2 under seating/. They can hold names and
-- ID numbers, so tidySeating deletes them a day after the exam.
CREATE TABLE seating (
  id TEXT PRIMARY KEY,
  eval TEXT NOT NULL,             -- a timetable exam such as 'CSF213:Midsem:2027-03-04', or a post's id
  course TEXT NOT NULL,
  starts INTEGER NOT NULL,        -- used when there's no post that says otherwise
  name TEXT NOT NULL,
  type TEXT NOT NULL,
  sha TEXT NOT NULL,
  size INTEGER NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id),
  created_at INTEGER NOT NULL,
  UNIQUE (eval, sha)
);
CREATE INDEX seating_user ON seating(user_id);
CREATE TABLE seating_flags (
  seating TEXT NOT NULL REFERENCES seating(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id),
  reason TEXT NOT NULL,
  PRIMARY KEY (seating, user_id)
) WITHOUT ROWID;
