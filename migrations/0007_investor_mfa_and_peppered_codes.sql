-- Migration 0007: Investor Google + 128-bit passphrase + TOTP + 80-bit recovery codes,
-- HMAC-SHA-256 pepper versioning, strict session auth_level gating, and safe revocation
-- of legacy unpeppered admin recovery codes (TOTP remains active so the owner is not locked out).

-- 1) Tag sessions with the verified authentication level and invalidate all legacy sessions.
ALTER TABLE sessions ADD COLUMN auth_level TEXT NOT NULL DEFAULT 'legacy';
ALTER TABLE sessions ADD COLUMN auth_method TEXT NOT NULL DEFAULT 'legacy';
DELETE FROM sessions WHERE auth_level != 'google_passphrase_mfa';

-- 2) Upgrade admin_mfa_recovery_codes to support peppered HMAC-SHA-256, per-code salt, and revocation.
-- Safely revoke all pre-existing unpeppered recovery codes without touching admin_mfa_credentials (TOTP).
ALTER TABLE admin_mfa_recovery_codes ADD COLUMN pepper_version TEXT;
ALTER TABLE admin_mfa_recovery_codes ADD COLUMN salt TEXT;
ALTER TABLE admin_mfa_recovery_codes ADD COLUMN revoked_at INTEGER;
UPDATE admin_mfa_recovery_codes
   SET revoked_at = unixepoch()
 WHERE pepper_version IS NULL AND used_at IS NULL AND revoked_at IS NULL;
CREATE INDEX IF NOT EXISTS admin_mfa_recovery_active_idx
  ON admin_mfa_recovery_codes(system, subject, used_at, revoked_at);

-- 3) Enrolled investor credentials (created ONLY after all 4 registration steps complete).
CREATE TABLE IF NOT EXISTS investor_auth_credentials (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  passphrase_hash TEXT NOT NULL,
  passphrase_salt TEXT NOT NULL,
  passphrase_pepper_version TEXT NOT NULL,
  totp_secret_cipher TEXT NOT NULL,
  last_totp_counter INTEGER NOT NULL DEFAULT -1,
  enrolled_at INTEGER NOT NULL,
  codes_confirmed_at INTEGER NOT NULL,
  failed_attempts INTEGER NOT NULL DEFAULT 0,
  lockout_level INTEGER NOT NULL DEFAULT 0,
  locked_until INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL
);

-- 4) Server-tracked multi-step registration and login flows (NO session cookie until completed).
CREATE TABLE IF NOT EXISTS investor_auth_flows (
  token_hash TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  investor_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('register', 'login')),
  step TEXT NOT NULL CHECK (step IN (
    'passphrase_issued',
    'totp_pending',
    'codes_pending',
    'passphrase_pending',
    'mfa_pending',
    'completed',
    'locked'
  )),
  passphrase_hash TEXT,
  passphrase_salt TEXT,
  passphrase_pepper_version TEXT,
  passphrase_downloaded_at INTEGER,
  passphrase_verified_at INTEGER,
  totp_secret_cipher TEXT,
  totp_last_counter INTEGER NOT NULL DEFAULT -1,
  codes_issued_at INTEGER,
  attempts INTEGER NOT NULL DEFAULT 0,
  expires_at INTEGER NOT NULL,
  consumed_at INTEGER,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS investor_auth_flows_user_idx ON investor_auth_flows(user_id, kind);
CREATE INDEX IF NOT EXISTS investor_auth_flows_expiry_idx ON investor_auth_flows(expires_at);

-- 5) Investor 80-bit single-use recovery codes (peppered HMAC-SHA-256 + per-code random salt).
-- Codes generated during registration stay active = 0 until Step 4 (download + confirm) succeeds.
CREATE TABLE IF NOT EXISTS investor_recovery_codes (
  code_hash TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  pepper_version TEXT NOT NULL,
  salt TEXT NOT NULL,
  flow_token_hash TEXT,
  active INTEGER NOT NULL DEFAULT 0 CHECK (active IN (0, 1)),
  used_at INTEGER,
  revoked_at INTEGER,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS investor_recovery_codes_user_idx
  ON investor_recovery_codes(user_id, active, used_at, revoked_at);
CREATE INDEX IF NOT EXISTS investor_recovery_codes_flow_idx
  ON investor_recovery_codes(flow_token_hash);
