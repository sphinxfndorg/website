import type { TranslationStrings } from '../context/LanguageContext';

export type NavDropdownId = 'technology' | 'ecosystem' | 'resources';

export interface NavSubMenuItem {
  id: string;
  to: string;
  labelKey: keyof TranslationStrings['nav'];
  descKey: keyof TranslationStrings['nav'];
  badge?: string;
}

export interface NavDropdownConfig {
  id: NavDropdownId;
  labelKey: keyof TranslationStrings['nav'];
  mainPath: string;
  items: NavSubMenuItem[];
}

/**
 * Dynamic navigation structure driving desktop and mobile menus.
 * Resources intentionally excludes the GitHub Repository item; software releases
 * (Wallet & Vault for Windows, macOS, Linux) and technical briefings live here.
 */
export const MAIN_NAV_DROPDOWNS: NavDropdownConfig[] = [
  {
    id: 'technology',
    labelKey: 'technology',
    mainPath: '/technology',
    items: [
      {
        id: 'protocol-overview',
        to: '/protocol',
        labelKey: 'protocolOverview',
        descKey: 'protocolOverviewDesc',
      },
      {
        id: 'protocol-architecture',
        to: '/technology',
        labelKey: 'protocolArchitecture',
        descKey: 'protocolArchitectureDesc',
      },
      {
        id: 'spif-identity',
        to: '/spif',
        labelKey: 'spifIdentity',
        descKey: 'spifIdentityDesc',
      },
      {
        id: 'security-crypto',
        to: '/security',
        labelKey: 'securityCrypto',
        descKey: 'securityCryptoDesc',
      },
      {
        id: 'network-status',
        to: '/network',
        labelKey: 'networkStatus',
        descKey: 'networkStatusDesc',
      },
    ],
  },
  {
    id: 'ecosystem',
    labelKey: 'ecosystem',
    mainPath: '/ecosystem',
    items: [
      {
        id: 'products-apps',
        to: '/ecosystem',
        labelKey: 'productsApps',
        descKey: 'productsAppsDesc',
      },
      {
        id: 'developer-portal',
        to: '/developers',
        labelKey: 'developerPortal',
        descKey: 'developerPortalDesc',
      },
      {
        id: 'spx-tokenomics',
        to: '/spx',
        labelKey: 'spxTokenomics',
        descKey: 'spxTokenomicsDesc',
      },
      {
        id: 'roadmap',
        to: '/roadmap',
        labelKey: 'roadmap',
        descKey: 'roadmapDesc',
      },
    ],
  },
  {
    id: 'resources',
    labelKey: 'resources',
    mainPath: '/resources',
    items: [
      {
        id: 'software-releases',
        to: '/downloads',
        labelKey: 'walletVault',
        descKey: 'walletVaultDesc',
        badge: 'Desktop · Mobile',
      },
      {
        id: 'docs-whitepaper',
        to: '/resources',
        labelKey: 'docsWhitepaper',
        descKey: 'docsWhitepaperDesc',
      },
      {
        id: 'foundation',
        to: '/foundation',
        labelKey: 'foundation',
        descKey: 'foundationDesc',
      },
      {
        id: 'community',
        to: '/community',
        labelKey: 'community',
        descKey: 'communityDesc',
      },
    ],
  },
];
