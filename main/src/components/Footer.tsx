import { Link } from 'react-router-dom';
import { ExternalLink } from 'lucide-react';
import { SPHINX_BRAND, SPHINX_LINKS } from '../config/brand';
import { useCookieConsent } from '../context/CookieConsentContext';
import { useLanguage } from '../context/LanguageContext';

export function Footer() {
  const { openSettings } = useCookieConsent();
  const { t } = useLanguage();

  const handleFooterClickCapture = (event: React.MouseEvent<HTMLElement>) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
      return;
    }
    const anchor = (event.target as HTMLElement | null)?.closest('a[href]');
    if (!anchor) return;
    const href = anchor.getAttribute('href') || '';
    if (!href.startsWith('/') || anchor.getAttribute('target') === '_blank') return;

    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  };

  return (
    <footer
      onClickCapture={handleFooterClickCapture}
      className="relative z-10 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/88"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-16">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-10 pb-12 border-b border-[var(--border-subtle)]">
          {/* Column 1: Sphinx Protocol */}
          <div className="sm:col-span-2 lg:col-span-1">
            <Link to="/" className="inline-flex items-center gap-2.5 mb-4">
              <img
                src={SPHINX_BRAND.logoSrc}
                alt={SPHINX_BRAND.logoAlt}
                width={32}
                height={32}
                className="w-8 h-8 rounded object-contain"
              />
              <span
                className="font-semibold tracking-wider text-base text-[var(--text-primary)]"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {SPHINX_BRAND.name} PROTOCOL
              </span>
            </Link>
            <p className="font-mono text-xs text-[var(--text-muted)]">{t.footer.tagline}</p>
          </div>

          {/* Column 2: Protocol */}
          <div>
            <h3 className="font-mono text-xs uppercase tracking-widest text-[var(--text-muted)] mb-4">
              {t.footer.protocolCol}
            </h3>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link to="/protocol" className="text-[var(--text-secondary)] hover:text-[var(--accent-cyan)] transition-colors">
                  {t.footer.vision}
                </Link>
              </li>
              <li>
                <Link to="/technology" className="text-[var(--text-secondary)] hover:text-[var(--accent-cyan)] transition-colors">
                  {t.nav.technology}
                </Link>
              </li>
              <li>
                <Link to="/spif" className="text-[var(--text-secondary)] hover:text-[var(--accent-cyan)] transition-colors">
                  SPIF
                </Link>
              </li>
              <li>
                <Link to="/roadmap" className="text-[var(--text-secondary)] hover:text-[var(--accent-cyan)] transition-colors">
                  {t.nav.roadmap}
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 3: Ecosystem */}
          <div>
            <h3 className="font-mono text-xs uppercase tracking-widest text-[var(--text-muted)] mb-4">
              {t.footer.ecosystemCol}
            </h3>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link to="/ecosystem" className="text-[var(--text-secondary)] hover:text-[var(--accent-cyan)] transition-colors">
                  {t.footer.walletUsi}
                </Link>
              </li>
              <li>
                <Link to="/explorer" className="text-[var(--text-secondary)] hover:text-[var(--accent-cyan)] transition-colors">
                  {t.nav.explorer}
                </Link>
              </li>
              <li>
                <Link to="/developers" className="text-[var(--text-secondary)] hover:text-[var(--accent-cyan)] transition-colors">
                  {t.nav.developerPortal}
                </Link>
              </li>
              <li>
                <Link to="/spx" className="text-[var(--text-secondary)] hover:text-[var(--accent-cyan)] transition-colors">
                  SPX
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 4: Resources */}
          <div>
            <h3 className="font-mono text-xs uppercase tracking-widest text-[var(--text-muted)] mb-4">
              {t.footer.resourcesCol}
            </h3>
            <ul className="space-y-2.5 text-sm">
              <li>
                <a
                  href={SPHINX_LINKS.whitepaper}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--accent-cyan)] transition-colors"
                >
                  {t.footer.whitepaper} <ExternalLink className="w-3 h-3" aria-hidden="true" />
                </a>
              </li>
              <li>
                <Link to="/resources" className="text-[var(--text-secondary)] hover:text-[var(--accent-cyan)] transition-colors">
                  {t.footer.documentation}
                </Link>
              </li>
              <li>
                <Link to="/downloads" className="text-[var(--text-secondary)] hover:text-[var(--accent-cyan)] transition-colors">
                  {t.nav.walletVault}
                </Link>
              </li>
              <li>
                <Link to="/blog" className="text-[var(--text-secondary)] hover:text-[var(--accent-cyan)] transition-colors">
                  {t.nav.blog}
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 5: Foundation */}
          <div>
            <h3 className="font-mono text-xs uppercase tracking-widest text-[var(--text-muted)] mb-4">
              {t.footer.foundationCol}
            </h3>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link to="/foundation" className="text-[var(--text-secondary)] hover:text-[var(--accent-cyan)] transition-colors">
                  {t.footer.mission}
                </Link>
              </li>
              <li>
                <Link to="/foundation" className="text-[var(--text-secondary)] hover:text-[var(--accent-cyan)] transition-colors">
                  {t.footer.governance}
                </Link>
              </li>
              <li>
                <Link to="/foundation" className="text-[var(--text-secondary)] hover:text-[var(--accent-cyan)] transition-colors">
                  {t.footer.transparency}
                </Link>
              </li>
              <li>
                <a href={`mailto:${SPHINX_LINKS.email}`} className="text-[var(--text-secondary)] hover:text-[var(--accent-cyan)] transition-colors">
                  {t.footer.contact}
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Legal & Community Bar */}
        <div className="pt-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6 text-xs text-[var(--text-muted)]">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <span>{SPHINX_BRAND.copyright} · {SPHINX_BRAND.license}</span>
            <Link to="/legal/privacy" className="hover:text-[var(--text-primary)] transition-colors">
              {t.footer.privacyPolicy}
            </Link>
            <Link to="/legal/cookies" className="hover:text-[var(--text-primary)] transition-colors">
              {t.footer.cookiePolicy}
            </Link>
            <button
              type="button"
              onClick={openSettings}
              className="hover:text-[var(--text-primary)] transition-colors cursor-pointer underline underline-offset-2"
            >
              {t.footer.cookiePreferences}
            </button>
            <Link to="/legal/terms" className="hover:text-[var(--text-primary)] transition-colors">
              {t.footer.terms}
            </Link>
            <Link to="/security" className="hover:text-[var(--text-primary)] transition-colors">
              {t.footer.security}
            </Link>
          </div>

          <div className="flex flex-wrap items-center gap-5">
            <a href={SPHINX_LINKS.githubOrg} target="_blank" rel="noopener noreferrer" className="hover:text-[var(--accent-cyan)] transition-colors">
              GitHub
            </a>
            <a href={SPHINX_LINKS.telegram} target="_blank" rel="noopener noreferrer" className="hover:text-[var(--accent-cyan)] transition-colors">
              Telegram
            </a>
            <a href={SPHINX_LINKS.twitter} target="_blank" rel="noopener noreferrer" className="hover:text-[var(--accent-cyan)] transition-colors">
              X / Twitter
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
