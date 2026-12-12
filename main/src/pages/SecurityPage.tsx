import { Mail, ShieldAlert, ShieldCheck } from 'lucide-react';
import { SPHINX_LINKS } from '../config/brand';
import { PageMeta } from '../components/PageMeta';

export function SecurityPage() {
  return (
    <>
      <PageMeta
        title="Security & Vulnerability Disclosure | Sphinx Protocol"
        description="Security posture, cryptographic assumptions, responsible vulnerability disclosure process, and audit status for Sphinx Protocol."
      />

      <section className="py-16 lg:py-20 border-b border-[var(--border-subtle)] bg-protocol-grid">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-5">
          <p className="font-mono text-xs uppercase tracking-widest text-[var(--accent-cyan)]">
            Security &amp; Trust
          </p>
          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-[var(--text-primary)] max-w-3xl">
            Cryptographic Posture &amp; Responsible Disclosure
          </h1>
          <p className="text-base sm:text-lg text-[var(--text-secondary)] max-w-3xl leading-relaxed">
            Sphinx Protocol is engineered with conservative post-quantum primitives and open-source
            transparency. Independent third-party security audits are planned prior to Mainnet
            Genesis (Phase 4).
          </p>
        </div>
      </section>

      <section className="py-16 lg:py-20">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 space-y-8">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8 space-y-4">
            <div className="flex items-center gap-2.5 text-[var(--accent-cyan)]">
              <ShieldCheck className="w-5 h-5" aria-hidden="true" />
              <h2 className="text-xl font-semibold text-[var(--text-primary)]">
                Cryptographic Design Assumptions
              </h2>
            </div>
            <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
              Sphinx employs SPHINCS+ stateless hash-based signatures, Kyber768 + X25519 hybrid
              key encapsulation, and SpxHash (SHAKE256 + SHA-512/256) to mitigate Shor-class and
              Grover-class quantum threat vectors. No cryptographic system is claimed to be
              infallible; all primitives remain open to peer review in the public repository.
            </p>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8 space-y-4">
            <div className="flex items-center gap-2.5 text-[var(--accent-gold)]">
              <ShieldAlert className="w-5 h-5" aria-hidden="true" />
              <h2 className="text-xl font-semibold text-[var(--text-primary)]">
                Audit Status Transparency
              </h2>
            </div>
            <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
              Formal third-party security audits are scheduled during Phase 4 (Testnet) before
              Mainnet Genesis. The codebase is currently published under the MIT License for
              continuous open-source security inspection.
            </p>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8 space-y-4">
            <h2 className="text-xl font-semibold text-[var(--text-primary)]">
              Reporting a Vulnerability
            </h2>
            <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
              If you discover a security vulnerability in Sphinx Core, cryptographic libraries, or
              official web infrastructure, please report it privately before public disclosure:
            </p>
            <ul className="space-y-2 text-sm text-[var(--text-secondary)]">
              <li>1. Email detailed reproduction steps to <a href={`mailto:${SPHINX_LINKS.email}`} className="text-[var(--accent-cyan)] underline">{SPHINX_LINKS.email}</a>.</li>
              <li>2. Include affected module paths, commit hashes, or proof-of-concept details.</li>
              <li>3. Allow reasonable remediation time prior to publishing advisories.</li>
            </ul>
            <div className="pt-2">
              <a
                href={`mailto:${SPHINX_LINKS.email}?subject=Security%20Disclosure`}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-md bg-[var(--accent-cyan)] text-slate-950"
              >
                <Mail className="w-4 h-4" aria-hidden="true" />
                <span>Contact Security Team</span>
              </a>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
