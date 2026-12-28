-- Additive Owner authentication fields. Existing users, TOTP ciphertexts,
-- counters, sessions, and recovery-code rows are retained unchanged.
ALTER TABLE admin_mfa_credentials ADD COLUMN passphrase_hash TEXT;
ALTER TABLE admin_mfa_credentials ADD COLUMN passphrase_salt TEXT;
ALTER TABLE admin_mfa_credentials ADD COLUMN passphrase_pepper_version TEXT;
ALTER TABLE admin_mfa_credentials ADD COLUMN passphrase_set_at INTEGER;
ALTER TABLE admin_mfa_challenges ADD COLUMN passphrase_verified_at INTEGER;
ALTER TABLE admin_mfa_recovery_codes ADD COLUMN active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1));
ALTER TABLE admin_mfa_recovery_codes ADD COLUMN flow_token_hash TEXT;

CREATE INDEX IF NOT EXISTS admin_mfa_recovery_active_v2_idx
  ON admin_mfa_recovery_codes(system, subject, active, used_at, revoked_at);

CREATE TABLE IF NOT EXISTS owner_auth_flows (
  token_hash TEXT PRIMARY KEY NOT NULL,
  subject TEXT NOT NULL,
  google_uid TEXT NOT NULL,
  email TEXT NOT NULL,
  step TEXT NOT NULL CHECK(step IN ('passphrase_issued','totp_pending','codes_pending','completed','locked')),
  passphrase_hash TEXT NOT NULL,
  passphrase_salt TEXT NOT NULL,
  passphrase_pepper_version TEXT NOT NULL,
  totp_secret_cipher TEXT,
  uses_existing_totp INTEGER NOT NULL DEFAULT 0 CHECK(uses_existing_totp IN (0,1)),
  totp_counter INTEGER NOT NULL DEFAULT -1,
  recovery_codes_cipher TEXT,
  attempts INTEGER NOT NULL DEFAULT 0,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS owner_auth_flows_subject_idx ON owner_auth_flows(subject, expires_at);
