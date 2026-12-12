-- Every save is a full copy of the timeline, so any earlier version can be restored.
-- The newest row is the working copy; the newest 'published' row is what visitors see.
CREATE TABLE IF NOT EXISTS versions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL CHECK (kind IN ('draft', 'published')),
  doc TEXT NOT NULL,
  author TEXT NOT NULL,
  note TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);
CREATE INDEX IF NOT EXISTS versions_kind_id ON versions (kind, id);
