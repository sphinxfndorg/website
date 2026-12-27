export type MilestoneStatus = 'Completed' | 'In Progress' | 'Planned';

export interface RoadmapMilestone {
  id: string;
  phase: string;
  title: string;
  status: MilestoneStatus;
  description: string;
  deliverables: string[];
  docLinkLabel: string;
  docLinkHref: string;
  releaseNotes?: string;
}

export const ROADMAP_MILESTONES: RoadmapMilestone[] = [
  {
    id: 'phase-0',
    phase: 'Phase 0',
    title: 'Protocol Foundation',
    status: 'Completed',
    description:
      'Core blockchain functionality developed and tested in Go, establishing networking, consensus, cryptographic primitives, execution, and desktop identity client.',
    deliverables: [
      'Peer-to-Peer (P2P) Networking',
      'Go RPC Interface',
      'Cryptographic Key & SpxHash Layer',
      'PBFT Consensus Engine & VDF Randomness',
      'SVM OP Stack & State Machine Replication',
      'USI Desktop Foundation',
    ],
    docLinkLabel: 'View Protocol Architecture',
    docLinkHref: '/technology',
    releaseNotes: 'Core modules verifiable in the open-source MIT repository.',
  },
  {
    id: 'phase-1',
    phase: 'Phase 1',
    title: 'Wallet & Developer Tooling',
    status: 'In Progress',
    description:
      'Building end-user and developer infrastructure: SPIF Wallet, deeper USI integration, smart contract compiler and deployment tools, SDK, test runner, and advanced cryptographic modules.',
    deliverables: [
      'SPIF Wallet Development',
      'USI Protocol Integration',
      'Smart Contract Compiler & Deployment Tools',
      'Application Integration SDK & Test Runner',
      'STARK / SNARK Proofs, MultiSig & FHE Modules',
      'Planned Stage 1 Capital Allocation (Angel & Private Rounds)',
    ],
    docLinkLabel: 'Open Developer Portal',
    docLinkHref: '/developers',
    releaseNotes: 'Active development phase; no mainnet token sale is live.',
  },
  {
    id: 'phase-2',
    phase: 'Phase 2',
    title: 'Devnet Launch',
    status: 'Planned',
    description:
      'Public developer network featuring an interactive block explorer, test coin faucet, node installation guides, and open RPC API access for builders and security researchers.',
    deliverables: [
      'Public Devnet Deployment',
      'Devnet Block Explorer & Faucet',
      'Full Node Setup Documentation',
      'Public Developer RPC Endpoints',
    ],
    docLinkLabel: 'Check Network Status',
    docLinkHref: '/network',
  },
  {
    id: 'phase-3',
    phase: 'Phase 3',
    title: 'Public ICO & Token Generation Planning',
    status: 'Planned',
    description:
      'Planned community token generation event and public allocation framework once protocol milestones and security readiness criteria are satisfied.',
    deliverables: [
      'Planned Public Allocation (300,000,000 SPX)',
      'Pre-Mainnet Participation Registry',
      'Transparent Allocation Verification',
    ],
    docLinkLabel: 'Review SPX Tokenomics',
    docLinkHref: '/spx',
    releaseNotes: 'Planned milestone — ICO is not currently active.',
  },
  {
    id: 'phase-4',
    phase: 'Phase 4',
    title: 'Testnet & Security Hardening',
    status: 'Planned',
    description:
      'Public incentivized testnet for external validator participation, network stress testing, third-party security audits, and post-quantum cryptographic hardening.',
    deliverables: [
      'Incentivized Validator Testnet',
      'Independent Security Audits',
      'Adversarial Stress & Fault-Tolerance Testing',
      'Final PQ Cryptography Hardening',
    ],
    docLinkLabel: 'Read Security Policy',
    docLinkHref: '/security',
  },
  {
    id: 'phase-5',
    phase: 'Phase 5',
    title: 'Mainnet Genesis',
    status: 'Planned',
    description:
      'Genesis launch of Sphinx Chain with full SPIF identity registry, SPX validator staking, and 1,240,000,000 SPX genesis supply initialized under documented allocation and vesting rules.',
    deliverables: [
      'Mainnet Genesis Block (1.24B SPX)',
      'On-Chain SPIF Identity Registry',
      'Stake-Weighted Validator Staking',
      '4-Year Vesting with 12-Month Cliff Enforcement',
    ],
    docLinkLabel: 'Inspect Genesis Supply',
    docLinkHref: '/spx',
  },
  {
    id: 'phase-6',
    phase: 'Phase 6',
    title: 'Ecosystem Expansion & Distribution',
    status: 'Planned',
    description:
      'Post-mainnet distribution of allocated genesis SPX to verified participants alongside long-term post-genesis mining incentives and open ecosystem grants.',
    deliverables: [
      'Post-Mainnet On-Chain Wallet Distribution (750M SPX across 3 batches)',
      '10+ Year Post-Genesis Emission Schedule (3.76B SPX)',
      'Sphinx Foundation Ecosystem & Research Grants',
    ],
    docLinkLabel: 'Explore Foundation',
    docLinkHref: '/foundation',
  },
];
