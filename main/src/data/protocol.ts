import { VISUAL_ASSETS } from '../config/brand';

export type ImplementationStatus =
  | 'Implemented'
  | 'Under Development'
  | 'Planned'
  | 'Research';

export interface ProblemCard {
  id: string;
  title: string;
  summary: string;
  technicalContext: string;
  image: string;
  imageAlt: string;
  docPath: string;
  docLabel: string;
}

export interface SolutionPillar {
  index: string;
  id: string;
  title: string;
  description: string;
  primitives: string;
  status: ImplementationStatus;
}

export interface ArchitectureLayer {
  id: string;
  layerOrder: number;
  name: string;
  shortTag: string;
  status: ImplementationStatus;
  summary: string;
  details: string[];
  repoRef: string;
}

export interface KeyCapability {
  num: string;
  title: string;
  summary: string;
  categories: Array<'individual' | 'business' | 'developer'>;
  individualUse?: string;
  businessUse?: string;
  developerUse?: string;
  primitives: string[];
}

export const PROBLEM_CARDS: ProblemCard[] = [
  {
    id: 'quantum-threats',
    title: 'Quantum Computing Threats',
    summary:
      'Classical public-key systems such as RSA and ECC rely on integer factorization and discrete logarithm assumptions vulnerable to quantum algorithms.',
    technicalContext:
      'Sphinx addresses long-term cryptographic durability by integrating stateless hash-based signatures (SPHINCS+), hybrid key encapsulation (Kyber768 + X25519), and dual-function hashing (SpxHash).',
    image: VISUAL_ASSETS.problemQuantumThreat,
    imageAlt: 'Isometric technical rendering of quantum interference waves and a Merkle hash tree',
    docPath: '/technology',
    docLabel: 'Read Cryptographic Architecture',
  },
  {
    id: 'ai-impersonation',
    title: 'Digital Identity & AI Impersonation',
    summary:
      'Generative AI can synthesize faces, clone voices, and fabricate realistic documents—undermining traditional visual and biometric trust assumptions.',
    technicalContext:
      'While synthetic media can imitate appearances, a valid post-quantum signature tied to a SPIF identity cannot be produced without possession of the underlying private key.',
    image: VISUAL_ASSETS.problemAiImpersonation,
    imageAlt: 'Cryptographic seal surrounding an abstract identity fingerprint ridge pattern',
    docPath: '/spif',
    docLabel: 'Explore SPIF Identity',
  },
  {
    id: 'digital-sovereignty',
    title: 'Digital Sovereignty & Ownership',
    summary:
      'Modern digital identity and authorship are fragmented across centralized platforms that can revoke access, alter records, or claim custody.',
    technicalContext:
      'Universal Sovereign Identity (USI) anchors authorship, attribution, encrypted storage, and asset transfers to self-custodial keys verifiable across open infrastructure.',
    image: VISUAL_ASSETS.problemDigitalSovereignty,
    imageAlt: 'Interconnected decentralized vault nodes linked by optical lines',
    docPath: '/protocol',
    docLabel: 'Explore Protocol Design',
  },
];

export const SOLUTION_PILLARS: SolutionPillar[] = [
  {
    index: '01',
    id: 'pqc',
    title: 'Post-Quantum Cryptography',
    description:
      'Stateless hash-based SPHINCS+ signatures, hybrid Kyber768 + X25519 key encapsulation, and SpxHash (hybrid SHAKE256 and SHA-512/256) designed for resilience against both classical and quantum adversaries.',
    primitives: 'SPHINCS+ · Kyber768 + X25519 · SpxHash',
    status: 'Implemented',
  },
  {
    index: '02',
    id: 'usi',
    title: 'Universal Sovereign Identity',
    description:
      'A cryptographic identity layer beyond financial transfers—binding authorship, attribution, authentication, and encrypted communication to self-custodial SPIF addresses.',
    primitives: 'SPIF Format · Self-Custodial Keys · Zero-Trust Login',
    status: 'Under Development',
  },
  {
    index: '03',
    id: 'decentralized-infra',
    title: 'Decentralized Blockchain Infrastructure',
    description:
      'Implemented in Go with Byzantine Fault Tolerant (PBFT) consensus, Prepare-Commit quorum replication, and non-RSA class-group VDF randomness for stake-weighted leader election.',
    primitives: 'Go Core · PBFT Consensus · Class-Group VDF',
    status: 'Implemented',
  },
  {
    index: '04',
    id: 'verifiable-ownership',
    title: 'Verifiable Digital Ownership',
    description:
      'Bind raw digital assets—images, audio, video, contracts, and source code—to verifiable cryptographic proofs anchored on Sphinx Chain without trusting centralized custodians.',
    primitives: 'Raw Asset Signing · Immutable Attribution · Open Source',
    status: 'Under Development',
  },
];

export const ARCHITECTURE_LAYERS: ArchitectureLayer[] = [
  {
    id: 'devtools',
    layerOrder: 8,
    name: 'Developer Tools',
    shortTag: 'SDK & Test Runner',
    status: 'Under Development',
    summary:
      'Application integration SDK, CLI utilities, documentation, and automated test runners enabling builders to integrate SPIF and Sphinx Chain.',
    details: [
      'Application SDK for signing, verification, and transaction submission',
      'Automated protocol test runner and local node simulation workflows',
      'Smart contract compiler and deployment tooling in Phase 1',
    ],
    repoRef: 'https://github.com/sphinxfndorg/protocol',
  },
  {
    id: 'rpc',
    layerOrder: 7,
    name: 'RPC Interface',
    shortTag: 'Go JSON-RPC / API',
    status: 'Implemented',
    summary:
      'Core Go RPC interface exposing node status, block queries, transaction submission, and state reads for wallets, explorers, and external services.',
    details: [
      'Built and tested in Phase 0 core protocol foundation',
      'Modular endpoint adapter design for Explorer and USI Desktop',
      'Input-validated query handling for blocks, addresses, and transactions',
    ],
    repoRef: 'https://github.com/sphinxfndorg/protocol',
  },
  {
    id: 'contracts',
    layerOrder: 6,
    name: 'Smart Contract Runtime',
    shortTag: 'SVM OP Stack',
    status: 'Under Development',
    summary:
      'Deterministic execution layer combining the SVM OP stack built in Phase 0 with Phase 1 compiler, deployment tools, STARK/SNARK, MultiSig, and FHE extensions.',
    details: [
      'SVM OP stack state transition foundation completed in Phase 0',
      'Compiler, deployment workflow, MultiSig, and FHE modules in Phase 1',
      'Supports fungible tokens, NFTs, and verifiable identity-bound agreements',
    ],
    repoRef: 'https://github.com/sphinxfndorg/protocol',
  },
  {
    id: 'spif',
    layerOrder: 5,
    name: 'SPIF Identity',
    shortTag: 'USI / SPIF Registry',
    status: 'Under Development',
    summary:
      'Universal Sovereign Identity layer mapping public keys into human-verifiable SPIF addresses (SPIF prefix + 32-byte grouped hex hash) for asset signing and authentication.',
    details: [
      '4-character hex grouping reduces manual transcription errors',
      'Supports raw file signature binding (JPEG, PNG, PDF, DOCX, MOV, MP4)',
      'On-chain SPIF registry planned for Mainnet Genesis (Phase 5)',
    ],
    repoRef: 'https://github.com/sphinxfndorg/protocol',
  },
  {
    id: 'crypto',
    layerOrder: 4,
    name: 'Cryptographic Layer',
    shortTag: 'SPHINCS+ · Kyber768 · SpxHash',
    status: 'Implemented',
    summary:
      'Post-quantum cryptographic primitives implemented and tested across signing, key encapsulation, and collision-resistant hashing.',
    details: [
      'SPHINCS+ stateless hash-based signatures (128-bit post-quantum target)',
      'Kyber768 + X25519 hybrid KEM for classical + post-quantum key exchange',
      'SpxHash combining SHAKE256 and SHA-512/256 (128+128 bits under Grover’s)',
    ],
    repoRef: 'https://github.com/sphinxfndorg/protocol',
  },
  {
    id: 'state',
    layerOrder: 3,
    name: 'State Machine',
    shortTag: 'State Machine Replication',
    status: 'Implemented',
    summary:
      'Deterministic state machine replication ensuring identical ledger transitions, account balances, and identity commitments across validator nodes.',
    details: [
      'Core blockchain and state machine replication built in Phase 0',
      'Deterministic account and nSPX denomination accounting (1 SPX = 1e18 nSPX)',
      'Verifiable state commitment checks across PBFT rounds',
    ],
    repoRef: 'https://github.com/sphinxfndorg/protocol',
  },
  {
    id: 'consensus',
    layerOrder: 2,
    name: 'Consensus Engine',
    shortTag: 'PBFT + Class-Group VDF',
    status: 'Implemented',
    summary:
      'Byzantine Fault Tolerant consensus using Prepare and Commit phases with a 2/3 supermajority quorum, paired with non-RSA VDF randomness for leader election.',
    details: [
      'PBFT replication with O(n²) validator messaging and deterministic finality',
      'Non-RSA class-group Verifiable Delay Function for unpredictable leader selection',
      'Stake-weighted validator participation model',
    ],
    repoRef: 'https://github.com/sphinxfndorg/protocol',
  },
  {
    id: 'p2p',
    layerOrder: 1,
    name: 'Peer-to-Peer Networking',
    shortTag: 'Decentralized Transport',
    status: 'Implemented',
    summary:
      'Foundational Go P2P networking layer handling node discovery, block propagation, transaction gossip, and consensus message transport.',
    details: [
      'Built and tested in Phase 0 protocol foundation',
      'Decentralized peer messaging without single-point coordination',
      'Supports validator, full node, and developer network topologies',
    ],
    repoRef: 'https://github.com/sphinxfndorg/protocol',
  },
];

export const KEY_CAPABILITIES: KeyCapability[] = [
  {
    num: '01',
    title: 'Sign & Transfer SPX',
    summary:
      'Use post-quantum keys to cryptographically sign and verify peer-to-peer SPX transfers without intermediaries, anchored to your SPIF vault or wallet.',
    categories: ['individual', 'business'],
    individualUse:
      'Send SPX directly to any SPIF address with a signed transaction verified by consensus.',
    businessUse:
      'Automate payroll, vendor settlements, and auditable on-chain disbursements.',
    primitives: ['P2P Transfers', 'SPHINCS+ Signed', 'On-Chain Audit'],
  },
  {
    num: '02',
    title: 'Sign Any Digital Asset',
    summary:
      'Attach post-quantum signatures to raw files—JPEG, PNG, PDF, DOCX, MOV, MP4—binding authorship and origin directly to your SPIF address.',
    categories: ['individual', 'business'],
    individualUse:
      'Creators sign original media at creation time to establish verifiable authorship against AI synthesis.',
    businessUse:
      'Sign legal agreements, invoices, and compliance filings with tamper-evident post-quantum proofs.',
    primitives: ['JPEG · PNG · PDF · MP4', 'Authorship Proof', 'SPHINCS+ Signed'],
  },
  {
    num: '03',
    title: 'Encrypt & Protect Local Data',
    summary:
      'Encrypt local files, archives, and databases with post-quantum keys so payloads can reside on any cloud or offline medium under zero-trust assumptions.',
    categories: ['individual', 'business'],
    individualUse:
      'Encrypt medical records, financial archives, and personal media without trusting storage providers.',
    businessUse:
      'Protect proprietary source code, client records, and intellectual property for long-term confidentiality.',
    primitives: ['Zero-Trust Storage', 'Hybrid KEM', 'Self-Custodial'],
  },
  {
    num: '04',
    title: 'End-to-End Private Messaging',
    summary:
      'Exchange messages encrypted with the recipient’s public key via Kyber768 + X25519 Hybrid KEM so only the intended private key can decrypt.',
    categories: ['individual', 'business'],
    individualUse:
      'Communicate privately with journalists, counsel, or family without third-party plaintext exposure.',
    businessUse:
      'Conduct confidential executive, M&A, and partner communications with post-quantum forward secrecy.',
    primitives: ['Kyber768 + X25519', 'E2E Encrypted', 'SPHINCS+ Signed'],
  },
  {
    num: '05',
    title: 'Contracts & Tokenization',
    summary:
      'Deploy smart contracts on Sphinx Chain via the SVM OP stack to build fungible tokens, NFTs, and automated agreements secured by post-quantum signatures.',
    categories: ['business', 'developer'],
    businessUse:
      'Tokenize equity, commodities, or programmable treasury flows with verifiable settlement.',
    developerUse:
      'Build and deploy decentralized applications and asset registries on a post-quantum L1 runtime.',
    primitives: ['SVM OP Stack', 'Smart Contracts', 'Fungible & Non-Fungible'],
  },
  {
    num: '06',
    title: 'Decentralized Identity',
    summary:
      'Authenticate across applications using cryptographic signatures and zero-knowledge proofs without passwords or centralized identity brokers.',
    categories: ['individual', 'business', 'developer'],
    individualUse:
      'Access SPIF-compatible services using a single self-custodial credential.',
    businessUse:
      'Deploy passwordless employee and customer authentication with reduced credential-theft surface.',
    developerUse:
      'Integrate signature-based verification and ZK-proof login flows through the Sphinx SDK.',
    primitives: ['Passwordless Auth', 'STARK/SNARK Roadmap', 'Sovereign Access'],
  },
];

export const SPIF_FLOW_STEPS = [
  {
    step: '01',
    title: 'Digital Asset',
    subtitle: 'Raw File, Message, or Transaction',
    detail:
      'Any byte payload—JPEG, PDF, video, contract, or SPX transfer—is prepared locally on the user’s device without uploading plaintext.',
  },
  {
    step: '02',
    title: 'Cryptographic Identity',
    subtitle: 'SPIF Keypair & PubKey Hash',
    detail:
      'The user’s SPHINCS+ public key is hashed via SpxHash into a 32-byte digest formatted with the SPIF prefix and 4-character hex groups.',
  },
  {
    step: '03',
    title: 'Signature or Proof',
    subtitle: 'SPHINCS+ / Zero-Knowledge Commitment',
    detail:
      'The private key generates a stateless hash-based signature binding the exact payload digest to the creator’s SPIF identity.',
  },
  {
    step: '04',
    title: 'Verification',
    subtitle: 'Independent Local or On-Chain Check',
    detail:
      'Anyone can verify the signature against the SPIF address and asset digest mathematically—confirming authorship and detecting any byte alteration.',
  },
];
