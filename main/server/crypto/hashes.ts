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
 * Verifies a secret against a stored Argon2id hash. Legacy non-Argon2id hashes fail closed.
 */
export async function argon2idVerifySecret(secret: string, stored: string): Promise<boolean> {
  if (typeof stored !== 'string' || !stored || !stored.startsWith('$argon2id$')) return false;
  try {
    return await argon2Verify({ password: secret, hash: stored });
  } catch {
    return false;
  }
}
