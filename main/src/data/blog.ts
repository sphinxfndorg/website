export type BlogCategory =
  | 'Protocol Updates'
  | 'Engineering'
  | 'Research'
  | 'Cryptography'
  | 'Ecosystem'
  | 'Foundation Announcements';

export interface BlogArticle {
  slug: string;
  title: string;
  category: BlogCategory;
  publishedLabel: string;
  readingTime: string;
  author: string;
  summary: string;
  sections: Array<{
    heading: string;
    paragraphs: string[];
    codeBlock?: string;
  }>;
}

/**
 * Technical briefings and documented protocol notes.
 * Does not invent historical press releases, dates, or third-party partnerships.
 */
export const BLOG_ARTICLES: BlogArticle[] = [
  {
    slug: 'post-quantum-signature-architecture-sphincs-and-spxhash',
    title: 'Why Sphinx Protocol Chose SPHINCS+ and Hybrid SpxHash',
    category: 'Cryptography',
    publishedLabel: 'Technical Briefing',
    readingTime: '10 min read',
    author: 'Sphinx Protocol Engineering',
    summary:
      'A full engineering rationale for selecting stateless hash-based SPHINCS+ signatures and hybrid SpxHash digests over ECDSA, stateful hash trees, and single-assumption lattice schemes.',
    sections: [
      {
        heading: 'The Threat Horizon Facing Classical Ledgers',
        paragraphs: [
          'Most production blockchains still depend on elliptic-curve digital signatures such as ECDSA (secp256k1) or EdDSA (Ed25519). While compact and fast on current processors, both rely on the discrete logarithm problem over elliptic curves. Shor’s algorithm proves that a sufficiently large fault-tolerant quantum computer can recover private keys directly from exposed public keys, retroactively breaking signature authority over long-lived identities and dormant treasuries.',
          'Even before fault-tolerant quantum machines arrive, infrastructure built for multi-decade digital sovereignty cannot defer cryptographic migration. Any identifier intended to bind authorship, contracts, and reserves for twenty or thirty years must assume that today’s classical hardness assumptions will be challenged during the lifetime of the records it protects.',
        ],
      },
      {
        heading: 'Evaluating the Post-Quantum Signature Landscape',
        paragraphs: [
          'Selecting a signature scheme for a layer-one protocol is not a matter of picking the smallest benchmark number. It requires weighing mathematical assumption maturity, operational safety against state-reuse mistakes, signing latency, and bandwidth cost across a globally distributed validator set.',
          'The core engineering team compared four major families before standardizing the protocol layer on SPHINCS+:',
        ],
        codeBlock: `Scheme Family        | Core Assumption             | State Requirement | Key / Sig Profile
---------------------+-----------------------------+-------------------+---------------------------
ECDSA / EdDSA        | Elliptic Curve Discrete Log | Stateless         | Tiny (~64 B), quantum-broken
XMSS / LMS           | Cryptographic Hash Only     | Stateful (index!) | Compact, fatal key-reuse risk
ML-DSA / Falcon      | Structured Lattice Hardness | Stateless         | Moderate (~2–5 KB), newer math
SPHINCS+ (SLH-DSA)   | Cryptographic Hash Only     | Stateless         | Larger (~8–50 KB), minimal risk`,
      },
      {
        heading: 'Why Stateless Beats Stateful Hash Signatures',
        paragraphs: [
          'Stateful hash-based schemes such as XMSS and LMS achieve compact signatures by signing each message with a strictly incremented one-time leaf index. That model works well inside controlled hardware security modules, but it is unforgiving for everyday users and decentralized nodes. Restoring an old wallet backup, cloning a virtual machine, or syncing keys across two laptops can accidentally reuse a leaf index—immediately exposing enough secret material to forge arbitrary signatures.',
          'SPHINCS+ eliminates that entire class of catastrophic failure. Every signature draws fresh randomness into a hypertree of Few-Time Signature (FORS) and Winternitz One-Time Signature (WOTS+) instances without needing to persist or synchronize a mutable counter on disk. Users can safely restore a cold backup, sign offline inside an air-gapped vault, or recover on replacement hardware without risking mathematical self-compromise.',
        ],
      },
      {
        heading: 'Why Hash-Based Assumptions Anchor Long-Term Trust',
        paragraphs: [
          'Lattice-based schemes such as ML-DSA (Dilithium) and Falcon are strong, standardized post-quantum options with smaller signatures, and they play an important role in hybrid key encapsulation across the broader ecosystem. However, their security reduces to structured lattice problems that have undergone far fewer decades of cryptanalytic scrutiny than symmetric cryptographic hash functions.',
          'By contrast, SPHINCS+ rests strictly on conservative assumptions about hash functions: preimage resistance, second-preimage resistance, and collision resistance. If hash functions were ever broken at that level, nearly all modern security infrastructure—including Merkle trees, block headers, TLS integrity, and software checksums—would already require emergency replacement. Choosing SPHINCS+ therefore aligns Sphinx Chain’s signature layer with the most thoroughly battle-tested assumption available.',
        ],
      },
      {
        heading: 'Hybrid SpxHash: Hedging Against Single-Primitive Risk',
        paragraphs: [
          'To strengthen hashing margins further against both classical cryptanalysis and Grover’s quadratic quantum search speedup, Sphinx defines SpxHash—a hybrid construction that combines SHAKE256 (a sponge-based extensible-output function from the Keccak/SHA-3 family) with SHA-512/256 (a Merkle–Damgård construction from the SHA-2 family).',
          'Because SHAKE256 and SHA-512/256 rely on distinct internal permutations and design lineages, a structural break in one family alone does not collapse the digest. The resulting 32-byte digest feeds cleanly into the human-verifiable SPIF sovereign identity address format.',
        ],
        codeBlock: `// Conceptual digest flow in Sphinx Cryptographic Layer
SPHINCS+ Public Key
  -> SHAKE256 digest branch
  -> SHA-512/256 digest branch
  -> SpxHash(SHAKE256 || SHA-512/256) -> 32-byte Digest -> SPIF Address`,
      },
      {
        heading: 'Designing Around Larger Signature Footprints',
        paragraphs: [
          'No cryptographic choice is free. SPHINCS+ trades signature size and signing CPU cycles for stateless operation and conservative hash-only security. Retrofitting 8 KB to 50 KB signatures onto a legacy blockchain engineered for 64-byte ECDSA signatures creates severe propagation bottlenecks, bloated gossip messages, and unpredictable block finality.',
          'Sphinx Chain accounts for SPHINCS+ footprints directly inside its Go networking and consensus layers. Message framing, P2P propagation buffers, transaction pool validation, and PBFT block sizing are architected from Phase 0 with post-quantum payloads in mind. In parallel, key-exchange sessions in the messaging layer adopt hybrid Kyber768 + X25519 so confidentiality remains lightweight while signature authenticity remains conservatively hash-based.',
        ],
      },
      {
        heading: 'Scope Distinction: Chain Protocol vs. Web Portal Authentication',
        paragraphs: [
          'Clear engineering communication also means stating where SPHINCS+ is used today and where it is not. SPHINCS+ and SpxHash belong to the Sphinx Chain protocol, identity, and upcoming Desktop Wallet / Vault cryptography written in Go. The web-based investor and admin portals use standard web security controls—Google Sign-In, a high-entropy passphrase protected by HMAC-SHA-256 with a server-side pepper, time-based one-time passwords (TOTP), and high-entropy recovery codes—rather than claiming browser-side SPHINCS+ login verification.',
          'Keeping those layers explicit ensures security reviewers can audit each component against the exact cryptographic mechanisms protecting it, rather than blurring protocol-level roadmap milestones with active web authentication controls.',
        ],
      },
    ],
  },
  {
    slug: 'spx-ico-plan-genesis-supply-and-vesting-architecture',
    title: 'SPX ICO Plan: Genesis Supply, Batch Structure & Vesting Controls',
    category: 'Foundation Announcements',
    publishedLabel: 'Planning Briefing',
    readingTime: '9 min read',
    author: 'Sphinx Foundation & Core Dev',
    summary:
      'A transparent overview of the planned SPX coin supply, the three-batch pre-mainnet funding design, vesting schedules, safety gates, and why payments remain paused until owner sign-off.',
    sections: [
      {
        heading: 'Current Status: Planning Only, No Live Sale',
        paragraphs: [
          'Sphinx Protocol maintains strict operational honesty around token distribution. No public token sale is live today, checkout payments are disabled in both staging and production environments, and no batch can open until every required configuration gate—including finalized seller-pool mappings, reconciled genesis figures, real watch-only wallet verification, and funded testnet deposit proofs—is completed and signed off.',
          'This briefing documents the draft architecture behind the planned SPX distribution so researchers, community members, and prospective participants can inspect the economic design before any sale window opens.',
        ],
      },
      {
        heading: 'Supply Architecture: Fixed Cap and Long-Horizon Emission',
        paragraphs: [
          'SPX is the native utility coin of Sphinx Chain, with a hard maximum supply of To be announced and base unit precision of To be announced = 10^18 nSPX (nano SPX), displayed across nSPX, gSPX, and SPX denominations. At Mainnet Genesis, To be announced (To be announced of max supply) is initialized across documented protocol, foundation, contributor, and community reserves.',
          'The remaining To be announced (To be announced of max supply) is reserved for post-genesis emission over 10+ years, distributed progressively to validators and ecosystem participants with a halving-like reduction schedule every two years. No arbitrary post-genesis minting authority is planned outside the deterministic emission curve.',
        ],
        codeBlock: `SPX Maximum Supply:          To be announced (To be announced)
  Genesis Supply:            To be announced ( To be announced)
  Post-Genesis Mining Pool:  To be announced ( To be announced, 10+ yr schedule)
Base Precision:              To be announced = 1,000,000,000,000,000,000 nSPX`,
      },
      {
        heading: 'Genesis Allocation Pools and Reconciliation Gate',
        paragraphs: [
          'The documented Genesis allocation table outlines core reserves dedicated to long-term stewardship: SPHINX Foundation (To be announced), Development Fund (To be announced), Public ICO Pool (To be announced), Co-Founders (To be announced), Contributors (To be announced), Community Airdrops (To be announced), Campaigns (To be announced), and Lead Founder (To be announced).',
          'Before any sale batch can be activated, exact seller-pool sources for the three funding batches remain intentionally blank in the portal backend. That safeguard ensures no automated allocation can accidentally draw from an unconfirmed pool or ship before documented genesis totals and batch caps are formally reconciled in writing by the Foundation.',
        ],
      },
      {
        heading: 'Planned Three-Batch Pre-Mainnet Structure',
        paragraphs: [
          'Rather than concentrating distribution into a single event, the draft roadmap separates pre-mainnet participation into three phased batches aligned with protocol engineering progress, security audits, and network readiness. All figures below reflect draft planning parameters locked only when an individual batch is formally opened.',
        ],
        codeBlock: `Batch                 | Draft Allocation | Draft Price | Vesting Schedule
----------------------+------------------+-------------+-----------------------------------
Batch 1: Angel Round  | To be announced  | To be announced  | 6-mo cliff + 18-mo linear vesting
Batch 2: Private Sale | To be announced  | To be announced  | 3-mo cliff + 12-mo linear vesting
Batch 3: Public ICO   | To be announced  | To be announced  | Unlocked at post-mainnet TGE`,
      },
      {
        heading: 'Why Vesting Cliffs Protect Network Alignment',
        paragraphs: [
          'Long-horizon infrastructure requires participants whose incentives align with Mainnet stability rather than day-one speculation. Founder and core allocations follow a 4-year vesting schedule with a 12-month cliff. Early capital rounds—Angel and Private—carry multi-month cliffs followed by gradual linear release so unlocking supply scales alongside validator adoption, developer tooling, and SPIF registry usage.',
          'All pre-mainnet participation represents a contractual allocation claim recorded inside the portal ledger. Native SPX coins themselves are generated and delivered on-chain exclusively after Mainnet Genesis launches in Phase 5, with Batch 3 Public ICO allocations becoming liquid at the post-mainnet Token Generation Event (TGE).',
        ],
      },
      {
        heading: 'Non-Custodial Checkout & Security Safeguards',
        paragraphs: [
          'When a batch eventually opens, the portal architecture is engineered to use per-order watch-only address derivation rather than hot wallet private keys on web servers. Each order atomically reserves a unique derivation index, locks a time-bounded quote, enforces one-credit-per-transaction-output replay protection, tracks blockchain confirmations, and triggers a reorg hold if chain state changes unexpectedly.',
          'Assets and networks without a configured, owner-verified treasury address display as unavailable and reject quotes and orders outright. In addition, an independent D1-persisted payment kill switch lets operators halt quotes, verification, and order reviews instantaneously without waiting for a code deployment.',
        ],
      },
      {
        heading: 'Core Utility and Clear Legal Boundaries',
        paragraphs: [
          'Within Sphinx Chain, SPX serves strictly as a network utility asset: securing PBFT + VDF consensus through validator staking, settling post-quantum signed transactions and SVM OP stack execution fees, anchoring SPIF digital identity fingerprints and authorship proofs on-chain, and participating in open-source protocol governance.',
          'Holding SPX does not confer equity, corporate ownership, dividends, or profit-sharing rights in the Sphinx Foundation or any protocol contributor entity. Prospective participants should rely exclusively on official publications at sphinxfnd.org and review all published disclosures and risk notices before taking part in any future announced batch.',
        ],
      },
    ],
  },
  {
    slug: 'spif-universal-sovereign-identity-address-specification',
    title: 'Understanding SPIF: Universal Sovereign Identity Format',
    category: 'Research',
    publishedLabel: 'Specification Note',
    readingTime: '7 min read',
    author: 'Sphinx Identity Research',
    summary:
      'A closer look at how the SPIF address format encodes 32-byte SpxHash public key digests into 4-character hex groups to bind coins, authorship, documents, and cryptographic authentication.',
    sections: [
      {
        heading: 'Anatomy of a SPIF Identifier',
        paragraphs: [
          'Every sovereign identity on Sphinx Protocol begins with the explicit ASCII prefix SPIF followed by sixteen space-separated groups of four hexadecimal characters—representing a 32-byte (256-bit) digest derived from the owner’s SPHINCS+ public key via SpxHash.',
          'Traditional hexadecimal strings of 64 contiguous characters are notoriously error-prone when read aloud, compared on hardware screens, or pasted across messaging tools. Grouping the digest into 4-character blocks dramatically improves visual scan speed and reduces single-character transposition mistakes across desktop wallets, cold vaults, and block explorers.',
        ],
        codeBlock: `SPIF 3234 1823 9EFE 3B5C 04FC 34CD 4F8F 3A61 B84D C3E9 6B92 4A22 7E77 642F 26AC AE8A
 ^    ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
 |    32 bytes (64 hex chars), grouped in 16 x 4-char blocks for human verification
 +--  Explicit Universal Sovereign Identity Prefix`,
      },
      {
        heading: 'Binding Public Keys Through SpxHash',
        paragraphs: [
          'Because raw SPHINCS+ public keys are larger and designed for cryptographic verification rather than human display, SPIF compresses the public key deterministically using SpxHash (combining SHAKE256 and SHA-512/256). The explicit prefix provides immediate domain separation, ensuring a SPIF identity cannot be visually confused with a classical EVM address, transaction hash, or arbitrary file digest.',
          'In verification workflows, software validates the SPIF format, recovers or fetches the corresponding public key commitment, verifies the signature payload over the canonical message digest, and surfaces an unambiguous verified or invalid status to the user.',
        ],
      },
      {
        heading: 'From Coin Balances to Sovereign Authorship',
        paragraphs: [
          'Most blockchains treat addresses purely as ledgers for fungible token balances. Sphinx generalizes that primitive so the exact same cryptographic identity can anchor raw digital artifacts—photographs, video recordings, research PDFs, legal agreements, software release manifests, and encrypted messages.',
          'In an era of convincing synthetic media and impersonation attacks, cryptographic provenance shifts trust from platform branding to verifiable authorship. Rather than asking whether a screenshot looks authentic, a verifier checks whether the file’s hash carries a valid post-quantum signature linked to the creator’s SPIF identity.',
        ],
      },
      {
        heading: 'Privacy, Rotation, and Operational Hygiene',
        paragraphs: [
          'A single sovereign identity should not force users to expose every personal or financial relationship under one identifier. Because generating a new SPHINCS+ keypair is entirely local and permissionless, users and organizations can maintain separate SPIF identities for public authorship, validator operations, treasury custody, and private encrypted messaging.',
          'Desktop tooling in Phase 1 (SPIF Wallet, Sphinx Vault, and USI Desktop) is designed to help operators label identities, verify prefixes before signing, and archive recovery credentials offline without leaking raw key material to third-party servers.',
        ],
      },
    ],
  },
  {
    slug: 'pbft-finality-and-non-rsa-vdf-leader-randomness',
    title: 'Consensus Design: PBFT Finality with Non-RSA Class-Group VDF',
    category: 'Engineering',
    publishedLabel: 'Architecture Note',
    readingTime: '8 min read',
    author: 'Sphinx Core Dev',
    summary:
      'How Sphinx Chain combines deterministic Practical Byzantine Fault Tolerant consensus in Go with non-RSA class-group Verifiable Delay Functions to eliminate forks and trusted setup ceremonies.',
    sections: [
      {
        heading: 'Deterministic Finality Under Byzantine Faults',
        paragraphs: [
          'Probabilistic Proof-of-Work chains rely on accumulating block depth until reorganization becomes economically implausible. For identity registries, legal provenance anchoring, and enterprise settlement, waiting for heuristic finality introduces unnecessary operational ambiguity.',
          'Sphinx implements a Practical Byzantine Fault Tolerant (PBFT) state machine replication engine written in Go. For a network tolerating up to f malicious or offline validators, consensus operates across at least 3f + 1 validator nodes. Once a proposed block collects a 2/3 supermajority quorum across both Prepare and Commit phases, the block achieves deterministic finality—no competing branch can validly replace it without violating the quorum intersection property.',
        ],
        codeBlock: `Proposer Selected (Class-Group VDF + Stake Weight)
  -> Pre-Prepare (broadcast candidate block + VDF proof)
  -> Prepare     (validators verify SPHINCS+ sigs & quorum >= 2f+1)
  -> Commit      (finality quorum >= 2f+1 locks canonical state)
  -> Block Committed (deterministic, fork-free finality)`,
      },
      {
        heading: 'The Leader Predictability Problem',
        paragraphs: [
          'PBFT consensus guarantees safety even against an adversarial leader, yet predictable leader schedules open the door to targeted denial-of-service attacks, transaction censorship, and stake-grinding manipulation. If an attacker knows ten minutes ahead which validator will propose the next critical block, they can concentrate network flooding on that single endpoint.',
          'To harden liveness, leader selection requires a source of public randomness that is both unbiasable by participants and rapidly verifiable by every honest node.',
        ],
      },
      {
        heading: 'Why Non-RSA Class-Group VDFs Avoid Trusted Setups',
        paragraphs: [
          'Verifiable Delay Functions (VDFs) force sequential computation that cannot be parallelized across thousands of GPUs, while producing a compact proof that any peer can check almost instantaneously. Early VDF constructions built over RSA groups rely on a composite modulus N = p * q. Generating that modulus safely demands either a multi-party trusted setup ceremony (where any surviving knowledge of p and q breaks the delay guarantee) or reliance on classical factoring assumptions.',
          'Sphinx avoids both liabilities by adopting a non-RSA class-group VDF over imaginary quadratic fields. Class groups require no secret factors and no trusted setup ceremony: public parameters can be generated transparently from any verifiable seed string. Paired with stake-weighted validator selection, the VDF delays output just long enough to prevent last-second grinding while ensuring honest nodes verify leader proofs efficiently.',
        ],
      },
      {
        heading: 'P2P Sizing and Liveness Recovery',
        paragraphs: [
          'Because Sphinx blocks carry larger SPHINCS+ signatures than classical ledgers, view-change timeouts and Prepare/Commit framing budgets are calibrated explicitly around measured payload propagation times. If a leader stalls, disconnects, or proposes an invalid block, honest validators trigger a coordinated view change to rotate leadership cleanly without halting chain safety.',
          'Current consensus code resides in the open-source Go core foundation completed in Phase 0, with public incentivized validator testing and independent adversarial audits scheduled during Phases 2 and 4.',
        ],
      },
    ],
  },
  {
    slug: 'hybrid-kyber768-x25519-key-encapsulation-for-messaging',
    title: 'Hybrid Key Encapsulation: Kyber768 + X25519 in Sphinx',
    category: 'Protocol Updates',
    publishedLabel: 'Architecture Note',
    readingTime: '7 min read',
    author: 'Sphinx Security Team',
    summary:
      'Why Sphinx pairs NIST-selected Kyber768 lattice KEM with classical X25519 Diffie–Hellman to protect encrypted sessions against harvest-now-decrypt-later adversaries.',
    sections: [
      {
        heading: 'The Harvest-Now, Decrypt-Later Reality',
        paragraphs: [
          'Unlike digital signatures—which only need to be unforgeable at the moment a message or block is validated—confidentiality endures long after packets cross the wire. Passive adversaries can record encrypted peer-to-peer traffic, private messages, and vault synchronization payloads today and store them indefinitely until cryptanalytic or quantum advances make decryption feasible.',
          'That asymmetry explains why post-quantum key encapsulation cannot wait until large quantum computers are publicly demonstrated. Protecting sensitive communications requires upgrading key establishment ahead of the threat window.',
        ],
      },
      {
        heading: 'Defense in Depth Through Hybrid Construction',
        paragraphs: [
          'Transitioning global infrastructure to newer mathematical families carries two mirrored risks: waiting too long exposes classical Diffie–Hellman to quantum attacks, while discarding classical algorithms prematurely exposes traffic if an unforeseen weakness emerges in a newer lattice implementation.',
          'Sphinx resolves that tradeoff by combining X25519 (battle-tested elliptic-curve Diffie–Hellman) with Kyber768 (NIST-selected lattice-based KEM) inside a hybrid combiner. Both shared secrets—along with session context transcript hashes—enter the final key derivation function. An attacker must break both X25519 and Kyber768 simultaneously to recover the session key.',
        ],
        codeBlock: `// Hybrid KEM key derivation pipeline
ss_classical = X25519(ephemeral_priv, peer_x25519_pub)
ss_pq        = Kyber768.Decaps(peer_kyber_ciphertext, kyber_priv)
session_key  = HKDF-SHA256(
  ikm  = ss_classical || ss_pq,
  info = "SPHINX-HYBRID-KEM-V1" || transcript_hash
)`,
      },
      {
        heading: 'Balancing Speed, Bandwidth, and Cryptographic Diversity',
        paragraphs: [
          'Notice how pairing hybrid Kyber768 + X25519 encryption with SPHINCS+ hash-based signatures achieves genuine mathematical diversity across the protocol stack. Confidentiality relies on lattices plus elliptic curves, while long-term authenticity relies purely on conservative hash functions. No single mathematical breakthrough compromises every security property at once.',
          'Furthermore, Kyber768 ciphertexts and public keys add only ~2.3 KB of handshake overhead per ephemeral session—negligible over modern TCP connections—making hybrid post-quantum confidentiality practical for validator messaging, wallet RPC tunnels, and encrypted sovereign communications.',
        ],
      },
      {
        heading: 'Implementation Hygiene',
        paragraphs: [
          'Strong primitives can still fail through poor session management. Ephemeral keypairs are rotated strictly per session for forward secrecy, shared secret buffers are domain-separated via explicit context strings, and constant-time comparison primitives guard decapsulation paths against timing side channels. Regular dependency audits and planned Phase 4 third-party reviews continue to verify both reference libraries and integration boundaries.',
        ],
      },
    ],
  },
  {
    slug: 'wallet-and-vault-desktop-security-architecture',
    title: 'Desktop Custody Blueprint: SPIF Wallet, Sphinx Vault & USI Desktop',
    category: 'Ecosystem',
    publishedLabel: 'Release Readiness Note',
    readingTime: '6 min read',
    author: 'Sphinx Desktop Engineering',
    summary:
      'How Sphinx separates daily transaction workflows (SPIF Wallet), offline cold-storage recovery (Sphinx Vault), and identity tooling (USI Desktop) across Windows, macOS, and Linux.',
    sections: [
      {
        heading: 'Separating Daily Signing From Long-Term Storage',
        paragraphs: [
          'Not every cryptographic operation carries the same risk profile. Checking balances, validating SPIF authorship proofs, and broadcasting devnet transactions require responsive network connectivity. Holding genesis reserves, validator withdrawal keys, and long-term identity roots demands strict isolation from browsers, email clients, and daily internet traffic.',
          'Rather than bundling every responsibility into one bloated application, the Sphinx desktop ecosystem divides custody cleanly across three dedicated clients targeting Windows (x64), macOS (Apple Silicon and Intel), and Linux (AppImage / tar.gz).',
        ],
        codeBlock: `Client        | Operating Mode       | Primary Role
--------------+----------------------+--------------------------------------------
USI Desktop   | Connected / Local    | SPIF identity generation & protocol RPC
SPIF Wallet   | Hot / Interactive    | SPHINCS+ tx signing & nSPX/SPX management
Sphinx Vault  | Offline / Air-Gapped | Cold key generation, backup & vault archive`,
      },
      {
        heading: 'USI Desktop: Foundation for Sovereign Identity',
        paragraphs: [
          'USI Desktop anchors the Phase 0 foundation developed alongside the Go core protocol. It focuses on local SPIF key generation, SpxHash address formatting, and RPC connectivity so developers and early testers can inspect how Sphinx Chain structures identity commitments before full consumer wallets launch.',
        ],
      },
      {
        heading: 'SPIF Wallet and Sphinx Vault: Built for Post-Quantum Workflows',
        paragraphs: [
          'SPIF Wallet (currently in Phase 1 development) brings day-to-day nSPX/SPX balance management, transaction fee estimation, human-readable 4-character hex address checks, and SPHINCS+ transaction signing into a focused desktop interface. Planned Phase 1 expansion adds MultiSig coordination so organizations never depend on a single device.',
          'Sphinx Vault complements the wallet as a dedicated cold-storage and recovery tool designed for air-gapped machines. Vault operators generate root keys offline, export encrypted backup archives, and verify signed payloads via QR or removable media without exposing private keys to networked operating systems.',
        ],
      },
      {
        heading: 'Signed Releases & Honest Pre-Release Availability',
        paragraphs: [
          'Binary distribution carries real supply-chain risk. Until reproducible build pipelines, OS code-signing certificates, independent security reviews, and SHA-256 checksum manifests are finalized, Sphinx does not publish unverified installer links or placeholder download files on the website.',
          'The new Wallet & Vault Releases hub tracks exact version targets across Windows, macOS, and Linux. Once audited builds ship, each card will automatically surface direct HTTPS downloads, file sizes, release dates, and copyable SHA-256 digests so every user can verify installer integrity before launching.',
        ],
      },
    ],
  },
];
