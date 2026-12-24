-- One row per letter a reader posts to a storyteller. The reader's email is required, so we can tell them
-- about a reply. name is the first name they signed with (empty on thank-yous sent before letters).
-- No IP address is stored. status: new = our team hasn't read it yet, passed_on = in the storyteller's mailbox,
-- held = not delivered.
CREATE TABLE IF NOT EXISTS thanks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL,
  email TEXT NOT NULL,
  note TEXT,
  country TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'passed_on', 'held')),
  name TEXT,
  opened_at TEXT,
  client_id TEXT
);
CREATE INDEX IF NOT EXISTS thanks_slug_created ON thanks (slug, created_at);
CREATE INDEX IF NOT EXISTS thanks_email ON thanks (email);
-- client_id is made by the page for each letter, so a retry never posts it twice.
CREATE UNIQUE INDEX IF NOT EXISTS thanks_client ON thanks (client_id);

-- A storyteller's reply to one letter. The reader sees it in their mailbox once it is passed_on.
CREATE TABLE IF NOT EXISTS replies (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  thanks_id INTEGER NOT NULL,
  name TEXT,
  note TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'passed_on', 'held')),
  opened_at TEXT,
  client_id TEXT
);
CREATE INDEX IF NOT EXISTS replies_thanks ON replies (thanks_id);
CREATE UNIQUE INDEX IF NOT EXISTS replies_client ON replies (client_id);

-- One mailbox per storyteller (slug) or per reader (email). The token is the private link, so keep it secret.
CREATE TABLE IF NOT EXISTS mailboxes (
  token TEXT PRIMARY KEY,
  slug TEXT UNIQUE,
  email TEXT UNIQUE,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  CHECK ((slug IS NULL) <> (email IS NULL))
);

-- One row per tap on "Thank <name>" (the tap that opens the letter), sent or not. Compare with thanks
-- to see how many people who tap go on to send. No email or IP address.
CREATE TABLE IF NOT EXISTS taps (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL,
  country TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);
CREATE INDEX IF NOT EXISTS taps_slug_created ON taps (slug, created_at);
