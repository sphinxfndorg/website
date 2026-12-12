import { parseArticleMarkdown } from '../services/blogService';
import { blogHtmlHasMarkup, sanitizeBlogHtml } from '../../../shared/blog-html-sanitizer.js';

interface ArticleMarkdownRendererProps {
  content: string;
}

export function ArticleMarkdownRenderer({ content }: ArticleMarkdownRendererProps) {
  const safeHtml = sanitizeBlogHtml(content);
  if (blogHtmlHasMarkup(safeHtml)) {
    return <div className="blog-safe-content" dangerouslySetInnerHTML={{ __html: safeHtml }} />;
  }
  const blocks = parseArticleMarkdown(safeHtml);

  if (blocks.length === 0) {
    return (
      <p className="text-sm text-[var(--text-muted)] italic">
        Article body preview will appear here as you write.
      </p>
    );
  }

  return (
    <div className="space-y-6">
      {blocks.map((block, index) => {
        if (block.type === 'heading') {
          return (
            <h2
              key={index}
              className="text-xl sm:text-2xl font-semibold text-[var(--text-primary)] pt-2"
            >
              {block.text}
            </h2>
          );
        }
        if (block.type === 'code') {
          return (
            <pre
              key={index}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 font-mono text-xs sm:text-sm text-[var(--accent-cyan)] overflow-x-auto leading-relaxed"
            >
              {block.code}
            </pre>
          );
        }
        return (
          <p
            key={index}
            className="text-base text-[var(--text-secondary)] leading-relaxed"
          >
            {block.text}
          </p>
        );
      })}
    </div>
  );
}
