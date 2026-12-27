-- Atomic watch-only HD address derivation counters (never reused, never reset)
CREATE TABLE IF NOT EXISTS ico_derivation_counters (
  family TEXT PRIMARY KEY CHECK (family IN ('btc_p2wpkh', 'zec_taddr', 'evm', 'tron')),
  next_index INTEGER NOT NULL DEFAULT 0 CHECK (next_index >= 0 AND next_index <= 2147483647),
  updated_at TEXT NOT NULL
);

INSERT OR IGNORE INTO ico_derivation_counters (family, next_index, updated_at) VALUES
  ('btc_p2wpkh', 0, '1970-01-01T00:00:00.000Z'),
  ('zec_taddr', 0, '1970-01-01T00:00:00.000Z'),
  ('evm', 0, '1970-01-01T00:00:00.000Z'),
  ('tron', 0, '1970-01-01T00:00:00.000Z');

-- Permanent ledger of every derived deposit address and index; prevents reuse even after expiration
CREATE TABLE IF NOT EXISTS ico_used_deposit_addresses (
  address TEXT PRIMARY KEY COLLATE NOCASE,
  family TEXT NOT NULL CHECK (family IN ('btc_p2wpkh', 'zec_taddr', 'evm', 'tron')),
  derivation_index INTEGER NOT NULL CHECK (derivation_index >= 0),
  order_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (family, derivation_index)
);

-- Per-order watch-only multi-asset checkout quotes & orders
CREATE TABLE IF NOT EXISTS ico_orders (
  id TEXT PRIMARY KEY,
  investor_id TEXT NOT NULL REFERENCES investors(id),
  user_id TEXT NOT NULL REFERENCES users(id),
  sale_stage_id TEXT NOT NULL REFERENCES sale_stages(id),
  asset TEXT NOT NULL CHECK (asset IN ('BTC', 'ZEC', 'ETH', 'USDT')),
  network TEXT NOT NULL,
  asset_decimals INTEGER NOT NULL CHECK (asset_decimals IN (6, 8, 18)),
  token_contract TEXT,
  deposit_address TEXT NOT NULL UNIQUE COLLATE NOCASE,
  derivation_family TEXT NOT NULL CHECK (derivation_family IN ('btc_p2wpkh', 'zec_taddr', 'evm', 'tron')),
  derivation_index INTEGER NOT NULL CHECK (derivation_index >= 0),
  derivation_path TEXT NOT NULL,
  chain_mode TEXT NOT NULL CHECK (chain_mode IN ('mainnet', 'testnet')),
  min_confirmations INTEGER NOT NULL CHECK (min_confirmations > 0),
  requires_dual_source INTEGER NOT NULL DEFAULT 0 CHECK (requires_dual_source IN (0, 1)),
  expected_amount_units TEXT NOT NULL,
  received_amount_units TEXT NOT NULL DEFAULT '0',
  refund_amount_units TEXT NOT NULL DEFAULT '0',
  rate_usd_micro TEXT NOT NULL,
  token_price_usd_micro TEXT NOT NULL,
  locked_usd_micro TEXT NOT NULL,
  reserved_spx_units TEXT NOT NULL,
  credited_spx_units TEXT NOT NULL DEFAULT '0',
  quote_created_at_ms INTEGER NOT NULL,
  quote_expires_at_ms INTEGER NOT NULL,
  price_fetched_at_ms INTEGER NOT NULL,
  tx_hash TEXT COLLATE NOCASE,
  block_height INTEGER,
  block_hash TEXT,
  confirmations INTEGER NOT NULL DEFAULT 0,
  source_count INTEGER NOT NULL DEFAULT 0,
  sources_agreed INTEGER NOT NULL DEFAULT 1,
  payment_status TEXT NOT NULL CHECK (payment_status IN (
    'Pending Payment',
    'Pending Verification',
    'Confirmed',
    'Refund Required',
    'Expired',
    'Reorg Hold',
    'Wrong Token',
    'Wrong Network',
    'Rejected'
  )),
  settlement_outcome TEXT,
  previously_confirmed INTEGER NOT NULL DEFAULT 0 CHECK (previously_confirmed IN (0, 1)),
  last_verified_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (derivation_family, derivation_index)
);

CREATE INDEX IF NOT EXISTS ico_orders_investor_idx ON ico_orders(investor_id, created_at DESC);
CREATE INDEX IF NOT EXISTS ico_orders_stage_status_idx ON ico_orders(sale_stage_id, payment_status);
CREATE INDEX IF NOT EXISTS ico_orders_network_status_idx ON ico_orders(network, payment_status);

-- Strict one-credit-per-transaction-output ledger (revoked outputs stay recorded to prevent replay)
CREATE TABLE IF NOT EXISTS ico_credited_outputs (
  network TEXT NOT NULL,
  tx_hash TEXT NOT NULL COLLATE NOCASE,
  output_ref TEXT NOT NULL,
  order_id TEXT NOT NULL REFERENCES ico_orders(id),
  amount_units TEXT NOT NULL,
  spx_units TEXT NOT NULL,
  block_height INTEGER,
  block_hash TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'revoked')),
  credited_at TEXT NOT NULL,
  revoked_at TEXT,
  revoke_reason TEXT,
  PRIMARY KEY (network, tx_hash, output_ref)
);

CREATE INDEX IF NOT EXISTS ico_credited_outputs_order_idx ON ico_credited_outputs(order_id);

-- Two-approval 24-hour treasury configuration timelock proposals
CREATE TABLE IF NOT EXISTS treasury_proposals (
  id TEXT PRIMARY KEY,
  proposed_by_user_id TEXT NOT NULL REFERENCES users(id),
  proposed_by_email TEXT NOT NULL,
  summary TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  approvals_json TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('Pending', 'Ready', 'Executed', 'Cancelled')),
  created_at_ms INTEGER NOT NULL,
  execute_after_ms INTEGER NOT NULL,
  executed_at_ms INTEGER,
  executed_by_email TEXT,
  cancelled_at_ms INTEGER,
  cancelled_by_email TEXT
);

CREATE INDEX IF NOT EXISTS treasury_proposals_status_idx ON treasury_proposals(status, created_at_ms DESC);

-- 48-hour lost-factor recovery holds requiring owner review before completion
CREATE TABLE IF NOT EXISTS recovery_holds (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  email TEXT NOT NULL,
  reason TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('Held', 'Approved', 'Completed', 'Cancelled')),
  requested_at_ms INTEGER NOT NULL,
  unlock_after_ms INTEGER NOT NULL,
  owner_approved_by_email TEXT,
  owner_approved_at_ms INTEGER,
  completed_at_ms INTEGER,
  cancelled_by_email TEXT,
  cancelled_at_ms INTEGER
);

CREATE INDEX IF NOT EXISTS recovery_holds_user_idx ON recovery_holds(user_id, status);

-- WebAuthn passkeys (owner hardware key / platform passkey verification via Web Crypto)
CREATE TABLE IF NOT EXISTS webauthn_credentials (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  credential_id TEXT NOT NULL UNIQUE,
  public_key_spki TEXT NOT NULL,
  algorithm TEXT NOT NULL CHECK (algorithm IN ('ES256', 'RS256')),
  sign_count INTEGER NOT NULL DEFAULT 0 CHECK (sign_count >= 0),
  label TEXT NOT NULL,
  transports_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL,
  last_used_at TEXT
);

CREATE INDEX IF NOT EXISTS webauthn_credentials_user_idx ON webauthn_credentials(user_id);

CREATE TABLE IF NOT EXISTS webauthn_challenges (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  purpose TEXT NOT NULL CHECK (purpose IN ('register', 'authenticate')),
  challenge TEXT NOT NULL UNIQUE,
  rp_id TEXT NOT NULL,
  origin TEXT NOT NULL,
  expires_at_ms INTEGER NOT NULL,
  used_at_ms INTEGER,
  created_at_ms INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS webauthn_challenges_user_idx ON webauthn_challenges(user_id, purpose);
