import { SPHINX_LINKS } from '../config/brand';
import { useCookieConsent } from '../context/CookieConsentContext';
import { PageMeta } from '../components/PageMeta';

export type LegalDocType = 'privacy' | 'cookies' | 'terms';

export function LegalPage({ type }: { type: LegalDocType }) {
  const { preferences, openSettings } = useCookieConsent();

  if (type === 'privacy') {
    return (
      <>
        <PageMeta
          title="Privacy Policy | Sphinx Foundation"
          description="Privacy Policy for Sphinx Foundation and Sphinx Protocol web infrastructure."
        />
        <section className="py-16 lg:py-20">
          <div className="max-w-3xl mx-auto px-4 sm:px-6 space-y-6">
            <p className="font-mono text-xs uppercase tracking-widest text-[var(--accent-cyan)]">
              Legal &amp; Privacy
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold text-[var(--text-primary)]">
              Privacy Policy
            </h1>
            <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
              Sphinx Foundation is committed to minimizing data collection across all public
              documentation and protocol interfaces.
            </p>
            <div className="space-y-4 text-sm text-[var(--text-secondary)] leading-relaxed">
              <h2 className="text-lg font-semibold text-[var(--text-primary)] pt-2">
                1. Local-First Key &amp; Format Operations
              </h2>
              <p>
                SPIF format checks and local UI preferences (such as dark/light theme selection)
                execute locally in your browser without transmitting private keys or personal files
                to Sphinx Foundation servers.
              </p>
              <h2 className="text-lg font-semibold text-[var(--text-primary)] pt-2">
                2. Optional Analytics
              </h2>
              <p>
                Optional analytics scripts remain disabled by default and load only after explicit
                user consent via the Cookie Preferences control. You may withdraw consent at any
                time.
              </p>
              <h2 className="text-lg font-semibold text-[var(--text-primary)] pt-2">
                3. Contact
              </h2>
              <p>
                Privacy inquiries may be directed to{' '}
                <a href={`mailto:${SPHINX_LINKS.email}`} className="text-[var(--accent-cyan)] underline">
                  {SPHINX_LINKS.email}
                </a>
                .
              </p>
            </div>
          </div>
        </section>
      </>
    );
  }

  if (type === 'cookies') {
    return (
      <>
        <PageMeta
          title="Cookie Policy | Sphinx Foundation"
          description="Cookie Policy, consent categories, and storage security practices for sphinxfnd.org."
        />
        <section className="py-16 lg:py-20">
          <div className="max-w-3xl mx-auto px-4 sm:px-6 space-y-6">
            <p className="font-mono text-xs uppercase tracking-widest text-[var(--accent-cyan)]">
              Legal &amp; Privacy
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold text-[var(--text-primary)]">
              Cookie &amp; Storage Policy
            </h1>
            <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
              We use consent-gated preferences so essential interface features function without
              loading optional tracking scripts prior to your approval.
            </p>

            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="text-xs text-[var(--text-secondary)]">
                <p className="font-semibold text-[var(--text-primary)] mb-1">
                  Current Consent State
                </p>
                <p className="font-mono">
                  Essential: Active · Analytics: {preferences?.analytics ? 'Allowed' : 'Disabled'} ·
                  Functional: {preferences?.functional ? 'Allowed' : 'Disabled'} · Marketing:{' '}
                  {preferences?.marketing ? 'Allowed' : 'Disabled'}
                </p>
              </div>
              <button
                type="button"
                onClick={openSettings}
                className="px-4 py-2 text-xs font-semibold rounded-md bg-[var(--accent-cyan)] text-slate-950 cursor-pointer"
              >
                Update Preferences
              </button>
            </div>

            <div className="space-y-4 text-sm text-[var(--text-secondary)] leading-relaxed">
              <h2 className="text-lg font-semibold text-[var(--text-primary)] pt-2">
                Cookie Security Architecture
              </h2>
              <p>
                Client-side storage (such as <code className="font-mono text-xs">localStorage</code>)
                stores non-sensitive UI preferences like theme and consent status. Whenever
                authentication or session cookies are issued by Sphinx backend services (e.g.
                portal authentication), <code className="font-mono text-xs">Secure</code>,{' '}
                <code className="font-mono text-xs">HttpOnly</code>, and{' '}
                <code className="font-mono text-xs">SameSite</code> attributes are enforced on the
                server side—never simulated in client JavaScript.
              </p>
            </div>
          </div>
        </section>
      </>
    );
  }

  return (
    <>
      <PageMeta
        title="Terms of Use | Sphinx Foundation"
        description="Terms of Use, MIT open-source license notice, and SPX protocol disclosures."
      />
      <section className="py-16 lg:py-20">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 space-y-6">
          <p className="font-mono text-xs uppercase tracking-widest text-[var(--accent-cyan)]">
            Legal &amp; Disclosures
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold text-[var(--text-primary)]">
            Terms of Use
          </h1>
          <div className="space-y-4 text-sm text-[var(--text-secondary)] leading-relaxed">
            <p>
              Information published on this website is provided for technical documentation and
              informational purposes only and does not constitute financial, legal, or investment
              advice.
            </p>
            <h2 className="text-lg font-semibold text-[var(--text-primary)] pt-2">
              Open-Source Software
            </h2>
            <p>
              Sphinx Protocol source code is released under the{' '}
              <a
                href={SPHINX_LINKS.githubLicense}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[var(--accent-cyan)] underline"
              >
                MIT License
              </a>{' '}
              without warranty of any kind.
            </p>
            <h2 className="text-lg font-semibold text-[var(--text-primary)] pt-2">
              SPX Utility Disclosures
            </h2>
            <p>
              Holding SPX does not confer equity, ownership, voting control, or governance rights
              over Sphinx Foundation entities. No guarantees of future value or market liquidity
              are made.
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
