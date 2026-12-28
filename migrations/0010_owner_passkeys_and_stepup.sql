-- Owner passkey registration, mandatory login/step-up, and delayed recovery.
ALTER TABLE owner_auth_flows ADD COLUMN recovery_codes_confirmed_at INTEGER;
ALTER TABLE admin_mfa_challenges ADD COLUMN totp_verified_at INTEGER;

CREATE TABLE IF NOT EXISTS owner_passkey_challenges (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id),
  purpose TEXT NOT NULL CHECK(purpose IN ('login','stepup')),
  challenge TEXT NOT NULL UNIQUE,
  rp_id TEXT NOT NULL,
  origin TEXT NOT NULL,
  action_method TEXT,
  action_path TEXT,
  action_body_hash TEXT,
  expires_at_ms INTEGER NOT NULL,
  used_at_ms INTEGER,
  created_at_ms INTEGER NOT NULL,
  CHECK((purpose='stepup' AND action_method IS NOT NULL AND action_path IS NOT NULL AND action_body_hash IS NOT NULL) OR purpose='login')
);
CREATE INDEX IF NOT EXISTS owner_passkey_challenges_user_idx
  ON owner_passkey_challenges(user_id, purpose, expires_at_ms);

CREATE TABLE IF NOT EXISTS owner_action_grants (
  token_hash TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id),
  action_method TEXT NOT NULL,
  action_path TEXT NOT NULL,
  action_body_hash TEXT NOT NULL,
  expires_at_ms INTEGER NOT NULL,
  used_at_ms INTEGER,
  created_at_ms INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS owner_action_grants_user_idx
  ON owner_action_grants(user_id, expires_at_ms, used_at_ms);

CREATE TABLE IF NOT EXISTS owner_factor_recovery (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id),
  firebase_uid TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('held','completed','cancelled')),
  requested_at_ms INTEGER NOT NULL,
  unlock_after_ms INTEGER NOT NULL,
  completed_at_ms INTEGER,
  created_at_ms INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS owner_factor_recovery_user_idx
  ON owner_factor_recovery(user_id, status, unlock_after_ms);
