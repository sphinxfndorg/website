CREATE TABLE IF NOT EXISTS blog_posts (
  slug TEXT PRIMARY KEY NOT NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  published_label TEXT NOT NULL,
  reading_time TEXT NOT NULL,
  author TEXT NOT NULL,
  author_uid TEXT NOT NULL,
  summary TEXT NOT NULL,
  content TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('draft','published')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS blog_posts_public_order ON blog_posts(status, updated_at DESC, slug ASC);
CREATE TABLE IF NOT EXISTS blog_admins (
  firebase_uid TEXT PRIMARY KEY NOT NULL,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  label TEXT NOT NULL,
  added_by_uid TEXT NOT NULL,
  created_at TEXT NOT NULL,
  revoked_at TEXT
);
CREATE TABLE IF NOT EXISTS blog_audit_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_uid TEXT NOT NULL,
  actor_email TEXT NOT NULL,
  action TEXT NOT NULL,
  target_id TEXT NOT NULL,
  details_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL
);
CREATE TRIGGER IF NOT EXISTS blog_audit_events_no_update BEFORE UPDATE ON blog_audit_events BEGIN SELECT RAISE(ABORT, 'append-only audit log'); END;
CREATE TRIGGER IF NOT EXISTS blog_audit_events_no_delete BEFORE DELETE ON blog_audit_events BEGIN SELECT RAISE(ABORT, 'append-only audit log'); END;
