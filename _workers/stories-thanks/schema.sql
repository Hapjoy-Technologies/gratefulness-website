-- One row per "Send thank you" on a story page. The reader's email is required so Preeti can write back
-- and ask what helped; the note is optional. No IP address is stored. status tracks whether Preeti has
-- passed it on to the storyteller.
CREATE TABLE IF NOT EXISTS thanks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL,
  email TEXT NOT NULL,
  note TEXT,
  country TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'passed_on', 'held'))
);
CREATE INDEX IF NOT EXISTS thanks_slug_created ON thanks (slug, created_at);
