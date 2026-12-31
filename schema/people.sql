-- Additive only. Run on the preview D1 database first. No visitor identifiers in counters.
CREATE TABLE IF NOT EXISTS dbp_daily (
  day TEXT NOT NULL, kind TEXT NOT NULL, label TEXT NOT NULL DEFAULT '',
  n INTEGER NOT NULL DEFAULT 1, PRIMARY KEY(day,kind,label)
);
CREATE TABLE IF NOT EXISTS dbp_members (
  id INTEGER PRIMARY KEY, email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name TEXT NOT NULL, interests TEXT NOT NULL, source TEXT NOT NULL, consent TEXT NOT NULL,
  requested INTEGER NOT NULL, confirmed INTEGER, removed INTEGER,
  confirmation TEXT UNIQUE, unsubscribe TEXT UNIQUE,
  CHECK(removed IS NULL OR confirmed IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS dbp_expiry ON dbp_members(confirmed,requested);
-- Gift records are optional, entered by the owner after payment elsewhere.
-- Use a stable donor reference and a unique receipt reference, never card details.
CREATE TABLE IF NOT EXISTS dbp_gifts (
  receipt TEXT PRIMARY KEY NOT NULL, donor TEXT NOT NULL, day TEXT NOT NULL,
  cents INTEGER NOT NULL CHECK(cents>0), monthly INTEGER NOT NULL CHECK(monthly IN (0,1)),
  project TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS dbp_gift_dates ON dbp_gifts(donor,day);
CREATE TABLE IF NOT EXISTS dbp_limits (bucket INTEGER PRIMARY KEY, n INTEGER NOT NULL);
