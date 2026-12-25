-- Turns the live thank-yous database (Dec 2026) into the letters one. Only adds things; run it once, then
-- run schema.sql, which creates the new tables and indexes.
ALTER TABLE thanks ADD COLUMN name TEXT;
ALTER TABLE thanks ADD COLUMN opened_at TEXT;
ALTER TABLE thanks ADD COLUMN client_id TEXT;
