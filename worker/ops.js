/**
 * Operational readiness module for Cloudflare Workers + D1:
 * - Fail-closed required secret/binding validation
 * - Redacted audit logging and structured error monitoring
 * - D1-persisted payment kill switch (checked before PAYMENTS_ENABLED)
 * - Durable outbound alert delivery (Resend HTTPS email + optional signed webhook)
 *   with bounded exponential backoff retries and redacted failure logging
 *
 * Pure Web Crypto + Fetch API (zero Node.js built-ins).
 */

import { validateHttpsEndpoint } from './ico-checkout.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MFA_KEY_RE = /^[A-Za-z0-9_-]{43}$/;
const PEPPER_VERSION_RE = /^[A-Za-z0-9_-]{1,16}$/;
const MIN_PEPPER_LENGTH = 32;
const RESEND_API_URL = 'https://api.resend.com/emails';
const RETRY_DELAYS_MS = [60_000, 5 * 60_000, 15 * 60_000, 60 * 60_000];
const DEFAULT_MAX_ATTEMPTS = 5;
const ALERT_TIMEOUT_MS = 8_000;

let customAlertFetchForTests = null;
export function setAlertFetchForTests(fn) {
  customAlertFetchForTests = fn;
}

function getAlertFetch() {
  return customAlertFetchForTests || globalThis.fetch;
}

function bytesToHex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function sha256Base64(value) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(value)));
  let binary = '';
  for (const byte of new Uint8Array(digest)) binary += String.fromCharCode(byte);
  return btoa(binary);
}

// ---------------------------------------------------------------------------
// Secret & PII redaction
// ---------------------------------------------------------------------------

export function redactSensitiveText(input, maxLength = 800) {
  let text = typeof input === 'string'
    ? input
    : input instanceof Error
      ? (input.message || input.name || 'Error')
      : String(input ?? '');

  // Strip control characters and null bytes first.
  text = text.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, ' ');

  // Redact well-known secret/key/token patterns.
  text = text
    .replace(/\bBearer\s+[A-Za-z0-9._~+/-]+=*/gi, 'Bearer [REDACTED]')
    .replace(/\bAIza[0-9A-Za-z_-]{20,}\b/g, '[REDACTED_API_KEY]')
    .replace(/\bre_[0-9A-Za-z_]{16,}\b/g, '[REDACTED_RESEND_KEY]')
    .replace(/\bsk-[0-9A-Za-z_-]{16,}\b/g, '[REDACTED_SECRET_KEY]')
    .replace(/\b(?:xprv|yprv|zprv|tprv|uprv|vprv)[1-9A-HJ-NP-Za-km-z]{20,}\b/gi, '[REDACTED_EXTENDED_PRIVATE_KEY]')
    .replace(/\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g, '[REDACTED_JWT]')
    .replace(/\b([A-HJ-NP-Z2-9]{4}-){3}[A-HJ-NP-Z2-9]{4}\b/g, '[REDACTED_RECOVERY_CODE]')
    .replace(
      /((?:authorization|cookie|set-cookie|auth[_-]?pepper|mfa[_-]?encryption[_-]?key|resend[_-]?api[_-]?key|webhook[_-]?secret|api[_-]?key|private[_-]?key|passphrase|password|totp[_-]?secret|setup[_-]?token|recovery[_-]?code|secret|token)\s*["']?\s*[:=]\s*["']?)[^\s"',;}]+/gi,
      '$1[REDACTED]',
    );

  if (text.length > maxLength) text = `${text.slice(0, maxLength)}...`;
  return text;
}

export function sanitizeAuditDetails(details, maxLength = 1000) {
  if (details === null || details === undefined) return '';
  if (typeof details === 'string') return redactSensitiveText(details, maxLength);
  try {
    const seen = new WeakSet();
    const cleaned = JSON.stringify(details, (key, value) => {
      if (typeof value === 'object' && value !== null) {
        if (seen.has(value)) return '[Circular]';
        seen.add(value);
      }
      if (/^(authorization|cookie|set-cookie|password|passphrase|secret|pepper|totp|recoverycode|recovery_code|apikey|api_key|privatekey|private_key|setuptoken|setup_token|token|idtoken|id_token|xprv)$/i.test(String(key))) {
        return '[REDACTED]';
      }
      if (typeof value === 'string') return redactSensitiveText(value, 300);
      return value;
    });
    return redactSensitiveText(cleaned, maxLength);
  } catch {
    return '[Unserializable audit details]';
  }
}

// ---------------------------------------------------------------------------
// Fail-closed Worker configuration validation
// ---------------------------------------------------------------------------

export function validateWorkerConfig(env, { requireCrypto = true } = {}) {
  const missing = [];
  if (!env || typeof env !== 'object') {
    return { ok: false, missing: ['DB', 'FIREBASE_PROJECT_ID', 'FIREBASE_WEB_API_KEY', 'BOOTSTRAP_ADMIN_EMAIL', 'MFA_ENCRYPTION_KEY', 'AUTH_PEPPER', 'AUTH_PEPPER_VERSION'] };
  }
  if (!env.DB || typeof env.DB.prepare !== 'function') missing.push('DB');
  if (typeof env.FIREBASE_PROJECT_ID !== 'string' || !env.FIREBASE_PROJECT_ID.trim()) {
    missing.push('FIREBASE_PROJECT_ID');
  }
  if (typeof env.FIREBASE_WEB_API_KEY !== 'string' || !env.FIREBASE_WEB_API_KEY.trim()) {
    missing.push('FIREBASE_WEB_API_KEY');
  }
  const bootstrapEmail = typeof env.BOOTSTRAP_ADMIN_EMAIL === 'string' ? env.BOOTSTRAP_ADMIN_EMAIL.trim() : '';
  if (!bootstrapEmail || !EMAIL_RE.test(bootstrapEmail)) {
    missing.push('BOOTSTRAP_ADMIN_EMAIL');
  }
  if (requireCrypto) {
    const mfaKey = typeof env.MFA_ENCRYPTION_KEY === 'string' ? env.MFA_ENCRYPTION_KEY : '';
    if (!MFA_KEY_RE.test(mfaKey)) {
      missing.push('MFA_ENCRYPTION_KEY');
    }
    const pepper = typeof env.AUTH_PEPPER === 'string' ? env.AUTH_PEPPER : '';
    if (pepper.length < MIN_PEPPER_LENGTH) {
      missing.push('AUTH_PEPPER');
    }
    const version = typeof env.AUTH_PEPPER_VERSION === 'string' && env.AUTH_PEPPER_VERSION.trim()
      ? env.AUTH_PEPPER_VERSION.trim()
      : '1';
    if (!PEPPER_VERSION_RE.test(version)) {
      missing.push('AUTH_PEPPER_VERSION');
    }
  }
  return { ok: missing.length === 0, missing };
}

export function alertProviderConfigured(env) {
  const emailReady = Boolean(
    typeof env?.RESEND_API_KEY === 'string' && env.RESEND_API_KEY.trim() &&
    typeof env?.ALERT_FROM_EMAIL === 'string' && EMAIL_RE.test(env.ALERT_FROM_EMAIL.trim()) &&
    resolveAlertRecipients(env).length > 0,
  );
  let webhookReady = false;
  if (typeof env?.ALERT_WEBHOOK_URL === 'string' && env.ALERT_WEBHOOK_URL.trim()) {
    try {
      validateHttpsEndpoint(env.ALERT_WEBHOOK_URL, 'ALERT_WEBHOOK_URL');
      webhookReady = true;
    } catch {
      webhookReady = false;
    }
  }
  return { emailReady, webhookReady, anyReady: emailReady || webhookReady };
}

export function resolveAlertRecipients(env) {
  const raw = typeof env?.ALERT_ADMIN_EMAILS === 'string' && env.ALERT_ADMIN_EMAILS.trim()
    ? env.ALERT_ADMIN_EMAILS
    : typeof env?.BOOTSTRAP_ADMIN_EMAIL === 'string'
      ? env.BOOTSTRAP_ADMIN_EMAIL
      : '';
  const list = raw
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter((e) => EMAIL_RE.test(e));
  return [...new Set(list)];
}

// ---------------------------------------------------------------------------
// D1-persisted rate limiting helper
// ---------------------------------------------------------------------------

export async function checkOpsRateLimit(env, key, maximum, windowSeconds = 900) {
  if (!env?.DB) return false;
  const keyHash = await sha256Base64(`ops-rl:${key}`);
  const now = Math.floor(Date.now() / 1000);
  const previous = await env.DB.prepare(
    'SELECT attempts, window_started_at AS started, locked_until AS locked FROM login_attempts WHERE key_hash=?',
  ).bind(keyHash).first();
  if (previous?.locked > now) return false;
  const started = previous && now - previous.started < windowSeconds ? previous.started : now;
  const attempts = started === previous?.started ? previous.attempts + 1 : 1;
  await env.DB.prepare(
    `INSERT INTO login_attempts (key_hash, attempts, window_started_at, locked_until)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(key_hash) DO UPDATE SET
       attempts = excluded.attempts,
       window_started_at = excluded.window_started_at,
       locked_until = excluded.locked_until`,
  ).bind(keyHash, attempts, started, attempts >= maximum ? now + windowSeconds : 0).run();
  return attempts <= maximum;
}

// ---------------------------------------------------------------------------
// Structured redacted error monitoring
// ---------------------------------------------------------------------------

export async function recordErrorEvent(env, {
  route = 'unknown',
  method = 'GET',
  statusCode = 500,
  errorCode = 'INTERNAL_ERROR',
  error = '',
  requestId = null,
} = {}) {
  const safeRoute = String(route || 'unknown').slice(0, 160);
  const safeMethod = String(method || 'GET').slice(0, 16);
  const safeCode = String(errorCode || 'INTERNAL_ERROR').slice(0, 64);
  const safeMessage = redactSensitiveText(error, 600);
  const nowMs = Date.now();

  console.error(JSON.stringify({
    level: statusCode >= 500 ? 'error' : 'warn',
    type: 'portal_ops_error',
    requestId,
    route: safeRoute,
    method: safeMethod,
    statusCode,
    errorCode: safeCode,
    message: safeMessage,
    timestamp: new Date(nowMs).toISOString(),
  }));

  if (!env?.DB) return null;
  const id = `ERR-${crypto.randomUUID()}`;
  try {
    await env.DB.prepare(
      `INSERT INTO ops_error_events (id, route, method, status_code, error_code, message_redacted, request_id, created_at_ms)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).bind(id, safeRoute, safeMethod, statusCode, safeCode, safeMessage, requestId, nowMs).run();
    return id;
  } catch (dbErr) {
    console.error(JSON.stringify({
      level: 'error',
      type: 'ops_error_persist_failed',
      message: redactSensitiveText(dbErr, 300),
    }));
    return null;
  }
}

// ---------------------------------------------------------------------------
// Persistent Payment Kill Switch (checked BEFORE PAYMENTS_ENABLED)
// ---------------------------------------------------------------------------

const DEFAULT_KILL_SWITCH = {
  engaged: false,
  reason: '',
  updatedAt: null,
  updatedBy: null,
};

export async function getPaymentKillSwitch(env) {
  if (!env?.DB) {
    // Fail closed if DB is unavailable.
    return { engaged: true, reason: 'Portal database is unavailable.', updatedAt: null, updatedBy: 'system' };
  }
  try {
    const row = await env.DB.prepare(
      "SELECT value_json FROM portal_config WHERE key='payment_kill_switch'",
    ).first();
    if (!row?.value_json) return { ...DEFAULT_KILL_SWITCH };
    const parsed = JSON.parse(row.value_json);
    return {
      engaged: Boolean(parsed?.engaged),
      reason: typeof parsed?.reason === 'string' ? redactSensitiveText(parsed.reason, 400) : '',
      updatedAt: typeof parsed?.updatedAt === 'string' ? parsed.updatedAt : null,
      updatedBy: typeof parsed?.updatedBy === 'string' ? parsed.updatedBy : null,
    };
  } catch {
    // Fail closed if kill-switch config cannot be read/parsed.
    return { engaged: true, reason: 'Payment kill switch state could not be verified.', updatedAt: null, updatedBy: 'system' };
  }
}

export async function setPaymentKillSwitch(env, user, { engaged, reason = '' }) {
  const nowIso = new Date().toISOString();
  const safeReason = redactSensitiveText(String(reason || '').trim(), 400);
  const nextValue = {
    engaged: Boolean(engaged),
    reason: safeReason,
    updatedAt: nowIso,
    updatedBy: user?.email || 'system',
  };
  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO portal_config (key, value_json, updated_at, updated_by)
       VALUES ('payment_kill_switch', ?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET
         value_json = excluded.value_json,
         updated_at = excluded.updated_at,
         updated_by = excluded.updated_by`,
    ).bind(JSON.stringify(nextValue), nowIso, user?.id || null),
    env.DB.prepare(
      `INSERT INTO audit_events (timestamp, actor_user_id, actor_email, action, target_id, details)
       VALUES (?, ?, ?, ?, 'payment_kill_switch', ?)`,
    ).bind(
      nowIso,
      user?.id || null,
      user?.email || 'system',
      nextValue.engaged ? 'Engaged Payment Kill Switch' : 'Released Payment Kill Switch',
      sanitizeAuditDetails(nextValue.engaged
        ? `Emergency payment stop engaged. Reason: ${safeReason || 'No reason provided.'}`
        : `Emergency payment stop released. Reason: ${safeReason || 'No reason provided.'}`),
    ),
  ]);

  await enqueueAlert(env, {
    eventType: nextValue.engaged ? 'payment_kill_switch_engaged' : 'payment_kill_switch_released',
    severity: nextValue.engaged ? 'critical' : 'warning',
    subject: nextValue.engaged
      ? '[CRITICAL] Sphinx Payment Kill Switch Engaged'
      : '[WARNING] Sphinx Payment Kill Switch Released',
    payload: {
      engaged: nextValue.engaged,
      reason: safeReason,
      actorEmail: user?.email || 'system',
      updatedAt: nowIso,
      appEnv: env.APP_ENV || 'unknown',
    },
    attemptNow: true,
  });

  return nextValue;
}

// ---------------------------------------------------------------------------
// Durable outbound alert outbox (Resend email + optional signed webhook)
// ---------------------------------------------------------------------------

function buildEmailText(row, payload) {
  const lines = [
    `Event: ${row.event_type}`,
    `Severity: ${String(row.severity).toUpperCase()}`,
    `Alert ID: ${row.id}`,
    `Time: ${new Date(row.created_at_ms).toISOString()}`,
    '',
    'Details:',
    JSON.stringify(payload, null, 2),
  ];
  return lines.join('\n');
}

async function signWebhookPayload(secret, bodyText, timestamp) {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${timestamp}.${bodyText}`)));
  return `t=${timestamp},v1=${bytesToHex(sig)}`;
}

function computeNextRetryDelayMs(attempts) {
  const idx = Math.max(0, Math.min(attempts - 1, RETRY_DELAYS_MS.length - 1));
  return RETRY_DELAYS_MS[idx];
}

export async function enqueueAlert(env, {
  eventType,
  severity = 'warning',
  subject,
  payload = {},
  recipientEmails = null,
  maxAttempts = DEFAULT_MAX_ATTEMPTS,
  attemptNow = false,
} = {}) {
  if (!env?.DB) return null;
  const nowMs = Date.now();
  const id = `ALT-${crypto.randomUUID()}`;
  const safeSeverity = ['info', 'warning', 'high', 'critical'].includes(severity) ? severity : 'warning';
  const safeType = String(eventType || 'ops_event').slice(0, 80);
  const safeSubject = redactSensitiveText(String(subject || `Sphinx Alert: ${safeType}`), 180);
  const safePayloadJson = sanitizeAuditDetails(payload, 4000) || '{}';
  const recipients = Array.isArray(recipientEmails) && recipientEmails.length > 0
    ? [...new Set(recipientEmails.map((e) => String(e).trim().toLowerCase()).filter((e) => EMAIL_RE.test(e)))]
    : resolveAlertRecipients(env);
  const recipientTarget = recipients.join(',');
  const boundedMax = Math.max(1, Math.min(Number(maxAttempts) || DEFAULT_MAX_ATTEMPTS, 10));

  await env.DB.prepare(
    `INSERT INTO alert_outbox (
       id, event_type, severity, subject, payload_json, recipient_target,
       status, attempts, max_attempts, next_attempt_at_ms, last_error,
       created_at_ms, sent_at_ms, updated_at_ms
     ) VALUES (?, ?, ?, ?, ?, ?, 'pending', 0, ?, ?, NULL, ?, NULL, ?)`,
  ).bind(id, safeType, safeSeverity, safeSubject, safePayloadJson, recipientTarget, boundedMax, nowMs, nowMs, nowMs).run();

  if (attemptNow) {
    const row = await env.DB.prepare('SELECT * FROM alert_outbox WHERE id=?').bind(id).first();
    if (row) await deliverAlertRow(env, row);
  }
  return id;
}

export async function deliverAlertRow(env, row) {
  const nowMs = Date.now();
  const nextAttempts = Number(row.attempts || 0) + 1;
  const maxAttempts = Number(row.max_attempts || DEFAULT_MAX_ATTEMPTS);
  const fetchImpl = getAlertFetch();
  let parsedPayload = {};
  try {
    parsedPayload = JSON.parse(row.payload_json || '{}');
  } catch {
    parsedPayload = { raw: redactSensitiveText(row.payload_json, 500) };
  }

  const resendKey = typeof env?.RESEND_API_KEY === 'string' ? env.RESEND_API_KEY.trim() : '';
  const fromEmail = typeof env?.ALERT_FROM_EMAIL === 'string' ? env.ALERT_FROM_EMAIL.trim() : '';
  const recipients = (row.recipient_target || '').split(',').map((e) => e.trim()).filter((e) => EMAIL_RE.test(e));
  const rawWebhookUrl = typeof env?.ALERT_WEBHOOK_URL === 'string' ? env.ALERT_WEBHOOK_URL.trim() : '';
  const webhookSecret = typeof env?.ALERT_WEBHOOK_SECRET === 'string' ? env.ALERT_WEBHOOK_SECRET : '';

  const emailConfigured = Boolean(resendKey && EMAIL_RE.test(fromEmail) && recipients.length > 0);
  let webhookUrl = null;
  if (rawWebhookUrl) {
    try {
      webhookUrl = validateHttpsEndpoint(rawWebhookUrl, 'ALERT_WEBHOOK_URL');
    } catch {
      webhookUrl = null;
    }
  }

  if (!emailConfigured && !webhookUrl) {
    const errMsg = 'Alert provider not configured (set RESEND_API_KEY, ALERT_FROM_EMAIL, and ALERT_ADMIN_EMAILS, or ALERT_WEBHOOK_URL).';
    const nextStatus = nextAttempts >= maxAttempts ? 'failed' : 'pending';
    const nextAttemptMs = nowMs + computeNextRetryDelayMs(nextAttempts);
    await env.DB.prepare(
      `UPDATE alert_outbox SET status=?, attempts=?, next_attempt_at_ms=?, last_error=?, updated_at_ms=? WHERE id=?`,
    ).bind(nextStatus, nextAttempts, nextAttemptMs, errMsg, nowMs, row.id).run();
    return { id: row.id, ok: false, status: nextStatus, attempts: nextAttempts, error: errMsg };
  }

  const errors = [];
  let deliveredCount = 0;

  if (emailConfigured) {
    try {
      const response = await fetchImpl(RESEND_API_URL, {
        method: 'POST',
        headers: {
          authorization: `Bearer ${resendKey}`,
          'content-type': 'application/json',
          'idempotency-key': row.id,
        },
        redirect: 'error',
        signal: AbortSignal.timeout(ALERT_TIMEOUT_MS),
        body: JSON.stringify({
          from: fromEmail,
          to: recipients,
          subject: row.subject,
          text: buildEmailText(row, parsedPayload),
        }),
      });
      if (!response.ok) {
        const bodyText = redactSensitiveText(await response.text().catch(() => ''), 240);
        errors.push(`Resend HTTP ${response.status}${bodyText ? `: ${bodyText}` : ''}`);
      } else {
        deliveredCount += 1;
      }
    } catch (err) {
      errors.push(`Resend delivery error: ${redactSensitiveText(err, 200)}`);
    }
  }

  if (webhookUrl) {
    try {
      const timestamp = String(Math.floor(nowMs / 1000));
      const bodyText = JSON.stringify({
        id: row.id,
        eventType: row.event_type,
        severity: row.severity,
        subject: row.subject,
        payload: parsedPayload,
        createdAt: new Date(row.created_at_ms).toISOString(),
      });
      const headers = {
        'content-type': 'application/json',
        'x-sphinx-alert-id': row.id,
        'x-sphinx-timestamp': timestamp,
      };
      if (webhookSecret.length >= 16) {
        headers['x-sphinx-signature'] = await signWebhookPayload(webhookSecret, bodyText, timestamp);
      }
      const response = await fetchImpl(webhookUrl, {
        method: 'POST',
        headers,
        redirect: 'error',
        signal: AbortSignal.timeout(ALERT_TIMEOUT_MS),
        body: bodyText,
      });
      if (!response.ok) {
        errors.push(`Webhook HTTP ${response.status}`);
      } else {
        deliveredCount += 1;
      }
    } catch (err) {
      errors.push(`Webhook delivery error: ${redactSensitiveText(err, 200)}`);
    }
  }

  if (errors.length === 0 && deliveredCount > 0) {
    await env.DB.prepare(
      `UPDATE alert_outbox SET status='sent', attempts=?, sent_at_ms=?, last_error=NULL, updated_at_ms=? WHERE id=?`,
    ).bind(nextAttempts, nowMs, nowMs, row.id).run();
    return { id: row.id, ok: true, status: 'sent', attempts: nextAttempts };
  }

  const combinedError = redactSensitiveText(errors.join(' | ') || 'No alert channel succeeded.', 500);
  const nextStatus = nextAttempts >= maxAttempts ? 'failed' : 'pending';
  const nextAttemptMs = nowMs + computeNextRetryDelayMs(nextAttempts);
  await env.DB.prepare(
    `UPDATE alert_outbox SET status=?, attempts=?, next_attempt_at_ms=?, last_error=?, updated_at_ms=? WHERE id=?`,
  ).bind(nextStatus, nextAttempts, nextAttemptMs, combinedError, nowMs, row.id).run();

  await recordErrorEvent(env, {
    route: 'ops/alert-delivery',
    method: 'CRON',
    statusCode: nextStatus === 'failed' ? 500 : 502,
    errorCode: nextStatus === 'failed' ? 'ALERT_DELIVERY_EXHAUSTED' : 'ALERT_DELIVERY_RETRY',
    error: `${row.event_type} (${row.id}): ${combinedError}`,
  });

  return { id: row.id, ok: false, status: nextStatus, attempts: nextAttempts, error: combinedError };
}

export async function drainAlertOutbox(env, { limit = 20, nowMs = Date.now() } = {}) {
  if (!env?.DB) return { processed: 0, sent: 0, retried: 0, failed: 0 };
  const safeLimit = Math.max(1, Math.min(Number(limit) || 20, 50));
  const due = await env.DB.prepare(
    `SELECT * FROM alert_outbox
      WHERE status='pending' AND next_attempt_at_ms <= ?
      ORDER BY created_at_ms ASC
      LIMIT ?`,
  ).bind(nowMs, safeLimit).all();

  let sent = 0;
  let retried = 0;
  let failed = 0;
  for (const row of due.results || []) {
    const res = await deliverAlertRow(env, row);
    if (res.ok) sent += 1;
    else if (res.status === 'failed') failed += 1;
    else retried += 1;
  }
  return { processed: (due.results || []).length, sent, retried, failed };
}

export async function buildOpsStatusSnapshot(env) {
  const [killSwitch, countsRows, recentAlertsRows, recentErrorsRows] = await Promise.all([
    getPaymentKillSwitch(env),
    env.DB.prepare('SELECT status, COUNT(*) AS count FROM alert_outbox GROUP BY status').all(),
    env.DB.prepare(
      `SELECT id, event_type AS eventType, severity, subject, status, attempts, max_attempts AS maxAttempts,
              next_attempt_at_ms AS nextAttemptAtMs, last_error AS lastError, created_at_ms AS createdAtMs,
              sent_at_ms AS sentAtMs
         FROM alert_outbox ORDER BY created_at_ms DESC LIMIT 30`,
    ).all(),
    env.DB.prepare(
      `SELECT id, route, method, status_code AS statusCode, error_code AS errorCode,
              message_redacted AS message, request_id AS requestId, created_at_ms AS createdAtMs
         FROM ops_error_events ORDER BY created_at_ms DESC LIMIT 30`,
    ).all(),
  ]);

  const alertCounts = { pending: 0, sent: 0, failed: 0 };
  for (const row of countsRows.results || []) {
    if (row.status in alertCounts) alertCounts[row.status] = Number(row.count || 0);
  }
  const config = validateWorkerConfig(env, { requireCrypto: true });
  const provider = alertProviderConfigured(env);

  return {
    configOk: config.ok,
    missingConfigKeys: config.missing,
    paymentsEnabledEnv: env.PAYMENTS_ENABLED === 'true',
    paymentKillSwitch: killSwitch,
    alertProvider: provider,
    alertCounts,
    recentAlerts: (recentAlertsRows.results || []).map((a) => ({
      id: a.id,
      eventType: a.eventType,
      severity: a.severity,
      subject: a.subject,
      status: a.status,
      attempts: a.attempts,
      maxAttempts: a.maxAttempts,
      nextAttemptAt: new Date(a.nextAttemptAtMs).toISOString(),
      lastError: a.lastError || null,
      createdAt: new Date(a.createdAtMs).toISOString(),
      sentAt: a.sentAtMs ? new Date(a.sentAtMs).toISOString() : null,
    })),
    recentErrors: (recentErrorsRows.results || []).map((e) => ({
      id: e.id,
      route: e.route,
      method: e.method,
      statusCode: e.statusCode,
      errorCode: e.errorCode,
      message: e.message,
      requestId: e.requestId || null,
      createdAt: new Date(e.createdAtMs).toISOString(),
    })),
  };
}
