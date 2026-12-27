import { ChevronDown, ExternalLink, Globe, Menu, Sun, X } from 'lucide-react';
import { useState } from 'react';

const staging = window.location.hostname.includes('staging');
const siteOrigin = staging
  ? 'https://website-staging.sphinxfnd.workers.dev'
  : 'https://sphinxfnd.org';
const investorOrigin = staging
  ? 'https://investor-staging.sphinxfnd.org'
  : 'https://investor.sphinxfnd.org';

const links = [
  ['Technology', '/technology'],
  ['Ecosystem', '/ecosystem'],
  ['Resources', '/resources'],
] as const;

export function PortalNavbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [languageOpen, setLanguageOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-[#1e2536] bg-[#07080d]/95 text-slate-100 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
        <a
          href={siteOrigin}
          aria-label="Sphinx Protocol Home"
          className="inline-flex shrink-0 items-center gap-2.5 whitespace-nowrap text-white"
        >
          <img src="/assets/sphinx-logo.jpg" alt="" width={34} height={34} className="h-8 w-8 shrink-0 rounded object-contain" />
          <span className="font-display text-base font-semibold tracking-wider">SPHINX</span>
        </a>

        <nav aria-label="Main navigation" className="hidden items-center gap-1 xl:flex">
          {links.map(([label, path]) => (
            <a
              key={label}
              href={`${siteOrigin}${path}`}
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap px-2.5 py-1.5 text-sm font-medium text-[#a1aec4] transition-colors hover:text-white"
            >
              {label}<ChevronDown aria-hidden="true" className="h-3.5 w-3.5" />
            </a>
          ))}
          <a href={`${siteOrigin}/blog`} className="shrink-0 whitespace-nowrap px-2.5 py-1.5 text-sm font-medium text-[#a1aec4] transition-colors hover:text-white">Blog</a>
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <a
            href="https://github.com/sphinxfndorg"
            target="_blank"
            rel="noopener noreferrer"
            className="hidden shrink-0 items-center gap-1 whitespace-nowrap px-2.5 py-1.5 text-sm font-medium text-[#a1aec4] transition-colors hover:text-white lg:inline-flex"
          >
            GitHub <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
          </a>
          <a href={`${siteOrigin}/explorer`} className="hidden shrink-0 whitespace-nowrap rounded-md border border-[#2d374e] px-3 py-1.5 text-sm font-medium text-white transition-colors hover:border-cyan-400 hover:text-cyan-300 md:inline-flex">Explorer</a>
          <a href={`${investorOrigin}/login`} className="hidden shrink-0 whitespace-nowrap rounded-md bg-cyan-400 px-3.5 py-1.5 text-sm font-semibold text-slate-950 transition-opacity hover:opacity-90 sm:inline-flex">Access</a>

          <div className="relative hidden sm:block">
            <button
              type="button"
              aria-expanded={languageOpen}
              aria-haspopup="menu"
              aria-label="Language: English"
              onClick={() => setLanguageOpen((open) => !open)}
              className="inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-[#1e2536] px-2.5 text-xs font-medium text-[#a1aec4] transition-colors hover:border-[#2d374e] hover:text-white"
            >
              <Globe aria-hidden="true" className="h-4 w-4" />
              <span className="font-mono">EN</span>
              <ChevronDown aria-hidden="true" className={`h-3 w-3 transition-transform ${languageOpen ? 'rotate-180' : ''}`} />
            </button>
            {languageOpen && (
              <div role="menu" className="absolute right-0 top-full z-50 w-40 pt-2">
                <div className="rounded-lg border border-[#1e2536] bg-[#0d1018] p-1.5 shadow-xl">
                  <button type="button" role="menuitem" onClick={() => setLanguageOpen(false)} className="w-full rounded-md bg-[#141926] px-3 py-2 text-left text-xs font-semibold text-cyan-300">English · EN</button>
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            aria-label="Theme follows Sphinx Protocol"
            title="Theme follows Sphinx Protocol"
            className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-md border border-[#1e2536] text-[#a1aec4] transition-colors hover:border-[#2d374e] hover:text-white sm:inline-flex"
          >
            <Sun aria-hidden="true" className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((open) => !open)}
            aria-expanded={mobileOpen}
            aria-controls="portal-mobile-navigation"
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-[#1e2536] text-white transition-colors hover:border-cyan-400 xl:hidden"
          >
            {mobileOpen ? <X aria-hidden="true" className="h-5 w-5" /> : <Menu aria-hidden="true" className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav id="portal-mobile-navigation" aria-label="Mobile navigation" className="max-h-[calc(100vh-4rem)] overflow-y-auto border-t border-[#1e2536] bg-[#0d1018] px-4 py-4 xl:hidden">
          <div className="flex flex-col divide-y divide-[#1e2536]">
            {links.map(([label, path]) => <a key={label} href={`${siteOrigin}${path}`} className="flex min-h-[44px] items-center text-sm font-medium text-white">{label}</a>)}
            <a href={`${siteOrigin}/blog`} className="flex min-h-[44px] items-center text-sm font-medium text-white">Blog</a>
            <a href={`${siteOrigin}/community`} className="flex min-h-[44px] items-center text-sm font-medium text-white">Community</a>
            <a href={`${investorOrigin}/login`} className="flex min-h-[44px] items-center text-sm font-semibold text-cyan-300">Access</a>
          </div>
        </nav>
      )}
    </header>
  );
}
