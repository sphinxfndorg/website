import crypto from 'node:crypto';
import { safeEqualString } from '../crypto/hashes.js';

export const TOTP_ISSUER = 'Sphinx Protocol';
export const TOTP_PERIOD_SECONDS = 30;
export const TOTP_DIGITS = 6;
const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function base32Encode(buffer: Buffer): string {
  let bits = 0;
  let value = 0;
  let output = '';
  for (let i = 0; i < buffer.length; i++) {
    value = (value << 8) | buffer[i];
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

export function base32Decode(input: string): Buffer {
  const cleaned = input.replace(/[\s=]/g, '').toUpperCase();
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (let i = 0; i < cleaned.length; i++) {
    const idx = BASE32_ALPHABET.indexOf(cleaned[i]);
    if (idx === -1) throw new Error('Invalid Base32 character.');
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

export function generateTotpSecret(): string {
  // 160-bit (20-byte) secret encoded as Base32
  return base32Encode(crypto.randomBytes(20));
}

export function buildOtpAuthUri(accountEmail: string, secretBase32: string): string {
  const label = `${TOTP_ISSUER}:${accountEmail}`;
  return `otpauth://totp/${encodeURIComponent(label)}?secret=${encodeURIComponent(secretBase32)}&issuer=${encodeURIComponent(TOTP_ISSUER)}&algorithm=SHA1&digits=${TOTP_DIGITS}&period=${TOTP_PERIOD_SECONDS}`;
}

export function computeHotpCode(secretBase32: string, counter: number): string {
  const key = base32Decode(secretBase32);
  const counterBuf = Buffer.alloc(8);
  counterBuf.writeBigUInt64BE(BigInt(counter));
  const hmac = crypto.createHmac('sha1', key).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const code =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(code % 10 ** TOTP_DIGITS).padStart(TOTP_DIGITS, '0');
}

export function verifyTotpCode(
  secretBase32: string,
  submittedCode: string,
  lastUsedStep = -1
): { valid: boolean; step: number; replayed: boolean } {
  const normalized = submittedCode.replace(/\s+/g, '');
  if (!/^\d{6}$/.test(normalized)) {
    return { valid: false, step: -1, replayed: false };
  }
  const currentStep = Math.floor(Date.now() / 1000 / TOTP_PERIOD_SECONDS);
  for (let drift = -1; drift <= 1; drift++) {
    const candidateStep = currentStep + drift;
    const expected = computeHotpCode(secretBase32, candidateStep);
    if (safeEqualString(normalized, expected)) {
      if (candidateStep <= lastUsedStep) {
        return { valid: false, step: candidateStep, replayed: true };
      }
      return { valid: true, step: candidateStep, replayed: false };
    }
  }
  return { valid: false, step: -1, replayed: false };
}
