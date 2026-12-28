/**
 * Worker governance & owner WebAuthn passkey module (Cloudflare Workers + D1).
 *
 * Implements:
 * - Two-approval, 24-hour treasury configuration timelock (static wallets, contracts, watch-only xpubs)
 * - 48-hour lost-factor recovery hold requiring owner review before completion
 * - Owner passkey (WebAuthn) registration & assertion verification via pure Web Crypto (ES256 / RS256)
 *
 * Note on Argon2id:
 * Argon2id (19 MiB RAM, t=2, p=1) cannot reliably run inside Cloudflare Workers due to
 * CPU limits (10 ms Free plan vs ~145 ms measured locally), dynamic WASM compilation restrictions,
 * and isolate memory pressure under concurrent requests. Portal password auth is delegated to
 * Firebase Auth; Argon2id remains Express-only (disabled in production).
 */

import { normalizeWatchOnlyXpub } from './ico-checkout.js';
import { checkOpsRateLimit, enqueueAlert, sanitizeAuditDetails } from './ops.js';

export const TREASURY_TIMELOCK_MS = 24 * 60 * 60 * 1000;
export const RECOVERY_HOLD_MS = 48 * 60 * 60 * 1000;
export const WEBAUTHN_CHALLENGE_TTL_MS = 5 * 60 * 1000;
export const PASSKEY_STEPUP_WINDOW_MS = 15 * 60 * 1000;

const USDT_NETWORKS = [
  'Ethereum (ERC-20)',
  'Arbitrum One',
  'BNB Smart Chain (BEP-20)',
  'Polygon (POS)',
  'TRON (TRC-20)',
];

const EXPLORERS = {
  'Ethereum (ERC-20)': ['https://etherscan.io/tx/', 12],
  'Arbitrum One': ['https://arbiscan.io/tx/', 20],
  'BNB Smart Chain (BEP-20)': ['https://bscscan.com/tx/', 15],
  'Polygon (POS)': ['https://polygonscan.com/tx/', 32],
  'TRON (TRC-20)': ['https://tronscan.org/#/transaction/', 19],
};

const XPUB_KEYS = ['btcWatchXpub', 'zecWatchXpub', 'evmWatchXpub', 'tronWatchXpub'];

const json = (value, status = 200, headers = {}) => new Response(JSON.stringify(value), {
  status,
  headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers },
});
const fail = (message, status = 400, code) => json(code ? { code, error: message } : { error: message }, status);
const nowIso = () => new Date().toISOString();

function safeJson(value, fallback) {
  try { return JSON.parse(value); } catch { return fallback; }
}

function bytesToBase64Url(bytes) {
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

function base64UrlToBytes(input) {
  if (typeof input !== 'string' || !/^[A-Za-z0-9_-]*$/.test(input)) {
    throw new Error('Invalid base64url string.');
  }
  const normalized = input.replaceAll('-', '+').replaceAll('_', '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  const bin = atob(padded);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function concatBytes(...arrays) {
  const total = arrays.reduce((sum, a) => sum + a.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const a of arrays) {
    out.set(a, offset);
    offset += a.length;
  }
  return out;
}

function timingSafeEqualString(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const ea = new TextEncoder().encode(a);
  const eb = new TextEncoder().encode(b);
  if (ea.length !== eb.length) return false;
  let diff = 0;
  for (let i = 0; i < ea.length; i++) diff |= ea[i] ^ eb[i];
  return diff === 0;
}

function bytesEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

function isValidWallet(network, address) {
  if (typeof address !== 'string') return false;
  if (network === 'TRON (TRC-20)') return /^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(address);
  return /^0x[a-f0-9]{40}$/i.test(address);
}

function auditStatement(env, user, action, targetId, details, timestamp = nowIso()) {
  return env.DB.prepare(
    'INSERT INTO audit_events (timestamp, actor_user_id, actor_email, action, target_id, details) VALUES (?, ?, ?, ?, ?, ?)',
  ).bind(timestamp, user.id, user.email, action, targetId, sanitizeAuditDetails(details, 1000));
}

// ---------------------------------------------------------------------------
// Two-approval 24-hour treasury timelock
// ---------------------------------------------------------------------------

export function configuredTreasuryApprovers(env) {
  const raw = typeof env?.TREASURY_APPROVER_EMAILS === 'string' ? env.TREASURY_APPROVER_EMAILS : '';
  const emails = raw
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter((e) => /^\S+@\S+\.\S+$/.test(e));
  return [...new Set(emails)];
}

export function validateTreasuryProposalPayload(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { ok: false, error: 'Treasury proposal payload must be an object.' };
  }
  const normalized = {};
  let hasChange = false;

  if (payload.networks !== undefined) {
    if (!payload.networks || typeof payload.networks !== 'object' || Array.isArray(payload.networks)) {
      return { ok: false, error: 'Treasury networks must be an object.' };
    }
    const nextNetworks = {};
    for (const [network, entry] of Object.entries(payload.networks)) {
      if (!USDT_NETWORKS.includes(network)) return { ok: false, error: `Unsupported treasury network: ${network}.` };
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
        return { ok: false, error: `Invalid treasury configuration for ${network}.` };
      }
      const address = typeof entry.address === 'string' ? entry.address.trim() : '';
      const contractAddress = typeof entry.contractAddress === 'string' ? entry.contractAddress.trim() : '';
      if (address.length > 128 || contractAddress.length > 128) {
        return { ok: false, error: `Treasury address too long for ${network}.` };
      }
      if ((address && !isValidWallet(network, address)) || (contractAddress && !isValidWallet(network, contractAddress))) {
        return { ok: false, error: `Treasury wallet or token contract is invalid for ${network}.` };
      }
      nextNetworks[network] = { address, contractAddress, assetSymbol: 'USDT' };
      hasChange = true;
    }
    normalized.networks = nextNetworks;
  }

  for (const key of XPUB_KEYS) {
    if (payload[key] !== undefined) {
      if (payload[key] === '' || payload[key] === null) {
        normalized[key] = '';
        hasChange = true;
      } else if (typeof payload[key] === 'string') {
        try {
          normalizeWatchOnlyXpub(payload[key]);
          normalized[key] = payload[key].trim();
          hasChange = true;
        } catch (err) {
          return { ok: false, error: err?.message || `Invalid watch-only xpub for ${key}.` };
        }
      } else {
        return { ok: false, error: `Watch-only xpub for ${key} must be a string.` };
      }
    }
  }

  if (payload.platformName !== undefined) {
    if (typeof payload.platformName !== 'string' || !payload.platformName.trim() || payload.platformName.length > 120) {
      return { ok: false, error: 'Invalid platformName.' };
    }
    normalized.platformName = payload.platformName.trim();
    hasChange = true;
  }

  if (payload.supportEmail !== undefined) {
    if (typeof payload.supportEmail !== 'string' || payload.supportEmail.length > 254 || (payload.supportEmail && !/^\S+@\S+\.\S+$/.test(payload.supportEmail))) {
      return { ok: false, error: 'Invalid supportEmail.' };
    }
    normalized.supportEmail = payload.supportEmail.trim();
    hasChange = true;
  }

  if (!hasChange) {
    return { ok: false, error: 'Proposal must include at least one treasury change.' };
  }
  return { ok: true, value: normalized };
}

function formatProposal(row) {
  return {
    id: row.id,
    proposedByEmail: row.proposed_by_email,
    summary: row.summary,
    payload: safeJson(row.payload_json, {}),
    approvals: safeJson(row.approvals_json, []),
    status: row.status,
    createdAt: new Date(row.created_at_ms).toISOString(),
    executeAfter: new Date(row.execute_after_ms).toISOString(),
    executedAt: row.executed_at_ms ? new Date(row.executed_at_ms).toISOString() : null,
    executedByEmail: row.executed_by_email || null,
    cancelledAt: row.cancelled_at_ms ? new Date(row.cancelled_at_ms).toISOString() : null,
    cancelledByEmail: row.cancelled_by_email || null,
  };
}

// ---------------------------------------------------------------------------
// Pure Web Crypto WebAuthn / Passkey helpers (ES256 & RS256)
// ---------------------------------------------------------------------------

function readCbor(bytes, offset = 0) {
  if (offset >= bytes.length) throw new Error('Truncated CBOR input.');
  const initial = bytes[offset++];
  const major = initial >> 5;
  const addInfo = initial & 0x1f;

  const readUint = (info) => {
    if (info < 24) return info;
    if (info === 24) {
      if (offset + 1 > bytes.length) throw new Error('Truncated CBOR uint8.');
      return bytes[offset++];
    }
    if (info === 25) {
      if (offset + 2 > bytes.length) throw new Error('Truncated CBOR uint16.');
      const v = (bytes[offset] << 8) | bytes[offset + 1];
      offset += 2;
      return v;
    }
    if (info === 26) {
      if (offset + 4 > bytes.length) throw new Error('Truncated CBOR uint32.');
      const v = ((bytes[offset] << 24) >>> 0) + (bytes[offset + 1] << 16) + (bytes[offset + 2] << 8) + bytes[offset + 3];
      offset += 4;
      return v;
    }
    throw new Error('Unsupported CBOR integer encoding.');
  };

  if (major === 0) return { value: readUint(addInfo), offset };
  if (major === 1) return { value: -1 - readUint(addInfo), offset };
  if (major === 2) {
    const len = readUint(addInfo);
    if (offset + len > bytes.length) throw new Error('Truncated CBOR byte string.');
    const value = bytes.slice(offset, offset + len);
    return { value, offset: offset + len };
  }
  if (major === 3) {
    const len = readUint(addInfo);
    if (offset + len > bytes.length) throw new Error('Truncated CBOR text string.');
    const value = new TextDecoder('utf-8', { fatal: true }).decode(bytes.slice(offset, offset + len));
    return { value, offset: offset + len };
  }
  if (major === 4) {
    const len = readUint(addInfo);
    const arr = [];
    for (let i = 0; i < len; i++) {
      const item = readCbor(bytes, offset);
      arr.push(item.value);
      offset = item.offset;
    }
    return { value: arr, offset };
  }
  if (major === 5) {
    const len = readUint(addInfo);
    const map = new Map();
    for (let i = 0; i < len; i++) {
      const k = readCbor(bytes, offset);
      const v = readCbor(bytes, k.offset);
      map.set(k.value, v.value);
      offset = v.offset;
    }
    return { value: map, offset };
  }
  if (major === 7) {
    if (addInfo === 20) return { value: false, offset };
    if (addInfo === 21) return { value: true, offset };
    if (addInfo === 22) return { value: null, offset };
  }
  throw new Error(`Unsupported CBOR major type: ${major}.`);
}

function derLength(len) {
  if (len < 0x80) return new Uint8Array([len]);
  if (len < 0x100) return new Uint8Array([0x81, len]);
  return new Uint8Array([0x82, (len >> 8) & 0xff, len & 0xff]);
}

function derWrap(tag, content) {
  return concatBytes(new Uint8Array([tag]), derLength(content.length), content);
}

function derUint(bytes) {
  let start = 0;
  while (start < bytes.length - 1 && bytes[start] === 0) start++;
  const sliced = bytes.slice(start);
  const body = sliced[0] & 0x80 ? concatBytes(new Uint8Array([0]), sliced) : sliced;
  return derWrap(0x02, body);
}

function coseKeyToSpki(coseMap) {
  const kty = coseMap.get(1);
  const alg = coseMap.get(3);
  if (kty === 2 && alg === -7) {
    // EC2 P-256 (ES256)
    const crv = coseMap.get(-1);
    const x = coseMap.get(-2);
    const y = coseMap.get(-3);
    if (crv !== 1 || !(x instanceof Uint8Array) || !(y instanceof Uint8Array) || x.length !== 32 || y.length !== 32) {
      throw new Error('Unsupported EC2 COSE key parameters.');
    }
    const algId = new Uint8Array([
      0x30, 0x13,
      0x06, 0x07, 0x2a, 0x86, 0x48, 0xce, 0x3d, 0x02, 0x01,
      0x06, 0x08, 0x2a, 0x86, 0x48, 0xce, 0x3d, 0x03, 0x01, 0x07,
    ]);
    const point = concatBytes(new Uint8Array([0x04]), x, y);
    const bitString = derWrap(0x03, concatBytes(new Uint8Array([0x00]), point));
    return { algorithm: 'ES256', spki: derWrap(0x30, concatBytes(algId, bitString)) };
  }
  if (kty === 3 && alg === -257) {
    // RSA (RS256)
    const n = coseMap.get(-1);
    const e = coseMap.get(-2);
    if (!(n instanceof Uint8Array) || !(e instanceof Uint8Array) || n.length < 256) {
      throw new Error('Unsupported RSA COSE key parameters (minimum 2048-bit modulus required).');
    }
    const rsaSeq = derWrap(0x30, concatBytes(derUint(n), derUint(e)));
    const algId = new Uint8Array([
      0x30, 0x0d,
      0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x01,
      0x05, 0x00,
    ]);
    const bitString = derWrap(0x03, concatBytes(new Uint8Array([0x00]), rsaSeq));
    return { algorithm: 'RS256', spki: derWrap(0x30, concatBytes(algId, bitString)) };
  }
  throw new Error('Unsupported passkey algorithm. Use ES256 (P-256) or RS256 (2048-bit+).');
}

function derEcdsaToP1363(sig) {
  if (!(sig instanceof Uint8Array) || sig.length < 8 || sig[0] !== 0x30) {
    throw new Error('Invalid ECDSA DER signature.');
  }
  let pos = 1;
  let seqLen = sig[pos++];
  if (seqLen & 0x80) {
    const lenBytes = seqLen & 0x7f;
    seqLen = 0;
    for (let i = 0; i < lenBytes; i++) seqLen = (seqLen << 8) | sig[pos++];
  }
  if (pos + seqLen !== sig.length) throw new Error('Malformed ECDSA DER signature length.');
  const readInt32 = () => {
    if (sig[pos++] !== 0x02) throw new Error('Expected DER INTEGER.');
    const len = sig[pos++];
    let raw = sig.slice(pos, pos + len);
    pos += len;
    while (raw.length > 32 && raw[0] === 0) raw = raw.slice(1);
    if (raw.length > 32) throw new Error('ECDSA integer exceeds P-256 size.');
    const out = new Uint8Array(32);
    out.set(raw, 32 - raw.length);
    return out;
  };
  const r = readInt32();
  const s = readInt32();
  if (pos !== sig.length) throw new Error('Trailing bytes in ECDSA DER signature.');
  return concatBytes(r, s);
}

export function resolveRpIdAndOrigin(request, env) {
  const url = new URL(request.url);
  const expectedHost = env?.APP_ENV === 'staging' ? 'treasury-staging.sphinxfnd.org' : 'treasury.sphinxfnd.org';
  const configuredRpId = typeof env?.WEBAUTHN_RP_ID === 'string' ? env.WEBAUTHN_RP_ID.trim().toLowerCase() : '';
  if (url.protocol !== 'https:' || url.hostname.toLowerCase() !== expectedHost || configuredRpId !== expectedHost) return null;
  return { rpId: expectedHost, origin: url.origin };
}

export async function enforceOwnerPasskeyIfRequired(env, user) {
  const creds = await env.DB.prepare('SELECT id, last_used_at FROM webauthn_credentials WHERE user_id=?').bind(user.id).all();
  const rows = creds.results || [];
  if (rows.length < 2) return { ok: false, response: fail('Two distinct Owner passkeys are required.', 403, 'PASSKEY_ENROLLMENT_REQUIRED') };
  return { ok: true };
}

export async function consumeOwnerActionGrant(request, env, user) {
  if (user?.role !== 'admin') return { ok: false, response: fail('Administrator access required.', 403) };
  const method = request.method.toUpperCase();
  const path = new URL(request.url).pathname;
  const token = request.headers.get('X-Owner-Action-Grant') || '';
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(method) || !path.startsWith('/api/admin/')) return { ok: true };
  if (!token || token.length > 128) return { ok: false, response: fail('A fresh passkey assertion bound to this action is required.', 403, 'PASSKEY_STEPUP_REQUIRED') };
  const bodyBytes = new Uint8Array(await request.clone().arrayBuffer());
  const bodyHash = bytesToBase64Url(new Uint8Array(await crypto.subtle.digest('SHA-256', bodyBytes)));
  const tokenHash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  const tokenHashText = bytesToBase64Url(new Uint8Array(tokenHash));
  const now = Date.now();
  const consumed = await env.DB.prepare(
    'UPDATE owner_action_grants SET used_at_ms=? WHERE token_hash=? AND user_id=? AND action_method=? AND action_path=? AND action_body_hash=? AND used_at_ms IS NULL AND expires_at_ms>?',
  ).bind(now, tokenHashText, user.id, method, path, bodyHash, now).run();
  if (!consumed.meta?.changes) return { ok: false, response: fail('The passkey assertion is missing, expired, mismatched, or already used.', 403, 'PASSKEY_STEPUP_REQUIRED') };
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Route handler for governance & passkey endpoints
// ---------------------------------------------------------------------------

export async function handleGovernanceRoutes(request, env, url, user, readJson) {
  const admin = user?.role === 'admin';

  // --- Treasury 2-approval 24-hour timelock ---
  if (url.pathname === '/api/admin/treasury/proposals' && request.method === 'GET') {
    if (!user) return fail('Authentication required.', 401);
    if (!admin) return fail('Administrator access required.', 403);
    const rows = await env.DB.prepare('SELECT * FROM treasury_proposals ORDER BY created_at_ms DESC LIMIT 100').all();
    return json({
      proposals: (rows.results || []).map(formatProposal),
      timelockHours: 24,
      requiredApprovals: 2,
      approverCountConfigured: configuredTreasuryApprovers(env).length,
    });
  }

  if (url.pathname === '/api/admin/treasury/proposals' && request.method === 'POST') {
    if (!user) return fail('Authentication required.', 401);
    if (!admin) return fail('Administrator access required.', 403);
    const approvers = configuredTreasuryApprovers(env);
    if (approvers.length < 2) {
      return fail('Configure at least two distinct approver emails in TREASURY_APPROVER_EMAILS before proposing treasury changes.', 503, 'TREASURY_APPROVERS_UNCONFIGURED');
    }
    const actorEmail = user.email.toLowerCase();
    if (!approvers.includes(actorEmail)) {
      return fail('Your account is not in TREASURY_APPROVER_EMAILS.', 403, 'NOT_TREASURY_APPROVER');
    }
    const body = await readJson(request);
    const summary = typeof body?.summary === 'string' ? body.summary.trim().slice(0, 240) : '';
    if (summary.length < 5) return fail('Provide a brief summary (at least 5 characters) for this treasury proposal.');
    const checked = validateTreasuryProposalPayload(body?.payload);
    if (!checked.ok) return fail(checked.error, 400);
    const now = Date.now();
    const id = `TPR-${crypto.randomUUID()}`;
    const executeAfterMs = now + TREASURY_TIMELOCK_MS;
    const approvals = [{ userId: user.id, email: actorEmail, approvedAt: new Date(now).toISOString() }];
    await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO treasury_proposals (id, proposed_by_user_id, proposed_by_email, summary, payload_json, approvals_json, status, created_at_ms, execute_after_ms)
         VALUES (?, ?, ?, ?, ?, ?, 'Pending', ?, ?)`,
      ).bind(id, user.id, actorEmail, summary, JSON.stringify(checked.value), JSON.stringify(approvals), now, executeAfterMs),
      auditStatement(env, user, 'Proposed Treasury Change', id, `${summary} (2 approvals + 24h timelock required).`),
    ]);
    await enqueueAlert(env, {
      eventType: 'treasury_proposal_created',
      severity: 'high',
      subject: `[HIGH] Treasury Change Proposed (${id})`,
      payload: { proposalId: id, proposedBy: actorEmail, summary, executeAfter: new Date(executeAfterMs).toISOString() },
      attemptNow: true,
    });
    return json({ ok: true, id, status: 'Pending', approvals, executeAfter: new Date(executeAfterMs).toISOString() }, 201);
  }

  const approveProposalMatch = url.pathname.match(/^\/api\/admin\/treasury\/proposals\/([^/]+)\/approve$/);
  if (approveProposalMatch && request.method === 'POST') {
    if (!user) return fail('Authentication required.', 401);
    if (!admin) return fail('Administrator access required.', 403);
    const approvers = configuredTreasuryApprovers(env);
    if (approvers.length < 2) return fail('At least two approvers must be configured in TREASURY_APPROVER_EMAILS.', 503, 'TREASURY_APPROVERS_UNCONFIGURED');
    const actorEmail = user.email.toLowerCase();
    if (!approvers.includes(actorEmail)) return fail('Your account is not in TREASURY_APPROVER_EMAILS.', 403, 'NOT_TREASURY_APPROVER');
    const proposal = await env.DB.prepare('SELECT * FROM treasury_proposals WHERE id=?').bind(approveProposalMatch[1]).first();
    if (!proposal) return fail('Treasury proposal not found.', 404);
    if (!['Pending', 'Ready'].includes(proposal.status)) return fail(`Proposal cannot be approved in status ${proposal.status}.`, 409);
    const approvals = safeJson(proposal.approvals_json, []);
    if (approvals.some((a) => a.email?.toLowerCase() === actorEmail || a.userId === user.id)) {
      return fail('A distinct second approver is required. Self-approval is not permitted.', 409, 'DISTINCT_APPROVER_REQUIRED');
    }
    const nextApprovals = [...approvals, { userId: user.id, email: actorEmail, approvedAt: nowIso() }];
    const nextStatus = nextApprovals.length >= 2 ? 'Ready' : 'Pending';
    const updated = await env.DB.batch([
      env.DB.prepare(
        "UPDATE treasury_proposals SET approvals_json=?, status=? WHERE id=? AND status IN ('Pending','Ready') AND approvals_json=?",
      ).bind(JSON.stringify(nextApprovals), nextStatus, proposal.id, proposal.approvals_json),
      auditStatement(env, user, 'Approved Treasury Proposal', proposal.id, `Approval ${nextApprovals.length}/2 recorded (${nextStatus}).`),
    ]);
    if (!updated[0]?.meta?.changes) return fail('Proposal state changed concurrently; retry.', 409);
    return json({ ok: true, id: proposal.id, status: nextStatus, approvals: nextApprovals, executeAfter: new Date(proposal.execute_after_ms).toISOString() });
  }

  const executeProposalMatch = url.pathname.match(/^\/api\/admin\/treasury\/proposals\/([^/]+)\/execute$/);
  if (executeProposalMatch && request.method === 'POST') {
    if (!user) return fail('Authentication required.', 401);
    if (!admin) return fail('Administrator access required.', 403);
    const passkeyGate = await enforceOwnerPasskeyIfRequired(env, user);
    if (!passkeyGate.ok) return passkeyGate.response;
    const proposal = await env.DB.prepare('SELECT * FROM treasury_proposals WHERE id=?').bind(executeProposalMatch[1]).first();
    if (!proposal) return fail('Treasury proposal not found.', 404);
    if (proposal.status !== 'Ready') return fail('Proposal requires two distinct approvals before execution.', 409, 'TWO_APPROVALS_REQUIRED');
    const approvals = safeJson(proposal.approvals_json, []);
    const distinctEmails = new Set(approvals.map((a) => String(a.email || '').toLowerCase()).filter(Boolean));
    if (distinctEmails.size < 2) return fail('Two distinct approvals are required before execution.', 409, 'TWO_APPROVALS_REQUIRED');
    const now = Date.now();
    if (now < proposal.execute_after_ms) {
      return fail(`Treasury timelock has not elapsed. Execute after ${new Date(proposal.execute_after_ms).toISOString()}.`, 409, 'TIMELOCK_ACTIVE');
    }
    const payload = safeJson(proposal.payload_json, {});
    const checked = validateTreasuryProposalPayload(payload);
    if (!checked.ok) return fail(checked.error, 400);
    const currentRow = await env.DB.prepare("SELECT value_json FROM portal_config WHERE key='treasury'").first();
    const currentTreasury = safeJson(currentRow?.value_json, { networks: {} });
    const nextNetworks = { ...(currentTreasury.networks || {}) };
    if (checked.value.networks) {
      for (const [network, entry] of Object.entries(checked.value.networks)) {
        nextNetworks[network] = {
          ...(nextNetworks[network] || {
            network,
            assetSymbol: 'USDT',
            confirmationsRequired: EXPLORERS[network][1],
            explorerBaseUrl: EXPLORERS[network][0],
          }),
          ...entry,
        };
      }
    }
    const nextTreasury = {
      ...currentTreasury,
      ...(checked.value.platformName !== undefined ? { platformName: checked.value.platformName } : {}),
      ...(checked.value.supportEmail !== undefined ? { supportEmail: checked.value.supportEmail } : {}),
      ...Object.fromEntries(XPUB_KEYS.filter((k) => checked.value[k] !== undefined).map((k) => [k, checked.value[k]])),
      networks: nextNetworks,
    };
    const results = await env.DB.batch([
      env.DB.prepare(
        "UPDATE treasury_proposals SET status='Executed', executed_at_ms=?, executed_by_email=? WHERE id=? AND status='Ready' AND execute_after_ms<=?",
      ).bind(now, user.email.toLowerCase(), proposal.id, now),
      env.DB.prepare(
        `UPDATE portal_config SET value_json=?, updated_at=?, updated_by=? WHERE key='treasury'
         AND EXISTS (SELECT 1 FROM treasury_proposals WHERE id=? AND status='Executed' AND executed_at_ms=?)`,
      ).bind(JSON.stringify(nextTreasury), new Date(now).toISOString(), user.id, proposal.id, now),
      env.DB.prepare(
        `INSERT INTO audit_events (timestamp, actor_user_id, actor_email, action, target_id, details)
         SELECT ?, ?, ?, 'Executed Treasury Proposal', ?, ?
         WHERE EXISTS (SELECT 1 FROM treasury_proposals WHERE id=? AND status='Executed' AND executed_at_ms=?)`,
      ).bind(new Date(now).toISOString(), user.id, user.email, proposal.id, `Executed after 2 approvals and 24h timelock: ${proposal.summary}`, proposal.id, now),
    ]);
    if (!results[0]?.meta?.changes) return fail('Treasury proposal could not be executed (timelock active or already executed).', 409);
    await enqueueAlert(env, {
      eventType: 'treasury_proposal_executed',
      severity: 'critical',
      subject: `[CRITICAL] Treasury Proposal Executed (${proposal.id})`,
      payload: { proposalId: proposal.id, executedBy: user.email.toLowerCase(), summary: proposal.summary, executedAt: new Date(now).toISOString() },
      attemptNow: true,
    });
    return json({ ok: true, id: proposal.id, status: 'Executed', executedAt: new Date(now).toISOString() });
  }

  const cancelProposalMatch = url.pathname.match(/^\/api\/admin\/treasury\/proposals\/([^/]+)\/cancel$/);
  if (cancelProposalMatch && request.method === 'POST') {
    if (!user) return fail('Authentication required.', 401);
    if (!admin) return fail('Administrator access required.', 403);
    const now = Date.now();
    const res = await env.DB.batch([
      env.DB.prepare(
        "UPDATE treasury_proposals SET status='Cancelled', cancelled_at_ms=?, cancelled_by_email=? WHERE id=? AND status IN ('Pending','Ready')",
      ).bind(now, user.email.toLowerCase(), cancelProposalMatch[1]),
      env.DB.prepare(
        `INSERT INTO audit_events (timestamp, actor_user_id, actor_email, action, target_id, details)
         SELECT ?, ?, ?, 'Cancelled Treasury Proposal', ?, 'Cancelled before execution.'
         WHERE EXISTS (SELECT 1 FROM treasury_proposals WHERE id=? AND status='Cancelled' AND cancelled_at_ms=?)`,
      ).bind(new Date(now).toISOString(), user.id, user.email, cancelProposalMatch[1], cancelProposalMatch[1], now),
    ]);
    if (!res[0]?.meta?.changes) return fail('Active treasury proposal not found.', 404);
    return json({ ok: true, id: cancelProposalMatch[1], status: 'Cancelled' });
  }

  // --- 48-hour lost-factor recovery holds ---
  if (url.pathname === '/api/auth/recovery-hold' && request.method === 'POST') {
    if (!user) return fail('Authentication required.', 401);
    if (!await checkOpsRateLimit(env, `recovery-hold:${user.id}`, 5, 900)) return fail('Too many recovery-hold requests. Try again later.', 429, 'RATE_LIMITED');
    const body = await readJson(request);
    const reason = typeof body?.reason === 'string' ? body.reason.trim().slice(0, 500) : '';
    if (reason.length < 5) return fail('Provide a brief reason for the recovery hold.');
    const existing = await env.DB.prepare(
      "SELECT id FROM recovery_holds WHERE user_id=? AND status IN ('Held','Approved')",
    ).bind(user.id).first();
    if (existing) return fail('An active recovery hold already exists for this account.', 409);
    const now = Date.now();
    const unlockAfterMs = now + RECOVERY_HOLD_MS;
    const id = `RCH-${crypto.randomUUID()}`;
    await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO recovery_holds (id, user_id, email, reason, status, requested_at_ms, unlock_after_ms)
         VALUES (?, ?, ?, ?, 'Held', ?, ?)`,
      ).bind(id, user.id, user.email.toLowerCase(), reason, now, unlockAfterMs),
      auditStatement(env, user, 'Requested Recovery Hold', id, 'Initiated 48-hour recovery hold pending owner review.'),
    ]);
    await enqueueAlert(env, {
      eventType: 'recovery_hold_requested',
      severity: 'high',
      subject: `[HIGH] 48h Recovery Hold Requested (${id})`,
      payload: { holdId: id, userId: user.id, email: user.email.toLowerCase(), reason, unlockAfter: new Date(unlockAfterMs).toISOString() },
      attemptNow: true,
    });
    return json({
      ok: true,
      id,
      status: 'Held',
      holdHours: 48,
      unlockAfter: new Date(unlockAfterMs).toISOString(),
    }, 201);
  }

  const completeHoldMatch = url.pathname.match(/^\/api\/auth\/recovery-hold\/([^/]+)\/complete$/);
  if (completeHoldMatch && request.method === 'POST') {
    if (!user) return fail('Authentication required.', 401);
    const hold = await env.DB.prepare('SELECT * FROM recovery_holds WHERE id=? AND user_id=?')
      .bind(completeHoldMatch[1], user.id).first();
    if (!hold) return fail('Recovery hold not found.', 404);
    if (hold.status === 'Cancelled' || hold.status === 'Completed') {
      return fail(`Recovery hold is already ${hold.status}.`, 409);
    }
    const now = Date.now();
    if (now < hold.unlock_after_ms) {
      return fail(`48-hour recovery hold is still active until ${new Date(hold.unlock_after_ms).toISOString()}.`, 409, 'RECOVERY_HOLD_ACTIVE');
    }
    if (hold.status !== 'Approved') {
      return fail('Owner review and approval are required before completing this recovery hold.', 409, 'OWNER_REVIEW_REQUIRED');
    }
    const res = await env.DB.batch([
      env.DB.prepare(
        "UPDATE recovery_holds SET status='Completed', completed_at_ms=? WHERE id=? AND status='Approved' AND unlock_after_ms<=?",
      ).bind(now, hold.id, now),
      env.DB.prepare('DELETE FROM sessions WHERE user_id=? AND EXISTS (SELECT 1 FROM recovery_holds WHERE id=? AND status=\'Completed\' AND completed_at_ms=?)')
        .bind(user.id, hold.id, now),
      auditStatement(env, user, 'Completed Recovery Hold', hold.id, 'Completed after 48-hour hold and owner approval; prior sessions revoked.'),
    ]);
    if (!res[0]?.meta?.changes) return fail('Recovery hold could not be completed.', 409);
    await enqueueAlert(env, {
      eventType: 'recovery_hold_completed',
      severity: 'high',
      subject: `[HIGH] 48h Recovery Hold Completed (${hold.id})`,
      payload: { holdId: hold.id, userId: user.id, email: user.email.toLowerCase(), completedAt: new Date(now).toISOString() },
      attemptNow: true,
    });
    return json({ ok: true, id: hold.id, status: 'Completed' });
  }

  if (url.pathname === '/api/admin/recovery-holds' && request.method === 'GET') {
    if (!user) return fail('Authentication required.', 401);
    if (!admin) return fail('Administrator access required.', 403);
    const rows = await env.DB.prepare('SELECT * FROM recovery_holds ORDER BY requested_at_ms DESC LIMIT 100').all();
    return json({
      holds: (rows.results || []).map((h) => ({
        id: h.id,
        userId: h.user_id,
        email: h.email,
        reason: h.reason,
        status: h.status,
        requestedAt: new Date(h.requested_at_ms).toISOString(),
        unlockAfter: new Date(h.unlock_after_ms).toISOString(),
        ownerApprovedByEmail: h.owner_approved_by_email || null,
        ownerApprovedAt: h.owner_approved_at_ms ? new Date(h.owner_approved_at_ms).toISOString() : null,
        completedAt: h.completed_at_ms ? new Date(h.completed_at_ms).toISOString() : null,
        cancelledAt: h.cancelled_at_ms ? new Date(h.cancelled_at_ms).toISOString() : null,
      })),
    });
  }

  const approveHoldMatch = url.pathname.match(/^\/api\/admin\/recovery-holds\/([^/]+)\/approve$/);
  if (approveHoldMatch && request.method === 'POST') {
    if (!user) return fail('Authentication required.', 401);
    if (!admin) return fail('Administrator access required.', 403);
    const passkeyGate = await enforceOwnerPasskeyIfRequired(env, user);
    if (!passkeyGate.ok) return passkeyGate.response;
    const now = Date.now();
    const res = await env.DB.batch([
      env.DB.prepare(
        "UPDATE recovery_holds SET status='Approved', owner_approved_by_email=?, owner_approved_at_ms=? WHERE id=? AND status='Held'",
      ).bind(user.email.toLowerCase(), now, approveHoldMatch[1]),
      env.DB.prepare(
        `INSERT INTO audit_events (timestamp, actor_user_id, actor_email, action, target_id, details)
         SELECT ?, ?, ?, 'Approved Recovery Hold', ?, 'Owner reviewed and approved recovery hold; still gated by 48h timer.'
         WHERE EXISTS (SELECT 1 FROM recovery_holds WHERE id=? AND status='Approved' AND owner_approved_at_ms=?)`,
      ).bind(new Date(now).toISOString(), user.id, user.email, approveHoldMatch[1], approveHoldMatch[1], now),
    ]);
    if (!res[0]?.meta?.changes) return fail('Pending recovery hold not found.', 404);
    await enqueueAlert(env, {
      eventType: 'recovery_hold_approved',
      severity: 'high',
      subject: `[HIGH] Recovery Hold Approved (${approveHoldMatch[1]})`,
      payload: { holdId: approveHoldMatch[1], approvedBy: user.email.toLowerCase(), approvedAt: new Date(now).toISOString() },
      attemptNow: true,
    });
    return json({ ok: true, id: approveHoldMatch[1], status: 'Approved' });
  }

  const cancelHoldMatch = url.pathname.match(/^\/api\/admin\/recovery-holds\/([^/]+)\/cancel$/);
  if (cancelHoldMatch && request.method === 'POST') {
    if (!user) return fail('Authentication required.', 401);
    if (!admin) return fail('Administrator access required.', 403);
    const now = Date.now();
    const res = await env.DB.batch([
      env.DB.prepare(
        "UPDATE recovery_holds SET status='Cancelled', cancelled_by_email=?, cancelled_at_ms=? WHERE id=? AND status IN ('Held','Approved')",
      ).bind(user.email.toLowerCase(), now, cancelHoldMatch[1]),
      env.DB.prepare(
        `INSERT INTO audit_events (timestamp, actor_user_id, actor_email, action, target_id, details)
         SELECT ?, ?, ?, 'Cancelled Recovery Hold', ?, 'Cancelled active recovery hold.'
         WHERE EXISTS (SELECT 1 FROM recovery_holds WHERE id=? AND status='Cancelled' AND cancelled_at_ms=?)`,
      ).bind(new Date(now).toISOString(), user.id, user.email, cancelHoldMatch[1], cancelHoldMatch[1], now),
    ]);
    if (!res[0]?.meta?.changes) return fail('Active recovery hold not found.', 404);
    await enqueueAlert(env, {
      eventType: 'recovery_hold_cancelled',
      severity: 'warning',
      subject: `[WARNING] Recovery Hold Cancelled (${cancelHoldMatch[1]})`,
      payload: { holdId: cancelHoldMatch[1], cancelledBy: user.email.toLowerCase(), cancelledAt: new Date(now).toISOString() },
      attemptNow: true,
    });
    return json({ ok: true, id: cancelHoldMatch[1], status: 'Cancelled' });
  }

  if (url.pathname === '/api/auth/passkey/stepup/options' && request.method === 'POST') {
    if (!user) return fail('Authentication required.', 401);
    if (!admin) return fail('Administrator access required.', 403);
    const resolved = resolveRpIdAndOrigin(request, env);
    if (!resolved) return fail('WebAuthn is not configured for this exact Treasury host.', 503, 'WEBAUTHN_ORIGIN_NOT_CONFIGURED');
    const body = await readJson(request, 4096);
    const method = typeof body?.method === 'string' ? body.method.toUpperCase() : '';
    const actionPath = typeof body?.path === 'string' ? body.path : '';
    const actionBodyHash = typeof body?.bodyHash === 'string' ? body.bodyHash : '';
    if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(method) || !actionPath.startsWith('/api/admin/') || actionPath.length > 320 || actionPath.includes('?') || actionPath.includes('..') || !/^[A-Za-z0-9_-]{43}$/.test(actionBodyHash)) {
      return fail('Invalid Owner action binding.', 400, 'INVALID_ACTION_BINDING');
    }
    const creds = await env.DB.prepare('SELECT credential_id,transports_json FROM webauthn_credentials WHERE user_id=? ORDER BY created_at').bind(user.id).all();
    const rows = creds.results || [];
    if (rows.length < 2) return fail('Enroll two distinct Owner passkeys first.', 403, 'PASSKEY_ENROLLMENT_REQUIRED');
    if (!await checkOpsRateLimit(env, `owner-stepup:${user.id}`, 20, 900)) return fail('Too many passkey requests. Try again later.', 429, 'RATE_LIMITED');
    const challenge = bytesToBase64Url(crypto.getRandomValues(new Uint8Array(32)));
    const id = `OWC-${crypto.randomUUID()}`;
    const now = Date.now();
    await env.DB.batch([
      env.DB.prepare("INSERT INTO webauthn_challenges(id,user_id,purpose,challenge,rp_id,origin,expires_at_ms,created_at_ms) VALUES(?,?,'authenticate',?,?,?,?,?)")
        .bind(id, user.id, challenge, resolved.rpId, resolved.origin, now + WEBAUTHN_CHALLENGE_TTL_MS, now),
      env.DB.prepare("INSERT INTO owner_passkey_challenges(id,user_id,purpose,challenge,rp_id,origin,action_method,action_path,action_body_hash,expires_at_ms,used_at_ms,created_at_ms) VALUES(?,?,'stepup',?,?,?,?,?,?,?,NULL,?)")
        .bind(id, user.id, challenge, resolved.rpId, resolved.origin, method, actionPath, actionBodyHash, now + 60_000, now),
    ]);
    return json({ challengeId: id, options: { challenge, rpId: resolved.rpId, timeout: 60_000, userVerification: 'required', allowCredentials: rows.map((row) => ({ type: 'public-key', id: row.credential_id, transports: safeJson(row.transports_json, []) })) } });
  }

  if (url.pathname === '/api/auth/passkey/stepup/verify' && request.method === 'POST') {
    if (!user) return fail('Authentication required.', 401);
    if (!admin) return fail('Administrator access required.', 403);
    const body = await readJson(request, 32_768);
    const challengeId = typeof body?.challengeId === 'string' ? body.challengeId : '';
    const challenge = await env.DB.prepare("SELECT * FROM owner_passkey_challenges WHERE id=? AND user_id=? AND purpose='stepup' AND used_at_ms IS NULL AND expires_at_ms>?")
      .bind(challengeId, user.id, Date.now()).first();
    if (!challenge) return fail('Owner action passkey challenge is invalid, expired, or already used.', 409, 'PASSKEY_CHALLENGE_INVALID');
    const verifyUrl = new URL(request.url);
    verifyUrl.pathname = '/api/auth/passkey/auth/verify';
    const verifyRequest = new Request(verifyUrl, { method: 'POST', headers: request.headers, body: JSON.stringify({ challengeId, credential: body?.credential }) });
    const verified = await handleGovernanceRoutes(verifyRequest, env, verifyUrl, user, readJson);
    const verifiedValue = verified && await verified.json().catch(() => ({}));
    if (!verified?.ok) return json(verifiedValue || { error: 'Passkey verification failed.' }, verified?.status || 401);
    const consumed = await env.DB.prepare("UPDATE owner_passkey_challenges SET used_at_ms=? WHERE id=? AND user_id=? AND purpose='stepup' AND used_at_ms IS NULL AND expires_at_ms>?")
      .bind(Date.now(), challengeId, user.id, Date.now()).run();
    if (!consumed.meta?.changes) return fail('Owner action passkey challenge was already consumed.', 409, 'PASSKEY_CHALLENGE_CONSUMED');
    const grant = bytesToBase64Url(crypto.getRandomValues(new Uint8Array(32)));
    const grantHash = bytesToBase64Url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(grant))));
    const now = Date.now();
    await env.DB.prepare('INSERT INTO owner_action_grants(token_hash,user_id,action_method,action_path,action_body_hash,expires_at_ms,used_at_ms,created_at_ms) VALUES(?,?,?,?,?,?,NULL,?)')
      .bind(grantHash, user.id, challenge.action_method, challenge.action_path, challenge.action_body_hash, now + 60_000, now).run();
    return json({ ok: true, grant, expiresIn: 60 });
  }

  // --- WebAuthn Passkeys (pure Web Crypto ES256 / RS256) ---
  if (url.pathname === '/api/auth/passkey' && request.method === 'GET') {
    if (!user) return fail('Authentication required.', 401);
    if (!admin) return fail('Owner passkeys are available only to Treasury administrators.', 403);
    const rows = await env.DB.prepare(
      'SELECT id, credential_id AS credentialId, algorithm, sign_count AS signCount, label, created_at AS createdAt, last_used_at AS lastUsedAt FROM webauthn_credentials WHERE user_id=? ORDER BY created_at DESC',
    ).bind(user.id).all();
    return json({ passkeys: rows.results || [], requiredForOwnerActions: true, minimumOwnerPasskeys: 2 });
  }

  if (url.pathname === '/api/auth/passkey/register/options' && request.method === 'POST') {
    if (!user) return fail('Authentication required.', 401);
    if (!admin) return fail('Owner passkeys are available only to Treasury administrators.', 403);
    if (!await checkOpsRateLimit(env, `passkey-reg:${user.id}`, 10, 900)) return fail('Too many passkey requests. Try again later.', 429, 'RATE_LIMITED');
    const resolved = resolveRpIdAndOrigin(request, env);
    if (!resolved) return fail('WebAuthn is not configured for this exact Treasury host.', 503, 'WEBAUTHN_ORIGIN_NOT_CONFIGURED');
    const { rpId, origin } = resolved;
    const existing = await env.DB.prepare('SELECT credential_id FROM webauthn_credentials WHERE user_id=?').bind(user.id).all();
    if ((existing.results || []).length >= 2) return fail('The two required Owner passkeys are already enrolled.', 409, 'PASSKEY_LIMIT_REACHED');
    const challenge = bytesToBase64Url(crypto.getRandomValues(new Uint8Array(32)));
    const id = `WCH-${crypto.randomUUID()}`;
    const now = Date.now();
    await env.DB.prepare(
      "INSERT INTO webauthn_challenges (id, user_id, purpose, challenge, rp_id, origin, expires_at_ms, created_at_ms) VALUES (?, ?, 'register', ?, ?, ?, ?, ?)",
    ).bind(id, user.id, challenge, rpId, origin, now + WEBAUTHN_CHALLENGE_TTL_MS, now).run();
    return json({
      challengeId: id,
      options: {
        rp: { name: 'Sphinx Foundation Portal', id: rpId },
        user: {
          id: bytesToBase64Url(new TextEncoder().encode(user.id)),
          name: user.email,
          displayName: user.name || user.email,
        },
        challenge,
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 },
          { type: 'public-key', alg: -257 },
        ],
        timeout: 60_000,
        attestation: 'none',
        authenticatorSelection: { residentKey: 'preferred', userVerification: 'required' },
        excludeCredentials: (existing.results || []).map((r) => ({ type: 'public-key', id: r.credential_id })),
      },
    });
  }

  if (url.pathname === '/api/auth/passkey/register/verify' && request.method === 'POST') {
    if (!user) return fail('Authentication required.', 401);
    if (!admin) return fail('Owner passkeys are available only to Treasury administrators.', 403);
    const body = await readJson(request, 65_536);
    const challengeId = typeof body?.challengeId === 'string' ? body.challengeId : '';
    const label = typeof body?.label === 'string' && body.label.trim() ? body.label.trim().slice(0, 80) : 'Owner Passkey';
    const cred = body?.credential;
    if (!challengeId || !cred?.response?.clientDataJSON || !cred?.response?.attestationObject) {
      return fail('Missing passkey registration response fields.');
    }
    const now = Date.now();
    const ch = await env.DB.prepare(
      "SELECT * FROM webauthn_challenges WHERE id=? AND user_id=? AND purpose='register' AND used_at_ms IS NULL AND expires_at_ms>?",
    ).bind(challengeId, user.id, now).first();
    if (!ch) return fail('Passkey challenge is invalid, expired, or already used.', 409);
    const consumed = await env.DB.prepare(
      'UPDATE webauthn_challenges SET used_at_ms=? WHERE id=? AND used_at_ms IS NULL',
    ).bind(now, ch.id).run();
    if (!consumed.meta?.changes) return fail('Passkey challenge was already consumed.', 409);

    try {
      const clientDataBytes = base64UrlToBytes(cred.response.clientDataJSON);
      const clientData = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(clientDataBytes));
      if (clientData.type !== 'webauthn.create') return fail('Invalid WebAuthn ceremony type.', 400);
      if (!timingSafeEqualString(clientData.challenge, ch.challenge)) return fail('WebAuthn challenge mismatch.', 400);
      if (clientData.origin !== ch.origin) return fail('WebAuthn origin mismatch.', 400);

      const attObjBytes = base64UrlToBytes(cred.response.attestationObject);
      const attObj = readCbor(attObjBytes).value;
      if (!(attObj instanceof Map)) return fail('Invalid attestationObject.', 400);
      const authData = attObj.get('authData');
      if (!(authData instanceof Uint8Array) || authData.length < 55) return fail('Invalid authenticatorData.', 400);

      const expectedRpHash = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ch.rp_id)));
      if (!bytesEqual(authData.slice(0, 32), expectedRpHash)) return fail('WebAuthn RP ID hash mismatch.', 400);
      const flags = authData[32];
      if ((flags & 0x01) === 0) return fail('Authenticator user-present flag missing.', 400);
      if ((flags & 0x40) === 0) return fail('Attested credential data missing.', 400);
      const signCount = ((authData[33] << 24) >>> 0) + (authData[34] << 16) + (authData[35] << 8) + authData[36];
      const credIdLen = (authData[53] << 8) | authData[54];
      const credIdStart = 55;
      const credIdEnd = credIdStart + credIdLen;
      if (credIdLen === 0 || credIdEnd > authData.length) return fail('Invalid credential ID length.', 400);
      const credentialId = bytesToBase64Url(authData.slice(credIdStart, credIdEnd));
      const { value: coseKey } = readCbor(authData, credIdEnd);
      if (!(coseKey instanceof Map)) return fail('Invalid COSE public key.', 400);
      const { algorithm, spki } = coseKeyToSpki(coseKey);

      // Verify SPKI imports cleanly in Web Crypto
      await crypto.subtle.importKey(
        'spki',
        spki,
        algorithm === 'ES256'
          ? { name: 'ECDSA', namedCurve: 'P-256' }
          : { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
        false,
        ['verify'],
      );

      const recordId = `PK-${crypto.randomUUID()}`;
      const transports = Array.isArray(cred.response.transports)
        ? cred.response.transports.filter((t) => typeof t === 'string').slice(0, 8)
        : [];
      const insertResults = await env.DB.batch([
        env.DB.prepare(
          `INSERT INTO webauthn_credentials (id, user_id, credential_id, public_key_spki, algorithm, sign_count, label, transports_json, created_at)
           SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?
            WHERE (SELECT COUNT(*) FROM webauthn_credentials WHERE user_id=?) < 2`,
        ).bind(recordId, user.id, credentialId, bytesToBase64Url(spki), algorithm, signCount, label, JSON.stringify(transports), nowIso(), user.id),
        env.DB.prepare(
          `INSERT INTO audit_events (timestamp, actor_user_id, actor_email, action, target_id, details)
           SELECT ?, ?, ?, 'Registered Passkey', ?, ?
            WHERE EXISTS (SELECT 1 FROM webauthn_credentials WHERE id=? AND user_id=?)`,
        ).bind(nowIso(), user.id, user.email, recordId, `Registered ${algorithm} passkey (${label}).`, recordId, user.id),
      ]);
      if (!insertResults[0]?.meta?.changes) return fail('The two required Owner passkeys are already enrolled.', 409, 'PASSKEY_LIMIT_REACHED');
      return json({ ok: true, id: recordId, credentialId, algorithm, label }, 201);
    } catch (error) {
      const msg = error?.message || '';
      if (msg.includes('UNIQUE')) return fail('This passkey is already registered.', 409);
      return fail(msg || 'Invalid passkey registration payload.', 400);
    }
  }

  if (url.pathname === '/api/auth/passkey/auth/options' && request.method === 'POST') {
    if (!user) return fail('Authentication required.', 401);
    if (!admin) return fail('Owner passkeys are available only to Treasury administrators.', 403);
    if (!await checkOpsRateLimit(env, `passkey-auth:${user.id}`, 20, 900)) return fail('Too many passkey verification requests. Try again later.', 429, 'RATE_LIMITED');
    const resolved = resolveRpIdAndOrigin(request, env);
    if (!resolved) return fail('WebAuthn is not configured for this exact Treasury host.', 503, 'WEBAUTHN_ORIGIN_NOT_CONFIGURED');
    const { rpId, origin } = resolved;
    const creds = await env.DB.prepare('SELECT credential_id, transports_json FROM webauthn_credentials WHERE user_id=?').bind(user.id).all();
    const rows = creds.results || [];
    if (rows.length === 0) return fail('No passkey is enrolled for this account.', 404);
    const challenge = bytesToBase64Url(crypto.getRandomValues(new Uint8Array(32)));
    const id = `WCH-${crypto.randomUUID()}`;
    const now = Date.now();
    await env.DB.prepare(
      "INSERT INTO webauthn_challenges (id, user_id, purpose, challenge, rp_id, origin, expires_at_ms, created_at_ms) VALUES (?, ?, 'authenticate', ?, ?, ?, ?, ?)",
    ).bind(id, user.id, challenge, rpId, origin, now + WEBAUTHN_CHALLENGE_TTL_MS, now).run();
    return json({
      challengeId: id,
      options: {
        challenge,
        rpId,
        timeout: 60_000,
        userVerification: 'required',
        allowCredentials: rows.map((r) => ({
          type: 'public-key',
          id: r.credential_id,
          transports: safeJson(r.transports_json, []),
        })),
      },
    });
  }

  if (url.pathname === '/api/auth/passkey/auth/verify' && request.method === 'POST') {
    if (!user) return fail('Authentication required.', 401);
    if (!admin) return fail('Owner passkeys are available only to Treasury administrators.', 403);
    const body = await readJson(request, 32_768);
    const challengeId = typeof body?.challengeId === 'string' ? body.challengeId : '';
    const cred = body?.credential;
    if (!challengeId || !cred?.id || !cred?.response?.clientDataJSON || !cred?.response?.authenticatorData || !cred?.response?.signature) {
      return fail('Missing passkey assertion response fields.');
    }
    const now = Date.now();
    const ch = await env.DB.prepare(
      "SELECT * FROM webauthn_challenges WHERE id=? AND user_id=? AND purpose='authenticate' AND used_at_ms IS NULL AND expires_at_ms>?",
    ).bind(challengeId, user.id, now).first();
    if (!ch) return fail('Passkey challenge is invalid, expired, or already used.', 409);
    const consumed = await env.DB.prepare(
      'UPDATE webauthn_challenges SET used_at_ms=? WHERE id=? AND used_at_ms IS NULL',
    ).bind(now, ch.id).run();
    if (!consumed.meta?.changes) return fail('Passkey challenge was already consumed.', 409);

    const stored = await env.DB.prepare('SELECT * FROM webauthn_credentials WHERE credential_id=? AND user_id=?')
      .bind(String(cred.id), user.id).first();
    if (!stored) return fail('Unknown passkey credential.', 404);

    try {
      const clientDataBytes = base64UrlToBytes(cred.response.clientDataJSON);
      const clientData = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(clientDataBytes));
      if (clientData.type !== 'webauthn.get') return fail('Invalid WebAuthn ceremony type.', 400);
      if (!timingSafeEqualString(clientData.challenge, ch.challenge)) return fail('WebAuthn challenge mismatch.', 400);
      if (clientData.origin !== ch.origin) return fail('WebAuthn origin mismatch.', 400);

      const authData = base64UrlToBytes(cred.response.authenticatorData);
      if (authData.length < 37) return fail('Invalid authenticatorData.', 400);
      const expectedRpHash = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ch.rp_id)));
      if (!bytesEqual(authData.slice(0, 32), expectedRpHash)) return fail('WebAuthn RP ID hash mismatch.', 400);
      const flags = authData[32];
      if ((flags & 0x01) === 0) return fail('Authenticator user-present flag missing.', 400);
      if ((flags & 0x04) === 0) return fail('Authenticator user-verification flag missing.', 400);

      const newSignCount = ((authData[33] << 24) >>> 0) + (authData[34] << 16) + (authData[35] << 8) + authData[36];
      if ((stored.sign_count > 0 || newSignCount > 0) && newSignCount <= stored.sign_count) {
        return fail('Passkey signature counter regression detected.', 401, 'SIGN_COUNT_REGRESSION');
      }

      const clientDataHash = new Uint8Array(await crypto.subtle.digest('SHA-256', clientDataBytes));
      const signedBytes = concatBytes(authData, clientDataHash);
      const spkiBytes = base64UrlToBytes(stored.public_key_spki);
      const rawSig = base64UrlToBytes(cred.response.signature);

      const key = await crypto.subtle.importKey(
        'spki',
        spkiBytes,
        stored.algorithm === 'ES256'
          ? { name: 'ECDSA', namedCurve: 'P-256' }
          : { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
        false,
        ['verify'],
      );
      const sigForVerify = stored.algorithm === 'ES256' ? derEcdsaToP1363(rawSig) : rawSig;
      const valid = await crypto.subtle.verify(
        stored.algorithm === 'ES256' ? { name: 'ECDSA', hash: 'SHA-256' } : { name: 'RSASSA-PKCS1-v1_5' },
        key,
        sigForVerify,
        signedBytes,
      );
      if (!valid) return fail('Passkey signature verification failed.', 401);

      const verifiedAt = new Date(now).toISOString();
      await env.DB.batch([
        env.DB.prepare('UPDATE webauthn_credentials SET sign_count=?, last_used_at=? WHERE id=?').bind(newSignCount, verifiedAt, stored.id),
        auditStatement(env, user, 'Verified Passkey Step-Up', stored.id, `Verified ${stored.algorithm} passkey assertion.`),
      ]);
      return json({
        ok: true,
        id: stored.id,
        verifiedAt,
        stepUpValidUntil: new Date(now + PASSKEY_STEPUP_WINDOW_MS).toISOString(),
      });
    } catch (error) {
      return fail(error?.message || 'Invalid passkey assertion payload.', 400);
    }
  }

  return null;
}
