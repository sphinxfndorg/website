// External identity verification for Google / Firebase Sign-In.
// Note: Google issues Firebase ID tokens signed exclusively with RS256 (RSA).
// This module is scoped solely to verifying those upstream provider tokens;
// Sphinx-native secrets, passphrases, and sessions use Argon2id, AES-256-GCM,
// SHA-256, and SHAKE256.

const FIREBASE_JWKS_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
const FIREBASE_JWKS_CACHE_MS = 60 * 60 * 1000;
const FIREBASE_ACCOUNT_LOOKUP_URL = 'https://identitytoolkit.googleapis.com/v1/accounts:lookup';
const FIREBASE_AUTH_MAX_AGE_SECONDS = 10 * 60;
const UID_RE = /^[A-Za-z0-9_-]{1,128}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

let firebaseJwksCache = { expiresAt: 0, keys: [] };

function decodeBase64Url(value) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]+$/.test(value)) throw new Error('invalid token encoding');
  const normalized = value.replaceAll('-', '+').replaceAll('_', '/');
  return Uint8Array.from(atob(normalized + '='.repeat((4 - normalized.length % 4) % 4)), (char) => char.charCodeAt(0));
}

function decodeJwtPart(value) {
  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(decodeBase64Url(value)));
}

async function firebaseJwks(forceRefresh = false) {
  if (!forceRefresh && firebaseJwksCache.expiresAt > Date.now()) return firebaseJwksCache.keys;
  try {
    const response = await fetch(FIREBASE_JWKS_URL, {
      headers: { accept: 'application/json' },
      redirect: 'error',
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return null;
    const body = await response.json();
    if (!Array.isArray(body?.keys)) return null;
    const keys = body.keys.filter((key) => key?.kty === 'RSA' && key.kid && key.n && key.e && (!key.alg || key.alg === 'RS256'));
    if (!keys.length) return null;
    firebaseJwksCache = { expiresAt: Date.now() + FIREBASE_JWKS_CACHE_MS, keys };
    return keys;
  } catch {
    return null;
  }
}

export async function verifyFirebaseIdentity(
  request,
  env,
  { providers = ['google.com'], maxAuthAgeSeconds = FIREBASE_AUTH_MAX_AGE_SECONDS, requireMfa = false } = {},
) {
  const projectId = typeof env.FIREBASE_PROJECT_ID === 'string' ? env.FIREBASE_PROJECT_ID.trim() : '';
  const authorization = request.headers.get('authorization') || '';
  const match = /^Bearer ([A-Za-z0-9._-]+)$/.exec(authorization);
  if (!projectId || !match || match[1].length > 8192) return null;
  const token = match[1];
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  let header;
  let claims;
  let signature;
  try {
    header = decodeJwtPart(parts[0]);
    claims = decodeJwtPart(parts[1]);
    signature = decodeBase64Url(parts[2]);
  } catch {
    return null;
  }

  const now = Math.floor(Date.now() / 1000);
  if (header?.alg !== 'RS256' || typeof header.kid !== 'string') return { failure: 'invalid_header' };
  if (claims?.iss !== `https://securetoken.google.com/${projectId}`) return { failure: 'invalid_iss' };
  if (claims?.aud !== projectId) return { failure: 'invalid_aud' };
  if (!Number.isFinite(claims.exp) || claims.exp <= now) return { failure: 'token_expired' };
  if (!Number.isFinite(claims.iat) || claims.iat > now + 60 || claims.exp <= claims.iat) return { failure: 'invalid_iat' };
  if (!Number.isFinite(claims.auth_time) || claims.auth_time > now + 60 || claims.auth_time > claims.iat + 60) return { failure: 'invalid_auth_time' };
  if (claims.email_verified !== true) return { failure: 'email_unverified' };
  if (typeof claims.sub !== 'string' || !UID_RE.test(claims.sub)
    || typeof claims.email !== 'string' || claims.email.length > 254 || !EMAIL_RE.test(claims.email)) return { failure: 'invalid_claims' };

  let keys = await firebaseJwks();
  if (!keys) return { failure: 'jwks_unavailable' };
  let jwk = keys.find((key) => key.kid === header.kid);
  if (!jwk) {
    keys = await firebaseJwks(true);
    jwk = keys?.find((key) => key.kid === header.kid);
  }
  if (!jwk) return { failure: 'jwk_not_found' };
  try {
    const publicKey = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    const valid = await crypto.subtle.verify(
      'RSASSA-PKCS1-v1_5', publicKey, signature, new TextEncoder().encode(`${parts[0]}.${parts[1]}`),
    );
    if (!valid) return { failure: 'invalid_signature' };
  } catch {
    return { failure: 'invalid_signature' };
  }
  if (!providers.includes(claims.firebase?.sign_in_provider)) return { failure: 'invalid_provider' };
  if (Number.isFinite(maxAuthAgeSeconds) && now - claims.auth_time > maxAuthAgeSeconds) return { failure: 'reauth_required' };
  if (requireMfa
    && (typeof claims.firebase?.sign_in_second_factor !== 'string' || !claims.firebase.sign_in_second_factor.trim())) return { failure: 'mfa_required' };
  return { uid: claims.sub, email: claims.email.trim().toLowerCase(), authTime: claims.auth_time };
}

export async function verifyFirebaseAccountStatus(identity, idToken, env) {
  const apiKey = typeof env.FIREBASE_WEB_API_KEY === 'string' ? env.FIREBASE_WEB_API_KEY.trim() : '';
  if (!apiKey || apiKey.length > 256) return { status: 503, code: 'identity_check_unavailable', error: 'Firebase account status could not be verified.' };
  let response;
  try {
    response = await fetch(`${FIREBASE_ACCOUNT_LOOKUP_URL}?key=${encodeURIComponent(apiKey)}`, {
      method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ idToken }), redirect: 'error', signal: AbortSignal.timeout(5000),
    });
  } catch {
    return { status: 503, code: 'identity_check_unavailable', error: 'Firebase account status could not be verified.' };
  }
  if (!response.ok) return response.status >= 500
    ? { status: 503, code: 'identity_check_unavailable', error: 'Firebase account status could not be verified.' }
    : { status: 401, code: 'invalid_identity', error: 'A valid, active Firebase Google sign-in is required.' };
  let account;
  try {
    const body = await response.json();
    account = Array.isArray(body?.users) && body.users.length === 1 ? body.users[0] : null;
  } catch {
    return { status: 503, code: 'identity_check_unavailable', error: 'Firebase account status could not be verified.' };
  }
  const validSince = account?.validSince === undefined ? 0 : Number(account.validSince);
  if (!account || account.localId !== identity.uid || typeof account.email !== 'string'
    || account.email.trim().toLowerCase() !== identity.email || account.emailVerified !== true
    || (account.disabled !== undefined && account.disabled !== false) || !Number.isFinite(validSince) || validSince < 0) {
    return { status: 401, code: 'invalid_identity', error: 'A valid, active Firebase Google sign-in is required.' };
  }
  if (identity.authTime < validSince) return { status: 401, code: 'revoked_identity', error: 'This Firebase session was revoked. Sign in with Google again.' };
  return { status: 200 };
}
