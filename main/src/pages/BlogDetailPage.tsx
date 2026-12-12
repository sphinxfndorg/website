import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import {
  fetchPostBySlug,
  getBaselineBlogPosts,
  UnifiedBlogPost,
} from '../services/blogService';
import { PageMeta } from '../components/PageMeta';
import { ArticleMarkdownRenderer } from '../components/ArticleMarkdownRenderer';

export function BlogDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const initialMatch = slug
    ? getBaselineBlogPosts().find((item) => item.slug === slug) ?? null
    : null;

  const [article, setArticle] = useState<UnifiedBlogPost | null>(initialMatch);
  const [loading, setLoading] = useState(!initialMatch);

  useEffect(() => {
    if (!slug) {
      setArticle(null);
      setLoading(false);
      return;
    }

    let active = true;
    setLoading((prev) => prev || !initialMatch);
    fetchPostBySlug(slug)
      .then((found) => {
        if (active) {
          setArticle(found);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [slug, initialMatch]);

  if (loading) {
    return (
      <section className="py-24">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 text-center text-sm text-[var(--text-secondary)]">
          Loading technical briefing...
        </div>
      </section>
    );
  }

  if (!article) {
    return (
      <section className="py-24">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 text-center space-y-4">
          <h1 className="text-3xl font-semibold text-[var(--text-primary)]">Article Not Found</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            The requested briefing could not be found.
          </p>
          <Link
            to="/blog"
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-md bg-[var(--accent-cyan)] text-slate-950"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Blog</span>
          </Link>
        </div>
      </section>
    );
  }

  return (
    <>
      <PageMeta title={`${article.title} | Sphinx Protocol`} description={article.summary} />

      <article className="py-16 lg:py-20">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 space-y-8">
          <div>
            <Link
              to="/blog"
              className="inline-flex items-center gap-1.5 text-sm text-[var(--text-muted)] hover:text-[var(--accent-cyan)] mb-6"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>All Technical Briefings</span>
            </Link>

            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)] mb-3">
              <span>{article.category}</span>
              <span aria-hidden="true">·</span>
              <span>{article.publishedLabel}</span>
              <span aria-hidden="true">·</span>
              <span>{article.readingTime}</span>
              <span aria-hidden="true">·</span>
              <span>{article.author}</span>
            </div>

            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[var(--text-primary)] mb-4">
              {article.title}
            </h1>
            <p className="text-base sm:text-lg text-[var(--text-secondary)] leading-relaxed">
              {article.summary}
            </p>
          </div>

          <div className="border-t border-[var(--border-subtle)] pt-8">
            <ArticleMarkdownRenderer content={article.content} />
          </div>
        </div>
      </article>
    </>
  );
}
