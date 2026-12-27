-- Cloudflare's free plan stops the database after 5 million rows read in a day, so the busiest questions are answered from small tables.

-- When each person's own evals and reminders go off, worked out as they're saved. Checked every five minutes.
CREATE TABLE own_alerts (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  id TEXT NOT NULL,               -- the eval in items
  at INTEGER NOT NULL,
  text TEXT NOT NULL,             -- 'Tomorrow'
  PRIMARY KEY (user_id, id, at)
) WITHOUT ROWID;
CREATE INDEX own_alerts_at ON own_alerts(at);
DROP INDEX items_due;

-- Approved reviews by course. The triggers keep it right however a review changes. It holds nothing the app doesn't already show.
CREATE TABLE ratings (course TEXT PRIMARY KEY, n INTEGER NOT NULL, stars INTEGER NOT NULL) WITHOUT ROWID;
INSERT INTO ratings SELECT course, COUNT(*), SUM(json_extract(body, '$.stars')) FROM reviews WHERE state = 'shown' GROUP BY course;
CREATE TRIGGER ratings_add AFTER INSERT ON reviews WHEN NEW.state = 'shown' BEGIN INSERT INTO ratings VALUES (NEW.course, 1, json_extract(NEW.body, '$.stars')) ON CONFLICT DO UPDATE SET n = n + 1, stars = stars + excluded.stars; END;
CREATE TRIGGER ratings_change_out AFTER UPDATE ON reviews WHEN OLD.state = 'shown' BEGIN UPDATE ratings SET n = n - 1, stars = stars - json_extract(OLD.body, '$.stars') WHERE course = OLD.course; END;
CREATE TRIGGER ratings_change_in AFTER UPDATE ON reviews WHEN NEW.state = 'shown' BEGIN INSERT INTO ratings VALUES (NEW.course, 1, json_extract(NEW.body, '$.stars')) ON CONFLICT DO UPDATE SET n = n + 1, stars = stars + excluded.stars; END;
CREATE TRIGGER ratings_remove AFTER DELETE ON reviews WHEN OLD.state = 'shown' BEGIN UPDATE ratings SET n = n - 1, stars = stars - json_extract(OLD.body, '$.stars') WHERE course = OLD.course; END;
