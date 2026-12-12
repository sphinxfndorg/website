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
  maxSupply: 5_000_000_000,
  maxSupplyFormatted: '5,000,000,000 SPX',
  genesisSupply: 1_240_000_000,
  genesisSupplyFormatted: '1,240,000,000 SPX',
  genesisPercentOfMax: '24.8%',
  postGenesisMiningSupply: 3_760_000_000,
  postGenesisMiningFormatted: '3,760,000,000 SPX',
  postGenesisPercentOfMax: '75.2%',
  postGenesisEmissionSummary:
    'The remaining 75.2% (3,760,000,000 SPX) is planned to be mined progressively through network participation, validator staking rewards, and ecosystem incentives over 10+ years with a halving-like reduction every 2 years.',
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
    spxAmount: 300_000_000,
    spxFormatted: '300,000,000',
    percentOfGenesis: '24.19%',
    percentOfMax: '6.00%',
    allocationStatus: '0% Sold (Ecosystem Reserve)',
    notes: 'Dedicated to open-source research, grants, and long-term stewardship.',
  },
  {
    category: 'Development Fund',
    spxAmount: 200_000_000,
    spxFormatted: '200,000,000',
    percentOfGenesis: '16.13%',
    percentOfMax: '4.00%',
    allocationStatus: '25% Allocated to Rounds / 75% Kept',
    notes: 'Module-based protocol engineering, audits, and SDK maintenance.',
  },
  {
    category: 'Public ICO Pool',
    spxAmount: 200_000_000,
    spxFormatted: '200,000,000',
    percentOfGenesis: '16.13%',
    percentOfMax: '4.00%',
    allocationStatus: '50% Allocated to Sales / 50% Kept',
    notes: 'Supports planned community ICO distribution and reserve.',
  },
  {
    category: 'Public ICO (Planned Round)',
    spxAmount: 100_000_000,
    spxFormatted: '100,000,000',
    percentOfGenesis: '8.06%',
    percentOfMax: '2.00%',
    allocationStatus: 'Planned (Phase 3)',
    notes: 'Planned public allocation sourced from Public ICO Pool (90M) + Dev Fund (10M).',
  },
  {
    category: 'Co-Founders (4)',
    spxAmount: 95_000_000,
    spxFormatted: '95,000,000',
    percentOfGenesis: '7.66%',
    percentOfMax: '1.90%',
    allocationStatus: '10.5% Allocated / 89.5% Vesting',
    notes: 'Subject to 4-year vesting with 12-month cliff.',
  },
  {
    category: 'Contributors',
    spxAmount: 90_000_000,
    spxFormatted: '90,000,000',
    percentOfGenesis: '7.26%',
    percentOfMax: '1.80%',
    allocationStatus: '16.7% Allocated / 83.3% Kept',
    notes: 'Core engineering and research contributors.',
  },
  {
    category: 'Community Airdrops',
    spxAmount: 90_000_000,
    spxFormatted: '90,000,000',
    percentOfGenesis: '7.26%',
    percentOfMax: '1.80%',
    allocationStatus: '0% Sold (Community Distribution)',
    notes: 'Testnet participation, early builders, and community rewards.',
  },
  {
    category: 'Private Sale (Planned Round)',
    spxAmount: 70_000_000,
    spxFormatted: '70,000,000',
    percentOfGenesis: '5.65%',
    percentOfMax: '1.40%',
    allocationStatus: 'Planned / Pre-Mainnet',
    notes: 'Dev Fund (30M) + Contributors (10M) + Campaigns (20M) + Public Pool (10M).',
  },
  {
    category: 'Campaigns',
    spxAmount: 35_000_000,
    spxFormatted: '35,000,000',
    percentOfGenesis: '2.82%',
    percentOfMax: '0.70%',
    allocationStatus: '57% Allocated / 43% Kept',
    notes: 'Ecosystem outreach and developer initiatives.',
  },
  {
    category: 'Angel Round (Planned Round)',
    spxAmount: 30_000_000,
    spxFormatted: '30,000,000',
    percentOfGenesis: '2.42%',
    percentOfMax: '0.60%',
    allocationStatus: 'Planned / Pre-Mainnet',
    notes: 'Founder (5M) + Co-founders (10M) + Dev Fund (10M) + Contributors (5M).',
  },
  {
    category: 'Founder (Lead)',
    spxAmount: 30_000_000,
    spxFormatted: '30,000,000',
    percentOfGenesis: '2.42%',
    percentOfMax: '0.60%',
    allocationStatus: '16.7% Allocated / 83.3% Vesting',
    notes: 'Subject to 4-year vesting with 12-month cliff.',
  },
];

export const PLANNED_FUNDING_ROUNDS: PlannedFundingRound[] = [
  {
    id: 'angel',
    name: 'Angel Round',
    status: 'Planned / Pre-Mainnet',
    allocationSpx: '30,000,000 SPX (2.42% of Genesis)',
    pricePerSpx: 'Disclosed privately upon verified inquiry (hi@sphinxfnd.org)',
    targetRaise: 'Not publicly disclosed',
    minimumParticipation: '$25,000 USD equivalent',
    sourceBreakdown:
      'Founder (5M) + Co-founders (10M) + Development Fund (10M) + Contributors (5M)',
    vestingTerms: '6-month cliff + 18-month linear vesting (post-mainnet)',
    intendedAudience: 'Early-stage investors, cryptographic angels, family offices',
    useOfFunds: 'Core team expansion, smart contract development, and security audits',
  },
  {
    id: 'private',
    name: 'Private Sale',
    status: 'Planned / Pre-Mainnet',
    allocationSpx: '70,000,000 SPX (5.65% of Genesis)',
    pricePerSpx: 'Disclosed privately upon verified inquiry (hi@sphinxfnd.org)',
    targetRaise: 'Not publicly disclosed',
    minimumParticipation: '$100,000 USD equivalent',
    sourceBreakdown:
      'Development Fund (30M) + Contributors (10M) + Campaigns (20M) + Public ICO Pool (10M)',
    vestingTerms: '3-month cliff + 12-month linear vesting (post-mainnet)',
    intendedAudience: 'Strategic partners, venture funds, institutional participants',
    useOfFunds: 'Ecosystem grants, infrastructure scaling, compliance, and network readiness',
  },
  {
    id: 'public',
    name: 'Public ICO',
    status: 'Planned / Pre-Mainnet',
    allocationSpx: '100,000,000 SPX (8.06% of Genesis)',
    pricePerSpx: '$0.36 USD (Planned Reference)',
    targetRaise: '$36,000,000 USD (Planned Target)',
    minimumParticipation: '$100 USD equivalent',
    sourceBreakdown: 'Public ICO Pool (90M) + Development Fund (10M)',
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
