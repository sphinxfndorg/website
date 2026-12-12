import { sanitizeBlogHtml } from '../shared/blog-html-sanitizer.js';

const FIREBASE_JWKS_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
const FIREBASE_JWKS_CACHE_MS = 60 * 60 * 1000;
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

async function verifyFirebaseIdentity(request, env) {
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
  if (header?.alg !== 'RS256' || typeof header.kid !== 'string'
    || claims?.iss !== `https://securetoken.google.com/${projectId}`
    || claims?.aud !== projectId
    || !Number.isFinite(claims.exp) || claims.exp <= now
    || !Number.isFinite(claims.iat) || claims.iat > now + 60
    || !Number.isFinite(claims.auth_time) || claims.auth_time > now + 60
    || claims.email_verified !== true
    || typeof claims.sub !== 'string' || !UID_RE.test(claims.sub)
    || typeof claims.email !== 'string' || claims.email.length > 160 || !EMAIL_RE.test(claims.email)) return null;

  let keys = await firebaseJwks();
  let jwk = keys?.find((key) => key.kid === header.kid);
  if (!jwk) {
    keys = await firebaseJwks(true);
    jwk = keys?.find((key) => key.kid === header.kid);
  }
  if (!jwk) return null;
  try {
    const publicKey = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    const valid = await crypto.subtle.verify(
      'RSASSA-PKCS1-v1_5', publicKey, signature, new TextEncoder().encode(`${parts[0]}.${parts[1]}`),
    );
    if (!valid) return null;
  } catch {
    return null;
  }
  return { uid: claims.sub, email: claims.email.trim().toLowerCase() };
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
  const primaryEmail = typeof env.BLOG_ADMIN_EMAIL === 'string' ? env.BLOG_ADMIN_EMAIL.trim().toLowerCase() : '';
  if (primaryEmail && identity.email === primaryEmail) return { role: 'admin', label: 'Primary administrator', isPrimary: true };
  const delegated = await env.DB.prepare(`SELECT firebase_uid AS uid,email,label FROM blog_admins
    WHERE firebase_uid=? AND email=? COLLATE NOCASE AND revoked_at IS NULL`).bind(identity.uid, identity.email).first();
  return delegated ? { role: 'editor', label: delegated.label, isPrimary: false } : null;
}

async function appendAudit(env, identity, action, target, details = '{}') {
  await env.DB.prepare(`INSERT INTO blog_audit_events (actor_uid,actor_email,action,target_id,details_json,created_at)
    VALUES (?,?,?,?,?,?)`).bind(identity.uid, identity.email, action, target, details, new Date().toISOString()).run();
}

async function publicBlogRequest(request, env, url) {
  if (request.method !== 'GET') return json({ error: 'Method not allowed.' }, 405);
  const match = url.pathname.match(/^\/api\/blog\/([^/]+)$/);
  if (match) {
    const slug = decodeURIComponent(match[1]);
    if (slug.length > 100 || !SLUG_RE.test(slug)) return json({ error: 'Article not found.' }, 404);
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

  const identity = await verifyFirebaseIdentity(request, env);
  if (!identity) return json({ error: 'A verified Firebase sign-in is required.' }, 401);
  const role = await findRole(env, identity);
  if (!role) return json({ error: 'Blog administrator role required.' }, 403);

  const path = url.pathname;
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
      const uid = decodeURIComponent(adminMatch[1]);
      if (!UID_RE.test(uid)) return json({ error: 'Invalid administrator ID.' }, 400);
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
    const slug = decodeURIComponent(postMatch[1]);
    if (slug.length > 100 || !SLUG_RE.test(slug)) return json({ error: 'Invalid article slug.' }, 400);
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
