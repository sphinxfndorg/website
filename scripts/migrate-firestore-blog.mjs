import { createRequire } from 'node:module';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sanitizeBlogHtml } from '../shared/blog-html-sanitizer.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const output = path.resolve(process.env.BLOG_EXPORT_FILE || path.join(root, 'tmp/firestore-blog-export.json'));
const require = createRequire(path.join(root, 'main/package.json'));
const action = process.argv[2];

function iso(value) {
  if (value?.toDate) return value.toDate().toISOString();
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'string' && Number.isFinite(Date.parse(value))) return new Date(value).toISOString();
  return new Date().toISOString();
}

if (action === 'export') {
  const { initializeApp, applicationDefault, getApps } = await import(require.resolve('firebase-admin/app'));
  const { getFirestore } = await import(require.resolve('firebase-admin/firestore'));
  const app = getApps()[0] || initializeApp({ credential: applicationDefault(), projectId: 'sphinx-fnd' });
  const firestore = getFirestore(app);
  const [postsSnapshot, adminsSnapshot] = await Promise.all([firestore.collection('posts').get(), firestore.collection('admins').get()]);
  const dump = {
    exportedAt: new Date().toISOString(),
    posts: postsSnapshot.docs.map((doc) => ({ id: doc.id, ...doc.data(), createdAt: iso(doc.data().createdAt), updatedAt: iso(doc.data().updatedAt) })),
    admins: adminsSnapshot.docs.map((doc) => ({ id: doc.id, ...doc.data(), createdAt: iso(doc.data().createdAt) })),
  };
  await mkdir(path.dirname(output), { recursive: true });
  await writeFile(output, `${JSON.stringify(dump, null, 2)}\n`, { mode: 0o600 });
  console.log(`Exported ${dump.posts.length} posts and ${dump.admins.length} editor records to ${output}`);
  process.exit(0);
}

if (action !== 'import') throw new Error('Usage: node scripts/migrate-firestore-blog.mjs export|import [--apply]');
const dump = JSON.parse(await readFile(output, 'utf8'));
if (!Array.isArray(dump.posts) || !Array.isArray(dump.admins)) throw new Error('Export file must contain posts and admins arrays.');
const account = process.env.CF_ACCOUNT_ID;
const database = process.env.CF_D1_DATABASE_ID;
const token = process.env.CF_API_TOKEN;
const applyImport = process.argv.includes('--apply');
if (applyImport && (!account || !database || !token)) throw new Error('Set CF_ACCOUNT_ID, CF_D1_DATABASE_ID, and CF_API_TOKEN before applying an import.');

const changedContentPosts = dump.posts.flatMap((post) => {
  const rawContent = String(post.content || '').replace(/\r\n?/g, '\n').replaceAll('\0', '').slice(0, 40_000).trim();
  const sanitized = sanitizeBlogHtml(rawContent);
  const slug = String(post.slug || post.id || '');
  return sanitized === rawContent ? [] : [{ id: String(post.id || ''), slug }];
});
console.log(`Posts whose content changes during sanitization: ${changedContentPosts.length}`);
for (const post of changedContentPosts) console.log(`CONTENT_CHANGED id=${JSON.stringify(post.id)} slug=${JSON.stringify(post.slug)}`);

const statements = [];
for (const post of dump.posts) {
  const rawContent = String(post.content || '').replace(/\r\n?/g, '\n').replaceAll('\0', '').slice(0, 40_000).trim();
  const safeContent = sanitizeBlogHtml(rawContent);
  const p = {
    slug: String(post.slug || post.id || ''), title: String(post.title || ''), category: String(post.category || 'Protocol Updates'),
    label: String(post.publishedLabel || 'Technical Briefing'), reading: String(post.readingTime || '4 min read'),
    author: String(post.author || 'Sphinx Foundation'), uid: String(post.authorUid || 'legacy-firestore-import'),
    summary: String(post.summary || '').slice(0, 500), content: safeContent,
    status: post.status === 'published' ? 'published' : 'draft', created: iso(post.createdAt), updated: iso(post.updatedAt),
  };
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(p.slug) || p.title.length < 4 || p.title.length > 160 || p.summary.length < 10 || p.content.length < 20) {
    throw new Error(`Post ${JSON.stringify(post.id)} fails D1 schema validation; review/export it manually.`);
  }
  statements.push({ sql: `INSERT OR IGNORE INTO blog_posts(slug,title,category,published_label,reading_time,author,author_uid,summary,content,status,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`, params: [p.slug,p.title,p.category,p.label,p.reading,p.author,p.uid,p.summary,p.content,p.status,p.created,p.updated] });
}
for (const admin of dump.admins) {
  const uid = String(admin.uid || admin.id || ''); const email = String(admin.email || '').trim().toLowerCase(); const label = String(admin.label || 'Editor');
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(uid) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || label.length < 2 || label.length > 80) continue;
  // Firebase UIDs are preserved so existing delegated administrators retain access.
  statements.push({ sql: 'INSERT OR IGNORE INTO blog_admins(firebase_uid,email,label,added_by_uid,created_at,revoked_at) VALUES(?,?,?,?,?,NULL)', params: [uid,email,label,String(admin.addedByUid || 'legacy-firestore-import'),iso(admin.createdAt)] });
}
console.log(`Prepared ${statements.length} parameterized D1 statements. Import is preview-only by default.`);
if (!applyImport) { console.log(`Review export: ${output}\nNo D1 request was made. Run again with --apply to write.`); process.exit(0); }
for (let i=0;i<statements.length;i+=100) {
  const response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(account)}/d1/database/${encodeURIComponent(database)}/query`, {
    method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ sql: 'SELECT 1', params: [] }),
  });
  if (!response.ok) throw new Error(`D1 target check failed with HTTP ${response.status}.`);
  for (const statement of statements.slice(i,i+100)) {
    const result = await fetch(`https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(account)}/d1/database/${encodeURIComponent(database)}/query`, {
      method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify(statement),
    });
    if (!result.ok) throw new Error(`D1 import stopped at statement ${i+1} (HTTP ${result.status}).`);
    const body = await result.json();
    if (!body.success) throw new Error(`D1 import stopped at statement ${i+1}; inspect the D1 response in your environment.`);
  }
}
console.log('Import complete. Review counts and approve blog posts in the integrity manifest before treating them as approved content.');
