import crypto from 'node:crypto';
import { argon2id, argon2Verify } from 'hash-wasm';

// OWASP-recommended interactive Argon2id parameters (19 MiB RAM, 2 iterations, 1 lane).
export const ARGON2ID_PARAMS = {
  parallelism: 1,
  iterations: 2,
  memorySize: 19456, // KiB (19 MiB)
  hashLength: 32,
} as const;

export function shake256Hex(input: string, outputBytes = 32): string {
  return crypto
    .createHash('shake256', { outputLength: outputBytes })
    .update(input, 'utf8')
    .digest('hex');
}

export function randomToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString('base64url');
}

export function safeEqualString(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Hashes a secret with salted Argon2id (PHC string format: $argon2id$v=19$...).
 */
export async function argon2idHash(secret: string): Promise<string> {
  const salt = crypto.randomBytes(16);
  return argon2id({
    password: secret,
    salt,
    parallelism: ARGON2ID_PARAMS.parallelism,
    iterations: ARGON2ID_PARAMS.iterations,
    memorySize: ARGON2ID_PARAMS.memorySize,
    hashLength: ARGON2ID_PARAMS.hashLength,
    outputType: 'encoded',
  });
}

/**
 * Verifies a secret against a stored Argon2id hash (or legacy scrypt hash for migration).
 */
export async function argon2idVerifySecret(secret: string, stored: string): Promise<boolean> {
  if (typeof stored !== 'string' || !stored) return false;
  if (stored.startsWith('$argon2id$')) {
    try {
      return await argon2Verify({ password: secret, hash: stored });
    } catch {
      return false;
    }
  }
  if (stored.startsWith('scrypt:')) {
    return scryptVerify(secret, stored);
  }
  return false;
}

export function scryptHash(secret: string): string {
  const salt = crypto.randomBytes(16);
  const derived = crypto.scryptSync(secret, salt, 64, { N: 16384, r: 8, p: 1 });
  return `scrypt:16384:8:1:${salt.toString('hex')}:${derived.toString('hex')}`;
}

export function scryptVerify(secret: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 6 || parts[0] !== 'scrypt') return false;
  const N = Number(parts[1]);
  const r = Number(parts[2]);
  const p = Number(parts[3]);
  const saltHex = parts[4];
  const expectedHex = parts[5];
  if (
    !Number.isInteger(N) || N < 1024 || N > 65536 || (N & (N - 1)) !== 0 ||
    !Number.isInteger(r) || r < 1 || r > 16 ||
    !Number.isInteger(p) || p < 1 || p > 4 ||
    !/^[0-9a-f]{32,64}$/i.test(saltHex) ||
    !/^[0-9a-f]{128}$/i.test(expectedHex)
  ) {
    return false;
  }
  try {
    const salt = Buffer.from(saltHex, 'hex');
    const expected = Buffer.from(expectedHex, 'hex');
    const derived = crypto.scryptSync(secret, salt, expected.length, { N, r, p });
    return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}
