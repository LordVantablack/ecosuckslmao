CREATE TABLE users (
  id TEXT PRIMARY KEY,            -- Google's permanent id for the account
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
-- Only a hash of each session is kept, so a leaked database can't sign anyone in.
CREATE TABLE sessions (
  hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  renewed_at INTEGER NOT NULL
);
CREATE INDEX sessions_renewed ON sessions(renewed_at);
-- By email, so someone can be appointed before they first sign in.
CREATE TABLE grants (
  email TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('branch', 'course')),
  value TEXT NOT NULL,            -- 'CS' or 'MATHF211'
  granted_by TEXT NOT NULL,
  granted_at INTEGER NOT NULL,
  PRIMARY KEY (email, kind, value)
);
CREATE TABLE posts (
  id TEXT PRIMARY KEY,
  seq INTEGER NOT NULL UNIQUE,    -- goes up on every change, so phones fetch only what's new
  version INTEGER NOT NULL,
  course TEXT NOT NULL,           -- 'CSF213'
  body TEXT NOT NULL,             -- the eval, as JSON
  exam TEXT,                      -- set when this fills in a timetable exam
  created_by TEXT NOT NULL REFERENCES users(id),
  created_at INTEGER NOT NULL,
  updated_by TEXT NOT NULL REFERENCES users(id),
  updated_at INTEGER NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX posts_exam ON posts(exam) WHERE exam IS NOT NULL AND deleted = 0;
-- What each post said before every edit, in case one has to be put back.
CREATE TABLE post_history (
  post_id TEXT NOT NULL REFERENCES posts(id),
  version INTEGER NOT NULL,
  body TEXT NOT NULL,
  updated_by TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (post_id, version)
);
CREATE TABLE flags (
  post_id TEXT NOT NULL REFERENCES posts(id),
  user_id TEXT NOT NULL REFERENCES users(id),
  version INTEGER NOT NULL,       -- an edit clears flags on the version before it
  reason TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (post_id, user_id)
);
