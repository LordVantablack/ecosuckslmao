ALTER TABLE posts ADD COLUMN starts INTEGER;  -- when it begins, or midnight in India if the time isn't known
ALTER TABLE posts ADD COLUMN told TEXT;       -- what the last notification about it said
CREATE INDEX posts_starts ON posts(starts) WHERE deleted = 0;
-- One row per device that turned notifications on. Signing out removes it.
CREATE TABLE devices (
  id INTEGER PRIMARY KEY,
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  session TEXT NOT NULL REFERENCES sessions(hash) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  alerts TEXT NOT NULL,             -- minutes before, as JSON
  seen_at INTEGER NOT NULL
);
CREATE INDEX devices_session ON devices(session);
CREATE INDEX devices_user ON devices(user_id);
CREATE TABLE device_courses (
  course TEXT NOT NULL,
  device INTEGER NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
  PRIMARY KEY (course, device)
) WITHOUT ROWID;
CREATE INDEX device_courses_device ON device_courses(device);
-- Reminders already sent. A new date or time makes a new key, so a moved quiz reminds again.
CREATE TABLE reminded (key TEXT PRIMARY KEY, at INTEGER NOT NULL) WITHOUT ROWID;
