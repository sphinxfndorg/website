import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { getBlogPostBySlug } from '../services/blogService';
import { PageMeta } from '../components/PageMeta';
import { ArticleMarkdownRenderer } from '../components/ArticleMarkdownRenderer';
import { useLanguage } from '../context/LanguageContext';
import {
  BLOG_ARTICLES_I18N,
  BLOG_CATEGORIES_I18N,
  BLOG_ORIGINAL_NOTICE,
} from '../data/i18nContent';
import { getLocalizedBlogContent } from '../data/blogArticlesI18n';

export function BlogDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { language, t } = useLanguage();
  const article = slug ? getBlogPostBySlug(slug) : null;

  if (!article) {
    return (
      <section className="py-24">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 text-center space-y-4">
          <h1 className="text-3xl font-semibold text-[var(--text-primary)]">
            {t.blog.notFoundTitle}
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">{t.blog.notFoundBody}</p>
          <Link
            to="/blog"
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-md bg-[var(--accent-cyan)] text-slate-950"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{t.blog.backToBlog}</span>
          </Link>
        </div>
      </section>
    );
  }

  const loc = BLOG_ARTICLES_I18N[language][article.slug];
  const translatedContent = getLocalizedBlogContent(article.slug, language);
  const displayContent = translatedContent ?? article.content;
  const originalNotice = translatedContent ? '' : BLOG_ORIGINAL_NOTICE[language];

  return (
    <>
      <PageMeta
        title={`${loc?.title || article.title} | Sphinx Protocol`}
        description={loc?.summary || article.summary}
      />

      <article className="py-16 lg:py-20">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 space-y-8">
          <div>
            <Link
              to="/blog"
              className="inline-flex items-center gap-1.5 text-sm text-[var(--text-muted)] hover:text-[var(--accent-cyan)] mb-6"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>{t.blog.allBriefings}</span>
            </Link>

            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)] mb-3">
              <span>{BLOG_CATEGORIES_I18N[language][article.category]}</span>
              <span aria-hidden="true">·</span>
              <span>{loc?.publishedLabel || article.publishedLabel}</span>
              <span aria-hidden="true">·</span>
              <span>{loc?.readingTime || article.readingTime}</span>
              <span aria-hidden="true">·</span>
              <span>{article.author}</span>
            </div>

            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[var(--text-primary)] mb-4">
              {loc?.title || article.title}
            </h1>
            <p className="text-base sm:text-lg text-[var(--text-secondary)] leading-relaxed">
              {loc?.summary || article.summary}
            </p>
          </div>

          {originalNotice && (
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-3 text-xs text-[var(--text-secondary)]">
              {originalNotice}
            </div>
          )}

          <div className="border-t border-[var(--border-subtle)] pt-8">
            <ArticleMarkdownRenderer content={displayContent} />
          </div>
        </div>
      </article>
    </>
  );
}
