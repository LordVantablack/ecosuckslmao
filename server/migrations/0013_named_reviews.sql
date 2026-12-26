-- Set only when the writer chose to show their name. Anonymous reviews have no author, here or anywhere else.
ALTER TABLE reviews ADD COLUMN author TEXT REFERENCES users(id);
CREATE UNIQUE INDEX reviews_author ON reviews(author, course) WHERE author IS NOT NULL;
-- Passes that have been used with a name. The server has seen whose they are, so they can't write anonymously
-- again, even after the review is deleted. This doesn't say whose they are.
CREATE TABLE review_named (
  course TEXT NOT NULL,
  pass TEXT NOT NULL,
  PRIMARY KEY (course, pass)
) WITHOUT ROWID;
