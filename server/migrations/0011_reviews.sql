-- Who has been given a pass to review which course. This only says they have the course in the app:
-- the phone fetches passes for all its courses, whether or not it ever reviews them.
-- `blinded` is random to anyone but that phone, and matches nothing in `reviews`.
CREATE TABLE review_passes (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  course TEXT NOT NULL,
  blinded TEXT NOT NULL,
  PRIMARY KEY (course, user_id)
) WITHOUT ROWID;
-- No author, no time and no order: ids are random, and WITHOUT ROWID keeps no trace of which came first.
CREATE TABLE reviews (
  id TEXT PRIMARY KEY,
  course TEXT NOT NULL,
  pass TEXT NOT NULL,             -- hash of the pass that wrote it: one review per pass
  version INTEGER NOT NULL,       -- goes up on every edit, so an approval can't cover text the approver didn't see
  body TEXT NOT NULL,
  state TEXT NOT NULL CHECK (state IN ('waiting', 'shown', 'turned-down')),
  why TEXT NOT NULL DEFAULT '',   -- the reason it was turned down
  UNIQUE (course, pass)
) WITHOUT ROWID;
CREATE INDEX reviews_state ON reviews(state, course);
CREATE TABLE review_reports (
  review_id TEXT NOT NULL REFERENCES reviews(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  version INTEGER NOT NULL,       -- an edit clears reports on the version before it
  reason TEXT NOT NULL,
  PRIMARY KEY (review_id, user_id)
) WITHOUT ROWID;
