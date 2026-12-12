import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BLOG_ARTICLES } from '../main/src/data/blog.ts';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const posts = BLOG_ARTICLES.map((article) => ({
  slug: article.slug,
  title: article.title,
  category: article.category,
  publishedLabel: article.publishedLabel,
  readingTime: article.readingTime,
  author: article.author,
  summary: article.summary,
  content: article.sections.map((section) => [
    `## ${section.heading}`,
    ...section.paragraphs,
    ...(section.codeBlock ? [`\`\`\`\n${section.codeBlock}\n\`\`\``] : []),
  ].join('\n\n')).join('\n\n'),
  status: 'published',
}));
await mkdir(path.join(root, 'content'), { recursive: true });
await writeFile(path.join(root, 'content/approved-blog.json'), `${JSON.stringify(posts, null, 2)}\n`);
console.log(`Wrote ${posts.length} source-approved baseline blog posts.`);
