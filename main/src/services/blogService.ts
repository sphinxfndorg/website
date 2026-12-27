import { BLOG_ARTICLES, BlogArticle, BlogCategory } from '../data/blog';

export type PostStatus = 'published';

export const BLOG_CATEGORIES: BlogCategory[] = [
  'Protocol Updates',
  'Engineering',
  'Research',
  'Cryptography',
  'Ecosystem',
  'Foundation Announcements',
];

export interface UnifiedBlogPost {
  slug: string;
  title: string;
  category: BlogCategory;
  publishedLabel: string;
  readingTime: string;
  author: string;
  summary: string;
  content: string;
  status: PostStatus;
  source: 'codebase';
}

export type MarkdownBlock =
  | { type: 'heading'; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'code'; code: string };

export function convertStaticArticleToMarkdown(article: BlogArticle): string {
  return article.sections
    .map((sec) =>
      [
        `## ${sec.heading}`,
        ...sec.paragraphs,
        ...(sec.codeBlock ? [`\`\`\`\n${sec.codeBlock}\n\`\`\``] : []),
      ].join('\n\n')
    )
    .join('\n\n');
}

export function parseArticleMarkdown(raw: string): MarkdownBlock[] {
  const lines = raw.replace(/\r\n/g, '\n').split('\n');
  const out: MarkdownBlock[] = [];
  for (let i = 0; i < lines.length; ) {
    const t = lines[i].trim();
    if (!t) {
      i++;
      continue;
    }
    if (t.startsWith('```')) {
      const code: string[] = [];
      for (i++; i < lines.length && !lines[i].trim().startsWith('```'); i++) {
        code.push(lines[i]);
      }
      i++;
      out.push({ type: 'code', code: code.join('\n') });
      continue;
    }
    if (/^#{2,3} /.test(t)) {
      out.push({ type: 'heading', text: t.replace(/^#{2,3}\s+/, '') });
      i++;
      continue;
    }
    const p = [t];
    for (
      i++;
      i < lines.length &&
      lines[i].trim() &&
      !/^#{2,3} /.test(lines[i].trim()) &&
      !lines[i].trim().startsWith('```');
      i++
    ) {
      p.push(lines[i].trim());
    }
    out.push({ type: 'paragraph', text: p.join(' ') });
  }
  return out;
}

/**
 * Returns all blog articles defined directly in the codebase (main/src/data/blog.ts).
 * No admin backend, CMS database, or authentication is required to publish articles.
 */
export function getBaselineBlogPosts(): UnifiedBlogPost[] {
  return BLOG_ARTICLES.map((a) => ({
    slug: a.slug,
    title: a.title,
    category: a.category,
    publishedLabel: a.publishedLabel,
    readingTime: a.readingTime,
    author: a.author,
    summary: a.summary,
    content: convertStaticArticleToMarkdown(a),
    status: 'published',
    source: 'codebase',
  }));
}

export function getBlogPostBySlug(slug: string): UnifiedBlogPost | null {
  return getBaselineBlogPosts().find((post) => post.slug === slug) ?? null;
}
