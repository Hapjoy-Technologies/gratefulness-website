-- Letters storytellers write back from their page. thank_id is the reader's letter it answers (table thanks in the stories-thanks database).
-- We read each one first. passed_at is set when it has been emailed to the reader; from then on it also shows on the reader's page.
CREATE TABLE IF NOT EXISTS replies (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  story TEXT NOT NULL,
  thank_id INTEGER NOT NULL,
  text TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  passed_at TEXT
);
CREATE INDEX IF NOT EXISTS replies_story ON replies (story);
CREATE INDEX IF NOT EXISTS replies_thank ON replies (thank_id);
