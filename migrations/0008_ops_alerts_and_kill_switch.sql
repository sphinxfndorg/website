-- Migration 0008: Operational monitoring, durable alert retry outbox,
-- redacted error events, and persistent payment kill switch.

-- 1) Durable outbox for outbound security & operational alerts (Resend email / signed webhook)
--    with bounded exponential backoff retries and redacted failure logging.
CREATE TABLE IF NOT EXISTS alert_outbox (
  id TEXT PRIMARY KEY NOT NULL,
  event_type TEXT NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('info', 'warning', 'high', 'critical')),
  subject TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  recipient_target TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'failed')),
  attempts INTEGER NOT NULL DEFAULT 0,
  max_attempts INTEGER NOT NULL DEFAULT 5,
  next_attempt_at_ms INTEGER NOT NULL,
  last_error TEXT,
  created_at_ms INTEGER NOT NULL,
  sent_at_ms INTEGER,
  updated_at_ms INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS alert_outbox_due_idx
  ON alert_outbox(status, next_attempt_at_ms);
CREATE INDEX IF NOT EXISTS alert_outbox_type_idx
  ON alert_outbox(event_type, created_at_ms);

-- 2) Structured, secret-redacted error monitoring events.
CREATE TABLE IF NOT EXISTS ops_error_events (
  id TEXT PRIMARY KEY NOT NULL,
  route TEXT NOT NULL,
  method TEXT NOT NULL,
  status_code INTEGER NOT NULL,
  error_code TEXT NOT NULL,
  message_redacted TEXT NOT NULL,
  request_id TEXT,
  created_at_ms INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS ops_error_events_time_idx
  ON ops_error_events(created_at_ms);

-- 3) Persistent payment kill switch (checked BEFORE PAYMENTS_ENABLED on every quote/order/payment route).
INSERT OR IGNORE INTO portal_config (key, value_json, updated_at, updated_by)
VALUES (
  'payment_kill_switch',
  '{"engaged":false,"reason":"","updatedAt":null,"updatedBy":null}',
  '1970-01-01T00:00:00.000Z',
  NULL
);
