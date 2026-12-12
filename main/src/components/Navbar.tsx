import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ChevronDown, ExternalLink, Menu, Moon, Sun, X } from 'lucide-react';
import { SPHINX_BRAND, SPHINX_LINKS } from '../config/brand';
import { useTheme } from '../context/ThemeContext';

interface DropdownGroup {
  id: 'technology' | 'ecosystem' | 'resources';
  label: string;
  mainPath: string;
  items: Array<{ label: string; to: string; description: string; external?: boolean }>;
}

const DROPDOWNS: Record<DropdownGroup['id'], DropdownGroup> = {
  technology: {
    id: 'technology',
    label: 'Technology',
    mainPath: '/technology',
    items: [
      {
        label: 'Protocol Overview',
        to: '/protocol',
        description: 'The Sphinx protocol, its principles, and design goals',
      },
      {
        label: 'Protocol Architecture',
        to: '/technology',
        description: 'PBFT consensus, non-RSA VDF, and 8-layer stack',
      },
      {
        label: 'SPIF Sovereign Identity',
        to: '/spif',
        description: 'Universal identity format and verification flow',
      },
      {
        label: 'Security & Cryptography',
        to: '/security',
        description: 'SPHINCS+, Kyber768 + X25519, and disclosure policy',
      },
    ],
  },
  ecosystem: {
    id: 'ecosystem',
    label: 'Ecosystem',
    mainPath: '/ecosystem',
    items: [
      {
        label: 'Products & Applications',
        to: '/ecosystem',
        description: 'USI Desktop, SPIF Wallet, SDK, and contracts',
      },
      {
        label: 'Developer Portal',
        to: '/developers',
        description: 'SDK tooling, Go RPC adapters, and specs',
      },
      {
        label: 'Roadmap',
        to: '/roadmap',
        description: 'Phase 0 to Phase 6 protocol milestones',
      },
      {
        label: 'Network Status',
        to: '/network',
        description: 'Network architecture, nodes, and operating status',
      },
      {
        label: 'SPX Tokenomics',
        to: '/spx',
        description: 'Token utility, allocation, and economics',
      },
    ],
  },
  resources: {
    id: 'resources',
    label: 'Resources',
    mainPath: '/resources',
    items: [
      {
        label: 'Documentation & Whitepaper',
        to: '/resources',
        description: 'Research papers, SIPS, and node guides',
      },
      {
        label: 'Community',
        to: '/community',
        description: 'GitHub, Telegram, and contributor channels',
      },
      {
        label: 'Foundation',
        to: '/foundation',
        description: 'The foundation’s mission, governance, and work',
      },
      {
        label: 'GitHub Repository',
        to: SPHINX_LINKS.githubRepo,
        description: 'Open-source Go implementation (MIT License)',
        external: true,
      },
    ],
  },
};

export function Navbar() {
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const [openDropdown, setOpenDropdown] = useState<DropdownGroup['id'] | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const navRef = useRef<HTMLElement | null>(null);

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
    isActive(group.mainPath) || group.items.some((item) => !item.external && isActive(item.to));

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
          <div
            role="menu"
            className="absolute left-0 top-full pt-2 w-72 z-50"
          >
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xl p-2">
              {group.items.map((item) =>
                item.external ? (
                  <a
                    key={item.label}
                    href={item.to}
                    target="_blank"
                    rel="noopener noreferrer"
                    role="menuitem"
                    className="flex flex-col gap-0.5 rounded-md px-3 py-2.5 hover:bg-[var(--bg-elevated)] transition-colors"
                  >
                    <span className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--text-primary)]">
                      {item.label}
                      <ExternalLink className="w-3.5 h-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                    </span>
                    <span className="text-xs text-[var(--text-muted)]">{item.description}</span>
                  </a>
                ) : (
                  <Link
                    key={item.label}
                    to={item.to}
                    role="menuitem"
                    className="flex flex-col gap-0.5 rounded-md px-3 py-2.5 hover:bg-[var(--bg-elevated)] transition-colors"
                  >
                    <span className="text-sm font-medium text-[var(--text-primary)]">
                      {item.label}
                    </span>
                    <span className="text-xs text-[var(--text-muted)]">{item.description}</span>
                  </Link>
                )
              )}
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderMobileDropdown = (group: DropdownGroup) => (
    <details key={group.id} open={isDropdownActive(group)} className="border-b border-[var(--border-subtle)]">
      <summary className={`flex min-h-[48px] cursor-pointer list-none items-center justify-between text-sm font-medium transition-colors [&::-webkit-details-marker]:hidden ${isDropdownActive(group) ? 'text-[var(--accent-cyan)]' : 'text-[var(--text-primary)]'}`}>
        {group.label}
        <ChevronDown className="h-4 w-4 text-[var(--text-muted)] transition-transform open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="space-y-1 pb-3 pl-3">
        {group.items.map((item) => {
          const className = 'block rounded-md px-3 py-2.5 transition-colors hover:bg-[var(--bg-elevated)]';
          const content = (
            <>
              <span className="flex items-center gap-1.5 text-sm font-medium text-[var(--text-primary)]">
                {item.label}
                {item.external && <ExternalLink className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />}
              </span>
              <span className="mt-0.5 block text-xs leading-5 text-[var(--text-muted)]">{item.description}</span>
            </>
          );
          return item.external ? (
            <a key={item.label} href={item.to} target="_blank" rel="noopener noreferrer" className={className}>{content}</a>
          ) : (
            <Link key={item.label} to={item.to} className={className}>{content}</Link>
          );
        })}
      </div>
    </details>
  );

  return (
    <header
      ref={navRef}
      className="sticky top-0 z-40 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/90 backdrop-blur-md"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        {/* Brand Zone */}
        <Link
          to="/"
          className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 text-[var(--text-primary)]"
          aria-label="Sphinx Protocol Home"
        >
          <img
            src={SPHINX_BRAND.logoSrc}
            alt={SPHINX_BRAND.logoAlt}
            width={34}
            height={34}
            className="w-8 h-8 rounded object-contain shrink-0"
          />
          <span className="font-semibold tracking-wider text-base" style={{ fontFamily: 'var(--font-display)' }}>
            {SPHINX_BRAND.name}
          </span>
        </Link>

        {/* Desktop Navigation */}
        <nav aria-label="Main navigation" className="hidden xl:flex items-center gap-1">
          {renderDropdown(DROPDOWNS.technology)}
          {renderDropdown(DROPDOWNS.ecosystem)}
          {renderDropdown(DROPDOWNS.resources)}
          <Link
            to="/blog"
            className={`px-2.5 py-1.5 text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
              isActive('/blog')
                ? 'text-[var(--accent-cyan)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            Blog
          </Link>
        </nav>

        {/* Right Actions */}
        <div className="flex items-center gap-2 shrink-0">
          <a
            href={SPHINX_LINKS.githubOrg}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden md:inline-flex items-center gap-1 px-2.5 py-1.5 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] whitespace-nowrap shrink-0 transition-colors"
          >
            <span>GitHub</span>
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          </a>

          <Link
            to="/explorer"
            className="hidden sm:inline-flex items-center px-3 py-1.5 text-sm font-medium rounded-md border border-[var(--border-strong)] text-[var(--text-primary)] hover:border-[var(--accent-cyan)] hover:text-[var(--accent-cyan)] whitespace-nowrap shrink-0 transition-colors"
          >
            Explorer
          </Link>

          <a
            href={SPHINX_LINKS.portal}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden sm:inline-flex items-center px-3.5 py-1.5 text-sm font-semibold rounded-md bg-[var(--accent-cyan)] text-slate-950 hover:opacity-90 whitespace-nowrap shrink-0 transition-opacity"
          >
            Join Whitelist
          </a>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            className="inline-flex items-center justify-center w-10 h-10 rounded-md border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors cursor-pointer shrink-0"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-controls="mobile-navigation"
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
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
            {renderMobileDropdown(DROPDOWNS.technology)}
            {renderMobileDropdown(DROPDOWNS.ecosystem)}
            {renderMobileDropdown(DROPDOWNS.resources)}
            <Link to="/blog" className="min-h-[44px] flex items-center text-sm font-medium text-[var(--text-primary)]">
              Blog
            </Link>
            <Link to="/community" className="min-h-[44px] flex items-center text-sm font-medium text-[var(--text-primary)]">
              Community
            </Link>
          </div>

          <div className="pt-3 mt-2 border-t border-[var(--border-subtle)] flex items-center justify-between text-xs text-[var(--text-muted)]">
            <a
              href={SPHINX_LINKS.githubOrg}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 hover:text-[var(--accent-cyan)]"
            >
              GitHub Repository <ExternalLink className="w-3 h-3" />
            </a>
            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex items-center gap-1.5 py-2 cursor-pointer hover:text-[var(--text-primary)]"
            >
              {theme === 'dark' ? 'Light Theme' : 'Dark Theme'}
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
