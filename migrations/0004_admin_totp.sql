CREATE TABLE IF NOT EXISTS admin_mfa_setup_tokens (
  token_hash TEXT PRIMARY KEY NOT NULL,
  system TEXT NOT NULL CHECK(system IN ('ico','blog')),
  subject TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  used_at INTEGER,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS admin_mfa_setup_expiry_idx ON admin_mfa_setup_tokens(expires_at);

CREATE TABLE IF NOT EXISTS admin_mfa_enrollments (
  token_hash TEXT PRIMARY KEY NOT NULL,
  system TEXT NOT NULL CHECK(system IN ('ico','blog')),
  subject TEXT NOT NULL,
  email TEXT NOT NULL,
  role TEXT NOT NULL,
  secret_cipher TEXT NOT NULL,
  setup_token_hash TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS admin_mfa_challenges (
  token_hash TEXT PRIMARY KEY NOT NULL,
  system TEXT NOT NULL CHECK(system IN ('ico','blog')),
  subject TEXT NOT NULL,
  email TEXT NOT NULL,
  role TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  used_at INTEGER,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS admin_mfa_credentials (
  system TEXT NOT NULL CHECK(system IN ('ico','blog')),
  subject TEXT NOT NULL,
  secret_cipher TEXT NOT NULL,
  enabled_at INTEGER NOT NULL,
  last_counter INTEGER NOT NULL DEFAULT -1,
  PRIMARY KEY(system,subject)
);

CREATE TABLE IF NOT EXISTS admin_mfa_sessions (
  token_hash TEXT PRIMARY KEY NOT NULL,
  csrf_hash TEXT NOT NULL,
  system TEXT NOT NULL CHECK(system IN ('ico','blog')),
  subject TEXT NOT NULL,
  email TEXT NOT NULL,
  role TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS admin_mfa_sessions_expiry_idx ON admin_mfa_sessions(expires_at);

CREATE TABLE IF NOT EXISTS admin_mfa_recovery_codes (
  code_hash TEXT PRIMARY KEY NOT NULL,
  system TEXT NOT NULL CHECK(system IN ('ico','blog')),
  subject TEXT NOT NULL,
  used_at INTEGER,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS admin_mfa_rate_limits (
  key_hash TEXT PRIMARY KEY NOT NULL,
  attempts INTEGER NOT NULL,
  window_started_at INTEGER NOT NULL,
  locked_until INTEGER NOT NULL DEFAULT 0
);
