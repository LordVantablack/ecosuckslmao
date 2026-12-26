-- Days with no classes for everyone, such as midsems. Only the owner sets them. The change log keeps what they were.
CREATE TABLE breaks (
  id TEXT PRIMARY KEY,
  version INTEGER NOT NULL,
  name TEXT NOT NULL,             -- '' if it wasn't given one
  first TEXT NOT NULL,            -- such as '2027-04-05'
  last TEXT NOT NULL
);
