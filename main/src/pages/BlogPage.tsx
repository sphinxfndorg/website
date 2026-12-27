import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Search } from 'lucide-react';
import { BlogCategory } from '../data/blog';
import { BLOG_CATEGORIES, getBaselineBlogPosts } from '../services/blogService';
import { PageMeta } from '../components/PageMeta';
import { useLanguage } from '../context/LanguageContext';
import { BLOG_ARTICLES_I18N, BLOG_CATEGORIES_I18N } from '../data/i18nContent';
import { PAGE_META_I18N } from '../data/extraPageI18n';

const CATEGORIES: Array<'All' | BlogCategory> = ['All', ...BLOG_CATEGORIES];

export function BlogPage() {
  const { language, t } = useLanguage();
  const meta = PAGE_META_I18N[language];
  const articles = getBaselineBlogPosts();
  const [selectedCategory, setSelectedCategory] = useState<'All' | BlogCategory>('All');
  const [search, setSearch] = useState('');

  const filtered = articles.filter((article) => {
    const matchesCat = selectedCategory === 'All' || article.category === selectedCategory;
    const q = search.trim().toLowerCase();
    const loc = BLOG_ARTICLES_I18N[language][article.slug];
    const locCat = BLOG_CATEGORIES_I18N[language][article.category];
    const matchesSearch =
      !q ||
      article.title.toLowerCase().includes(q) ||
      (loc?.title.toLowerCase().includes(q) ?? false) ||
      article.summary.toLowerCase().includes(q) ||
      (loc?.summary.toLowerCase().includes(q) ?? false) ||
      article.category.toLowerCase().includes(q) ||
      locCat.toLowerCase().includes(q);
    return matchesCat && matchesSearch;
  });

  return (
    <>
      <PageMeta
        title={meta.blogTitle}
        description={meta.blogDescription}
      />

      <section className="py-16 lg:py-20 border-b border-[var(--border-subtle)] bg-protocol-grid">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="space-y-5 max-w-3xl">
            <p className="font-mono text-xs uppercase tracking-widest text-[var(--accent-cyan)]">
              {t.blog.eyebrow}
            </p>
            <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-[var(--text-primary)]">
              {t.blog.title}
            </h1>
            <p className="text-base sm:text-lg text-[var(--text-secondary)] leading-relaxed">
              {t.blog.subtitle}
            </p>
          </div>
        </div>
      </section>

      <section className="py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex flex-wrap gap-1 p-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    selectedCategory === cat
                      ? 'bg-[var(--accent-cyan)] text-slate-950 font-semibold'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {BLOG_CATEGORIES_I18N[language][cat]}
                </button>
              ))}
            </div>

            <div className="relative w-full lg:w-72">
              <Search
                className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t.blog.searchPlaceholder}
                aria-label={t.blog.searchPlaceholder}
                className="w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] pl-9 pr-3 py-2 text-sm text-[var(--text-primary)]"
              />
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-10 text-center text-sm text-[var(--text-secondary)]">
              {t.blog.emptyState}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filtered.map((article) => {
                const loc = BLOG_ARTICLES_I18N[language][article.slug];
                return (
                  <article
                    key={article.slug}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 flex flex-col justify-between gap-5"
                  >
                    <div>
                      <div className="flex items-center gap-2 text-xs text-[var(--text-muted)] mb-3">
                        <span>{BLOG_CATEGORIES_I18N[language][article.category]}</span>
                        <span aria-hidden="true">·</span>
                        <span>{loc?.publishedLabel || article.publishedLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span>{loc?.readingTime || article.readingTime}</span>
                      </div>
                      <h2 className="text-xl font-semibold text-[var(--text-primary)] mb-2.5">
                        <Link
                          to={`/blog/${article.slug}`}
                          className="hover:text-[var(--accent-cyan)] transition-colors"
                        >
                          {loc?.title || article.title}
                        </Link>
                      </h2>
                      <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                        {loc?.summary || article.summary}
                      </p>
                    </div>

                    <div className="pt-4 border-t border-[var(--border-subtle)] flex items-center justify-between text-xs">
                      <span className="text-[var(--text-muted)]">{article.author}</span>
                      <Link
                        to={`/blog/${article.slug}`}
                        className="inline-flex items-center gap-1 font-medium text-[var(--accent-cyan)] hover:underline"
                      >
                        <span>{t.blog.readBriefing}</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
