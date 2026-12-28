import { generateMnemonic, validateMnemonic } from '@scure/bip39';
import { wordlist as englishWordlist } from '@scure/bip39/wordlists/english.js';
import { argon2idAsync } from '@noble/hashes/argon2.js';

// Unbiased 32-character alphabet (excludes ambiguous I, O, 0, 1).
// Because 256 % 32 === 0, byte & 31 produces uniform selection with zero modulo bias.
export const RECOVERY_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const RECOVERY_CODE_LENGTH = 16; // 16 * 5 = 80.00 bits exact entropy
export const RECOVERY_CODE_GROUP_SIZE = 4; // XXXX-XXXX-XXXX-XXXX
export const RECOVERY_CODE_COUNT = 10;
export const RECOVERY_CODE_ENTROPY_BITS = 80;

const MIN_PEPPER_LENGTH = 32;
const PEPPER_VERSION_RE = /^[A-Za-z0-9_-]{1,16}$/;

export function b64urlEncode(bytes) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

export function randomToken(bytes = 32) {
  return b64urlEncode(crypto.getRandomValues(new Uint8Array(bytes)));
}

export function timingSafeEqualString(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const encA = new TextEncoder().encode(a);
  const encB = new TextEncoder().encode(b);
  if (encA.length !== encB.length) return false;
  let diff = 0;
  for (let i = 0; i < encA.length; i++) diff |= encA[i] ^ encB[i];
  return diff === 0;
}

export function generatePassphrase128() {
  // @scure/bip39 uses @noble/hashes randomBytes -> crypto.getRandomValues (CSPRNG).
  // 128 raw entropy bits + 4-bit SHA-256 checksum = 12 words from the 2,048-word BIP-39 list.
  return generateMnemonic(englishWordlist, 128);
}

export function normalizePassphrase(input) {
  if (typeof input !== 'string') return '';
  return input
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .join(' ');
}

export function isValidPassphrase128(input) {
  const normalized = normalizePassphrase(input);
  if (!normalized) return false;
  const words = normalized.split(' ');
  if (words.length !== 12) return false;
  return validateMnemonic(normalized, englishWordlist);
}

export async function passphraseFingerprint(normalized) {
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(`SPHINX-PASSPHRASE-FP-V1\0${normalized}`),
  );
  return Array.from(new Uint8Array(digest).slice(0, 6))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
}

export function generateRecoveryCode80() {
  const bytes = crypto.getRandomValues(new Uint8Array(RECOVERY_CODE_LENGTH));
  let raw = '';
  for (let i = 0; i < RECOVERY_CODE_LENGTH; i++) {
    raw += RECOVERY_CODE_ALPHABET[bytes[i] & 31];
  }
  const groups = [];
  for (let i = 0; i < RECOVERY_CODE_LENGTH; i += RECOVERY_CODE_GROUP_SIZE) {
    groups.push(raw.slice(i, i + RECOVERY_CODE_GROUP_SIZE));
  }
  return groups.join('-');
}

export function generateRecoveryCodes80(count = RECOVERY_CODE_COUNT) {
  const seen = new Set();
  while (seen.size < count) {
    seen.add(generateRecoveryCode80());
  }
  return Array.from(seen);
}

// Normalizes user-entered recovery code (tolerant to spaces/hyphens/case while typing).
// Does NOT alter generation entropy; generated codes are strictly fixed 16 chars from the 32-char alphabet.
export function normalizeRecoveryCodeInput(input) {
  if (typeof input !== 'string') return '';
  return input.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function isLikelyRecoveryCode(input) {
  const normalized = normalizeRecoveryCodeInput(input);
  if (normalized.length !== RECOVERY_CODE_LENGTH) return false;
  for (const ch of normalized) {
    if (!RECOVERY_CODE_ALPHABET.includes(ch)) return false;
  }
  return true;
}

export function resolvePepperConfig(env) {
  const secret = typeof env?.AUTH_PEPPER === 'string' ? env.AUTH_PEPPER.trim() : '';
  const versionRaw = typeof env?.AUTH_PEPPER_VERSION === 'string' ? env.AUTH_PEPPER_VERSION.trim() : '1';
  if (secret.length < MIN_PEPPER_LENGTH) {
    return { ok: false, error: 'Server authentication pepper secret (AUTH_PEPPER) is not configured.' };
  }
  if (!PEPPER_VERSION_RE.test(versionRaw)) {
    return { ok: false, error: 'Server authentication pepper version (AUTH_PEPPER_VERSION) is invalid.' };
  }
  const prevSecret = typeof env?.AUTH_PEPPER_PREVIOUS === 'string' ? env.AUTH_PEPPER_PREVIOUS.trim() : '';
  const prevVersion = typeof env?.AUTH_PEPPER_PREVIOUS_VERSION === 'string' ? env.AUTH_PEPPER_PREVIOUS_VERSION.trim() : '';
  const previous = prevSecret.length >= MIN_PEPPER_LENGTH && PEPPER_VERSION_RE.test(prevVersion)
    ? { secret: prevSecret, version: prevVersion }
    : null;
  return {
    ok: true,
    active: { secret, version: versionRaw },
    previous,
  };
}

export async function hashPepperedSecret(env, { purpose, system, subject, secret, salt = null }) {
  const cfg = resolvePepperConfig(env);
  if (!cfg.ok) throw new Error(cfg.error);
  const effectiveSalt = salt || randomToken(16);
  const version = cfg.active.version;
  const saltBytes = Uint8Array.from(atob(effectiveSalt.replaceAll('-', '+').replaceAll('_', '/') + '='.repeat((4 - effectiveSalt.length % 4) % 4)), (c) => c.charCodeAt(0));
  const scopedSecret = `${purpose}\0${system}\0${subject}\0${cfg.active.secret}`;
  const digest = await argon2idAsync(secret, saltBytes, {
    t: 2,
    m: 19 * 1024,
    p: 1,
    dkLen: 32,
    key: scopedSecret,
    asyncTick: 4,
    maxmem: 32 * 1024 * 1024,
  });
  const hash = `$argon2id$v=19$m=19456,t=2,p=1$${effectiveSalt}$${b64urlEncode(digest)}`;
  return { hash, salt: effectiveSalt, pepperVersion: version };
}

export async function verifyPepperedSecret(env, { purpose, system, subject, secret, salt, storedHash, storedPepperVersion }) {
  if (!storedHash || !salt || !storedPepperVersion) return { ok: false, needsRehash: false };
  const cfg = resolvePepperConfig(env);
  if (!cfg.ok) throw new Error(cfg.error);

  if (storedHash.startsWith('$argon2id$')) {
    const match = /^\$argon2id\$v=19\$m=19456,t=2,p=1\$([A-Za-z0-9_-]{22})\$([A-Za-z0-9_-]{43})$/.exec(storedHash);
    if (!match || match[1] !== salt) return { ok: false, needsRehash: false };
    const pepper = [cfg.active, cfg.previous].find((entry) => entry?.version === storedPepperVersion);
    if (!pepper) return { ok: false, needsRehash: false };
    const saltBytes = Uint8Array.from(atob(salt.replaceAll('-', '+').replaceAll('_', '/') + '='.repeat((4 - salt.length % 4) % 4)), (c) => c.charCodeAt(0));
    const digest = await argon2idAsync(secret, saltBytes, {
      t: 2,
      m: 19 * 1024,
      p: 1,
      dkLen: 32,
      key: `${purpose}\0${system}\0${subject}\0${pepper.secret}`,
      asyncTick: 4,
      maxmem: 32 * 1024 * 1024,
    });
    return { ok: timingSafeEqualString(b64urlEncode(digest), match[2]), needsRehash: pepper !== cfg.active };
  }

  return { ok: false, needsRehash: false };
}

// Progressive lockout schedule in seconds (persisted in D1):
// Attempts 1-4: 0s | 5: 60s | 6-7: 300s (5m) | 8-9: 900s (15m) | 10+: 3600s (1h)
export const PROGRESSIVE_LOCKOUT_THRESHOLD = 5;
export function computeProgressiveLockoutSeconds(failedAttempts) {
  if (failedAttempts < PROGRESSIVE_LOCKOUT_THRESHOLD) return 0;
  if (failedAttempts === 5) return 60;
  if (failedAttempts <= 7) return 300;
  if (failedAttempts <= 9) return 900;
  return 3600;
}
