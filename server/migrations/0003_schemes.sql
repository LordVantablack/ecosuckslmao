-- How a course is marked this semester, and its class averages. One per course, shared by everyone taking it.
CREATE TABLE schemes (
  course TEXT NOT NULL,
  term TEXT NOT NULL,             -- '2026-2'
  seq INTEGER NOT NULL UNIQUE,    -- goes up on every change, as in posts
  version INTEGER NOT NULL,
  body TEXT NOT NULL,
  updated_by TEXT NOT NULL REFERENCES users(id),
  updated_at INTEGER NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0,
  told TEXT NOT NULL DEFAULT '{}', -- averages already announced, by item
  PRIMARY KEY (course, term)
);
CREATE TABLE scheme_history (
  course TEXT NOT NULL,
  term TEXT NOT NULL,
  version INTEGER NOT NULL,
  body TEXT NOT NULL,
  updated_by TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (course, term, version)
);
