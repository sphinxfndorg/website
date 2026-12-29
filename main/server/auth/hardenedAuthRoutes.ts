import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type NextFunction, type Request, type Response } from 'express';
import { ipKeyGenerator, rateLimit as expressRateLimit } from 'express-rate-limit';
import QRCode from 'qrcode';
import {
  generatePassphrase,
  isValidPassphraseSyntax,
  normalizePassphrase,
  type Sips0003Wordlist,
} from '../../shared/sips0003.js';
import { buildOtpAuthUri, generateTotpSecret, verifyTotpCode } from './totp.js';
import { safeEqualString } from '../crypto/hashes.js';
import {
  clearLockout,
  consumeChallengeOnce,
  consumeUnusedRecoveryCode,
  createChallenge,
  createLostFactorHold,
  generateRecoveryCodes,
  getAuthUser,
  getLostFactorHold,
  getPasskeys,
  hashPassphrase,
  issueSession,
  listLostFactorHolds,
  listSecurityNotifications,
  OWNER_SESSION_TTL_MINUTES,
  passphraseFingerprintFromHash,
  recordFailedAttempt,
  recordSecurityNotification,
  removePasskey,
  restoreChallengeWithRetry,
  revokeAllUserSessions,
  revokeSessionToken,
  saveAuthUser,
  saveLostFactorHold,
  unwrapTotpSecret,
  USER_SESSION_TTL_MINUTES,
  verifyCsrfToken,
  verifyPassphraseHash,
  verifySessionToken,
  withUserLock,
  wrapTotpSecret,
  type AuthSessionRecord,
} from './hardenedAuthStore.js';
import {
  createPasskeyAuthOptions,
  createPasskeyRegistrationOptions,
  verifyAndStorePasskey,
  verifyPasskeyAuth,
} from './webauthnService.js';

export interface AuthenticatedUser {
  uid: string;
  email: string;
  name?: string;
  isOwner: boolean;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
      hardenedSession?: AuthSessionRecord;
      hardenedSessionToken?: string;
    }
  }
}

const FIREBASE_JWKS_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
const FIREBASE_JWKS_CACHE_MS = 60 * 60 * 1000;
const FIREBASE_JWKS_FORCE_COOLDOWN_MS = 30 * 1000;
const REG_CHALLENGE_TTL_MS = 15 * 60_000;

let jwksCache: { expiresAt: number; lastForcedAt: number; keys: Array<JsonWebKey & { kid?: string; alg?: string }> } = {
  expiresAt: 0,
  lastForcedAt: 0,
  keys: [],
};
let jwksInFlight: Promise<Array<JsonWebKey & { kid?: string; alg?: string }> | null> | null = null;

const __dirname = path.dirname(fileURLToPath(import.meta.url));
function resolveFirebaseProjectId(): string {
  if (process.env.FIREBASE_PROJECT_ID?.trim()) return process.env.FIREBASE_PROJECT_ID.trim();
  try {
    const cfgPath = path.resolve(__dirname, '../../firebase-applet-config.json');
    const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { projectId?: string };
    return parsed.projectId?.trim() || '';
  } catch {
    return '';
  }
}

export const STRICT_OWNER_EMAIL = 'owner@example.test';

if (
  process.env.OWNER_EMAIL &&
  process.env.OWNER_EMAIL.trim().toLowerCase() !== STRICT_OWNER_EMAIL
) {
  console.warn(
    `[Sphinx Auth] Ignoring OWNER_EMAIL override; owner privileges remain strictly locked to ${STRICT_OWNER_EMAIL}.`
  );
}

function getOwnerEmail(): string {
  return STRICT_OWNER_EMAIL;
}

function clientIp(req: Request): string {
  // Rely on Express req.ip (respects trust proxy = 1) rather than raw spoofable X-Forwarded-For headers.
  return req.ip || req.socket.remoteAddress || 'unknown';
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function rateLimit(action: string, maxPerMin: number) {
  return expressRateLimit({
    windowMs: 60_000,
    limit: maxPerMin,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    keyGenerator: (req) => `${action}:${req.user?.uid || 'anon'}:${ipKeyGenerator(clientIp(req))}`,
    message: { error: 'Too many requests. Please wait a moment and try again.' },
  });
}

async function fetchFirebaseJwks(forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && jwksCache.expiresAt > now && jwksCache.keys.length > 0) {
    return jwksCache.keys;
  }
  if (forceRefresh && now - jwksCache.lastForcedAt < FIREBASE_JWKS_FORCE_COOLDOWN_MS && jwksCache.keys.length > 0) {
    return jwksCache.keys;
  }
  if (jwksInFlight) {
    return jwksInFlight;
  }
  if (forceRefresh) {
    jwksCache.lastForcedAt = now;
  }
  jwksInFlight = (async () => {
    try {
      const response = await fetch(FIREBASE_JWKS_URL, {
        headers: { accept: 'application/json' },
        signal: AbortSignal.timeout(5000),
      });
      if (!response.ok) return jwksCache.keys.length > 0 ? jwksCache.keys : null;
      const body = (await response.json()) as { keys?: Array<JsonWebKey & { kid?: string; alg?: string }> };
      if (!Array.isArray(body?.keys)) return jwksCache.keys.length > 0 ? jwksCache.keys : null;
      const keys = body.keys.filter((k) => k?.kty === 'RSA' && k.kid && k.n && k.e);
      if (keys.length === 0) return jwksCache.keys.length > 0 ? jwksCache.keys : null;
      jwksCache = { expiresAt: Date.now() + FIREBASE_JWKS_CACHE_MS, lastForcedAt: jwksCache.lastForcedAt, keys };
      return keys;
    } finally {
      jwksInFlight = null;
    }
  })();
  return jwksInFlight;
}

function decodeJwtPart(part: string): Record<string, unknown> {
  return JSON.parse(Buffer.from(part, 'base64url').toString('utf8')) as Record<string, unknown>;
}

async function verifyFirebaseIdToken(token: string): Promise<AuthenticatedUser | null> {
  const projectId = resolveFirebaseProjectId();
  if (!projectId) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  let header: Record<string, unknown>;
  let claims: Record<string, unknown>;
  let signature: Buffer;
  try {
    header = decodeJwtPart(parts[0]);
    claims = decodeJwtPart(parts[1]);
    signature = Buffer.from(parts[2], 'base64url');
  } catch {
    return null;
  }

  const now = Math.floor(Date.now() / 1000);
  if (
    header.alg !== 'RS256' ||
    typeof header.kid !== 'string' ||
    claims.iss !== `https://securetoken.google.com/${projectId}` ||
    claims.aud !== projectId ||
    typeof claims.exp !== 'number' ||
    !Number.isFinite(claims.exp) ||
    claims.exp <= now ||
    typeof claims.iat !== 'number' ||
    !Number.isFinite(claims.iat) ||
    claims.iat > now + 60 ||
    claims.exp <= claims.iat ||
    (claims.auth_time !== undefined &&
      (typeof claims.auth_time !== 'number' ||
        !Number.isFinite(claims.auth_time) ||
        claims.auth_time > now + 60)) ||
    claims.email_verified !== true ||
    typeof claims.sub !== 'string' ||
    claims.sub.length === 0 ||
    claims.sub.length > 128 ||
    typeof claims.email !== 'string' ||
    claims.email.length === 0
  ) {
    return null;
  }

  let keys = await fetchFirebaseJwks(false);
  let jwk = keys?.find((k) => k.kid === header.kid);
  if (!jwk) {
    keys = await fetchFirebaseJwks(true);
    jwk = keys?.find((k) => k.kid === header.kid);
  }
  if (!jwk) return null;

  try {
    const publicKey = crypto.createPublicKey({ key: jwk as crypto.JsonWebKey, format: 'jwk' });
    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${parts[0]}.${parts[1]}`);
    verifier.end();
    if (!verifier.verify(publicKey, signature)) return null;
  } catch {
    return null;
  }

  const email = claims.email.trim().toLowerCase();
  const firebaseClaim =
    claims.firebase && typeof claims.firebase === 'object'
      ? (claims.firebase as Record<string, unknown>)
      : null;
  const signInProvider =
    firebaseClaim && typeof firebaseClaim.sign_in_provider === 'string'
      ? firebaseClaim.sign_in_provider
      : '';
  const ownerEmail = getOwnerEmail();
  // Owner privileges require cryptographically verified Google Sign-In matching OWNER_EMAIL exactly.
  const isOwner = Boolean(
    ownerEmail &&
      signInProvider === 'google.com' &&
      safeEqualString(email, ownerEmail)
  );

  return {
    uid: claims.sub,
    email,
    name: typeof claims.name === 'string' ? claims.name : undefined,
    isOwner,
  };
}

export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  const authHeader = req.headers.authorization || '';
  const match = /^Bearer ([A-Za-z0-9._-]{10,8192})$/.exec(authHeader);
  if (!match) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  try {
    const user = await verifyFirebaseIdToken(match[1]);
    if (!user) {
      res.status(401).json({ error: 'Invalid, expired, or unverified Firebase session.' });
      return;
    }
    req.user = user;
    next();
  } catch {
    res.status(503).json({ error: 'Identity verification service temporarily unavailable.' });
  }
}

export const SESSION_COOKIE_NAME = 'sphinx_auth_session';
export const CSRF_COOKIE_NAME = 'sphinx_auth_csrf';

function parseCookies(req: Request): Map<string, string> {
  const header = req.headers.cookie;
  const map = new Map<string, string>();
  if (!header) return map;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    if (!key) continue;
    const rawVal = part.slice(idx + 1).trim();
    try {
      map.set(key, decodeURIComponent(rawVal));
    } catch {
      map.set(key, rawVal);
    }
  }
  return map;
}

function cookieAttributes(req: Request, maxAgeSeconds: number, httpOnly: boolean): string {
  const isIframe =
    String(req.headers['sec-fetch-dest'] || '').toLowerCase() === 'iframe' ||
    process.env.COOKIE_SAMESITE?.toLowerCase() === 'none';
  const sameSite = isIframe ? 'SameSite=None; Partitioned' : 'SameSite=Strict';
  const parts = [`Path=/`, `Max-Age=${maxAgeSeconds}`, 'Secure', sameSite];
  if (httpOnly) parts.push('HttpOnly');
  return parts.join('; ');
}

function setSessionCookies(
  req: Request,
  res: Response,
  token: string,
  csrfToken: string,
  ttlMinutes: number
): void {
  const maxAge = Math.max(60, Math.floor(ttlMinutes * 60));
  res.append(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; ${cookieAttributes(req, maxAge, true)}`
  );
  res.append(
    'Set-Cookie',
    `${CSRF_COOKIE_NAME}=${encodeURIComponent(csrfToken)}; ${cookieAttributes(req, maxAge, false)}`
  );
}

function clearSessionCookies(req: Request, res: Response): void {
  res.append(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=; ${cookieAttributes(req, 0, true)}`
  );
  res.append(
    'Set-Cookie',
    `${CSRF_COOKIE_NAME}=; ${cookieAttributes(req, 0, false)}`
  );
}

function extractSessionCredential(req: Request): { token: string; fromCookie: boolean } {
  const cookies = parseCookies(req);
  const sessionCookie = cookies.get(SESSION_COOKIE_NAME);
  if (sessionCookie) {
    return { token: sessionCookie, fromCookie: true };
  }
  const headerToken = String(req.headers['x-sphinx-auth-session'] || '').trim();
  return { token: headerToken, fromCookie: false };
}

function verifyCookieOriginAndCsrf(req: Request, session: AuthSessionRecord): boolean {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return true;
  const originHeader = typeof req.headers.origin === 'string' ? req.headers.origin : '';
  if (!originHeader) {
    return false;
  }
  try {
    const parsedOrigin = new URL(originHeader);
    if (parsedOrigin.protocol !== 'https:' && parsedOrigin.protocol !== 'http:') {
      return false;
    }
    const allowedOrigins = new Set<string>();
    if (process.env.APP_URL) {
      allowedOrigins.add(new URL(process.env.APP_URL).origin);
    }
    if (process.env.ALLOWED_ORIGIN) {
      for (const raw of process.env.ALLOWED_ORIGIN.split(',')) {
        const trimmed = raw.trim();
        if (trimmed) allowedOrigins.add(new URL(trimmed).origin);
      }
    }
    if (allowedOrigins.size > 0) {
      if (!allowedOrigins.has(parsedOrigin.origin)) return false;
    } else {
      const hostHeader = String(req.headers.host || '').trim();
      if (!hostHeader || parsedOrigin.host !== hostHeader) return false;
    }
  } catch {
    return false;
  }
  const cookies = parseCookies(req);
  const csrfCookie = cookies.get(CSRF_COOKIE_NAME) || '';
  const csrfHeader = String(req.headers['x-csrf-token'] || '').trim();
  if (!csrfCookie || !csrfHeader || !safeEqualString(csrfCookie, csrfHeader)) {
    return false;
  }
  return verifyCsrfToken(session, csrfHeader);
}

export function isOwnerPasskeyRequired(): boolean {
  return process.env.OWNER_REQUIRE_PASSKEY !== 'false';
}

export function getTreasuryApproverEmails(): string[] {
  const extra = (process.env.TREASURY_APPROVER_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return [...new Set([getOwnerEmail(), ...extra])];
}

export function requireHardenedSession(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const { token, fromCookie } = extractSessionCredential(req);
  const session = verifySessionToken(token, req.user.uid);
  if (
    !session ||
    !safeEqualString(session.email, req.user.email) ||
    session.isOwner !== req.user.isOwner
  ) {
    res.status(403).json({
      code: 'MFA_SESSION_REQUIRED',
      error: 'Please unlock your session with your passkey or authenticator.',
    });
    return;
  }
  if (fromCookie && !verifyCookieOriginAndCsrf(req, session)) {
    res.status(403).json({
      code: 'CSRF_VALIDATION_FAILED',
      error: 'CSRF verification failed. Refresh the page and try again.',
    });
    return;
  }
  req.hardenedSession = session;
  req.hardenedSessionToken = token;
  next();
}

export function requireOwner(req: Request, res: Response, next: NextFunction): void {
  const ownerEmail = getOwnerEmail();
  if (
    !req.user?.isOwner ||
    !req.hardenedSession?.isOwner ||
    !ownerEmail ||
    !safeEqualString(req.user.email, ownerEmail) ||
    !safeEqualString(req.hardenedSession.email, req.user.email)
  ) {
    res.status(403).json({ error: 'Owner / Administrator privileges are required.' });
    return;
  }
  if (isOwnerPasskeyRequired() && !req.hardenedSession.phishingResistant) {
    res.status(403).json({
      code: 'OWNER_PASSKEY_REQUIRED',
      error: 'Owner access requires a hardware key or passkey session.',
    });
    return;
  }
  next();
}

export function requireTreasuryApprover(req: Request, res: Response, next: NextFunction): void {
  const allowed = getTreasuryApproverEmails();
  const userEmail = req.user?.email.toLowerCase() || '';
  if (!req.user || !req.hardenedSession || !allowed.includes(userEmail)) {
    res.status(403).json({ error: 'Treasury approver privileges are required.' });
    return;
  }
  if (req.user.isOwner && isOwnerPasskeyRequired() && !req.hardenedSession.phishingResistant) {
    res.status(403).json({
      code: 'OWNER_PASSKEY_REQUIRED',
      error: 'Owner treasury approvals require a hardware key or passkey session.',
    });
    return;
  }
  next();
}

export function createHardenedAuthRouter() {
  const router = express.Router();
  // Pre-auth IP rate limit prevents unauthenticated JWT/JWKS flooding.
  router.use(expressRateLimit({
    windowMs: 60_000,
    limit: 120,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    keyGenerator: (req) => `preauth:${ipKeyGenerator(clientIp(req))}`,
    message: { error: 'Too many requests. Please wait a moment and try again.' },
  }));
  router.use(requireAuth);
  router.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD' && req.body !== undefined && !isPlainObject(req.body)) {
      res.status(400).json({ error: 'Request body must be a JSON object.' });
      return;
    }
    next();
  });

  router.get('/status', rateLimit('status', 60), (req, res) => {
    const user = req.user!;
    const record = getAuthUser(user.uid);
    const { token } = extractSessionCredential(req);
    const rawSession = token ? verifySessionToken(token, user.uid) : null;
    const session =
      rawSession &&
      safeEqualString(rawSession.email, user.email) &&
      rawSession.isOwner === user.isOwner
        ? rawSession
        : null;
    const passkeys = getPasskeys(user.uid);
    const ttlMinutes = user.isOwner ? OWNER_SESSION_TTL_MINUTES : USER_SESSION_TTL_MINUTES;

    res.json({
      enrolled: Boolean(record?.enrolled),
      sessionValid: Boolean(session),
      isOwner: user.isOwner,
      email: user.email,
      wordlist: record?.wordlist || 'english',
      passphraseFingerprint: record?.passphraseFingerprint || null,
      remainingRecoveryCodes: record
        ? record.recoveryCodes.filter((c) => !c.used).length
        : 0,
      sessionExpiresAt: session?.expiresAt || null,
      sessionTtlMinutes: ttlMinutes,
      authMethod: session?.authMethod || null,
      phishingResistant: Boolean(session?.phishingResistant),
      ownerPasskeyRequired: user.isOwner && isOwnerPasskeyRequired(),
      passkeysCount: passkeys.length,
      pendingRecoveryHolds: listLostFactorHolds(user.uid).filter(
        (h) => h.status !== 'completed' && h.status !== 'cancelled'
      ),
      securityNotifications: listSecurityNotifications(user.uid).slice(0, 10),
    });
  });

  // ── Registration Step 1: Generate 12-word SIPS-0003 recovery passphrase ──
  router.post('/register/passphrase', rateLimit('reg-phrase', 15), async (req, res) => {
    const user = req.user!;
    const wordlist: Sips0003Wordlist = req.body?.wordlist === 'bahasa' ? 'bahasa' : 'english';
    const existing = getAuthUser(user.uid);
    if (existing?.enrolled) {
      res.status(409).json({ error: 'Account is already enrolled.' });
      return;
    }
    const phrase = generatePassphrase(wordlist);
    const normalized = normalizePassphrase(phrase);
    const passphraseHash = await hashPassphrase(normalized);
    const challenge = createChallenge(
      user.uid,
      'reg',
      {
        stage: 'passphrase',
        wordlist,
        passphraseHash,
        passphraseFingerprint: passphraseFingerprintFromHash(passphraseHash),
      },
      REG_CHALLENGE_TTL_MS
    );

    res.json({
      challengeId: challenge.id,
      passphrase: phrase,
      wordlist,
      passphraseFingerprint: challenge.payload.passphraseFingerprint,
    });
  });

  // ── Registration Step 2: Initialize 160-bit TOTP authenticator + QR code ──
  router.post('/register/totp-init', rateLimit('reg-totp', 15), async (req, res) => {
    const user = req.user!;
    if (getAuthUser(user.uid)?.enrolled) {
      res.status(409).json({ error: 'Account is already enrolled.' });
      return;
    }
    const challengeId = typeof req.body?.challengeId === 'string' ? req.body.challengeId.trim() : '';
    const rawPassphrase = typeof req.body?.passphrase === 'string' ? req.body.passphrase : '';
    const prev = consumeChallengeOnce(challengeId, user.uid, 'reg');
    if (!prev || !prev.payload.passphraseHash) {
      res.status(400).json({ error: 'Passphrase challenge expired. Please restart registration.' });
      return;
    }

    // Server-enforced proof of backup: user must re-enter the exact generated 12-word passphrase
    const expectedWordlist = (prev.payload.wordlist as Sips0003Wordlist) || 'english';
    const normalized = normalizePassphrase(rawPassphrase);
    const phraseOk =
      isValidPassphraseSyntax(normalized, expectedWordlist) &&
      (await verifyPassphraseHash(normalized, String(prev.payload.passphraseHash)));
    if (!phraseOk) {
      const restored = restoreChallengeWithRetry(prev, 5, 5 * 60_000);
      res.status(400).json({
        error: restored
          ? 'Re-entered passphrase does not match. Please enter all 12 words in exact order.'
          : 'Too many invalid passphrase confirmation attempts. Please restart registration.',
      });
      return;
    }

    const secret = generateTotpSecret();
    const otpauthUrl = buildOtpAuthUri(user.email, secret);
    const qrDataUrl = await QRCode.toDataURL(otpauthUrl, { width: 240, margin: 2 });

    const nextChallenge = createChallenge(
      user.uid,
      'reg',
      {
        ...prev.payload,
        stage: 'totp',
        totpSecretWrapped: wrapTotpSecret(secret),
      },
      REG_CHALLENGE_TTL_MS
    );

    res.json({
      challengeId: nextChallenge.id,
      secret,
      otpauthUrl,
      qrDataUrl,
    });
  });

  // ── Registration Step 3: Verify TOTP, save user, issue recovery codes + session ──
  router.post('/register/complete', rateLimit('reg-complete', 10), async (req, res) => {
    const user = req.user!;
    const challengeId = typeof req.body?.challengeId === 'string' ? req.body.challengeId.trim() : '';
    const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';

    await withUserLock(user.uid, async () => {
      if (getAuthUser(user.uid)?.enrolled) {
        res.status(409).json({ error: 'Account is already enrolled.' });
        return;
      }
      const challenge = consumeChallengeOnce(challengeId, user.uid, 'reg');
      if (!challenge || typeof challenge.payload.totpSecretWrapped !== 'string') {
        res.status(400).json({ error: 'Registration session expired. Please start again.' });
        return;
      }
      const secret = unwrapTotpSecret(challenge.payload.totpSecretWrapped);
      const totpCheck = verifyTotpCode(secret, code);
      if (!totpCheck.valid) {
        // Restore the SAME challenge ID so the user can retry a typo (capped at 5 attempts).
        const restored = restoreChallengeWithRetry(challenge, 5, 5 * 60_000);
        res.status(400).json({
          error: restored
            ? 'Invalid 6-digit authenticator code.'
            : 'Too many invalid attempts. Please restart registration.',
        });
        return;
      }

      const { plaintext, records } = await generateRecoveryCodes(10);
      saveAuthUser({
        uid: user.uid,
        email: user.email,
        enrolled: true,
        wordlist: (challenge.payload.wordlist as Sips0003Wordlist) || 'english',
        passphraseFingerprint: String(challenge.payload.passphraseFingerprint),
        passphraseHash: String(challenge.payload.passphraseHash),
        totpSecretWrapped: challenge.payload.totpSecretWrapped,
        lastUsedTotpStep: totpCheck.step,
        recoveryCodes: records,
        failedAttempts: 0,
        lockoutLevel: 0,
        lockedUntilMs: 0,
        sessions: [],
        updatedAt: new Date().toISOString(),
      });

      const issued = issueSession({
        uid: user.uid,
        email: user.email,
        isOwner: user.isOwner,
        authMethod: 'registration',
        phishingResistant: false,
      });
      setSessionCookies(req, res, issued.token, issued.csrfToken, issued.ttlMinutes);

      res.status(201).json({
        sessionToken: issued.token,
        csrfToken: issued.csrfToken,
        expiresAt: issued.session.expiresAt,
        sessionTtlMinutes: issued.ttlMinutes,
        recoveryCodes: plaintext,
        passphraseFingerprint: String(challenge.payload.passphraseFingerprint),
        isOwner: user.isOwner,
        ownerPasskeyRequired: user.isOwner && isOwnerPasskeyRequired(),
      });
    });
  });

  // ── Login via Passphrase + TOTP ──
  router.post('/login/verify', rateLimit('login-verify', 12), async (req, res) => {
    const user = req.user!;
    const rawPhrase = typeof req.body?.passphrase === 'string' ? req.body.passphrase : '';
    const totpCode = typeof req.body?.code === 'string' ? req.body.code : '';

    await withUserLock(user.uid, async () => {
      const record = getAuthUser(user.uid);
      if (!record?.enrolled) {
        res.status(404).json({ error: 'Account has not completed security setup.' });
        return;
      }
      if (record.lockedUntilMs > Date.now()) {
        const waitSec = Math.ceil((record.lockedUntilMs - Date.now()) / 1000);
        res.status(429).json({ error: `Account temporarily locked. Try again in ${waitSec}s.` });
        return;
      }

      const normalized = normalizePassphrase(rawPhrase);
      const validSyntax = isValidPassphraseSyntax(normalized, record.wordlist);
      const phraseOk = validSyntax && (await verifyPassphraseHash(normalized, record.passphraseHash));
      const secret = unwrapTotpSecret(record.totpSecretWrapped);
      const totpCheck = verifyTotpCode(secret, totpCode, record.lastUsedTotpStep);

      if (!phraseOk || !totpCheck.valid) {
        const { lockedUntilMs } = recordFailedAttempt(record);
        const msg = totpCheck.replayed
          ? 'That authenticator code was already used. Wait for the next code.'
          : lockedUntilMs > Date.now()
            ? 'Too many failed attempts. Account temporarily locked.'
            : 'Invalid recovery phrase or authenticator code.';
        res.status(401).json({ error: msg });
        return;
      }

      record.lastUsedTotpStep = totpCheck.step;
      clearLockout(record);

      const issued = issueSession({
        uid: user.uid,
        email: user.email,
        isOwner: user.isOwner,
        authMethod: 'totp',
        phishingResistant: false,
      });
      setSessionCookies(req, res, issued.token, issued.csrfToken, issued.ttlMinutes);

      res.json({
        sessionToken: issued.token,
        csrfToken: issued.csrfToken,
        expiresAt: issued.session.expiresAt,
        sessionTtlMinutes: issued.ttlMinutes,
        isOwner: user.isOwner,
        ownerPasskeyRequired: user.isOwner && isOwnerPasskeyRequired(),
      });
    });
  });

  // ── Login via Passphrase + Unused Recovery Code ──
  router.post('/login/recovery', rateLimit('login-recovery', 8), async (req, res) => {
    const user = req.user!;
    const rawPhrase = typeof req.body?.passphrase === 'string' ? req.body.passphrase : '';
    const recoveryCode = typeof req.body?.recoveryCode === 'string' ? req.body.recoveryCode : '';

    await withUserLock(user.uid, async () => {
      const record = getAuthUser(user.uid);
      if (!record?.enrolled) {
        res.status(404).json({ error: 'Account has not completed security setup.' });
        return;
      }
      if (record.lockedUntilMs > Date.now()) {
        const waitSec = Math.ceil((record.lockedUntilMs - Date.now()) / 1000);
        res.status(429).json({ error: `Account temporarily locked. Try again in ${waitSec}s.` });
        return;
      }
      const normalized = normalizePassphrase(rawPhrase);
      const phraseOk =
        isValidPassphraseSyntax(normalized, record.wordlist) &&
        (await verifyPassphraseHash(normalized, record.passphraseHash));
      const codeOk = phraseOk && (await consumeUnusedRecoveryCode(record, recoveryCode));
      if (!phraseOk || !codeOk) {
        const { lockedUntilMs } = recordFailedAttempt(record);
        const msg =
          lockedUntilMs > Date.now()
            ? 'Too many failed attempts. Account temporarily locked.'
            : 'Invalid passphrase or recovery code.';
        res.status(401).json({ error: msg });
        return;
      }

      clearLockout(record);
      const issued = issueSession({
        uid: user.uid,
        email: user.email,
        isOwner: user.isOwner,
        authMethod: 'recovery_code',
        phishingResistant: false,
      });
      setSessionCookies(req, res, issued.token, issued.csrfToken, issued.ttlMinutes);
      res.json({
        sessionToken: issued.token,
        csrfToken: issued.csrfToken,
        expiresAt: issued.session.expiresAt,
        sessionTtlMinutes: issued.ttlMinutes,
        remainingRecoveryCodes: record.recoveryCodes.filter((c) => !c.used).length,
        isOwner: user.isOwner,
        ownerPasskeyRequired: user.isOwner && isOwnerPasskeyRequired(),
      });
    });
  });

  // ── Lost Phrase Recovery (TOTP + Recovery Code + 48-hour Security Hold + Notification) ──
  router.post('/recover/passphrase/start', rateLimit('recover-phrase', 6), async (req, res) => {
    const user = req.user!;
    const totpCode = typeof req.body?.code === 'string' ? req.body.code : '';
    const recoveryCode = typeof req.body?.recoveryCode === 'string' ? req.body.recoveryCode : '';
    const requestedWordlist: Sips0003Wordlist | undefined =
      req.body?.wordlist === 'bahasa' || req.body?.wordlist === 'english'
        ? req.body.wordlist
        : undefined;

    await withUserLock(user.uid, async () => {
      const record = getAuthUser(user.uid);
      if (!record?.enrolled) {
        res.status(404).json({ error: 'Account not enrolled.' });
        return;
      }
      if (record.lockedUntilMs > Date.now()) {
        const waitSec = Math.ceil((record.lockedUntilMs - Date.now()) / 1000);
        res.status(429).json({ error: `Account temporarily locked. Try again in ${waitSec}s.` });
        return;
      }
      const secret = unwrapTotpSecret(record.totpSecretWrapped);
      const totpCheck = verifyTotpCode(secret, totpCode, record.lastUsedTotpStep);
      const codeOk = totpCheck.valid && (await consumeUnusedRecoveryCode(record, recoveryCode));
      if (!totpCheck.valid || !codeOk) {
        const { lockedUntilMs } = recordFailedAttempt(record);
        const msg = totpCheck.replayed
          ? 'That authenticator code was already used. Wait for the next code.'
          : lockedUntilMs > Date.now()
            ? 'Too many failed attempts. Account temporarily locked.'
            : 'Invalid authenticator code or recovery code.';
        res.status(401).json({ error: msg });
        return;
      }
      record.lastUsedTotpStep = totpCheck.step;
      saveAuthUser(record);

      const wordlist: Sips0003Wordlist = requestedWordlist || record.wordlist;
      const newPhrase = generatePassphrase(wordlist);
      const normalized = normalizePassphrase(newPhrase);
      const pendingPassphraseHash = await hashPassphrase(normalized);
      const hold = createLostFactorHold({
        uid: user.uid,
        email: user.email,
        kind: 'passphrase_reset',
        reason: 'User initiated passphrase recovery with TOTP + recovery code.',
        wordlist,
        pendingPassphraseHash,
        pendingPassphraseFingerprint: passphraseFingerprintFromHash(pendingPassphraseHash),
      });
      res.status(202).json({
        challengeId: hold.id,
        holdId: hold.id,
        status: hold.status,
        holdUntil: hold.holdUntil,
        passphrase: newPhrase,
        wordlist,
        passphraseFingerprint: hold.pendingPassphraseFingerprint,
        notice: `Recovery hold started. For your protection, the new passphrase takes effect after 48 hours (${hold.holdUntil}).`,
      });
    });
  });

  router.post('/recover/passphrase/confirm', rateLimit('recover-phrase-confirm', 6), async (req, res) => {
    const user = req.user!;
    const holdId = String(req.body?.holdId || req.body?.challengeId || '').trim();

    await withUserLock(user.uid, async () => {
      const hold = getLostFactorHold(holdId);
      const record = getAuthUser(user.uid);
      if (!hold || hold.uid !== user.uid || hold.kind !== 'passphrase_reset' || !record) {
        res.status(400).json({ error: 'Recovery hold not found.' });
        return;
      }
      if (hold.status === 'cancelled' || hold.status === 'completed') {
        res.status(409).json({ error: `Recovery hold is already ${hold.status}.` });
        return;
      }
      if (Date.now() < hold.holdUntilMs) {
        res.status(423).json({
          code: 'RECOVERY_HOLD_ACTIVE',
          holdUntil: hold.holdUntil,
          error: `48-hour security hold is still active until ${hold.holdUntil}.`,
        });
        return;
      }
      if (hold.wordlist === 'bahasa' || hold.wordlist === 'english') {
        record.wordlist = hold.wordlist;
      }
      record.passphraseHash = String(hold.pendingPassphraseHash);
      record.passphraseFingerprint = String(hold.pendingPassphraseFingerprint);
      clearLockout(record);
      saveAuthUser(record);
      hold.status = 'completed';
      hold.completedAt = new Date().toISOString();
      saveLostFactorHold(hold);
      recordSecurityNotification({
        uid: user.uid,
        email: user.email,
        event: 'PASSPHRASE_RECOVERY_COMPLETED',
        message: `Recovery hold ${hold.id} completed; previous sessions revoked.`,
      });
      revokeAllUserSessions(user.uid);

      const issued = issueSession({
        uid: user.uid,
        email: user.email,
        isOwner: user.isOwner,
        authMethod: 'recovery_code',
        phishingResistant: false,
      });
      setSessionCookies(req, res, issued.token, issued.csrfToken, issued.ttlMinutes);
      res.json({
        sessionToken: issued.token,
        csrfToken: issued.csrfToken,
        expiresAt: issued.session.expiresAt,
        passphraseFingerprint: record.passphraseFingerprint,
      });
    });
  });

  // ── Lost All Factors: Identity Review + Notification + 48-hour Hold ──
  router.post('/recover/lost-factors', rateLimit('lost-factors', 5), (req, res) => {
    const user = req.user!;
    const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : '';
    if (reason.length < 10) {
      res.status(400).json({ error: 'Provide a short reason explaining the lost factors (at least 10 characters).' });
      return;
    }
    const hold = createLostFactorHold({
      uid: user.uid,
      email: user.email,
      kind: 'lost_all_factors',
      reason,
    });
    res.status(202).json({
      holdId: hold.id,
      status: hold.status,
      holdUntil: hold.holdUntil,
      notice: `Identity review requested. An owner must verify your identity and the 48-hour hold must elapse (${hold.holdUntil}) before resetting factors.`,
    });
  });

  router.post('/recover/lost-factors/cancel', rateLimit('lost-factors-cancel', 10), (req, res) => {
    const user = req.user!;
    const holdId = String(req.body?.holdId || '').trim();
    const hold = getLostFactorHold(holdId);
    if (!hold || hold.uid !== user.uid) {
      res.status(404).json({ error: 'Recovery hold not found.' });
      return;
    }
    if (hold.status === 'completed' || hold.status === 'cancelled') {
      res.status(409).json({ error: `Recovery hold is already ${hold.status}.` });
      return;
    }
    hold.status = 'cancelled';
    saveLostFactorHold(hold);
    recordSecurityNotification({
      uid: user.uid,
      email: user.email,
      event: 'RECOVERY_HOLD_CANCELLED',
      message: `Security recovery hold ${hold.id} was cancelled by the account holder.`,
    });
    res.json({ ok: true, holdId: hold.id, status: hold.status });
  });

  router.post('/recover/lost-factors/complete', rateLimit('lost-factors-complete', 6), async (req, res) => {
    const user = req.user!;
    const holdId = String(req.body?.holdId || '').trim();
    await withUserLock(user.uid, async () => {
      const hold = getLostFactorHold(holdId);
      if (!hold || hold.uid !== user.uid || hold.kind !== 'lost_all_factors') {
        res.status(404).json({ error: 'Lost-factor recovery hold not found.' });
        return;
      }
      if (hold.status !== 'approved_waiting_hold') {
        res.status(403).json({
          code: 'IDENTITY_REVIEW_REQUIRED',
          error: 'Owner identity review approval is required before completing recovery.',
        });
        return;
      }
      if (Date.now() < hold.holdUntilMs) {
        res.status(423).json({
          code: 'RECOVERY_HOLD_ACTIVE',
          holdUntil: hold.holdUntil,
          error: `48-hour security hold is still active until ${hold.holdUntil}.`,
        });
        return;
      }
      const record = getAuthUser(user.uid);
      if (record) {
        record.enrolled = false;
        record.recoveryCodes = [];
        saveAuthUser(record);
      }
      revokeAllUserSessions(user.uid);
      clearSessionCookies(req, res);
      hold.status = 'completed';
      hold.completedAt = new Date().toISOString();
      saveLostFactorHold(hold);
      recordSecurityNotification({
        uid: user.uid,
        email: user.email,
        event: 'LOST_FACTOR_RESET_COMPLETED',
        message: `Account security factors reset after owner identity review and 48-hour hold (${hold.id}). Re-enrollment required.`,
      });
      res.json({ ok: true, status: 're_enrollment_required' });
    });
  });

  router.get('/owner/recoveries', requireHardenedSession, requireOwner, rateLimit('owner-rec-list', 60), (_req, res) => {
    res.json({ holds: listLostFactorHolds() });
  });

  router.post('/owner/recoveries/:holdId/approve', requireHardenedSession, requireOwner, rateLimit('owner-rec-approve', 20), (req, res) => {
    const holdId = String(req.params.holdId || '').trim();
    const hold = getLostFactorHold(holdId);
    if (!hold || hold.kind !== 'lost_all_factors') {
      res.status(404).json({ error: 'Lost-factor recovery request not found.' });
      return;
    }
    if (hold.status !== 'pending_review_and_hold') {
      res.status(409).json({ error: `Recovery request cannot be approved from status ${hold.status}.` });
      return;
    }
    hold.status = 'approved_waiting_hold';
    hold.identityReviewedByEmail = req.user!.email;
    hold.identityReviewedAt = new Date().toISOString();
    saveLostFactorHold(hold);
    recordSecurityNotification({
      uid: hold.uid,
      email: hold.email,
      event: 'LOST_FACTOR_IDENTITY_APPROVED',
      message: `Identity review approved for ${hold.id}. Reset unlocks after ${hold.holdUntil}.`,
    });
    res.json({ hold });
  });

  // ── Session-Protected Rotation & Recovery Code Regeneration ──
  router.post(
    '/recovery-codes/regenerate',
    requireHardenedSession,
    rateLimit('regen-codes', 6),
    async (req, res) => {
      const user = req.user!;
      const totpCode = typeof req.body?.code === 'string' ? req.body.code : '';
      await withUserLock(user.uid, async () => {
        const record = getAuthUser(user.uid);
        if (!record) {
          res.status(404).json({ error: 'Account not enrolled.' });
          return;
        }
        if (record.lockedUntilMs > Date.now()) {
          const waitSec = Math.ceil((record.lockedUntilMs - Date.now()) / 1000);
          res.status(429).json({ error: `Account temporarily locked. Try again in ${waitSec}s.` });
          return;
        }
        const secret = unwrapTotpSecret(record.totpSecretWrapped);
        const totpCheck = verifyTotpCode(secret, totpCode, record.lastUsedTotpStep);
        if (!totpCheck.valid) {
          recordFailedAttempt(record);
          res.status(401).json({
            error: totpCheck.replayed
              ? 'That authenticator code was already used. Wait for the next code.'
              : 'Valid authenticator code required.',
          });
          return;
        }
        const { plaintext, records } = await generateRecoveryCodes(10);
        record.lastUsedTotpStep = totpCheck.step;
        clearLockout(record);
        record.recoveryCodes = records;
        saveAuthUser(record);
        res.json({ recoveryCodes: plaintext });
      });
    }
  );

  router.post(
    '/passphrase/rotate/start',
    requireHardenedSession,
    rateLimit('rot-phrase', 6),
    async (req, res) => {
      const user = req.user!;
      const totpCode = typeof req.body?.code === 'string' ? req.body.code : '';
      await withUserLock(user.uid, async () => {
        const record = getAuthUser(user.uid);
        if (!record) {
          res.status(404).json({ error: 'Account not enrolled.' });
          return;
        }
        if (record.lockedUntilMs > Date.now()) {
          const waitSec = Math.ceil((record.lockedUntilMs - Date.now()) / 1000);
          res.status(429).json({ error: `Account temporarily locked. Try again in ${waitSec}s.` });
          return;
        }
        const secret = unwrapTotpSecret(record.totpSecretWrapped);
        const totpCheck = verifyTotpCode(secret, totpCode, record.lastUsedTotpStep);
        if (!totpCheck.valid) {
          recordFailedAttempt(record);
          res.status(401).json({
            error: totpCheck.replayed
              ? 'That authenticator code was already used. Wait for the next code.'
              : 'Valid 6-digit authenticator code required to rotate your passphrase.',
          });
          return;
        }
        record.lastUsedTotpStep = totpCheck.step;
        clearLockout(record);

        const phrase = generatePassphrase(record.wordlist);
        const normalized = normalizePassphrase(phrase);
        const passphraseHash = await hashPassphrase(normalized);
        const challenge = createChallenge(
          user.uid,
          'rotp',
          {
            passphraseHash,
            passphraseFingerprint: passphraseFingerprintFromHash(passphraseHash),
          },
          REG_CHALLENGE_TTL_MS
        );
        res.json({
          challengeId: challenge.id,
          passphrase: phrase,
          passphraseFingerprint: challenge.payload.passphraseFingerprint,
        });
      });
    }
  );

  router.post(
    '/passphrase/rotate/confirm',
    requireHardenedSession,
    rateLimit('rot-phrase-confirm', 6),
    async (req, res) => {
      const user = req.user!;
      const challengeId = typeof req.body?.challengeId === 'string' ? req.body.challengeId.trim() : '';
      await withUserLock(user.uid, async () => {
        const challenge = consumeChallengeOnce(challengeId, user.uid, 'rotp');
        const record = getAuthUser(user.uid);
        if (!challenge || !record) {
          res.status(400).json({ error: 'Rotation challenge expired.' });
          return;
        }
        record.passphraseHash = String(challenge.payload.passphraseHash);
        record.passphraseFingerprint = String(challenge.payload.passphraseFingerprint);
        saveAuthUser(record);
        revokeAllUserSessions(user.uid);
        const issued = issueSession({
          uid: user.uid,
          email: user.email,
          isOwner: user.isOwner,
          authMethod: 'totp',
          phishingResistant: req.hardenedSession?.phishingResistant ?? false,
        });
        setSessionCookies(req, res, issued.token, issued.csrfToken, issued.ttlMinutes);
        res.json({
          sessionToken: issued.token,
          csrfToken: issued.csrfToken,
          expiresAt: issued.session.expiresAt,
          passphraseFingerprint: record.passphraseFingerprint,
        });
      });
    }
  );

  router.post(
    '/totp/rotate/start',
    requireHardenedSession,
    rateLimit('rot-totp', 6),
    async (req, res) => {
      const user = req.user!;
      const rawPhrase = typeof req.body?.passphrase === 'string' ? req.body.passphrase : '';
      const oldCode = typeof req.body?.code === 'string' ? req.body.code : '';
      await withUserLock(user.uid, async () => {
        const record = getAuthUser(user.uid);
        if (!record) {
          res.status(404).json({ error: 'Account not enrolled.' });
          return;
        }
        if (record.lockedUntilMs > Date.now()) {
          const waitSec = Math.ceil((record.lockedUntilMs - Date.now()) / 1000);
          res.status(429).json({ error: `Account temporarily locked. Try again in ${waitSec}s.` });
          return;
        }
        const normalized = normalizePassphrase(rawPhrase);
        const phraseOk =
          isValidPassphraseSyntax(normalized, record.wordlist) &&
          (await verifyPassphraseHash(normalized, record.passphraseHash));
        const oldSecret = unwrapTotpSecret(record.totpSecretWrapped);
        const totpCheck = verifyTotpCode(oldSecret, oldCode, record.lastUsedTotpStep);
        if (!phraseOk || !totpCheck.valid) {
          recordFailedAttempt(record);
          res.status(401).json({
            error: totpCheck.replayed
              ? 'That authenticator code was already used. Wait for the next code.'
              : 'Valid current passphrase and authenticator code required.',
          });
          return;
        }
        record.lastUsedTotpStep = totpCheck.step;
        clearLockout(record);

        const secret = generateTotpSecret();
        const otpauthUrl = buildOtpAuthUri(user.email, secret);
        const qrDataUrl = await QRCode.toDataURL(otpauthUrl, { width: 240, margin: 2 });
        const challenge = createChallenge(
          user.uid,
          'rott',
          { totpSecretWrapped: wrapTotpSecret(secret) },
          REG_CHALLENGE_TTL_MS
        );
        res.json({ challengeId: challenge.id, secret, otpauthUrl, qrDataUrl });
      });
    }
  );

  router.post(
    '/totp/rotate/confirm',
    requireHardenedSession,
    rateLimit('rot-totp-confirm', 6),
    async (req, res) => {
      const user = req.user!;
      const challengeId = typeof req.body?.challengeId === 'string' ? req.body.challengeId.trim() : '';
      const code = typeof req.body?.code === 'string' ? req.body.code : '';
      await withUserLock(user.uid, async () => {
        const challenge = consumeChallengeOnce(challengeId, user.uid, 'rott');
        const record = getAuthUser(user.uid);
        if (!challenge || !record) {
          res.status(400).json({ error: 'Authenticator rotation challenge expired.' });
          return;
        }
        const secret = unwrapTotpSecret(String(challenge.payload.totpSecretWrapped));
        const totpCheck = verifyTotpCode(secret, code);
        if (!totpCheck.valid) {
          restoreChallengeWithRetry(challenge, 5);
          res.status(400).json({ error: 'Invalid 6-digit code for new authenticator.' });
          return;
        }
        record.totpSecretWrapped = String(challenge.payload.totpSecretWrapped);
        record.lastUsedTotpStep = totpCheck.step;
        saveAuthUser(record);
        revokeAllUserSessions(user.uid);
        const issued = issueSession({
          uid: user.uid,
          email: user.email,
          isOwner: user.isOwner,
          authMethod: 'totp',
          phishingResistant: req.hardenedSession?.phishingResistant ?? false,
        });
        setSessionCookies(req, res, issued.token, issued.csrfToken, issued.ttlMinutes);
        res.json({
          sessionToken: issued.token,
          csrfToken: issued.csrfToken,
          expiresAt: issued.session.expiresAt,
        });
      });
    }
  );

  // ── Logout / Revoke Sessions ──
  router.post('/logout', rateLimit('logout', 30), (req, res) => {
    const { token, fromCookie } = extractSessionCredential(req);
    if (fromCookie) {
      const session = verifySessionToken(token, req.user!.uid);
      if (!session || !verifyCookieOriginAndCsrf(req, session)) {
        res.status(403).json({
          code: 'CSRF_VALIDATION_FAILED',
          error: 'CSRF verification failed. Refresh the page and try again.',
        });
        return;
      }
    }
    if (token) revokeSessionToken(token, req.user!.uid);
    clearSessionCookies(req, res);
    res.json({ ok: true });
  });

  router.post('/logout-all', rateLimit('logout-all', 20), (req, res) => {
    const { token, fromCookie } = extractSessionCredential(req);
    if (fromCookie) {
      const session = verifySessionToken(token, req.user!.uid);
      if (!session || !verifyCookieOriginAndCsrf(req, session)) {
        res.status(403).json({
          code: 'CSRF_VALIDATION_FAILED',
          error: 'CSRF verification failed. Refresh the page and try again.',
        });
        return;
      }
    }
    revokeAllUserSessions(req.user!.uid);
    clearSessionCookies(req, res);
    res.json({ ok: true });
  });

  // ── WebAuthn Passkeys ──
  router.get('/webauthn/credentials', rateLimit('wa-list', 60), (req, res) => {
    const list = getPasskeys(req.user!.uid).map((p) => ({
      credentialId: p.credentialId,
      label: p.label,
      deviceType: p.deviceType,
      backedUp: p.backedUp,
      createdAt: p.createdAt,
      lastUsedAt: p.lastUsedAt || null,
    }));
    res.json({ credentials: list });
  });

  router.post(
    '/webauthn/register/options',
    requireHardenedSession,
    rateLimit('wa-reg-opt', 15),
    async (req, res) => {
      const result = await createPasskeyRegistrationOptions(req, req.user!.uid, req.user!.email);
      res.json(result);
    }
  );

  router.post(
    '/webauthn/register/verify',
    requireHardenedSession,
    rateLimit('wa-reg-verify', 15),
    async (req, res) => {
      const { challengeId, response, label } = req.body || {};
      const result = await verifyAndStorePasskey(
        req,
        req.user!.uid,
        String(challengeId || ''),
        response,
        String(label || 'Security Passkey')
      );
      if (!result.ok) {
        res.status(400).json({ error: result.error });
        return;
      }
      res.status(201).json({
        credential: {
          credentialId: result.passkey.credentialId,
          label: result.passkey.label,
          deviceType: result.passkey.deviceType,
          backedUp: result.passkey.backedUp,
          createdAt: result.passkey.createdAt,
        },
      });
    }
  );

  router.delete(
    '/webauthn/credentials/:credentialId',
    requireHardenedSession,
    rateLimit('wa-del', 20),
    (req, res) => {
      const removed = removePasskey(req.user!.uid, String(req.params.credentialId));
      if (!removed) {
        res.status(404).json({ error: 'Passkey not found.' });
        return;
      }
      res.json({ ok: true });
    }
  );

  router.post('/webauthn/auth/options', rateLimit('wa-auth-opt', 20), async (req, res) => {
    const result = await createPasskeyAuthOptions(req, req.user!.uid);
    if (!result.ok) {
      res.status(404).json({ error: result.error });
      return;
    }
    res.json({ options: result.options, challengeId: result.challengeId });
  });

  router.post('/webauthn/auth/verify', rateLimit('wa-auth-verify', 15), async (req, res) => {
    const user = req.user!;
    const { challengeId, response } = req.body || {};
    await withUserLock(user.uid, async () => {
      const record = getAuthUser(user.uid);
      if (record && record.lockedUntilMs > Date.now()) {
        const waitSec = Math.ceil((record.lockedUntilMs - Date.now()) / 1000);
        res.status(429).json({ error: `Account temporarily locked. Try again in ${waitSec}s.` });
        return;
      }
      const result = await verifyPasskeyAuth(req, user.uid, String(challengeId || ''), response);
      if (!result.ok) {
        if (record) recordFailedAttempt(record);
        res.status(401).json({ error: result.error });
        return;
      }
      if (record) clearLockout(record);
      const issued = issueSession({
        uid: user.uid,
        email: user.email,
        isOwner: user.isOwner,
        authMethod: 'passkey',
        phishingResistant: true,
      });
      setSessionCookies(req, res, issued.token, issued.csrfToken, issued.ttlMinutes);
      res.json({
        sessionToken: issued.token,
        csrfToken: issued.csrfToken,
        expiresAt: issued.session.expiresAt,
        sessionTtlMinutes: issued.ttlMinutes,
        isOwner: user.isOwner,
        phishingResistant: true,
      });
    });
  });

  // Example owner-only health endpoint protected by all 3 middlewares
  router.get('/owner/overview', requireHardenedSession, requireOwner, rateLimit('owner-overview', 60), (req, res) => {
    res.json({
      ok: true,
      ownerEmail: req.user!.email,
      authMethod: req.hardenedSession!.authMethod,
      phishingResistant: req.hardenedSession!.phishingResistant,
      sessionExpiresAt: req.hardenedSession!.expiresAt,
      storageMode: process.env.SPHINX_AUTH_STORAGE === 'memory' ? 'memory' : 'file',
    });
  });

  return router;
}
