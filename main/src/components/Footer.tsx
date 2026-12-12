import { Link } from 'react-router-dom';
import { ExternalLink } from 'lucide-react';
import { SPHINX_BRAND, SPHINX_LINKS } from '../config/brand';
import { useCookieConsent } from '../context/CookieConsentContext';

export function Footer() {
  const { openSettings } = useCookieConsent();

  return (
    <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]">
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
              <span className="font-semibold tracking-wider text-base text-[var(--text-primary)]" style={{ fontFamily: 'var(--font-display)' }}>
                {SPHINX_BRAND.name} PROTOCOL
              </span>
            </Link>
            <p className="font-mono text-xs text-[var(--text-muted)]">
              MIT Open Source · Go Implementation
            </p>
          </div>

          {/* Column 2: Protocol */}
          <div>
            <h3 className="font-mono text-xs uppercase tracking-widest text-[var(--text-muted)] mb-4">
              Protocol
            </h3>
            <ul className="space-y-2.5 text-sm">
              <li><Link to="/protocol" className="text-[var(--text-secondary)] hover:text-[var(--accent-cyan)] transition-colors">Vision</Link></li>
              <li><Link to="/technology" className="text-[var(--text-secondary)] hover:text-[var(--accent-cyan)] transition-colors">Technology</Link></li>
              <li><Link to="/spif" className="text-[var(--text-secondary)] hover:text-[var(--accent-cyan)] transition-colors">SPIF</Link></li>
              <li><Link to="/roadmap" className="text-[var(--text-secondary)] hover:text-[var(--accent-cyan)] transition-colors">Roadmap</Link></li>
            </ul>
          </div>

          {/* Column 3: Ecosystem */}
          <div>
            <h3 className="font-mono text-xs uppercase tracking-widest text-[var(--text-muted)] mb-4">
              Ecosystem
            </h3>
            <ul className="space-y-2.5 text-sm">
              <li><Link to="/ecosystem" className="text-[var(--text-secondary)] hover:text-[var(--accent-cyan)] transition-colors">Wallet &amp; USI</Link></li>
              <li><Link to="/explorer" className="text-[var(--text-secondary)] hover:text-[var(--accent-cyan)] transition-colors">Explorer</Link></li>
              <li><Link to="/developers" className="text-[var(--text-secondary)] hover:text-[var(--accent-cyan)] transition-colors">Developers</Link></li>
              <li><Link to="/spx" className="text-[var(--text-secondary)] hover:text-[var(--accent-cyan)] transition-colors">SPX</Link></li>
            </ul>
          </div>

          {/* Column 4: Resources */}
          <div>
            <h3 className="font-mono text-xs uppercase tracking-widest text-[var(--text-muted)] mb-4">
              Resources
            </h3>
            <ul className="space-y-2.5 text-sm">
              <li>
                <a href={SPHINX_LINKS.whitepaper} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--accent-cyan)] transition-colors">
                  Whitepaper <ExternalLink className="w-3 h-3" aria-hidden="true" />
                </a>
              </li>
              <li><Link to="/resources" className="text-[var(--text-secondary)] hover:text-[var(--accent-cyan)] transition-colors">Documentation</Link></li>
              <li>
                <a href={SPHINX_LINKS.githubRepo} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--accent-cyan)] transition-colors">
                  GitHub <ExternalLink className="w-3 h-3" aria-hidden="true" />
                </a>
              </li>
              <li><Link to="/blog" className="text-[var(--text-secondary)] hover:text-[var(--accent-cyan)] transition-colors">Blog</Link></li>
            </ul>
          </div>

          {/* Column 5: Foundation */}
          <div>
            <h3 className="font-mono text-xs uppercase tracking-widest text-[var(--text-muted)] mb-4">
              Foundation
            </h3>
            <ul className="space-y-2.5 text-sm">
              <li><Link to="/foundation" className="text-[var(--text-secondary)] hover:text-[var(--accent-cyan)] transition-colors">Mission</Link></li>
              <li><Link to="/foundation#governance" className="text-[var(--text-secondary)] hover:text-[var(--accent-cyan)] transition-colors">Governance</Link></li>
              <li><Link to="/foundation#transparency" className="text-[var(--text-secondary)] hover:text-[var(--accent-cyan)] transition-colors">Transparency</Link></li>
              <li><a href={`mailto:${SPHINX_LINKS.email}`} className="text-[var(--text-secondary)] hover:text-[var(--accent-cyan)] transition-colors">Contact</a></li>
            </ul>
          </div>
        </div>

        {/* Bottom Legal & Community Bar */}
        <div className="pt-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6 text-xs text-[var(--text-muted)]">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <span>{SPHINX_BRAND.copyright} · {SPHINX_BRAND.license}</span>
            <Link to="/legal/privacy" className="hover:text-[var(--text-primary)] transition-colors">Privacy Policy</Link>
            <Link to="/legal/cookies" className="hover:text-[var(--text-primary)] transition-colors">Cookie Policy</Link>
            <button
              type="button"
              onClick={openSettings}
              className="hover:text-[var(--text-primary)] transition-colors cursor-pointer underline underline-offset-2"
            >
              Cookie Preferences
            </button>
            <Link to="/legal/terms" className="hover:text-[var(--text-primary)] transition-colors">Terms</Link>
            <Link to="/security" className="hover:text-[var(--text-primary)] transition-colors">Security</Link>
          </div>

          <div className="flex flex-wrap items-center gap-5">
            <a href={SPHINX_LINKS.githubOrg} target="_blank" rel="noopener noreferrer" className="hover:text-[var(--accent-cyan)] transition-colors">GitHub</a>
            <a href={SPHINX_LINKS.telegram} target="_blank" rel="noopener noreferrer" className="hover:text-[var(--accent-cyan)] transition-colors">Telegram</a>
            <a href={SPHINX_LINKS.twitter} target="_blank" rel="noopener noreferrer" className="hover:text-[var(--accent-cyan)] transition-colors">X / Twitter</a>
          </div>
        </div>
      </div>
    </footer>
  );
}
