-- Mail and office room for each professor, from their public page on BITS's site. Only shown to people signed in.
-- The list is never in the repo: scripts/professors.py writes it to private/, which git ignores.
CREATE TABLE professors (
  name TEXT PRIMARY KEY,          -- as the timetable spells it
  page TEXT NOT NULL,             -- the last part of their page's address
  mail TEXT NOT NULL,             -- the part before @goa.bits-pilani.ac.in
  room TEXT                       -- null when their page lists none
) WITHOUT ROWID;
