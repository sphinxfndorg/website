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
    title: 'Post-Quantum Signature Architecture: SPHINCS+ & SpxHash',
    category: 'Cryptography',
    publishedLabel: 'Technical Briefing',
    readingTime: '5 min read',
    author: 'Sphinx Protocol Engineering',
    summary:
      'Why Sphinx Chain selects stateless hash-based SPHINCS+ signatures and hybrid SpxHash digests rather than relying solely on RSA, ECDSA, or single-assumption schemes.',
    sections: [
      {
        heading: 'Moving Beyond Elliptic Curve Assumptions',
        paragraphs: [
          'Traditional blockchains rely heavily on elliptic-curve digital signatures (ECDSA or EdDSA). While efficient on classical hardware, Shor’s algorithm demonstrates that sufficiently large fault-tolerant quantum computers could recover private keys from exposed public keys.',
          'Sphinx Protocol adopts SPHINCS+, a stateless hash-based signature scheme whose security reduces to the collision and preimage resistance of underlying cryptographic hash functions rather than algebraic hardness assumptions.',
        ],
      },
      {
        heading: 'Hybrid SpxHash Construction',
        paragraphs: [
          'To harden hashing against Grover’s quadratic search speedup and single-primitive weaknesses, Sphinx implements SpxHash—combining SHAKE256 and SHA-512/256 for 128+128 bits of combined security margin.',
        ],
        codeBlock: `// Conceptual digest flow in Sphinx Cryptographic Layer
PubKey -> SpxHash(SHAKE256 || SHA-512/256) -> 32-byte Digest -> SPIF Address`,
      },
      {
        heading: 'Engineering Tradeoffs & Verification',
        paragraphs: [
          'Stateless hash-based signatures carry larger signature footprints than classical ECDSA signatures. Sphinx accounts for this directly in its Go P2P propagation and PBFT state machine replication layers rather than retrofitting signatures onto an unsuited legacy format.',
        ],
      },
    ],
  },
  {
    slug: 'spif-universal-sovereign-identity-address-specification',
    title: 'Understanding SPIF: Universal Sovereign Identity Format',
    category: 'Research',
    publishedLabel: 'Specification Note',
    readingTime: '4 min read',
    author: 'Sphinx Identity Research',
    summary:
      'How the SPIF address format encodes 32-byte public key hashes with 4-character hex grouping to bind digital assets, authorship, and authentication.',
    sections: [
      {
        heading: 'Anatomy of a SPIF Identifier',
        paragraphs: [
          'Every identity on Sphinx Protocol begins with the explicit SPIF prefix followed by 32 bytes (64 hex characters) derived from the public key hash, segmented into 4-character hex groups.',
          'Grouping hex characters into 4-character blocks reduces human transcription errors and enables rapid visual verification across desktop clients, wallets, and explorers.',
        ],
        codeBlock: `SPIF 3234 1823 9EFE 3B5C 04FC 34CD 4F8F 3A61 B84D C3E9 6B92 4A22 7E77 642F 26AC AE8A`,
      },
      {
        heading: 'From Financial Addresses to Sovereign Authorship',
        paragraphs: [
          'Rather than limiting cryptographic identity to coin balances, SPIF links raw data—photographs, video files, PDFs, legal agreements, and encrypted payloads—to a verifiable public key identity.',
        ],
      },
    ],
  },
  {
    slug: 'pbft-finality-and-non-rsa-vdf-leader-randomness',
    title: 'Consensus Design: PBFT Finality with Non-RSA Class-Group VDF',
    category: 'Engineering',
    publishedLabel: 'Architecture Note',
    readingTime: '6 min read',
    author: 'Sphinx Core Dev',
    summary:
      'Examining how Sphinx Protocol pairs Byzantine Fault Tolerant consensus with non-RSA Verifiable Delay Functions for unpredictable validator leader election.',
    sections: [
      {
        heading: 'Deterministic BFT Replication',
        paragraphs: [
          'Sphinx implements a Practical Byzantine Fault Tolerant (PBFT) consensus engine in Go. Validators execute Prepare and Commit phases requiring a 2/3 supermajority quorum before committing blocks to the replicated state machine.',
        ],
      },
      {
        heading: 'Why Non-RSA Class-Group VDFs',
        paragraphs: [
          'Leader election requires randomness that validators cannot bias or predict ahead of time. RSA-based VDFs rely on an RSA modulus whose generation requires a trusted setup or classical factorization assumptions. Sphinx utilizes a non-RSA class-group VDF paired with stake-weighted selection to avoid trusted setup ceremonies.',
        ],
      },
    ],
  },
  {
    slug: 'hybrid-kyber768-x25519-key-encapsulation-for-messaging',
    title: 'Hybrid Key Encapsulation: Kyber768 + X25519 in Sphinx',
    category: 'Protocol Updates',
    publishedLabel: 'Architecture Note',
    readingTime: '4 min read',
    author: 'Sphinx Security Team',
    summary:
      'Combining NIST-selected Kyber768 lattice KEM with X25519 elliptic-curve Diffie-Hellman so encrypted communications remain secure if either primitive weakens.',
    sections: [
      {
        heading: 'Defense in Depth During Cryptographic Transition',
        paragraphs: [
          'Transitioning global infrastructure to post-quantum primitives requires hedging against both quantum breakthroughs and unforeseen cryptanalytic advances in newer mathematical structures.',
          'Sphinx Protocol pairs X25519 with Kyber768 in a hybrid key encapsulation mechanism (KEM). Both shared secrets contribute to key derivation, ensuring confidentiality as long as at least one scheme remains unbroken.',
        ],
      },
    ],
  },
];
