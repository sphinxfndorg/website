import { SPHINX_LINKS } from '../config/brand';

export type EcosystemStatus = 'Available' | 'In Development' | 'Planned' | 'Research';

export interface EcosystemProduct {
  id: string;
  name: string;
  category: string;
  status: EcosystemStatus;
  phase: string;
  description: string;
  capabilities: string[];
  linkLabel?: string;
  linkHref?: string;
  isExternal?: boolean;
}

/**
 * Authoritative, configurable ecosystem product status registry.
 * Update statuses here as protocol milestones progress.
 */
export const ECOSYSTEM_PRODUCTS: EcosystemProduct[] = [
  {
    id: 'usi-desktop',
    name: 'USI Desktop',
    category: 'Identity Client',
    status: 'Available',
    phase: 'Phase 0 · Core Foundation',
    description:
      'Desktop client foundation developed and tested alongside the core protocol to manage Universal Sovereign Identity keys and local cryptographic operations.',
    capabilities: [
      'Local SPIF key generation and SpxHash formatting',
      'Core protocol RPC integration',
      'Ongoing Phase 1 deep USI integration',
    ],
    linkLabel: 'View Software Releases',
    linkHref: '/downloads',
    isExternal: false,
  },
  {
    id: 'spif-wallet',
    name: 'SPIF Wallet',
    category: 'Key & Asset Custody',
    status: 'In Development',
    phase: 'Phase 1 · Tooling',
    description:
      'Self-custodial wallet engineered for SPHINCS+ transaction signing, nSPX/SPX balance management, and SPIF digital asset verification.',
    capabilities: [
      'Post-quantum SPHINCS+ transaction signing',
      'Native SPIF address validation and vault management',
      'macOS, Windows, Linux, Android & iOS release tracking with SHA-256 verification',
    ],
    linkLabel: 'View Wallet & Vault Releases',
    linkHref: '/downloads',
    isExternal: false,
  },
  {
    id: 'smart-contracts',
    name: 'Smart Contracts',
    category: 'Execution Layer',
    status: 'In Development',
    phase: 'Phase 0/1 · SVM OP Stack',
    description:
      'SVM OP stack execution foundation paired with in-development compiler, deployment tools, STARK/SNARK proofs, MultiSig, and FHE primitives.',
    capabilities: [
      'SVM OP stack state execution core built',
      'Compiler and deployment CLI in active development',
      'Fungible token, NFT, and identity-bound contract support',
    ],
    linkLabel: 'Explore Architecture',
    linkHref: '/technology',
    isExternal: false,
  },
  {
    id: 'developer-sdk',
    name: 'Developer SDK',
    category: 'Builder Tooling',
    status: 'In Development',
    phase: 'Phase 1 · Integration',
    description:
      'Application integration SDK, test runner, and Go RPC bindings for developers building post-quantum authentication and asset verification apps.',
    capabilities: [
      'Client and backend SPIF signature verification helpers',
      'Go RPC service integration adapters',
      'Automated test runner and developer documentation',
    ],
    linkLabel: 'Open Developer Portal',
    linkHref: '/developers',
    isExternal: false,
  },
  {
    id: 'blockchain-explorer',
    name: 'Blockchain Explorer',
    category: 'Network Visibility',
    status: 'In Development',
    phase: 'Phase 2 · Devnet',
    description:
      'Block, transaction, and SPIF registry explorer interface integrated with blocks.sphinxfnd.org and modular Go RPC endpoints.',
    capabilities: [
      'Configurable Go RPC & Explorer API adapter',
      'Block, transaction hash, and SPIF address lookup',
      'Public Devnet explorer & faucet planned for Phase 2',
    ],
    linkLabel: 'Open Explorer View',
    linkHref: '/explorer',
    isExternal: false,
  },
  {
    id: 'digital-asset-verification',
    name: 'Digital Asset Verification',
    category: 'Authorship & Provenance',
    status: 'Research',
    phase: 'Phase 1/5 · SPIF Registry',
    description:
      'Protocol specification and cryptographic workflow for binding raw digital assets (images, documents, video) to verifiable SPIF signatures.',
    capabilities: [
      'Hash-based authorship proofs for raw media files',
      'Tamper-evident provenance verification',
      'On-chain universal fingerprint registry targeted at Mainnet',
    ],
    linkLabel: 'Learn About SPIF',
    linkHref: '/spif',
    isExternal: false,
  },
];
