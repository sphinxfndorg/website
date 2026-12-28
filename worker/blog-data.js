import { sanitizeBlogHtml } from '../shared/blog-html-sanitizer.js';
import { allowRecoveryAttempt, allowSetupAttempt, clearMfaCookies, currentAdminSession, handleMfa, issueMfaSessionResponse, sha256, startEnrollmentResponse, useRecoveryCode, verifyAdminCode } from './admin-mfa.js';
import { checkOpsRateLimit, sanitizeAuditDetails } from './ops.js';

const FIREBASE_JWKS_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
const FIREBASE_JWKS_CACHE_MS = 60 * 60 * 1000;
const FIREBASE_ACCOUNT_LOOKUP_URL = 'https://identitytoolkit.googleapis.com/v1/accounts:lookup';
const BLOG_AUTH_MAX_AGE_SECONDS = 10 * 60;
const BLOG_CATEGORIES = new Set([
  'Protocol Updates', 'Engineering', 'Research', 'Cryptography', 'Ecosystem', 'Foundation Announcements',
]);
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const UID_RE = /^[A-Za-z0-9_-]{1,128}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

let firebaseJwksCache = { expiresAt: 0, keys: [] };

function json(value, status = 200) {
  return new Response(JSON.stringify(value), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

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

export async function verifyFirebaseIdentity(request, env, { providers = ['google.com'], maxAuthAgeSeconds = BLOG_AUTH_MAX_AGE_SECONDS, requireMfa = env.BLOG_REQUIRE_MFA === 'true' } = {}) {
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

async function readJson(request, maximumBytes = 48_000) {
  const contentLength = request.headers.get('content-length');
  if (contentLength !== null && (!/^\d+$/.test(contentLength) || Number(contentLength) > maximumBytes)) return null;
  if (!request.body) return null;
  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maximumBytes) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
    const bytes = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    const value = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    return value && typeof value === 'object' && !Array.isArray(value) ? value : null;
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

function hasWriteOrigin(request) {
  const url = new URL(request.url);
  return request.headers.get('Origin') === url.origin && request.headers.get('X-Portal-Request') === '1';
}

function validatePost(input, slugOverride = null) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return { error: 'Invalid blog post.' };
  const slug = (slugOverride ?? input.slug)?.trim();
  const title = typeof input.title === 'string' ? input.title.trim() : '';
  const category = input.category;
  const publishedLabel = typeof input.publishedLabel === 'string' ? input.publishedLabel.trim() : '';
  const readingTime = typeof input.readingTime === 'string' ? input.readingTime.trim() : '';
  const author = typeof input.author === 'string' ? input.author.trim() : '';
  const summary = typeof input.summary === 'string' ? input.summary.trim() : '';
  const content = typeof input.content === 'string' ? sanitizeBlogHtml(input.content.replace(/\r\n?/g, '\n')).trim() : '';
  const status = input.status;

  if (typeof slug !== 'string' || slug.length < 3 || slug.length > 100 || !SLUG_RE.test(slug)) return { error: 'Invalid article slug.' };
  if (title.length < 4 || title.length > 160) return { error: 'Article title must be 4–160 characters.' };
  if (!BLOG_CATEGORIES.has(category)) return { error: 'Invalid article category.' };
  if (publishedLabel.length < 2 || publishedLabel.length > 48) return { error: 'Article label must be 2–48 characters.' };
  if (readingTime.length < 3 || readingTime.length > 24) return { error: 'Reading time must be 3–24 characters.' };
  if (author.length < 2 || author.length > 80) return { error: 'Author must be 2–80 characters.' };
  if (summary.length < 10 || summary.length > 500) return { error: 'Summary must be 10–500 characters.' };
  if (content.length < 20 || content.length > 40_000) return { error: 'Article content must be 20–40,000 characters.' };
  if (status !== 'draft' && status !== 'published') return { error: 'Invalid article status.' };
  return { post: { slug, title, category, publishedLabel, readingTime, author, summary, content, status } };
}

function mapPost(row) {
  return {
    slug: row.slug, title: row.title, category: row.category, publishedLabel: row.published_label,
    readingTime: row.reading_time, author: row.author, authorUid: row.author_uid, summary: row.summary,
    content: sanitizeBlogHtml(row.content), status: row.status, createdAtMs: Date.parse(row.created_at) || 0,
    updatedAtMs: Date.parse(row.updated_at) || 0, source: 'd1',
  };
}

async function findRole(env, identity) {
  const allowlist = await env.DB.prepare(`SELECT firebase_uid AS uid,email,label FROM blog_admins
    WHERE firebase_uid=? AND email=? COLLATE NOCASE AND revoked_at IS NULL`).bind(identity.uid, identity.email).first();
  if (!allowlist) return null;
  const primaryEmail = typeof env.BLOG_ADMIN_BOOTSTRAP_EMAIL === 'string' ? env.BLOG_ADMIN_BOOTSTRAP_EMAIL.trim().toLowerCase() : '';
  if (primaryEmail && identity.email === primaryEmail) return { role: 'admin', label: allowlist.label || 'Primary administrator', isPrimary: true };
  return { role: 'editor', label: allowlist.label, isPrimary: false };
}

async function appendAudit(env, identity, action, target, details = '{}') {
  await env.DB.prepare(`INSERT INTO blog_audit_events (actor_uid,actor_email,action,target_id,details_json,created_at)
    VALUES (?,?,?,?,?,?)`).bind(identity.uid, identity.email, action, target, sanitizeAuditDetails(details, 1000), new Date().toISOString()).run();
}

function safeDecodeComponent(value) {
  try { return decodeURIComponent(value); }
  catch { return null; }
}

async function publicBlogRequest(request, env, url) {
  if (request.method !== 'GET') return json({ error: 'Method not allowed.' }, 405);
  const match = url.pathname.match(/^\/api\/blog\/([^/]+)$/);
  if (match) {
    const slug = safeDecodeComponent(match[1]);
    if (!slug || slug.length > 100 || !SLUG_RE.test(slug)) return json({ error: 'Article not found.' }, 404);
    const row = await env.DB.prepare(`SELECT slug,title,category,published_label,reading_time,author,author_uid,summary,content,status,created_at,updated_at
      FROM blog_posts WHERE slug=? AND status='published'`).bind(slug).first();
    return row ? json({ post: mapPost(row) }) : json({ error: 'Article not found.' }, 404);
  }
  const requested = Number(url.searchParams.get('limit') || '50');
  const limit = Number.isInteger(requested) ? Math.min(Math.max(requested, 1), 100) : 50;
  const result = await env.DB.prepare(`SELECT slug,title,category,published_label,reading_time,author,author_uid,summary,content,status,created_at,updated_at
    FROM blog_posts WHERE status='published' ORDER BY updated_at DESC,slug ASC LIMIT ?`).bind(limit).all();
  return json({ posts: result.results.map(mapPost) });
}

export async function handleBlogRequest(request, env, url) {
  if (!env.DB) return json({ error: 'Blog database is not configured.' }, 503);
  if (url.pathname === '/api/blog' || url.pathname.startsWith('/api/blog/')) return publicBlogRequest(request, env, url);
  if (url.pathname !== '/api/admin/blog' && !url.pathname.startsWith('/api/admin/blog/')) return null;

  const path = url.pathname;
  const primaryBootstrapRoute = path === '/api/admin/blog/bootstrap-primary';
  const adminAuthRoute = primaryBootstrapRoute || path === '/api/admin/blog/mfa/enroll/start' || path === '/api/admin/blog/mfa/enroll/activate' || path === '/api/admin/blog/mfa/verify';
  if (adminAuthRoute) {
    const idToken = /^Bearer ([A-Za-z0-9._-]+)$/.exec(request.headers.get('authorization') || '')?.[1];
    const identity = await verifyFirebaseIdentity(request, env);
    if (!identity) return json({ error: 'A recent, verified Google sign-in is required.', code: 'invalid_identity' }, 401);
    if (identity.failure === 'reauth_required') return json({ error: 'Sign out and sign in with Google again; administrator authentication must be less than 10 minutes old.', code: identity.failure }, 401);
    if (identity.failure === 'mfa_required') return json({ error: 'Complete Firebase multi-factor authentication before using the Blog CMS.', code: identity.failure }, 401);
    const accountStatus = await verifyFirebaseAccountStatus(identity, idToken, env);
    if (accountStatus.status !== 200) return json({ error: accountStatus.error, code: accountStatus.code }, accountStatus.status);
    if (primaryBootstrapRoute && request.method === 'POST') {
      const body = await readJson(request, 4096);
      if (!body || request.headers.get('Origin') !== new URL(request.url).origin || request.headers.get('X-Portal-Request') !== '1') return json({ error: 'Invalid request.' }, 403);
      if (!await allowSetupAttempt(env, request, 'blog-primary-bootstrap')) return json({ error: 'Too many setup attempts. Try again later.' }, 429);
      const primaryEmail = typeof env.BLOG_ADMIN_BOOTSTRAP_EMAIL === 'string' ? env.BLOG_ADMIN_BOOTSTRAP_EMAIL.trim().toLowerCase() : '';
      if (!primaryEmail || identity.email !== primaryEmail) return json({ error: 'Only the configured primary blog administrator can bootstrap this account.' }, 403);
      const existingPrimary = await env.DB.prepare('SELECT firebase_uid FROM blog_admins WHERE email=? COLLATE NOCASE').bind(primaryEmail).first();
      if (existingPrimary) return json({ error: 'The primary blog administrator is already provisioned. Use the existing editor enrollment or recovery process.' }, 409);
      const setupToken = typeof body?.setupToken === 'string' ? body.setupToken : '';
      if (setupToken.length < 32 || setupToken.length > 128) return json({ error: 'Enrollment setup token is invalid, expired, or already used.' }, 401);
      const nowSeconds = Math.floor(Date.now() / 1000);
      const validSetup = await env.DB.prepare("SELECT 1 AS valid FROM admin_mfa_setup_tokens WHERE token_hash=? AND system='blog' AND subject=? AND used_at IS NULL AND expires_at>?")
        .bind(await sha256(setupToken), identity.uid, nowSeconds).first();
      if (!validSetup) return json({ error: 'Enrollment setup token is invalid, expired, or already used.' }, 401);
      const createdAt = new Date().toISOString();
      try {
        await env.DB.prepare(`INSERT INTO blog_admins(firebase_uid,email,label,added_by_uid,created_at,revoked_at)
          VALUES(?,?,?,?,?,NULL)`).bind(identity.uid, primaryEmail, 'Primary administrator', identity.uid, createdAt).run();
      } catch {
        return json({ error: 'The primary blog administrator could not be provisioned. Check whether an allowlist row already exists.' }, 409);
      }
      const enrollment = await startEnrollmentResponse(env, 'blog', identity.uid, primaryEmail, setupToken, primaryEmail, 'admin');
      if (!enrollment.ok) {
        await env.DB.prepare('DELETE FROM blog_admins WHERE firebase_uid=? AND email=? COLLATE NOCASE AND added_by_uid=? AND created_at=? AND revoked_at IS NULL')
          .bind(identity.uid, primaryEmail, identity.uid, createdAt).run();
        return enrollment;
      }
      await appendAudit(env, identity, 'blog.admin.bootstrap', identity.uid, JSON.stringify({ email: primaryEmail }));
      return enrollment;
    }
    const role = await findRole(env, identity);
    if (!role) return json({ error: 'Blog administrator allowlist entry required.', code: 'role_required' }, 403);
    if (path === '/api/admin/blog/mfa/enroll/start' && request.method === 'POST') {
      const body = await readJson(request, 4096);
      if (!body || request.headers.get('Origin') !== new URL(request.url).origin || request.headers.get('X-Portal-Request') !== '1') return json({ error: 'Invalid request.' }, 403);
      if (!await allowSetupAttempt(env, request, 'blog')) return json({ error: 'Too many setup attempts. Try again later.' }, 429);
      const enabled = await env.DB.prepare("SELECT enabled_at FROM admin_mfa_credentials WHERE system='blog' AND subject=?").bind(identity.uid).first();
      if (enabled?.enabled_at) return json({ error: 'MFA is already enrolled. Use the lost-phone reset procedure.' }, 409);
      return startEnrollmentResponse(env, 'blog', identity.uid, identity.email, body.setupToken, identity.email, role.role);
    }
    if (path === '/api/admin/blog/mfa/enroll/activate' && request.method === 'POST') {
      const mfaUrl = new URL('/api/auth/admin/mfa/enroll/activate', request.url);
      return handleMfa(request, env, mfaUrl, { firebaseIdentity: identity });
    }
    if (path === '/api/admin/blog/mfa/verify' && request.method === 'POST') {
      const body = await readJson(request, 4096);
      if (!body || request.headers.get('Origin') !== new URL(request.url).origin || request.headers.get('X-Portal-Request') !== '1') return json({ error: 'Invalid request.' }, 403);
      const enabled = await env.DB.prepare("SELECT enabled_at FROM admin_mfa_credentials WHERE system='blog' AND subject=?").bind(identity.uid).first();
      if (!enabled?.enabled_at) return json({ error: 'Authenticator enrollment is required.' }, 403);
      if (typeof body.code === 'string' && await allowRecoveryAttempt(env, request, 'blog')) {
        if (await useRecoveryCode(env, 'blog', identity.uid, body.code)) return issueMfaSessionResponse(env, 'blog', identity.uid, identity.email, role.role);
      } else if (typeof body.code === 'string') return json({ error: 'Too many MFA attempts. Try again later.' }, 429);
      return verifyAdminCode(env, request, 'blog', identity.uid, identity.email, role.role, body.code);
    }
  }

  const idToken = /^Bearer ([A-Za-z0-9._-]+)$/.exec(request.headers.get('authorization') || '')?.[1];
  const firebaseIdentity = await verifyFirebaseIdentity(request, env);
  if (!firebaseIdentity) return json({ error: 'A recent, verified Google sign-in is required.', code: 'invalid_identity' }, 401);
  if (firebaseIdentity.failure === 'reauth_required') return json({ error: 'Sign out and sign in with Google again; administrator authentication must be less than 10 minutes old.', code: firebaseIdentity.failure }, 401);
  if (firebaseIdentity.failure === 'mfa_required') return json({ error: 'Complete Firebase multi-factor authentication before using the Blog CMS.', code: firebaseIdentity.failure }, 401);
  const accountStatus = await verifyFirebaseAccountStatus(firebaseIdentity, idToken, env);
  if (accountStatus.status !== 200) return json({ error: accountStatus.error, code: accountStatus.code }, accountStatus.status);
  const identity = firebaseIdentity;
  const role = await findRole(env, identity);
  if (!role) return json({ error: 'Blog administrator allowlist entry required.', code: 'role_required' }, 403);
  const adminSession = await currentAdminSession(request, env, 'blog');
  if (!adminSession || adminSession.subject !== identity.uid || adminSession.email !== identity.email) return json({ error: 'Complete administrator TOTP verification.' }, 401);
  if (!role || role.role !== adminSession.role) return json({ error: 'Blog administrator role revoked.' }, 403);

  if (path === '/api/admin/blog/mfa/logout' && request.method === 'POST') {
    if (!hasWriteOrigin(request)) return json({ error: 'Invalid request origin or missing CSRF header.' }, 403);
    await env.DB.prepare('DELETE FROM admin_mfa_sessions WHERE token_hash=?').bind(adminSession.token_hash).run();
    const headers = new Headers({ 'content-type': 'application/json', 'cache-control': 'no-store' });
    for (const value of clearMfaCookies()) headers.append('set-cookie', value);
    return new Response(JSON.stringify({ ok: true }), { status: 200, headers });
  }

  if (path === '/api/admin/blog/me' && request.method === 'GET') {
    return json({ user: { uid: identity.uid, email: identity.email, role: role.role, label: role.label }, isPrimaryAdmin: role.isPrimary });
  }

  if (path === '/api/admin/blog/admins' || path.startsWith('/api/admin/blog/admins/')) {
    if (!role.isPrimary) return json({ error: 'Primary administrator access required.' }, 403);
    if (path === '/api/admin/blog/admins' && request.method === 'GET') {
      const rows = await env.DB.prepare(`SELECT firebase_uid AS uid,email,label,added_by_uid AS addedByUid,created_at AS createdAt
        FROM blog_admins WHERE revoked_at IS NULL ORDER BY email LIMIT 100`).all();
      return json({ admins: rows.results.map((row) => ({ ...row, createdAtMs: Date.parse(row.createdAt) || 0 })) });
    }
    if (path === '/api/admin/blog/admins' && request.method === 'POST') {
      if (!hasWriteOrigin(request)) return json({ error: 'Invalid request origin or missing CSRF header.' }, 403);
      if (!await checkOpsRateLimit(env, `blog-admin-add:${identity.uid}`, 20, 900)) return json({ error: 'Too many blog admin requests. Try again later.' }, 429);
      const body = await readJson(request, 8192);
      const uid = typeof body?.uid === 'string' ? body.uid.trim() : '';
      const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
      const label = typeof body?.label === 'string' ? body.label.trim() : '';
      if (!UID_RE.test(uid) || email.length < 5 || email.length > 160 || !EMAIL_RE.test(email) || label.length < 2 || label.length > 80) {
        return json({ error: 'Invalid delegated administrator fields.' }, 400);
      }
      const now = new Date().toISOString();
      try {
        await env.DB.prepare(`INSERT INTO blog_admins(firebase_uid,email,label,added_by_uid,created_at,revoked_at)
          VALUES(?,?,?,?,?,NULL)`).bind(uid, email, label, identity.uid, now).run();
      } catch {
        return json({ error: 'That Firebase identity is already an administrator.' }, 409);
      }
      await appendAudit(env, identity, 'blog.admin.add', uid, JSON.stringify({ email, label }));
      return json({ ok: true }, 201);
    }
    const adminMatch = path.match(/^\/api\/admin\/blog\/admins\/([^/]+)$/);
    if (adminMatch && request.method === 'DELETE') {
      if (!hasWriteOrigin(request)) return json({ error: 'Invalid request origin or missing CSRF header.' }, 403);
      const uid = safeDecodeComponent(adminMatch[1]);
      if (!uid || !UID_RE.test(uid)) return json({ error: 'Invalid administrator ID.' }, 400);
      const now = new Date().toISOString();
      const result = await env.DB.prepare('UPDATE blog_admins SET revoked_at=? WHERE firebase_uid=? AND revoked_at IS NULL').bind(now, uid).run();
      if (!result.meta?.changes) return json({ error: 'Administrator not found.' }, 404);
      await appendAudit(env, identity, 'blog.admin.revoke', uid);
      return json({ ok: true });
    }
    return json({ error: 'Method not allowed.' }, 405);
  }

  if (path === '/api/admin/blog' && request.method === 'GET') {
    const result = await env.DB.prepare(`SELECT slug,title,category,published_label,reading_time,author,author_uid,summary,content,status,created_at,updated_at
      FROM blog_posts ORDER BY updated_at DESC,slug ASC LIMIT 100`).all();
    return json({ posts: result.results.map(mapPost) });
  }

  if (request.method === 'POST' && path === '/api/admin/blog/import-baseline') {
    if (!hasWriteOrigin(request)) return json({ error: 'Invalid request origin or missing CSRF header.' }, 403);
    const body = await readJson(request);
    if (!Array.isArray(body?.posts) || body.posts.length > 20) return json({ error: 'Invalid baseline import.' }, 400);
    let inserted = 0;
    for (const item of body.posts) {
      const checked = validatePost({ ...item, status: 'published' });
      if (!checked.post) return json({ error: checked.error }, 400);
      const post = checked.post;
      const now = new Date().toISOString();
      const result = await env.DB.prepare(`INSERT OR IGNORE INTO blog_posts(slug,title,category,published_label,reading_time,author,author_uid,summary,content,status,created_at,updated_at)
        VALUES(?,?,?,?,?,?,?,?,?,'published',?,?)`).bind(post.slug,post.title,post.category,post.publishedLabel,post.readingTime,post.author,identity.uid,post.summary,post.content,now,now).run();
      if (result.meta?.changes) {
        inserted += 1;
        await appendAudit(env, identity, 'blog.post.import-baseline', post.slug, JSON.stringify({ status: 'published' }));
      }
    }
    return json({ imported: inserted });
  }

  if (path === '/api/admin/blog' && request.method === 'POST') {
    if (!hasWriteOrigin(request)) return json({ error: 'Invalid request origin or missing CSRF header.' }, 403);
    if (!await checkOpsRateLimit(env, `blog-write:${identity.uid}`, 60, 900)) return json({ error: 'Too many blog write requests. Try again later.' }, 429);
    const body = await readJson(request);
    const checked = validatePost(body);
    if (!checked.post) return json({ error: checked.error }, 400);
    const post = checked.post;
    const now = new Date().toISOString();
    try {
      await env.DB.prepare(`INSERT INTO blog_posts(slug,title,category,published_label,reading_time,author,author_uid,summary,content,status,created_at,updated_at)
        VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`).bind(post.slug,post.title,post.category,post.publishedLabel,post.readingTime,post.author,identity.uid,post.summary,post.content,post.status,now,now).run();
    } catch {
      return json({ error: 'An article with that slug already exists.' }, 409);
    }
    await appendAudit(env, identity, 'blog.post.create', post.slug, JSON.stringify({ status: post.status }));
    return json({ post: { ...post, authorUid: identity.uid, createdAtMs: Date.parse(now), updatedAtMs: Date.parse(now), source: 'd1' } }, 201);
  }

  const postMatch = path.match(/^\/api\/admin\/blog\/([^/]+)$/);
  if (postMatch) {
    const slug = safeDecodeComponent(postMatch[1]);
    if (!slug || slug.length > 100 || !SLUG_RE.test(slug)) return json({ error: 'Invalid article slug.' }, 400);
    if (request.method === 'PATCH') {
      if (!hasWriteOrigin(request)) return json({ error: 'Invalid request origin or missing CSRF header.' }, 403);
      const body = await readJson(request);
      const checked = validatePost(body, slug);
      if (!checked.post) return json({ error: checked.error }, 400);
      const post = checked.post;
      const now = new Date().toISOString();
      const result = await env.DB.prepare(`UPDATE blog_posts SET title=?,category=?,published_label=?,reading_time=?,author=?,summary=?,content=?,status=?,updated_at=? WHERE slug=?`)
        .bind(post.title,post.category,post.publishedLabel,post.readingTime,post.author,post.summary,post.content,post.status,now,slug).run();
      if (!result.meta?.changes) return json({ error: 'Article not found.' }, 404);
      await appendAudit(env, identity, 'blog.post.update', slug, JSON.stringify({ status: post.status }));
      return json({ post: { ...post, authorUid: identity.uid, updatedAtMs: Date.parse(now), source: 'd1' } });
    }
    if (request.method === 'DELETE') {
      if (!hasWriteOrigin(request)) return json({ error: 'Invalid request origin or missing CSRF header.' }, 403);
      const result = await env.DB.prepare('DELETE FROM blog_posts WHERE slug=?').bind(slug).run();
      if (!result.meta?.changes) return json({ error: 'Article not found.' }, 404);
      await appendAudit(env, identity, 'blog.post.delete', slug);
      return json({ ok: true });
    }
  }
  return json({ error: 'Method not allowed.' }, 405);
}
