import { parseFragment, serialize } from 'parse5';

const ALLOWED_TAGS = new Set([
  'p', 'br', 'hr', 'strong', 'b', 'em', 'i', 'u', 's', 'blockquote',
  'h2', 'h3', 'h4', 'ul', 'ol', 'li', 'code', 'pre', 'a', 'img',
]);
const DROP_CONTENT_TAGS = new Set(['script', 'style', 'iframe', 'object', 'embed', 'svg', 'math', 'template', 'noscript']);
const APPROVED_IMAGE_ORIGINS = new Set([
  'https://sphinxfnd.org',
  'https://www.sphinxfnd.org',
  'https://investor.sphinxfnd.org',
]);
function isRelativeUrl(value) {
  if (!value || value.startsWith('//') || value.includes('\\') || /[\u0000-\u0020]/.test(value)) return false;
  if (/^(?:\/|\.\/|\.\.\/|#|\?)/.test(value)) return true;
  return !/^[a-z][a-z\d+.-]*:/i.test(value) && !value.startsWith('//');
}

function safeUrl(value, { image = false } = {}) {
  const candidate = typeof value === 'string' ? value.trim() : '';
  if (!candidate || candidate.length > 2048 || /[\u0000-\u0020\\]/.test(candidate)) return null;
  if (isRelativeUrl(candidate)) return candidate;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password) return null;
    if (image && !APPROVED_IMAGE_ORIGINS.has(parsed.origin)) return null;
    return parsed.href;
  } catch {
    return null;
  }
}

function sanitizeNode(node) {
  if (!node.childNodes) return;
  const safeChildren = [];
  for (const child of node.childNodes) {
    if (child.nodeName === '#comment') continue;
    if (child.tagName) {
      const tag = child.tagName.toLowerCase();
      if (DROP_CONTENT_TAGS.has(tag)) continue;
      sanitizeNode(child);
      if (!ALLOWED_TAGS.has(tag)) {
        safeChildren.push(...(child.childNodes || []));
        continue;
      }

      const attrs = [];
      const allowedAttributes = tag === 'a' ? new Set(['href', 'title'])
        : tag === 'img' ? new Set(['src', 'alt', 'title']) : new Set();
      for (const attr of child.attrs || []) {
        const name = attr.name.toLowerCase();
        if (!allowedAttributes.has(name)) continue;
        if (name === 'href' || name === 'src') {
          const value = safeUrl(attr.value, { image: tag === 'img' && name === 'src' });
          if (value) attrs.push({ name, value });
        } else if (attr.value.length <= 300) {
          attrs.push({ name, value: attr.value });
        }
      }
      child.attrs = attrs;
      safeChildren.push(child);
    } else {
      sanitizeNode(child);
      safeChildren.push(child);
    }
  }
  node.childNodes = safeChildren;
}

/** Parse and serialize blog markup using the HTML5 parser, retaining only safe editorial markup. */
export function sanitizeBlogHtml(input) {
  const source = typeof input === 'string' ? input.replaceAll('\0', '').slice(0, 40_000) : '';
  const fragment = parseFragment(source, { scriptingEnabled: false, sourceCodeLocationInfo: false });
  sanitizeNode(fragment);
  return serialize(fragment).trim();
}

export function blogHtmlHasMarkup(value) {
  const parsed = parseFragment(typeof value === 'string' ? value : '', { scriptingEnabled: false });
  return parsed.childNodes.some((node) => Boolean(node.tagName));
}

/** Sanitize HTML blog posts while preserving plain Markdown text without entity-escaping. */
export function sanitizeBlogContent(input) {
  const source = typeof input === 'string' ? input.replaceAll('\0', '').slice(0, 40_000).trim() : '';
  return blogHtmlHasMarkup(source) ? sanitizeBlogHtml(source) : source;
}
