-- Who may do what, by email, so someone can be added before they first sign in. Replaces grants.
DROP TABLE grants;
CREATE TABLE roles (
  email TEXT NOT NULL,
  role TEXT NOT NULL,             -- see ROLES in src/core/roles.ts
  value TEXT NOT NULL,            -- a branch such as 'CS', or for a course helper 'MATHF211'
  added_by TEXT NOT NULL,
  added_at INTEGER NOT NULL,
  PRIMARY KEY (email, role, value)
);
CREATE INDEX roles_value ON roles(value, role);
-- The change log. The database itself refuses to alter or erase it.
CREATE TABLE log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at INTEGER NOT NULL,
  email TEXT NOT NULL,            -- who did it
  name TEXT NOT NULL,
  action TEXT NOT NULL,           -- see ACTIONS in src/core/roles.ts
  branch TEXT NOT NULL,           -- '' when it isn't about one branch
  course TEXT NOT NULL,
  target TEXT NOT NULL,           -- what it was done to, in words
  detail TEXT NOT NULL
);
CREATE INDEX log_branch ON log(branch, id);
CREATE TRIGGER log_no_update BEFORE UPDATE ON log BEGIN SELECT RAISE(ABORT, 'the log is permanent'); END;
CREATE TRIGGER log_no_delete BEFORE DELETE ON log BEGIN SELECT RAISE(ABORT, 'the log is permanent'); END;
