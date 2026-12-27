import crypto from 'node:crypto';

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

let cachedKey: Buffer | null = null;
let cachedKeySource: string | null = null;

function resolveDataDir(): string {
  const configured = process.env.SPHINX_DATA_DIR?.trim();
  return configured ? path.resolve(configured) : path.resolve(__dirname, '../../.data');
}

function resolveMasterKey(): Buffer {
  const storageMode = process.env.SPHINX_AUTH_STORAGE === 'memory' ? 'memory' : 'file';
  const raw = process.env.AUTH_KEY_ENCRYPTION_SECRET?.trim();
  const cacheIdentity = raw ? `env:${raw}` : `${storageMode}:${resolveDataDir()}`;
  if (cachedKey && cachedKeySource === cacheIdentity) return cachedKey;

  if (raw) {
    if (/^[0-9a-fA-F]{64}$/.test(raw)) {
      cachedKey = Buffer.from(raw, 'hex');
    } else {
      const base64Buf = Buffer.from(raw, 'base64');
      if (base64Buf.length === 32) {
        cachedKey = base64Buf;
      } else {
        cachedKey = crypto.createHash('sha256').update(raw, 'utf8').digest();
      }
    }
    cachedKeySource = cacheIdentity;
    return cachedKey;
  }

  if (storageMode === 'file') {
    if (process.env.NODE_ENV === 'production') {
      throw new Error(
        'AUTH_KEY_ENCRYPTION_SECRET is required in production when durable auth storage is enabled.'
      );
    }
    const dataDir = resolveDataDir();
    const keyFile = path.resolve(dataDir, '.auth-master-key');
    if (!keyFile.startsWith(dataDir + path.sep)) {
      throw new Error('Invalid SPHINX_DATA_DIR path for key storage.');
    }
    if (fs.existsSync(keyFile)) {
      const storedHex = fs.readFileSync(keyFile, 'utf8').trim();
      if (/^[0-9a-fA-F]{64}$/.test(storedHex)) {
        cachedKey = Buffer.from(storedHex, 'hex');
        cachedKeySource = cacheIdentity;
        return cachedKey;
      }
    }
    fs.mkdirSync(dataDir, { recursive: true, mode: 0o700 });
    const generated = crypto.randomBytes(32);
    const tmpFile = path.resolve(dataDir, `.auth-master-key.${crypto.randomUUID()}.tmp`);
    if (tmpFile.startsWith(dataDir + path.sep)) {
      fs.writeFileSync(tmpFile, generated.toString('hex'), { encoding: 'utf8', mode: 0o600 });
      fs.renameSync(tmpFile, keyFile);
    }
    console.warn(
      '[Sphinx Auth] AUTH_KEY_ENCRYPTION_SECRET is unset; using local dev key file (.auth-master-key). Set AUTH_KEY_ENCRYPTION_SECRET before production.'
    );
    cachedKey = generated;
    cachedKeySource = cacheIdentity;
    return cachedKey;
  }

  cachedKey = crypto.randomBytes(32);
  cachedKeySource = cacheIdentity;
  return cachedKey;
}

export function encryptDataKey(plaintext: string): string {
  const key = resolveMasterKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString('base64url')}:${tag.toString('base64url')}:${encrypted.toString('base64url')}`;
}

export function decryptDataKey(wrapped: string): string {
  const parts = wrapped.split(':');
  if (parts.length !== 4 || parts[0] !== 'v1') {
    throw new Error('Unsupported wrapped key format.');
  }
  const key = resolveMasterKey();
  const iv = Buffer.from(parts[1], 'base64url');
  const tag = Buffer.from(parts[2], 'base64url');
  const ciphertext = Buffer.from(parts[3], 'base64url');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
}
