-- One row per "Send thank you" on a story page. The reader's email is required so Preeti can write back
-- and ask what helped; the note is optional. No IP address is stored. status tracks whether Preeti has
-- passed it on to the storyteller.
CREATE TABLE IF NOT EXISTS thanks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL,
  email TEXT NOT NULL,
  name TEXT, -- first name, optional, shared with the storyteller. Added 31 Dec 2026: ALTER TABLE thanks ADD COLUMN name TEXT
  note TEXT,
  country TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'passed_on', 'held'))
);
CREATE INDEX IF NOT EXISTS thanks_slug_created ON thanks (slug, created_at);

-- One row per tap on "Thank <name>" (the tap that opens the form), sent or not. Compare with thanks
-- to see how many people who tap go on to send. No email or IP address.
CREATE TABLE IF NOT EXISTS taps (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL,
  country TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);
CREATE INDEX IF NOT EXISTS taps_slug_created ON taps (slug, created_at);
