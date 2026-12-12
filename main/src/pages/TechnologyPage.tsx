import { ExternalLink } from 'lucide-react';
import { SPHINX_LINKS } from '../config/brand';
import { PageMeta } from '../components/PageMeta';
import { ArchitectureDiagram } from '../components/ArchitectureDiagram';

const CRYPTO_PRIMITIVES = [
  {
    name: 'PBFT Consensus Engine',
    tag: 'BFT · 2/3 Supermajority Quorum',
    description:
      'Byzantine Fault Tolerant state machine replication executing Prepare and Commit phases with deterministic finality and O(n²) validator messaging.',
    status: 'Implemented (Phase 0)',
  },
  {
    name: 'VDF-Randomness',
    tag: 'Non-RSA Class-Group VDF',
    description:
      'Verifiable Delay Function without RSA trusted setup ceremonies, supplying unpredictable stake-weighted randomness for validator leader election.',
    status: 'Implemented (Phase 0)',
  },
  {
    name: 'SPHINCS+ Signatures',
    tag: 'Stateless Hash-Based · 128-bit PQ',
    description:
      'Stateless hash-based digital signatures whose security relies solely on collision and preimage resistance rather than lattice or elliptic-curve hardness.',
    status: 'Implemented (Phase 0)',
  },
  {
    name: 'Kyber768 + X25519 KEM',
    tag: 'Hybrid Key Encapsulation',
    description:
      'Combines NIST-selected Kyber768 with classical X25519 key exchange for dual-layer confidentiality across peer and end-to-end encrypted channels.',
    status: 'Implemented (Phase 0)',
  },
  {
    name: 'SpxHash Function',
    tag: 'SHAKE256 + SHA-512/256',
    description:
      'Hybrid cryptographic hash construction yielding 128+128 bits of combined security margin under Grover’s algorithm.',
    status: 'Implemented (Phase 0)',
  },
  {
    name: 'SVM OP Stack & ZK Extensions',
    tag: 'Execution & Privacy Roadmap',
    description:
      'Core SVM OP stack execution implemented in Phase 0, with smart contract compiler, STARK/SNARK proofs, MultiSig, and FHE modules in Phase 1.',
    status: 'Core Implemented · Tooling In Development',
  },
];

export function TechnologyPage() {
  return (
    <>
      <PageMeta
        title="Technology & Architecture | Sphinx Protocol"
        description="Inspect the Sphinx Protocol Go architecture: PBFT consensus, non-RSA class-group VDF, SPHINCS+, Kyber768 + X25519 hybrid KEM, and SpxHash."
      />

      <section className="py-16 lg:py-20 border-b border-[var(--border-subtle)] bg-protocol-grid">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-5">
          <p className="font-mono text-xs uppercase tracking-widest text-[var(--accent-cyan)]">
            Technical Architecture
          </p>
          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-[var(--text-primary)] max-w-3xl">
            Post-Quantum Cryptography &amp; Consensus Stack
          </h1>
          <p className="text-base sm:text-lg text-[var(--text-secondary)] max-w-3xl leading-relaxed">
            Sphinx Protocol is engineered in Go with modular networking, deterministic PBFT
            replication, non-RSA VDF leader election, and hash-based post-quantum primitives.
          </p>
          <div className="pt-2">
            <a
              href={SPHINX_LINKS.githubRepo}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-md bg-[var(--accent-cyan)] text-slate-950 hover:opacity-90"
            >
              <span>Inspect Go Repository</span>
              <ExternalLink className="w-4 h-4" aria-hidden="true" />
            </a>
          </div>
        </div>
      </section>

      <section className="py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-16">
          <div>
            <h2 className="text-2xl font-semibold text-[var(--text-primary)] mb-3">
              Interactive 8-Layer Protocol Stack
            </h2>
            <p className="text-sm text-[var(--text-secondary)] mb-8 max-w-2xl">
              Select or hover over any layer below to inspect its documented responsibilities and
              current engineering status.
            </p>
            <ArchitectureDiagram />
          </div>

          <div className="space-y-6">
            <h2 className="text-2xl font-semibold text-[var(--text-primary)]">
              Cryptographic &amp; Consensus Primitives
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {CRYPTO_PRIMITIVES.map((item) => (
                <div
                  key={item.name}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 flex flex-col justify-between gap-4"
                >
                  <div>
                    <p className="font-mono text-xs text-[var(--accent-cyan)] mb-2">{item.tag}</p>
                    <h3 className="text-lg font-semibold text-[var(--text-primary)] mb-2">
                      {item.name}
                    </h3>
                    <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                  <p className="font-mono text-xs text-[var(--text-muted)] pt-3 border-t border-[var(--border-subtle)]">
                    {item.status}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
