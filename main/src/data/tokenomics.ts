export interface GenesisAllocationItem {
  category: string;
  spxAmount: number;
  spxFormatted: string;
  percentOfGenesis: string;
  percentOfMax: string;
  allocationStatus: string;
  notes: string;
}

export interface PlannedFundingRound {
  id: 'angel' | 'private' | 'public';
  name: string;
  status: 'Planned / Pre-Mainnet';
  allocationSpx: string;
  pricePerSpx: string;
  targetRaise: string;
  minimumParticipation: string;
  sourceBreakdown: string;
  vestingTerms: string;
  intendedAudience: string;
  useOfFunds: string;
}

/**
 * Authoritative single source of truth for SPX coin economics.
 * Matches verified Sphinx Protocol documentation without fabricated market prices or active sale claims.
 */
export const SPX_TOKENOMICS = {
  symbol: 'SPX',
  name: 'Sphinx Coin',
  networkName: 'Sphinx Chain',
  baseUnit: 'nSPX (nano SPX)',
  baseConversion: '1 SPX = 1e18 nSPX',
  denominations: 'nSPX · gSPX · SPX',
  maxSupply: 0,
  maxSupplyFormatted: 'To be announced',
  genesisSupply: 0,
  genesisSupplyFormatted: 'To be announced',
  genesisPercentOfMax: 'To be announced',
  postGenesisMiningSupply: 0,
  postGenesisMiningFormatted: 'To be announced',
  postGenesisPercentOfMax: 'To be announced',
  postGenesisEmissionSummary:
    'Supply details are to be announced after confirmation.',
  icoStatus: 'Planned — Announced When Testnet Milestone Is Reached',
  saleActive: false,
  utilities: [
    {
      title: 'Validator Staking',
      description:
        'Secure the PBFT + VDF consensus network and earn block rewards proportional to stake weight once Mainnet launches.',
    },
    {
      title: 'Sovereign Identity Registration',
      description:
        'Anchor SPIF cryptographic fingerprints and Universal Sovereign Identity commitments to immutable on-chain records.',
    },
    {
      title: 'Transaction & Smart Contract Fees',
      description:
        'Settle network transactions and SVM OP stack execution with post-quantum signed operations.',
    },
    {
      title: 'Protocol Governance Participation',
      description:
        'Participate in parameter proposals and protocol upgrade discussions within the open-source ecosystem.',
    },
    {
      title: 'Digital Copyright Anchoring',
      description:
        'Cryptographically bind raw files, documents, and creative assets to a verifiable SPIF identity on-chain.',
    },
  ],
  vestingPolicies: [
    'Founders & Core Allocations: 4-year vesting schedule with a 12-month cliff.',
    'Angel Round (Planned): 6-month cliff followed by 18-month linear vesting.',
    'Private Sale (Planned): 3-month cliff followed by 12-month linear vesting.',
    'Public ICO (Planned): Immediate liquidity upon post-mainnet Token Generation Event (TGE); actual SPX distributed after Mainnet Genesis.',
  ],
} as const;

export const GENESIS_ALLOCATIONS: GenesisAllocationItem[] = [
  {
    category: 'SPHINX Foundation',
    spxAmount: 0,
    spxFormatted: 'To be announced',
    percentOfGenesis: 'To be announced',
    percentOfMax: 'To be announced',
    allocationStatus: 'To be announced',
    notes: 'Dedicated to open-source research, grants, and long-term stewardship.',
  },
  {
    category: 'Development Fund',
    spxAmount: 0,
    spxFormatted: 'To be announced',
    percentOfGenesis: 'To be announced',
    percentOfMax: 'To be announced',
    allocationStatus: 'To be announced',
    notes: 'Module-based protocol engineering, audits, and SDK maintenance.',
  },
  {
    category: 'Public ICO Pool',
    spxAmount: 0,
    spxFormatted: 'To be announced',
    percentOfGenesis: 'To be announced',
    percentOfMax: 'To be announced',
    allocationStatus: 'To be announced',
    notes: 'Public allocation details are to be announced after confirmation.',
  },
  {
    category: 'Co-Founders (4)',
    spxAmount: 0,
    spxFormatted: 'To be announced',
    percentOfGenesis: 'To be announced',
    percentOfMax: 'To be announced',
    allocationStatus: 'To be announced',
    notes: 'Subject to 4-year vesting with 12-month cliff.',
  },
  {
    category: 'Contributors',
    spxAmount: 0,
    spxFormatted: 'To be announced',
    percentOfGenesis: 'To be announced',
    percentOfMax: 'To be announced',
    allocationStatus: 'To be announced',
    notes: 'Core engineering and research contributors.',
  },
  {
    category: 'Community Airdrops',
    spxAmount: 0,
    spxFormatted: 'To be announced',
    percentOfGenesis: 'To be announced',
    percentOfMax: 'To be announced',
    allocationStatus: 'To be announced',
    notes: 'Testnet participation, early builders, and community rewards.',
  },
  {
    category: 'Campaigns',
    spxAmount: 0,
    spxFormatted: 'To be announced',
    percentOfGenesis: 'To be announced',
    percentOfMax: 'To be announced',
    allocationStatus: 'To be announced',
    notes: 'Ecosystem outreach and developer initiatives.',
  },
  {
    category: 'Founder (Lead)',
    spxAmount: 0,
    spxFormatted: 'To be announced',
    percentOfGenesis: 'To be announced',
    percentOfMax: 'To be announced',
    allocationStatus: 'To be announced',
    notes: 'Subject to 4-year vesting with 12-month cliff.',
  },
];

export const PLANNED_FUNDING_ROUNDS: PlannedFundingRound[] = [
  {
    id: 'angel',
    name: 'Batch 1 — Angel Round',
    status: 'Planned / Pre-Mainnet',
    allocationSpx: 'To be announced',
    pricePerSpx: 'To be announced',
    targetRaise: 'To be announced',
    minimumParticipation: 'To be announced',
    sourceBreakdown: 'Pending owner confirmation (seller pools left blank until confirmed)',
    vestingTerms: '6-month cliff + 18-month linear vesting (post-mainnet)',
    intendedAudience: 'Early-stage investors, cryptographic angels, family offices',
    useOfFunds: 'Core team expansion, smart contract development, and security audits',
  },
  {
    id: 'private',
    name: 'Batch 2 — Private Sale',
    status: 'Planned / Pre-Mainnet',
    allocationSpx: 'To be announced',
    pricePerSpx: 'To be announced',
    targetRaise: 'To be announced',
    minimumParticipation: 'To be announced',
    sourceBreakdown: 'Pending owner confirmation (seller pools left blank until confirmed)',
    vestingTerms: '3-month cliff + 12-month linear vesting (post-mainnet)',
    intendedAudience: 'Strategic partners, venture funds, institutional participants',
    useOfFunds: 'Ecosystem grants, infrastructure scaling, compliance, and network readiness',
  },
  {
    id: 'public',
    name: 'Batch 3 — Public ICO',
    status: 'Planned / Pre-Mainnet',
    allocationSpx: 'To be announced',
    pricePerSpx: 'To be announced',
    targetRaise: 'To be announced',
    minimumParticipation: 'To be announced',
    sourceBreakdown: 'Pending owner confirmation (seller pools left blank until confirmed)',
    vestingTerms: 'No vesting — unlocked at post-mainnet Token Generation Event (TGE)',
    intendedAudience: 'General public and community participants (pending Phase 3 launch)',
    useOfFunds: 'Protocol operations, liquidity infrastructure, and community rewards',
  },
];

export const SPX_DISCLAIMERS = [
  'Pre-mainnet participation provides a contractual representation only; native SPX coins are distributed exclusively after Mainnet Genesis.',
  'Holding SPX does not confer equity, ownership, profit rights, or corporate governance control over the Sphinx Foundation or protocol entities.',
  'SPX is a utility coin intended for staking, transaction fees, and SPIF registration. No guarantees of future value, liquidity, or market performance are made.',
  'No public token sale is currently live. Official announcements are published exclusively via sphinxfnd.org and verified project channels.',
];
