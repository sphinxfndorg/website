import { sanitizeBlogContent } from '../shared/blog-html-sanitizer.js';

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function json(value, status = 200) {
  return new Response(JSON.stringify(value), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

function mapPost(row) {
  return {
    slug: row.slug,
    title: row.title,
    category: row.category,
    publishedLabel: row.published_label,
    readingTime: row.reading_time,
    author: row.author,
    authorUid: row.author_uid,
    summary: row.summary,
    content: sanitizeBlogContent(row.content),
    status: row.status,
    createdAtMs: Date.parse(row.created_at) || 0,
    updatedAtMs: Date.parse(row.updated_at) || 0,
    source: 'd1',
  };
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
  if (url.pathname === '/api/admin/blog' || url.pathname.startsWith('/api/admin/blog/')) {
    return json({ error: 'Not found.' }, 404);
  }
  if (url.pathname !== '/api/blog' && !url.pathname.startsWith('/api/blog/')) return null;
  if (!env.DB) return json({ error: 'Blog database is not configured.' }, 503);
  return publicBlogRequest(request, env, url);
}
