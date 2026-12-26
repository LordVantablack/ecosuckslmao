-- Handouts, notes and past papers. The files themselves are in R2, named by id.
CREATE TABLE resources (
  id TEXT PRIMARY KEY,
  seq INTEGER UNIQUE,             -- set once it has been public, and goes up on every change after, as in posts
  version INTEGER NOT NULL DEFAULT 1,
  state TEXT NOT NULL CHECK (state IN ('sending', 'waiting', 'live', 'rejected', 'removed')),
  body TEXT NOT NULL,             -- course, kind, year and name, as JSON
  same TEXT NOT NULL,             -- a hash of the file as it was chosen, or 'link:' and the tidied address
  sha TEXT,                       -- a hash of the file as it was sent, which differs if it was shrunk first
  terms TEXT NOT NULL DEFAULT '', -- words from inside a PDF, for search
  url TEXT,
  size INTEGER NOT NULL DEFAULT 0, -- bytes held in R2. 0 for links, and once a file has been deleted
  pages INTEGER,
  created_by TEXT NOT NULL REFERENCES users(id),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  reason TEXT NOT NULL DEFAULT ''
);
CREATE UNIQUE INDEX resources_same ON resources(same) WHERE state IN ('sending', 'waiting', 'live');
CREATE INDEX resources_sha ON resources(sha) WHERE sha IS NOT NULL;
-- 16 numbers per PDF that has text. Two that share most of them say the same thing.
CREATE TABLE resource_sketch (
  part INTEGER NOT NULL,
  resource TEXT NOT NULL REFERENCES resources(id) ON DELETE CASCADE,
  PRIMARY KEY (part, resource)
) WITHOUT ROWID;
CREATE INDEX resources_state ON resources(state, updated_at);
CREATE INDEX resources_by ON resources(created_by, created_at);
CREATE TABLE resource_flags (
  resource TEXT NOT NULL REFERENCES resources(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id),
  reason TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (resource, user_id)
);
-- Who changed what. Triggers stop anyone, even the server, from editing it.
CREATE TABLE log (
  id INTEGER PRIMARY KEY,
  at INTEGER NOT NULL,
  who TEXT NOT NULL,              -- email
  name TEXT NOT NULL,
  action TEXT NOT NULL,           -- 'resource.approve'
  target TEXT NOT NULL,
  detail TEXT NOT NULL
);
CREATE TRIGGER log_no_edit BEFORE UPDATE ON log BEGIN SELECT RAISE(ABORT, 'the log is permanent'); END;
CREATE TRIGGER log_no_delete BEFORE DELETE ON log BEGIN SELECT RAISE(ABORT, 'the log is permanent'); END;
