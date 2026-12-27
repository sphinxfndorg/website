import React, { useLayoutEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { Navbar } from './Navbar';
import { Footer } from './Footer';
import { CookieBanner } from './CookieBanner';

function scrollPageToTop() {
  window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
  document.documentElement.scrollTop = 0;
  document.body.scrollTop = 0;
}

export function Layout({ children }: { children: React.ReactNode }) {
  const { pathname, hash, key, state } = useLocation();

  useLayoutEffect(() => {
    const forceTop = Boolean((state as { scrollToTop?: boolean } | null)?.scrollToTop);
    if (!forceTop && hash) {
      const target = document.getElementById(hash.slice(1));
      if (target) {
        target.scrollIntoView({ behavior: 'smooth' });
        return;
      }
    }
    scrollPageToTop();
    const rafId = window.requestAnimationFrame(scrollPageToTop);
    return () => window.cancelAnimationFrame(rafId);
  }, [pathname, hash, key, state]);

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:bg-[var(--accent-cyan)] focus:text-slate-950 focus:rounded-md focus:font-semibold"
      >
        Skip to content
      </a>
      <Navbar />
      <main id="main-content" className="flex-1">
        {children}
      </main>
      <Footer />
      <CookieBanner />
    </div>
  );
}
