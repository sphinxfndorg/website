import { parseArticleMarkdown } from '../services/blogService';
import { blogHtmlHasMarkup, sanitizeBlogHtml } from '../../../shared/blog-html-sanitizer.js';
import { useLanguage } from '../context/LanguageContext';
import { COMPONENT_UI_I18N } from '../data/extraPageI18n';

interface ArticleMarkdownRendererProps {
  content: string;
}

export function ArticleMarkdownRenderer({ content }: ArticleMarkdownRendererProps) {
  const { language } = useLanguage();
  const safeContent = blogHtmlHasMarkup(content) ? sanitizeBlogHtml(content) : content;
  if (blogHtmlHasMarkup(safeContent)) {
    return <div className="blog-safe-content" dangerouslySetInnerHTML={{ __html: safeContent }} />;
  }
  const blocks = parseArticleMarkdown(safeContent);

  if (blocks.length === 0) {
    return (
      <p className="text-sm text-[var(--text-muted)] italic">
        {COMPONENT_UI_I18N[language].emptyArticlePreview}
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
