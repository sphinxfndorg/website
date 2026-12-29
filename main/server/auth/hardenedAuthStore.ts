import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  argon2idHash,
  argon2idVerifySecret,
  randomToken,
  safeEqualString,
  shake256Hex,
} from '../crypto/hashes.js';
import { decryptDataKey, encryptDataKey } from '../crypto/keyWrapper.js';
import type { Sips0003Wordlist } from '../../shared/sips0003.js';

export type AuthMethod = 'registration' | 'totp' | 'recovery_code' | 'passkey';

export interface RecoveryCodeRecord {
  hash: string;
  used: boolean;
  usedAt?: string;
}

export interface HardenedAuthUserRecord {
  uid: string;
  email: string;
  enrolled: boolean;
  wordlist: Sips0003Wordlist;
  passphraseFingerprint: string;
  passphraseHash: string;
  totpSecretWrapped: string;
  lastUsedTotpStep: number;
  recoveryCodes: RecoveryCodeRecord[];
  failedAttempts: number;
  lockoutLevel: number;
  lockedUntilMs: number;
  sessions: string[];
  updatedAt: string;
}

export interface AuthSessionRecord {
  tokenHash: string;
  csrfHash: string;
  uid: string;
  email: string;
  isOwner: boolean;
  authMethod: AuthMethod;
  phishingResistant: boolean;
  expiresAt: string;
  expiresAtMs: number;
}

export interface LostFactorRecoveryRecord {
  id: string;
  uid: string;
  email: string;
  kind: 'passphrase_reset' | 'lost_all_factors';
  status: 'pending_hold' | 'pending_review_and_hold' | 'approved_waiting_hold' | 'completed' | 'cancelled';
  reason: string;
  wordlist?: Sips0003Wordlist;
  pendingPassphraseHash?: string;
  pendingPassphraseFingerprint?: string;
  identityReviewedByEmail?: string;
  identityReviewedAt?: string;
  createdAt: string;
  holdUntilMs: number;
  holdUntil: string;
  completedAt?: string;
}

export interface SecurityNotificationRecord {
  id: string;
  uid: string;
  email: string;
  event: string;
  message: string;
  createdAt: string;
}

export const LOST_FACTOR_HOLD_MS = 48 * 60 * 60_000; // 48 hours

export interface AuthChallengeRecord {
  id: string;
  uid: string;
  type: 'reg' | 'rec' | 'rotp' | 'rott' | 'wa_reg' | 'wa_auth';
  payload: Record<string, unknown>;
  expiresAtMs: number;
  attempts?: number;
}

export interface PasskeyRecord {
  credentialId: string;
  publicKeyBase64Url: string;
  counter: number;
  deviceType: string;
  backedUp: boolean;
  transports?: string[];
  label: string;
  aaguid?: string;
  createdAt: string;
  lastUsedAt?: string;
}

const MAX_CONCURRENT_SESSIONS = 5;
const MAX_PASSKEYS = 10;
const MAX_CHALLENGES_PER_STORE = 5_000;
const MAX_RATE_LIMIT_BUCKETS = 10_000;
const LOCKOUT_DURATIONS_MS = [60_000, 5 * 60_000, 15 * 60_000];
const RECOVERY_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // Excludes I, O, 0, 1

export const USER_SESSION_TTL_MINUTES = 12 * 60;
export const OWNER_SESSION_TTL_MINUTES = 2 * 60;

// ── Durable File-Backed Storage (default: 'file'; opt-out: SPHINX_AUTH_STORAGE=memory) ──
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const AUTH_STORE_VERSION = 1;

interface SerializedAuthStore {
  version: number;
  users: Array<[string, HardenedAuthUserRecord]>;
  sessions: Array<[string, AuthSessionRecord]>;
  challenges: Array<[string, AuthChallengeRecord]>;
  passkeys: Array<[string, PasskeyRecord[]]>;
  recoveryHolds: Array<[string, LostFactorRecoveryRecord]>;
  notifications: SecurityNotificationRecord[];
}

export function resolveAuthStorageMode(): 'file' | 'memory' {
  return process.env.SPHINX_AUTH_STORAGE === 'memory' ? 'memory' : 'file';
}

export function resolveAuthDataDir(): string {
  const configured = process.env.SPHINX_DATA_DIR?.trim();
  return configured ? path.resolve(configured) : path.resolve(__dirname, '../../.data');
}

function resolveAuthStorePaths(): { dataDir: string; storeFile: string } {
  const dataDir = resolveAuthDataDir();
  const storeFile = path.resolve(dataDir, 'auth-store.json');
  return { dataDir, storeFile };
}

const usersStore = new Map<string, HardenedAuthUserRecord>();
const sessionsStore = new Map<string, AuthSessionRecord>();
const challengesStore = new Map<string, AuthChallengeRecord>();
const passkeysStore = new Map<string, PasskeyRecord[]>();
const recoveryHoldsStore = new Map<string, LostFactorRecoveryRecord>();
const securityNotificationsStore: SecurityNotificationRecord[] = [];
const rateLimitStore = new Map<string, { count: number; resetAtMs: number }>();
const activeLocks = new Map<string, Promise<void>>();

let loadedFromKey: string | null = null;

function clearInMemoryAuthMaps(): void {
  usersStore.clear();
  sessionsStore.clear();
  challengesStore.clear();
  passkeysStore.clear();
  recoveryHoldsStore.clear();
  securityNotificationsStore.length = 0;
  rateLimitStore.clear();
}

function loadAuthStoreFromDisk(): void {
  if (resolveAuthStorageMode() === 'memory') return;
  const { dataDir, storeFile } = resolveAuthStorePaths();
  loadedFromKey = storeFile;
  try {
    if (!storeFile.startsWith(dataDir + path.sep)) return;
    if (!fs.existsSync(storeFile)) return;
    const raw = fs.readFileSync(storeFile, 'utf8');
    const parsed = JSON.parse(raw) as Partial<SerializedAuthStore>;
    if (parsed.version !== AUTH_STORE_VERSION) return;
    clearInMemoryAuthMaps();
    const now = Date.now();
    if (Array.isArray(parsed.users)) {
      for (const entry of parsed.users) {
        if (Array.isArray(entry) && entry.length === 2 && typeof entry[0] === 'string' && entry[1]) {
          usersStore.set(entry[0], entry[1]);
        }
      }
    }
    if (Array.isArray(parsed.sessions)) {
      for (const entry of parsed.sessions) {
        if (
          Array.isArray(entry) &&
          entry.length === 2 &&
          typeof entry[0] === 'string' &&
          entry[1] &&
          typeof entry[1].expiresAtMs === 'number' &&
          entry[1].expiresAtMs > now
        ) {
          sessionsStore.set(entry[0], entry[1]);
        }
      }
    }
    if (Array.isArray(parsed.challenges)) {
      for (const entry of parsed.challenges) {
        if (
          Array.isArray(entry) &&
          entry.length === 2 &&
          typeof entry[0] === 'string' &&
          entry[1] &&
          typeof entry[1].expiresAtMs === 'number' &&
          entry[1].expiresAtMs > now
        ) {
          challengesStore.set(entry[0], entry[1]);
        }
      }
    }
    if (Array.isArray(parsed.passkeys)) {
      for (const entry of parsed.passkeys) {
        if (Array.isArray(entry) && entry.length === 2 && typeof entry[0] === 'string' && Array.isArray(entry[1])) {
          passkeysStore.set(entry[0], entry[1]);
        }
      }
    }
    if (Array.isArray(parsed.recoveryHolds)) {
      for (const entry of parsed.recoveryHolds) {
        if (Array.isArray(entry) && entry.length === 2 && typeof entry[0] === 'string' && entry[1]) {
          recoveryHoldsStore.set(entry[0], entry[1]);
        }
      }
    }
    if (Array.isArray(parsed.notifications)) {
      securityNotificationsStore.push(...parsed.notifications.slice(0, 500));
    }
  } catch (err) {
    console.warn('[Sphinx Auth] Failed to load auth-store.json:', err instanceof Error ? err.message : 'read error');
  }
}

function ensureAuthStoreLoaded(): void {
  if (resolveAuthStorageMode() === 'memory') return;
  const { storeFile } = resolveAuthStorePaths();
  if (loadedFromKey !== storeFile) {
    loadAuthStoreFromDisk();
  }
}

export function persistAuthStore(): void {
  if (resolveAuthStorageMode() === 'memory') return;
  const { dataDir, storeFile } = resolveAuthStorePaths();
  if (!storeFile.startsWith(dataDir + path.sep)) return;
  try {
    fs.mkdirSync(dataDir, { recursive: true, mode: 0o700 });
    const payload: SerializedAuthStore = {
      version: AUTH_STORE_VERSION,
      users: [...usersStore.entries()],
      sessions: [...sessionsStore.entries()],
      challenges: [...challengesStore.entries()],
      passkeys: [...passkeysStore.entries()],
      recoveryHolds: [...recoveryHoldsStore.entries()],
      notifications: securityNotificationsStore.slice(0, 500),
    };
    const tmpFile = path.resolve(dataDir, `auth-store.${crypto.randomUUID()}.tmp`);
    if (!tmpFile.startsWith(dataDir + path.sep)) return;
    fs.writeFileSync(tmpFile, JSON.stringify(payload, null, 2), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmpFile, storeFile);
    loadedFromKey = storeFile;
  } catch (err) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error(
        `Failed to persist auth state: ${err instanceof Error ? err.message : 'write error'}`
      );
    }
    console.warn('[Sphinx Auth] Failed to persist auth state:', err instanceof Error ? err.message : 'write error');
  }
}

export function reloadAuthStoreFromDiskForTests(): void {
  clearInMemoryAuthMaps();
  loadedFromKey = null;
  loadAuthStoreFromDisk();
}

// Initial hydration on module load when in durable file mode.
loadAuthStoreFromDisk();

function pruneExpiredAuthState(now = Date.now()): void {
  let dirty = false;
  for (const [key, sess] of sessionsStore.entries()) {
    if (sess.expiresAtMs <= now) {
      sessionsStore.delete(key);
      dirty = true;
    }
  }
  for (const [id, ch] of challengesStore.entries()) {
    if (ch.expiresAtMs <= now) {
      challengesStore.delete(id);
      dirty = true;
    }
  }
  for (const [bucket, entry] of rateLimitStore.entries()) {
    if (entry.resetAtMs <= now) rateLimitStore.delete(bucket);
  }
  if (dirty) persistAuthStore();
}

const pruneTimer = setInterval(() => pruneExpiredAuthState(), 5 * 60_000);
if (typeof pruneTimer.unref === 'function') pruneTimer.unref();

export function userDocId(uid: string): string {
  return shake256Hex(`sphinx-auth-uid:${uid}`, 16);
}

export function sessionDocId(token: string): string {
  return shake256Hex(`sphinx-session:${token}`, 32);
}

export function passkeyDocId(uid: string): string {
  return shake256Hex(`sphinx-passkeys-uid:${uid}`, 16);
}

export function webauthnUserHandle(uid: string): Uint8Array<ArrayBuffer> {
  const hex = shake256Hex(`sphinx-webauthn-user:${uid}`, 32);
  const buf = new ArrayBuffer(32);
  const bytes = new Uint8Array(buf);
  for (let i = 0; i < 32; i++) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

export function passphraseFingerprintFromHash(argon2Hash: string): string {
  return shake256Hex(`sphinx-phrase-fp-v2:${argon2Hash}`, 6).toUpperCase();
}

export async function generateRecoveryCodes(count = 10): Promise<{ plaintext: string[]; records: RecoveryCodeRecord[] }> {
  const plaintext: string[] = [];
  const records: RecoveryCodeRecord[] = [];
  for (let i = 0; i < count; i++) {
    const groups: string[] = [];
    for (let g = 0; g < 3; g++) {
      let chunk = '';
      const bytes = crypto.randomBytes(4);
      for (let b = 0; b < 4; b++) {
        // RECOVERY_ALPHABET has length 32 (256 % 32 === 0): bitmask & 31 has zero modulo bias.
        chunk += RECOVERY_ALPHABET[bytes[b] & 31];
      }
      groups.push(chunk);
    }
    const code = groups.join('-');
    plaintext.push(code);
    records.push({ hash: await argon2idHash(normalizeRecoveryCode(code)), used: false });
  }
  return { plaintext, records };
}

export function normalizeRecoveryCode(input: string): string {
  return input.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export async function withUserLock<T>(uid: string, fn: () => Promise<T>): Promise<T> {
  const key = `sphinx-auth:${uid}`;
  while (activeLocks.has(key)) {
    await activeLocks.get(key);
  }
  let release!: () => void;
  const promise = new Promise<void>((resolve) => {
    release = resolve;
  });
  activeLocks.set(key, promise);
  try {
    return await fn();
  } finally {
    activeLocks.delete(key);
    release();
  }
}

export function checkRateLimit(bucket: string, maxRequests: number, windowMs = 60_000): boolean {
  const now = Date.now();
  if (rateLimitStore.size > MAX_RATE_LIMIT_BUCKETS) {
    pruneExpiredAuthState(now);
    if (rateLimitStore.size > MAX_RATE_LIMIT_BUCKETS) {
      const oldestKey = rateLimitStore.keys().next().value;
      if (oldestKey) rateLimitStore.delete(oldestKey);
    }
  }
  const entry = rateLimitStore.get(bucket);
  if (!entry || entry.resetAtMs <= now) {
    rateLimitStore.set(bucket, { count: 1, resetAtMs: now + windowMs });
    return true;
  }
  if (entry.count >= maxRequests) return false;
  entry.count += 1;
  return true;
}

export function getAuthUser(uid: string): HardenedAuthUserRecord | null {
  ensureAuthStoreLoaded();
  return usersStore.get(userDocId(uid)) ?? null;
}

export function saveAuthUser(record: HardenedAuthUserRecord): void {
  ensureAuthStoreLoaded();
  record.updatedAt = new Date().toISOString();
  usersStore.set(userDocId(record.uid), record);
  persistAuthStore();
}

export function createChallenge(
  uid: string,
  type: AuthChallengeRecord['type'],
  payload: Record<string, unknown>,
  ttlMs: number
): AuthChallengeRecord {
  ensureAuthStoreLoaded();
  const now = Date.now();
  if (challengesStore.size > MAX_CHALLENGES_PER_STORE) {
    pruneExpiredAuthState(now);
    if (challengesStore.size > MAX_CHALLENGES_PER_STORE) {
      const oldestKey = challengesStore.keys().next().value;
      if (oldestKey) challengesStore.delete(oldestKey);
    }
  }
  const id = `${type}_${randomToken(18)}`;
  const record: AuthChallengeRecord = {
    id,
    uid,
    type,
    payload,
    expiresAtMs: now + ttlMs,
    attempts: 0,
  };
  challengesStore.set(id, record);
  persistAuthStore();
  return record;
}

export function restoreChallengeWithRetry(
  challenge: AuthChallengeRecord,
  maxAttempts = 5,
  extendTtlMs = 5 * 60_000
): boolean {
  ensureAuthStoreLoaded();
  const nextAttempts = (challenge.attempts ?? 0) + 1;
  if (nextAttempts >= maxAttempts) {
    return false;
  }
  challenge.attempts = nextAttempts;
  challenge.expiresAtMs = Math.max(challenge.expiresAtMs, Date.now() + extendTtlMs);
  challengesStore.set(challenge.id, challenge);
  persistAuthStore();
  return true;
}

export function consumeChallengeOnce(
  id: string,
  uid: string,
  expectedType: AuthChallengeRecord['type']
): AuthChallengeRecord | null {
  ensureAuthStoreLoaded();
  const record = challengesStore.get(id);
  if (!record) return null;
  challengesStore.delete(id);
  persistAuthStore();
  if (record.uid !== uid || record.type !== expectedType || record.expiresAtMs <= Date.now()) {
    return null;
  }
  return record;
}

export function issueSession(params: {
  uid: string;
  email: string;
  isOwner: boolean;
  authMethod: AuthMethod;
  phishingResistant: boolean;
}): { token: string; csrfToken: string; session: AuthSessionRecord; ttlMinutes: number } {
  ensureAuthStoreLoaded();
  const token = randomToken(32);
  const csrfToken = randomToken(24);
  const tokenHash = sessionDocId(token);
  const csrfHash = shake256Hex(`sphinx-csrf:${csrfToken}`, 32);
  const ttlMinutes = params.isOwner ? OWNER_SESSION_TTL_MINUTES : USER_SESSION_TTL_MINUTES;
  const expiresAtMs = Date.now() + ttlMinutes * 60_000;
  const session: AuthSessionRecord = {
    tokenHash,
    csrfHash,
    uid: params.uid,
    email: params.email,
    isOwner: params.isOwner,
    authMethod: params.authMethod,
    phishingResistant: params.phishingResistant,
    expiresAt: new Date(expiresAtMs).toISOString(),
    expiresAtMs,
  };
  sessionsStore.set(tokenHash, session);

  const user = getAuthUser(params.uid);
  if (user) {
    const alive = user.sessions.filter((hash) => {
      const s = sessionsStore.get(hash);
      return Boolean(s && s.expiresAtMs > Date.now());
    });
    alive.push(tokenHash);
    while (alive.length > MAX_CONCURRENT_SESSIONS) {
      const dropped = alive.shift();
      if (dropped) sessionsStore.delete(dropped);
    }
    user.sessions = alive;
    saveAuthUser(user);
  } else {
    persistAuthStore();
  }

  return { token, csrfToken, session, ttlMinutes };
}

export function verifyCsrfToken(session: AuthSessionRecord, provided: string): boolean {
  if (!provided || typeof provided !== 'string' || provided.length < 16) return false;
  const computed = shake256Hex(`sphinx-csrf:${provided}`, 32);
  return safeEqualString(computed, session.csrfHash);
}

export function verifySessionToken(
  token: string,
  expectedUid: string,
  expectedEmail?: string,
  expectedIsOwner?: boolean
): AuthSessionRecord | null {
  ensureAuthStoreLoaded();
  if (!token || token.length < 16) return null;
  const tokenHash = sessionDocId(token);
  const session = sessionsStore.get(tokenHash);
  if (!session) return null;
  if (session.expiresAtMs <= Date.now()) {
    sessionsStore.delete(tokenHash);
    persistAuthStore();
    return null;
  }
  if (!safeEqualString(session.tokenHash, tokenHash) || session.uid !== expectedUid) {
    return null;
  }
  if (expectedEmail !== undefined && !safeEqualString(session.email, expectedEmail)) {
    return null;
  }
  if (expectedIsOwner !== undefined && session.isOwner !== expectedIsOwner) {
    return null;
  }
  return session;
}

export function revokeSessionToken(token: string, uid: string): void {
  ensureAuthStoreLoaded();
  const tokenHash = sessionDocId(token);
  const session = sessionsStore.get(tokenHash);
  if (session && session.uid === uid) {
    sessionsStore.delete(tokenHash);
  }
  const user = getAuthUser(uid);
  if (user) {
    user.sessions = user.sessions.filter((h) => h !== tokenHash);
    saveAuthUser(user);
  } else {
    persistAuthStore();
  }
}

export function revokeAllUserSessions(uid: string): void {
  ensureAuthStoreLoaded();
  const user = getAuthUser(uid);
  if (user) {
    for (const hash of user.sessions) {
      sessionsStore.delete(hash);
    }
    user.sessions = [];
  }
  for (const [hash, session] of sessionsStore.entries()) {
    if (session.uid === uid) sessionsStore.delete(hash);
  }
  if (user) {
    saveAuthUser(user);
  } else {
    persistAuthStore();
  }
}

export function recordFailedAttempt(user: HardenedAuthUserRecord): { lockedUntilMs: number } {
  user.failedAttempts += 1;
  if (user.failedAttempts >= 5) {
    const levelIdx = Math.min(user.lockoutLevel, LOCKOUT_DURATIONS_MS.length - 1);
    user.lockedUntilMs = Date.now() + LOCKOUT_DURATIONS_MS[levelIdx];
    user.lockoutLevel += 1;
    user.failedAttempts = 0;
  }
  saveAuthUser(user);
  return { lockedUntilMs: user.lockedUntilMs };
}

export function clearLockout(user: HardenedAuthUserRecord): void {
  user.failedAttempts = 0;
  user.lockoutLevel = 0;
  user.lockedUntilMs = 0;
  saveAuthUser(user);
}

export function wrapTotpSecret(secretBase32: string): string {
  return encryptDataKey(secretBase32);
}

export function unwrapTotpSecret(wrapped: string): string {
  return decryptDataKey(wrapped);
}

export async function hashPassphrase(phrase: string): Promise<string> {
  return argon2idHash(phrase);
}

export async function verifyPassphraseHash(phrase: string, stored: string): Promise<boolean> {
  return argon2idVerifySecret(phrase, stored);
}

export async function consumeUnusedRecoveryCode(user: HardenedAuthUserRecord, code: string): Promise<boolean> {
  const normalized = normalizeRecoveryCode(code);
  if (normalized.length !== 12) return false;
  for (const rec of user.recoveryCodes) {
    if (!rec.used && (await argon2idVerifySecret(normalized, rec.hash))) {
      rec.used = true;
      rec.usedAt = new Date().toISOString();
      saveAuthUser(user);
      return true;
    }
  }
  return false;
}

export function createLostFactorHold(params: {
  uid: string;
  email: string;
  kind: LostFactorRecoveryRecord['kind'];
  reason: string;
  wordlist?: Sips0003Wordlist;
  pendingPassphraseHash?: string;
  pendingPassphraseFingerprint?: string;
}): LostFactorRecoveryRecord {
  const nowMs = Date.now();
  const holdUntilMs = nowMs + LOST_FACTOR_HOLD_MS;
  const record: LostFactorRecoveryRecord = {
    id: `REC-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
    uid: params.uid,
    email: params.email,
    kind: params.kind,
    status: params.kind === 'passphrase_reset' ? 'pending_hold' : 'pending_review_and_hold',
    reason: params.reason.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, 400),
    wordlist: params.wordlist,
    pendingPassphraseHash: params.pendingPassphraseHash,
    pendingPassphraseFingerprint: params.pendingPassphraseFingerprint,
    createdAt: new Date(nowMs).toISOString(),
    holdUntilMs,
    holdUntil: new Date(holdUntilMs).toISOString(),
  };
  recoveryHoldsStore.set(record.id, record);
  recordSecurityNotification({
    uid: params.uid,
    email: params.email,
    event: params.kind === 'passphrase_reset' ? 'PASSPHRASE_RECOVERY_HOLD_STARTED' : 'LOST_FACTOR_REVIEW_STARTED',
    message: `Security recovery hold initiated (${record.id}). No factor changes apply until ${record.holdUntil} (48-hour hold).`,
  });
  return record;
}

export function getLostFactorHold(id: string): LostFactorRecoveryRecord | null {
  ensureAuthStoreLoaded();
  return recoveryHoldsStore.get(id) ?? null;
}

export function listLostFactorHolds(uid?: string): LostFactorRecoveryRecord[] {
  ensureAuthStoreLoaded();
  const all = [...recoveryHoldsStore.values()];
  return uid ? all.filter((r) => r.uid === uid) : all;
}

export function saveLostFactorHold(record: LostFactorRecoveryRecord): void {
  ensureAuthStoreLoaded();
  recoveryHoldsStore.set(record.id, record);
  persistAuthStore();
}

export function recordSecurityNotification(params: {
  uid: string;
  email: string;
  event: string;
  message: string;
}): SecurityNotificationRecord {
  ensureAuthStoreLoaded();
  const note: SecurityNotificationRecord = {
    id: `NOTIF-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
    uid: params.uid,
    email: params.email,
    event: params.event,
    message: params.message,
    createdAt: new Date().toISOString(),
  };
  securityNotificationsStore.unshift(note);
  if (securityNotificationsStore.length > 500) {
    securityNotificationsStore.length = 500;
  }
  persistAuthStore();
  return note;
}

export function listSecurityNotifications(uid: string): SecurityNotificationRecord[] {
  ensureAuthStoreLoaded();
  return securityNotificationsStore.filter((n) => n.uid === uid);
}

export function getPasskeys(uid: string): PasskeyRecord[] {
  ensureAuthStoreLoaded();
  return passkeysStore.get(passkeyDocId(uid)) ?? [];
}

export function addPasskey(uid: string, record: PasskeyRecord): boolean {
  ensureAuthStoreLoaded();
  const list = [...getPasskeys(uid)];
  if (list.length >= MAX_PASSKEYS) return false;
  list.push(record);
  passkeysStore.set(passkeyDocId(uid), list);
  persistAuthStore();
  return true;
}

export function updatePasskeyCounter(uid: string, credentialId: string, newCounter: number): void {
  ensureAuthStoreLoaded();
  const list = getPasskeys(uid);
  const found = list.find((p) => p.credentialId === credentialId);
  if (found) {
    found.counter = newCounter;
    found.lastUsedAt = new Date().toISOString();
    passkeysStore.set(passkeyDocId(uid), list);
    persistAuthStore();
  }
}

export function removePasskey(uid: string, credentialId: string): boolean {
  ensureAuthStoreLoaded();
  const list = getPasskeys(uid);
  const next = list.filter((p) => p.credentialId !== credentialId);
  if (next.length === list.length) return false;
  passkeysStore.set(passkeyDocId(uid), next);
  persistAuthStore();
  return true;
}

export function resetAuthStoreForTests(): void {
  clearInMemoryAuthMaps();
  if (resolveAuthStorageMode() === 'file') {
    const { dataDir, storeFile } = resolveAuthStorePaths();
    try {
      if (storeFile.startsWith(dataDir + path.sep) && fs.existsSync(storeFile)) {
        fs.unlinkSync(storeFile);
      }
    } catch {
      // Ignore cleanup errors in tests
    }
    loadedFromKey = storeFile;
  }
}
