export const SPHINX_BRAND = {
  name: 'SPHINX',
  fullName: 'Sphinx Protocol',
  foundationName: 'Sphinx Foundation',
  logoSrc: '/assets/sphinx-logo.jpg',
  logoAlt: 'Sphinx Protocol Logo',
  license: 'MIT License',
  copyright: '© 2024–present Sphinx Core Dev',
  founder: 'C. Kusuma',
  tagline:
    'Sphinx is building a new foundation for digital sovereignty through post-quantum cryptography, decentralized infrastructure, and universal sovereign digital identity.',
} as const;

export const SPHINX_LINKS = {
  website: 'https://sphinxfnd.org',
  whitepaper: 'https://whitepaper.sphinxfnd.org',
  explorer: 'https://blocks.sphinxfnd.org',
  foundation: 'https://foundation.sphinxfnd.org',
  portal: 'https://investor.sphinxfnd.org/login',
  githubOrg: 'https://github.com/sphinxfndorg/',
  githubRepo: 'https://github.com/sphinxfndorg/protocol',
  githubIssues: 'https://github.com/sphinxfndorg/protocol/issues',
  githubLicense: 'https://github.com/sphinxfndorg/protocol/blob/main/LICENSE',
  twitter: 'https://x.com/sphinxfnd',
  telegram: 'https://t.me/sphinxfndorg',
  email: 'hi@sphinxfnd.org',
} as const;

export function investorPortalLoginUrl(): string {
  const isStaging = typeof window !== 'undefined' && window.location.hostname.includes('staging');
  return isStaging
    ? 'https://investor-staging.sphinxfnd.org/login'
    : SPHINX_LINKS.portal;
}

export function sphinxSiteOrigin(): string {
  const isStaging = typeof window !== 'undefined' && window.location.hostname.includes('staging');
  return isStaging ? 'https://website-staging.sphinxfnd.workers.dev' : SPHINX_LINKS.website;
}

export const VISUAL_ASSETS = {
  heroLattice: '/src/assets/images/hero_quantum_lattice_1797074914048.jpg',
  problemQuantumThreat: '/src/assets/images/problem_quantum_threat_1797074915847.jpg',
  problemAiImpersonation: '/src/assets/images/problem_ai_impersonation_1797074916621.jpg',
  problemDigitalSovereignty: '/src/assets/images/problem_digital_sovereignty_1797074917358.jpg',
  foundationArchitecture: '/src/assets/images/foundation_architecture_1797074916266.jpg',
} as const;
