import {createHash} from 'node:crypto';
import {access, readFile, readdir} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const origin = new URL(process.env.INTEGRITY_ORIGIN || 'https://sphinxfnd.org');
const portalOrigin = new URL(process.env.INTEGRITY_PORTAL_ORIGIN || 'https://investor.sphinxfnd.org');
if (origin.protocol !== 'https:') throw new Error('INTEGRITY_ORIGIN must use HTTPS.');
if (portalOrigin.protocol !== 'https:') throw new Error('INTEGRITY_PORTAL_ORIGIN must use HTTPS.');

const APPROVED_SITEMAP_PATHS = [
  '/',
  '/protocol',
  '/technology',
  '/spif',
  '/ecosystem',
  '/network',
  '/explorer',
  '/spx',
  '/roadmap',
  '/foundation',
  '/resources',
  '/downloads',
  '/blog',
  '/blog/post-quantum-signature-architecture-sphincs-and-spxhash',
  '/blog/spx-ico-plan-genesis-supply-and-vesting-architecture',
  '/blog/spif-universal-sovereign-identity-address-specification',
  '/blog/pbft-finality-and-non-rsa-vdf-leader-randomness',
  '/blog/hybrid-kyber768-x25519-key-encapsulation-for-messaging',
  '/blog/wallet-and-vault-desktop-security-architecture',
  '/developers',
  '/security',
  '/community',
  '/legal/privacy',
  '/legal/cookies',
  '/legal/terms',
];
const approvedSitemapSet = new Set(APPROVED_SITEMAP_PATHS);
const approvedSiteMap = await readFile(path.join(dist, 'sitemap.xml'), 'utf8');
const approvedBlog = JSON.parse(await readFile(path.join(root, 'content/approved-blog.json'), 'utf8'));
const approvedRobots = await readFile(path.join(dist, 'robots.txt'), 'utf8');
const expectedUrls = [...approvedSiteMap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => new URL(match[1]));
if (expectedUrls.length === 0 || expectedUrls.some((url) => url.origin !== origin.origin)) {
  throw new Error('Approved sitemap is empty or contains a URL outside INTEGRITY_ORIGIN.');
}
const sitemapPathSet = new Set(expectedUrls.map((url) => url.pathname));
if (
  sitemapPathSet.size !== approvedSitemapSet.size ||
  [...sitemapPathSet].some((pathname) => !approvedSitemapSet.has(pathname))
) {
  throw new Error('dist/sitemap.xml paths do not match APPROVED_SITEMAP_PATHS.');
}

const knownStatic = new Set(['/sitemap.xml', '/robots.txt']);
const assetReferences = [...approvedRobots.matchAll(/Sitemap:\s*(\S+)/gi)].map((match) => new URL(match[1]));
if (assetReferences.some((url) => url.origin !== origin.origin)) throw new Error('robots.txt references an unexpected sitemap origin.');

function digest(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

async function localPathFor(url) {
  if (url.pathname === '/') return path.join(dist, 'index.html');
  const filePath = path.resolve(dist, `.${decodeURIComponent(url.pathname)}`);
  if (!filePath.startsWith(`${dist}${path.sep}`)) throw new Error(`Unsafe URL path: ${url.pathname}`);
  try {
    await access(filePath);
    return filePath;
  } catch {
    return path.join(dist, 'index.html');
  }
}

async function compare(url, expectedFile) {
  let response;
  try {
    response = await fetch(url, {redirect: 'manual', headers: {'user-agent': 'SphinxSiteIntegrity/1.0'}});
  } catch (error) {
    throw new Error(`Could not fetch ${url}: ${error instanceof Error ? error.message : 'network error'}`);
  }
  if (response.status >= 300 && response.status < 400) {
    throw new Error(`Unexpected redirect ${response.status} for ${url}: ${response.headers.get('location') || '(no location)'}`);
  }
  if (!response.ok) throw new Error(`Unexpected HTTP ${response.status} for ${url}`);
  const remote = new Uint8Array(await response.arrayBuffer());
  const local = await readFile(expectedFile);
  if (digest(remote) !== digest(local)) throw new Error(`Live content differs from approved build: ${url}`);
  return response.headers.get('content-type') || '';
}

const errors = [];
let checkedBuildFiles = 0;
for (const url of [new URL('/sitemap.xml', origin), new URL('/robots.txt', origin)]) {
  const expectedFile = path.join(dist, url.pathname.slice(1));
  try {
    await compare(url, expectedFile);
    knownStatic.add(url.pathname);
  } catch (error) {
    errors.push(error.message);
  }
}

for (const pathname of APPROVED_SITEMAP_PATHS) {
  const url = new URL(pathname, origin);
  try {
    const contentType = await compare(url, await localPathFor(url));
    if (!contentType.toLowerCase().includes('text/html')) errors.push(`Sitemap URL is not HTML: ${url} (${contentType})`);
  } catch (error) {
    errors.push(error.message);
  }
}

// D1 backed blog pages are dynamic, so compare their public API representation
// against reviewed, source-controlled content as part of this integrity run.
try {
  const response = await fetch(new URL('/api/blog?limit=100', origin), {redirect: 'manual'});
  if (!response.ok) throw new Error(`blog API returned HTTP ${response.status}`);
  const body = await response.json();
  if (!Array.isArray(body.posts)) throw new Error('blog API returned an invalid post list');
  const select = (post) => ({
    slug: post.slug, title: post.title, category: post.category, publishedLabel: post.publishedLabel,
    readingTime: post.readingTime, author: post.author, summary: post.summary, content: post.content, status: post.status,
  });
  const canonical = (posts) => JSON.stringify(posts.map(select).sort((a, b) => a.slug.localeCompare(b.slug)));
  if (canonical(body.posts) !== canonical(approvedBlog)) {
    throw new Error('live blog content differs from content/approved-blog.json (unknown, missing, or changed post)');
  }
} catch (error) {
  errors.push(`Blog content integrity check failed: ${error instanceof Error ? error.message : 'request failed'}`);
}

const hostDocuments = [
  [portalOrigin, path.join(dist, 'ico-portal-assets/index.html'), ['/login']],
  [new URL(process.env.INTEGRITY_FOUNDATION_ORIGIN || 'https://foundation.sphinxfnd.org'), path.join(dist, 'fnd/index.html'), []],
  [new URL(process.env.INTEGRITY_BLOCKS_ORIGIN || 'https://blocks.sphinxfnd.org'), path.join(dist, 'blocks/index.html'), []],
  [new URL(process.env.INTEGRITY_WHITEPAPER_ORIGIN || 'https://whitepaper.sphinxfnd.org'), path.join(dist, 'wp/index.html'), []],
];
for (const [host, expectedFile, paths] of hostDocuments) {
  if (host.protocol !== 'https:') throw new Error(`Integrity host must use HTTPS: ${host.origin}`);
  for (const pathname of ['/', ...paths]) {
    try {
      await compare(new URL(pathname, host), expectedFile);
    } catch (error) {
      errors.push(error.message);
    }
  }
}

// Compare every emitted build file at its public URL. This detects altered or
// injected JavaScript/CSS/images, and any live asset path that is missing locally.
async function walk(directory) {
  const result = [];
  for (const entry of await readdir(directory, {withFileTypes: true})) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) result.push(...await walk(file));
    else result.push(file);
  }
  return result;
}
for (const file of await walk(dist)) {
  const pathname = `/${path.relative(dist, file).split(path.sep).join('/')}`;
  if (knownStatic.has(pathname) || pathname === '/index.html') continue;
  const publicPathname = pathname.endsWith('/index.html')
    ? pathname.slice(0, -'index.html'.length)
    : pathname;
  const url = new URL(publicPathname, origin);
  try {
    await compare(url, file);
    checkedBuildFiles += 1;
  } catch (error) {
    errors.push(error.message);
  }
}

if (errors.length) {
  console.error(`Site integrity check failed (${errors.length} finding(s)):`);
  for (const error of [...new Set(errors)]) console.error(`- ${error}`);
  process.exitCode = 1;
} else {
  console.log(`Site integrity verified: ${expectedUrls.length} approved page URLs, ${knownStatic.size} control files, and ${checkedBuildFiles} built files match their approved sources.`);
}
