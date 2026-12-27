import { ExternalLink, Globe, Menu, Sun } from 'lucide-react';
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
  ['Blog', '/blog'],
] as const;

export function PortalNavbar() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-slate-800 bg-[#07080d]/95 text-slate-100 backdrop-blur">
      <div className="mx-auto flex h-[72px] max-w-[1720px] items-center justify-between gap-5 px-4 sm:px-6 lg:px-8">
        <a href={siteOrigin} aria-label="Sphinx Protocol home" className="flex shrink-0 items-center gap-3">
          <img src={new URL('../../assets/sphinx-logo.jpg', import.meta.url).href} alt="" className="h-10 w-10 rounded-md object-contain" />
          <span className="font-display text-lg font-semibold tracking-wide">SPHINX</span>
        </a>

        <nav aria-label="Main navigation" className="hidden items-center gap-7 lg:flex">
          {links.map(([label, path]) => (
            <a key={label} href={`${siteOrigin}${path}`} className="text-sm text-slate-400 transition hover:text-white">
              {label}<span className="ml-1 text-slate-500">⌄</span>
            </a>
          ))}
        </nav>

        <div className="hidden shrink-0 items-center gap-2 sm:flex">
          <a href="https://github.com/sphinxfndorg" target="_blank" rel="noreferrer" className="hidden items-center gap-1 px-2 text-sm text-slate-400 hover:text-white xl:inline-flex">
            GitHub <ExternalLink className="h-3.5 w-3.5" />
          </a>
          <a href={`${siteOrigin}/explorer`} className="rounded-lg border border-slate-700 px-3 py-2 text-sm hover:border-cyan-400 hover:text-cyan-300">Explorer</a>
          <a href={`${investorOrigin}/login`} className="rounded-lg bg-cyan-400 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-300">Access</a>
          <span className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-800 px-3 text-sm text-slate-400"><Globe className="h-4 w-4" /> EN <span>⌄</span></span>
          <button type="button" aria-label="Theme follows Sphinx Protocol" className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-800 text-slate-400"><Sun className="h-4 w-4" /></button>
        </div>

        <button type="button" className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-800 sm:hidden" aria-label="Toggle navigation" aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)}>
          <Menu className="h-5 w-5" />
        </button>
      </div>
      {menuOpen && <nav className="flex flex-col gap-1 border-t border-slate-800 bg-[#0d1018] p-4 sm:hidden">
        {links.map(([label, path]) => <a key={label} href={`${siteOrigin}${path}`} className="rounded px-3 py-2 text-slate-300 hover:bg-slate-800">{label}</a>)}
        <a href={`${siteOrigin}/explorer`} className="rounded px-3 py-2 text-slate-300 hover:bg-slate-800">Explorer</a>
        <a href={`${investorOrigin}/login`} className="rounded bg-cyan-400 px-3 py-2 font-semibold text-slate-950">Access</a>
      </nav>}
    </header>
  );
}
