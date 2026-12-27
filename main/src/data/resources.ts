import { SPHINX_LINKS } from '../config/brand';

export type ResourceGroup = 'Research' | 'Developers' | 'Network' | 'Community';

export interface ResourceItem {
  id: string;
  title: string;
  group: ResourceGroup;
  description: string;
  href: string;
  isExternal: boolean;
  linkText: string;
}

export const RESOURCES: ResourceItem[] = [
  {
    id: 'whitepaper',
    title: 'Whitepaper',
    group: 'Research',
    description:
      'Foundational technical specification detailing Sphinx Protocol, SPHINCS+ integration, PBFT + VDF consensus, and Universal Sovereign Identity.',
    href: SPHINX_LINKS.whitepaper,
    isExternal: true,
    linkText: 'Read Whitepaper',
  },
  {
    id: 'protocol-docs',
    title: 'Protocol Documentation',
    group: 'Research',
    description:
      'Architectural overview of Sphinx Chain layers, SPIF address anatomy, and post-quantum design principles.',
    href: '/protocol',
    isExternal: false,
    linkText: 'Open Protocol Overview',
  },
  {
    id: 'wallet-vault-releases',
    title: 'Wallet & Vault Releases',
    group: 'Network',
    description:
      'Release registry for SPIF Wallet, Sphinx Vault, and USI Desktop across macOS, Windows, Linux, Android, and iOS with planned SHA-256 verification.',
    href: '/downloads',
    isExternal: false,
    linkText: 'View Software Releases',
  },
  {
    id: 'technical-blog',
    title: 'Technical Blog & Briefings',
    group: 'Research',
    description:
      'In-depth engineering articles on why Sphinx selected SPHINCS+, hybrid SpxHash, PBFT + VDF consensus, and the SPX ICO plan.',
    href: '/blog',
    isExternal: false,
    linkText: 'Read Briefings',
  },
  {
    id: 'developer-docs',
    title: 'Developer Documentation',
    group: 'Developers',
    description:
      'Developer portal covering SDK architecture, SPIF format validation, and smart contract runtime integration.',
    href: '/developers',
    isExternal: false,
    linkText: 'Open Developer Portal',
  },
  {
    id: 'sips',
    title: 'SIPS / Protocol Proposals',
    group: 'Developers',
    description:
      'Open specification issues and improvement proposals managed collaboratively with core engineers and contributors.',
    href: SPHINX_LINKS.githubIssues,
    isExternal: true,
    linkText: 'View Protocol Issues',
  },
  {
    id: 'node-guide',
    title: 'Node Installation Guide',
    group: 'Network',
    description:
      'Instructions and configuration requirements for running a local Sphinx Go node and connecting RPC adapters.',
    href: '/network',
    isExternal: false,
    linkText: 'View Network & Node Info',
  },
  {
    id: 'rpc-docs',
    title: 'RPC Documentation',
    group: 'Network',
    description:
      'Reference interface for Sphinx Go JSON-RPC endpoints, block queries, and Explorer integration points.',
    href: '/explorer',
    isExternal: false,
    linkText: 'Inspect RPC & Explorer',
  },
  {
    id: 'security-policy',
    title: 'Security Policy',
    group: 'Community',
    description:
      'Responsible vulnerability disclosure guidelines, cryptographic assumptions, and security contact channels.',
    href: '/security',
    isExternal: false,
    linkText: 'Read Security Policy',
  },
];
