PRAGMA foreign_keys = ON;

CREATE TABLE users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'investor')),
  investor_id TEXT UNIQUE,
  password_hash TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('invited', 'active', 'disabled')),
  disabled INTEGER NOT NULL DEFAULT 0 CHECK (disabled IN (0, 1)),
  created_at INTEGER NOT NULL
);

CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE INDEX sessions_user_id_idx ON sessions(user_id);
CREATE INDEX sessions_expires_at_idx ON sessions(expires_at);

CREATE TABLE login_attempts (
  key_hash TEXT PRIMARY KEY,
  attempts INTEGER NOT NULL,
  window_started_at INTEGER NOT NULL,
  locked_until INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE token_links (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purpose TEXT NOT NULL CHECK (purpose IN ('invite', 'password_reset')),
  expires_at INTEGER NOT NULL,
  used_at TEXT,
  created_by TEXT REFERENCES users(id),
  created_at INTEGER NOT NULL
);

CREATE TABLE admin_bootstrap_guard (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  bootstrapped_at TEXT NOT NULL
);

CREATE INDEX token_links_expires_at_idx ON token_links(expires_at);

CREATE TABLE investors (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  wallet_address TEXT NOT NULL DEFAULT '',
  preferred_network TEXT NOT NULL DEFAULT 'Ethereum (ERC-20)',
  registration_date TEXT NOT NULL,
  account_status TEXT NOT NULL DEFAULT 'Pending KYC' CHECK (account_status IN ('Verified', 'Pending KYC', 'Suspended')),
  country TEXT NOT NULL DEFAULT '',
  investor_type TEXT NOT NULL DEFAULT 'Individual' CHECK (investor_type IN ('Individual', 'Institutional', 'Syndicate')),
  notifications_json TEXT NOT NULL DEFAULT '{"paymentUpdates":true,"stageAlerts":true,"mainnetLaunch":true,"securityAlerts":true}'
);

CREATE TABLE sale_stages (
  id TEXT PRIMARY KEY CHECK (id IN ('angel', 'private', 'public')),
  name TEXT NOT NULL,
  short_name TEXT NOT NULL,
  token_price TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('Upcoming', 'Active', 'Paused', 'Closed')),
  enabled INTEGER NOT NULL DEFAULT 0 CHECK (enabled IN (0, 1)),
  min_investment_usdt TEXT NOT NULL,
  max_investment_usdt TEXT NOT NULL,
  token_allocation_cap TEXT NOT NULL,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT ''
);

INSERT INTO sale_stages (id,name,short_name,token_price,status,enabled,min_investment_usdt,
  max_investment_usdt,token_allocation_cap,start_date,end_date,description) VALUES
  ('angel','Batch 1 — Angel Round','Batch 1','0.06','Upcoming',0,'100','250000','200000000','','','Batch 1 allocation at $0.06 USD per SPX (200M cap).'),
  ('private','Batch 2 — Private Sale','Batch 2','0.24','Upcoming',0,'100','500000','250000000','','','Batch 2 allocation at $0.24 USD per SPX (250M cap).'),
  ('public','Batch 3 — Public ICO','Batch 3','0.528','Upcoming',0,'100','100000','300000000','','','Batch 3 allocation at $0.528 USD per SPX (300M cap).');

CREATE TABLE investments (
  id TEXT PRIMARY KEY,
  investor_id TEXT NOT NULL REFERENCES investors(id),
  sale_stage_id TEXT NOT NULL REFERENCES sale_stages(id),
  chain TEXT NOT NULL,
  asset TEXT NOT NULL,
  tx_hash TEXT NOT NULL COLLATE NOCASE,
  amount_usdt TEXT NOT NULL,
  amount_usdt_micros INTEGER NOT NULL,
  token_price_snapshot TEXT NOT NULL,
  allocation_spx TEXT NOT NULL,
  allocation_units INTEGER NOT NULL,
  payment_status TEXT NOT NULL DEFAULT 'Pending' CHECK (payment_status IN ('Pending', 'Verified', 'Rejected')),
  treasury_wallet TEXT NOT NULL,
  sender_wallet TEXT NOT NULL DEFAULT '',
  submitted_at TEXT NOT NULL,
  reviewed_at TEXT,
  reviewed_by TEXT REFERENCES users(id),
  admin_notes TEXT,
  rejection_reason TEXT,
  UNIQUE (chain, tx_hash)
);

CREATE INDEX investments_investor_id_idx ON investments(investor_id);
CREATE INDEX investments_status_idx ON investments(payment_status);

CREATE TABLE portal_config (
  key TEXT PRIMARY KEY,
  value_json TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  updated_by TEXT REFERENCES users(id)
);

INSERT INTO portal_config (key, value_json, updated_at) VALUES
  ('real_payments_enabled', 'false', CURRENT_TIMESTAMP),
  ('treasury', '{"networks":{},"supportEmail":"","platformName":"SPX ICO Portal","autoConfirmNotice":"All payments are manually reviewed. The portal never holds keys or distributes tokens."}', CURRENT_TIMESTAMP),
  ('security', '{"claimsEnabled":false,"distributionEnabled":false}', CURRENT_TIMESTAMP);

CREATE TABLE audit_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  timestamp TEXT NOT NULL,
  actor_user_id TEXT REFERENCES users(id),
  actor_email TEXT NOT NULL,
  action TEXT NOT NULL,
  target_id TEXT NOT NULL,
  details TEXT NOT NULL
);

CREATE TRIGGER audit_events_no_update
BEFORE UPDATE ON audit_events
BEGIN
  SELECT RAISE(ABORT, 'audit events are append-only');
END;

CREATE TRIGGER audit_events_no_delete
BEFORE DELETE ON audit_events
BEGIN
  SELECT RAISE(ABORT, 'audit events are append-only');
END;

CREATE TABLE support_tickets (
  id TEXT PRIMARY KEY,
  investor_id TEXT NOT NULL REFERENCES investors(id),
  category TEXT NOT NULL,
  subject TEXT NOT NULL,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Open' CHECK (status IN ('Open', 'In Progress', 'Closed')),
  created_at TEXT NOT NULL
);

CREATE TABLE notifications (
  id TEXT PRIMARY KEY,
  investor_id TEXT REFERENCES investors(id),
  recipient_role TEXT NOT NULL CHECK (recipient_role IN ('admin', 'investor')),
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  category TEXT NOT NULL,
  created_at TEXT NOT NULL,
  read_at TEXT
);
