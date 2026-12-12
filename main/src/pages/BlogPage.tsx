import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, PenSquare, Search } from 'lucide-react';
import { BlogCategory } from '../data/blog';
import {
  BLOG_CATEGORIES,
  fetchPublishedPosts,
  getBaselineBlogPosts,
  UnifiedBlogPost,
} from '../services/blogService';
import { PageMeta } from '../components/PageMeta';

const CATEGORIES: Array<'All' | BlogCategory> = ['All', ...BLOG_CATEGORIES];

export function BlogPage() {
  const [articles, setArticles] = useState<UnifiedBlogPost[]>(() => getBaselineBlogPosts());
  const [selectedCategory, setSelectedCategory] = useState<'All' | BlogCategory>('All');
  const [search, setSearch] = useState('');

  useEffect(() => {
    let active = true;
    fetchPublishedPosts(50)
      .then((posts) => {
        if (active) {
          setArticles(posts);
        }
      })
      .catch(() => {
        // Baseline briefings remain visible if the public blog API is unavailable.
      });
    return () => {
      active = false;
    };
  }, []);

  const filtered = articles.filter((article) => {
    const matchesCat = selectedCategory === 'All' || article.category === selectedCategory;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      article.title.toLowerCase().includes(q) ||
      article.summary.toLowerCase().includes(q) ||
      article.category.toLowerCase().includes(q);
    return matchesCat && matchesSearch;
  });

  return (
    <>
      <PageMeta
        title="Blog & Technical Briefings | Sphinx Protocol"
        description="Read Sphinx Protocol engineering briefings, cryptography notes, and identity research articles."
      />

      <section className="py-16 lg:py-20 border-b border-[var(--border-subtle)] bg-protocol-grid">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-5 max-w-3xl">
            <p className="font-mono text-xs uppercase tracking-widest text-[var(--accent-cyan)]">
              Blog &amp; Engineering Notes
            </p>
            <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-[var(--text-primary)]">
              Protocol Briefings &amp; Cryptography Research
            </h1>
            <p className="text-base sm:text-lg text-[var(--text-secondary)] leading-relaxed">
              Technical documentation notes covering post-quantum signatures, SPIF address design,
              PBFT consensus, and hybrid key encapsulation.
            </p>
          </div>

          <Link
            to="/admin/blog"
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--accent-cyan)] hover:text-[var(--accent-cyan)] transition-colors shrink-0 self-start lg:self-end"
          >
            <PenSquare className="w-4 h-4" aria-hidden="true" />
            <span>Admin Editor</span>
          </Link>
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
                  {cat}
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
                placeholder="Search articles..."
                aria-label="Search articles"
                className="w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] pl-9 pr-3 py-2 text-sm text-[var(--text-primary)]"
              />
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-10 text-center text-sm text-[var(--text-secondary)]">
              No articles published in this category yet. Check back or browse all briefings.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filtered.map((article) => (
                <article
                  key={article.slug}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 flex flex-col justify-between gap-5"
                >
                  <div>
                    <div className="flex items-center gap-2 text-xs text-[var(--text-muted)] mb-3">
                      <span>{article.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{article.publishedLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span>{article.readingTime}</span>
                    </div>
                    <h2 className="text-xl font-semibold text-[var(--text-primary)] mb-2.5">
                      <Link
                        to={`/blog/${article.slug}`}
                        className="hover:text-[var(--accent-cyan)] transition-colors"
                      >
                        {article.title}
                      </Link>
                    </h2>
                    <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                      {article.summary}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-[var(--border-subtle)] flex items-center justify-between text-xs">
                    <span className="text-[var(--text-muted)]">{article.author}</span>
                    <Link
                      to={`/blog/${article.slug}`}
                      className="inline-flex items-center gap-1 font-medium text-[var(--accent-cyan)] hover:underline"
                    >
                      <span>Read Briefing</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
