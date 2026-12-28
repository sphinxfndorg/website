import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Check, ChevronDown, ExternalLink, Globe, Menu, Moon, Sun, X } from 'lucide-react';
import { investorPortalLoginUrl, SPHINX_BRAND, SPHINX_LINKS } from '../config/brand';
import { useTheme } from '../context/ThemeContext';
import { LANGUAGE_OPTIONS, useLanguage } from '../context/LanguageContext';
import { MAIN_NAV_DROPDOWNS, type NavDropdownId } from '../data/navigation';

interface DropdownGroup {
  id: NavDropdownId;
  label: string;
  mainPath: string;
  items: Array<{ label: string; to: string; description: string; badge?: string }>;
}

const NAV_ARIA_I18N = {
  en: { home: 'Sphinx Protocol Home', mainNav: 'Main navigation', openMenu: 'Open menu', closeMenu: 'Close menu', desktopMobile: 'Desktop · Mobile' },
  id: { home: 'Beranda Sphinx Protocol', mainNav: 'Navigasi utama', openMenu: 'Buka menu', closeMenu: 'Tutup menu', desktopMobile: 'Desktop · Seluler' },
  zh: { home: 'Sphinx Protocol 首页', mainNav: '主导航', openMenu: '打开菜单', closeMenu: '关闭菜单', desktopMobile: '桌面 · 移动' },
  es: { home: 'Inicio de Sphinx Protocol', mainNav: 'Navegación principal', openMenu: 'Abrir menú', closeMenu: 'Cerrar menú', desktopMobile: 'Escritorio · Móvil' },
  fr: { home: 'Accueil Sphinx Protocol', mainNav: 'Navigation principale', openMenu: 'Ouvrir le menu', closeMenu: 'Fermer le menu', desktopMobile: 'Bureau · Mobile' },
} as const;

export function Navbar({ absoluteSiteOrigin }: { absoluteSiteOrigin?: string } = {}) {
  const { theme, toggleTheme } = useTheme();
  const { language, setLanguage, t } = useLanguage();
  const navAria = NAV_ARIA_I18N[language];
  const location = useLocation();
  const [openDropdown, setOpenDropdown] = useState<DropdownGroup['id'] | 'language' | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const navRef = useRef<HTMLElement | null>(null);

  const dropdownList: DropdownGroup[] = MAIN_NAV_DROPDOWNS.map((group) => ({
    id: group.id,
    label: t.nav[group.labelKey],
    mainPath: group.mainPath,
    items: group.items.map((item) => ({
      label: t.nav[item.labelKey],
      to: item.to,
      description: t.nav[item.descKey],
      badge: item.badge === 'Desktop · Mobile' ? navAria.desktopMobile : item.badge,
    })),
  }));

  useEffect(() => {
    setOpenDropdown(null);
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenDropdown(null);
      }
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setOpenDropdown(null);
        setMobileOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, []);

  const isActive = (path: string) =>
    location.pathname === path || location.pathname.startsWith(`${path}/`);

  const isDropdownActive = (group: DropdownGroup) =>
    isActive(group.mainPath) || group.items.some((item) => isActive(item.to));

  const InternalLink = ({ to, className, children, ariaLabel, role }: {
    to: string; className: string; children: ReactNode; ariaLabel?: string; role?: string;
  }) => absoluteSiteOrigin
    ? <a href={`${absoluteSiteOrigin.replace(/\/$/, '')}${to}`} className={className} aria-label={ariaLabel} role={role}>{children}</a>
    : <Link to={to} className={className} aria-label={ariaLabel} role={role}>{children}</Link>;

  const currentLangOption =
    LANGUAGE_OPTIONS.find((opt) => opt.code === language) ?? LANGUAGE_OPTIONS[0];

  const renderDropdown = (group: DropdownGroup) => {
    const isOpen = openDropdown === group.id;
    return (
      <div
        key={group.id}
        className="relative"
        onMouseEnter={() => setOpenDropdown(group.id)}
        onMouseLeave={() => setOpenDropdown(null)}
      >
        <button
          type="button"
          aria-expanded={isOpen}
          aria-haspopup="menu"
          onClick={() => setOpenDropdown(isOpen ? null : group.id)}
          className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
            isDropdownActive(group)
              ? 'text-[var(--accent-cyan)]'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <span>{group.label}</span>
          <ChevronDown
            className={`w-3.5 h-3.5 transition-transform duration-150 ${isOpen ? 'rotate-180' : ''}`}
            aria-hidden="true"
          />
        </button>

        {isOpen && (
          <div role="menu" className="absolute left-0 top-full pt-2 w-80 z-50">
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xl p-2">
              {group.items.map((item) => (
                <InternalLink
                  key={`${group.id}-${item.to}-${item.label}`}
                  to={item.to}
                  role="menuitem"
                  className="flex flex-col gap-0.5 rounded-md px-3 py-2.5 hover:bg-[var(--bg-elevated)] transition-colors"
                >
                  <span className="flex items-center justify-between gap-2 text-sm font-medium text-[var(--text-primary)]">
                    <span>{item.label}</span>
                    {item.badge && (
                      <span className="font-mono text-[10px] text-[var(--accent-cyan)] shrink-0">
                        {item.badge}
                      </span>
                    )}
                  </span>
                  <span className="text-xs text-[var(--text-muted)]">{item.description}</span>
                </InternalLink>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderMobileDropdown = (group: DropdownGroup) => (
    <details
      key={group.id}
      open={isDropdownActive(group)}
      className="border-b border-[var(--border-subtle)]"
    >
      <summary
        className={`flex min-h-[48px] cursor-pointer list-none items-center justify-between text-sm font-medium transition-colors [&::-webkit-details-marker]:hidden ${
          isDropdownActive(group) ? 'text-[var(--accent-cyan)]' : 'text-[var(--text-primary)]'
        }`}
      >
        {group.label}
        <ChevronDown
          className="h-4 w-4 text-[var(--text-muted)] transition-transform open:rotate-180"
          aria-hidden="true"
        />
      </summary>
      <div className="space-y-1 pb-3 pl-3">
        {group.items.map((item) => (
          <InternalLink
            key={`${group.id}-${item.to}-${item.label}`}
            to={item.to}
            className="block rounded-md px-3 py-2.5 transition-colors hover:bg-[var(--bg-elevated)]"
          >
            <span className="flex items-center justify-between gap-2 text-sm font-medium text-[var(--text-primary)]">
              <span>{item.label}</span>
              {item.badge && (
                <span className="font-mono text-[10px] text-[var(--accent-cyan)] shrink-0">
                  {item.badge}
                </span>
              )}
            </span>
            <span className="mt-0.5 block text-xs leading-5 text-[var(--text-muted)]">
              {item.description}
            </span>
          </InternalLink>
        ))}
      </div>
    </details>
  );

  return (
    <header
      ref={navRef}
      className="sticky top-0 z-40 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/95"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        {/* Brand Zone */}
        <InternalLink to="/" className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 text-[var(--text-primary)]" ariaLabel={navAria.home}><>
          <img
            src={SPHINX_BRAND.logoSrc}
            alt={SPHINX_BRAND.logoAlt}
            width={34}
            height={34}
            className="w-8 h-8 rounded object-contain shrink-0"
          />
          <span
            className="font-semibold tracking-wider text-base"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            {SPHINX_BRAND.name}
          </span>
        </></InternalLink>

        {/* Desktop Navigation */}
        <nav aria-label={navAria.mainNav} className="hidden xl:flex items-center gap-1">
          {dropdownList.map((group) => renderDropdown(group))}
          <InternalLink
            to="/blog"
            className={`px-2.5 py-1.5 text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
              isActive('/blog')
                ? 'text-[var(--accent-cyan)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {t.nav.blog}
          </InternalLink>
        </nav>

        {/* Right Actions */}
        <div className="flex items-center gap-2 shrink-0">
          <a
            href={SPHINX_LINKS.githubOrg}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden lg:inline-flex items-center gap-1 px-2.5 py-1.5 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] whitespace-nowrap shrink-0 transition-colors"
          >
            <span>{t.nav.github}</span>
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          </a>

          <InternalLink
            to="/explorer"
            className="hidden md:inline-flex items-center px-3 py-1.5 text-sm font-medium rounded-md border border-[var(--border-strong)] text-[var(--text-primary)] hover:border-[var(--accent-cyan)] hover:text-[var(--accent-cyan)] whitespace-nowrap shrink-0 transition-colors"
          >
            {t.nav.explorer}
          </InternalLink>

          <a
            href={investorPortalLoginUrl()}
            className="hidden sm:inline-flex items-center px-3.5 py-1.5 text-sm font-semibold rounded-md bg-[var(--accent-cyan)] text-slate-950 hover:opacity-90 whitespace-nowrap shrink-0 transition-opacity"
          >
            {t.nav.signIn}
          </a>

          {/* Language Selector */}
          <div className="relative hidden sm:block">
            <button
              type="button"
              aria-expanded={openDropdown === 'language'}
              aria-haspopup="menu"
              aria-label={t.nav.language}
              onClick={() => setOpenDropdown(openDropdown === 'language' ? null : 'language')}
              className="inline-flex items-center gap-1.5 h-10 px-2.5 rounded-md border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors cursor-pointer shrink-0 whitespace-nowrap"
            >
              <Globe className="w-4 h-4" aria-hidden="true" />
              <span className="font-mono">{currentLangOption.shortLabel}</span>
              <ChevronDown
                className={`w-3 h-3 transition-transform duration-150 ${
                  openDropdown === 'language' ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>

            {openDropdown === 'language' && (
              <div role="menu" className="absolute right-0 top-full pt-2 w-48 z-50">
                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xl p-1.5">
                  {LANGUAGE_OPTIONS.map((opt) => {
                    const selected = opt.code === language;
                    return (
                      <button
                        key={opt.code}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setLanguage(opt.code);
                          setOpenDropdown(null);
                        }}
                        className={`w-full flex items-center justify-between rounded-md px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                          selected
                            ? 'bg-[var(--bg-elevated)] text-[var(--accent-cyan)] font-semibold'
                            : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        <span>
                          <span className="block">{opt.nativeName}</span>
                          <span className="font-mono text-[10px] text-[var(--text-muted)]">
                            {opt.shortLabel}
                          </span>
                        </span>
                        {selected && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? t.nav.lightTheme : t.nav.darkTheme}
            title={theme === 'dark' ? t.nav.lightTheme : t.nav.darkTheme}
            className="inline-flex items-center justify-center w-10 h-10 rounded-md border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors cursor-pointer shrink-0"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-controls="mobile-navigation"
            aria-label={mobileOpen ? navAria.closeMenu : navAria.openMenu}
            className="xl:hidden inline-flex items-center justify-center w-11 h-11 rounded-md border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--accent-cyan)] transition-colors cursor-pointer shrink-0"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu Drawer */}
      {mobileOpen && (
        <div
          id="mobile-navigation"
          className="xl:hidden border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-4 max-h-[calc(100vh-4rem)] overflow-y-auto"
        >
          <div className="flex flex-col divide-y divide-[var(--border-subtle)]">
            {dropdownList.map((group) => renderMobileDropdown(group))}
            <InternalLink
              to="/blog"
              className="min-h-[44px] flex items-center text-sm font-medium text-[var(--text-primary)]"
            >
              {t.nav.blog}
            </InternalLink>
            <InternalLink
              to="/community"
              className="min-h-[44px] flex items-center text-sm font-medium text-[var(--text-primary)]"
            >
              {t.nav.community}
            </InternalLink>
            <a
              href={investorPortalLoginUrl()}
              className="min-h-[44px] flex items-center text-sm font-semibold text-[var(--accent-cyan)]"
            >
              {t.nav.signIn}
            </a>
          </div>

          <div className="pt-4 mt-3 border-t border-[var(--border-subtle)]">
            <p className="text-xs font-mono uppercase tracking-wider text-[var(--text-muted)] mb-2">
              {t.nav.language}
            </p>
            <div className="flex flex-wrap gap-2">
              {LANGUAGE_OPTIONS.map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => setLanguage(opt.code)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium border cursor-pointer transition-colors ${
                    opt.code === language
                      ? 'border-[var(--accent-cyan)] bg-[var(--accent-cyan)] text-slate-950 font-semibold'
                      : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {opt.nativeName}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-3 mt-3 border-t border-[var(--border-subtle)] flex items-center justify-end text-xs text-[var(--text-muted)]">
            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex items-center gap-1.5 py-2 cursor-pointer hover:text-[var(--text-primary)]"
            >
              {theme === 'dark' ? t.nav.lightTheme : t.nav.darkTheme}
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
