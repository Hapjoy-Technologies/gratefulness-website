-- One row per tap on "Thank <name>" (kind = 'thanks') and one per note sent after it (kind = 'note').
-- No IP address or account is stored. Preeti reads notes before anything is passed on (status).
CREATE TABLE IF NOT EXISTS thanks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('thanks', 'note')),
  note TEXT,
  country TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'passed_on', 'held'))
);
CREATE INDEX IF NOT EXISTS thanks_slug_created ON thanks (slug, created_at);
