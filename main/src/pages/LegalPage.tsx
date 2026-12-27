import { Link } from 'react-router-dom';
import { ExternalLink, SlidersHorizontal } from 'lucide-react';
import { SPHINX_LINKS } from '../config/brand';
import { useCookieConsent } from '../context/CookieConsentContext';
import { PageMeta } from '../components/PageMeta';
import { useLanguage } from '../context/LanguageContext';
import { LEGAL_PAGE_I18N } from '../data/pagesResLegalI18n';
import { RICH_LEGAL_I18N } from '../data/legalPolicyI18n';

export type LegalDocType = 'privacy' | 'cookies' | 'terms';

export function LegalPage({ type }: { type: LegalDocType }) {
  const { language, t } = useLanguage();
  const { preferences, acceptAll, rejectOptional, openSettings } = useCookieConsent();
  const rich = RICH_LEGAL_I18N[language];
  const basicCopy = LEGAL_PAGE_I18N[language];

  if (type === 'privacy') {
    const p = rich.privacy;
    return (
      <>
        <PageMeta title={p.metaTitle} description={p.metaDescription} />
        <section className="py-14 lg:py-20">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-10">
            <header className="space-y-4 border-b border-[var(--border-subtle)] pb-8">
              <p className="font-mono text-xs tracking-widest text-[var(--accent-cyan)]">
                {p.eyebrow}
              </p>
              <h1 className="text-3xl sm:text-4xl font-bold text-[var(--text-primary)] tracking-tight">
                {p.title}
              </h1>
              <p className="font-mono text-xs text-[var(--text-muted)]">{p.lastModified}</p>
              <div className="space-y-3 pt-2 text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
                {p.introParagraphs.map((paragraph, idx) => (
                  <p key={idx}>{paragraph}</p>
                ))}
              </div>
            </header>

            <nav
              aria-label={p.contentsLabel}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6"
            >
              <h2 className="font-mono text-xs tracking-widest text-[var(--text-muted)] mb-4">
                {p.contentsLabel}
              </h2>
              <ol className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2.5 text-sm">
                {p.sections.map((section, idx) => (
                  <li key={section.id}>
                    <a
                      href={`#${section.id}`}
                      className="text-[var(--text-secondary)] hover:text-[var(--accent-cyan)] transition-colors inline-flex items-baseline gap-2"
                    >
                      <span className="font-mono text-xs text-[var(--text-muted)] tabular-nums">
                        {String(idx + 1).padStart(2, '0')}.
                      </span>
                      <span>{section.title}</span>
                    </a>
                  </li>
                ))}
              </ol>
            </nav>

            <div className="space-y-12">
              {p.sections.map((section, idx) => (
                <section
                  key={section.id}
                  id={section.id}
                  className="scroll-mt-24 space-y-4 border-b border-[var(--border-subtle)] pb-10 last:border-b-0"
                >
                  <h2 className="text-xl sm:text-2xl font-semibold text-[var(--text-primary)] tracking-tight">
                    <span className="font-mono text-base text-[var(--accent-cyan)] mr-2 tabular-nums">
                      {String(idx + 1).padStart(2, '0')}.
                    </span>
                    {section.title}
                  </h2>

                  {section.intro && (
                    <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
                      {section.intro}
                    </p>
                  )}

                  {section.paragraphs?.map((paragraph, pIdx) => (
                    <p
                      key={pIdx}
                      className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed"
                    >
                      {paragraph}
                      {section.includeEmailLink && pIdx === (section.paragraphs?.length ?? 1) - 1 && (
                        <>
                          {' '}
                          <a
                            href={`mailto:${SPHINX_LINKS.email}`}
                            className="text-[var(--accent-cyan)] underline underline-offset-2 font-medium"
                          >
                            {SPHINX_LINKS.email}
                          </a>
                          .
                        </>
                      )}
                    </p>
                  ))}

                  {section.subsections && (
                    <div className="space-y-5 pt-1">
                      {section.subsections.map((sub, sIdx) => (
                        <div key={sIdx} className="space-y-1.5">
                          <h3 className="text-base font-semibold text-[var(--text-primary)]">
                            {sub.title}
                          </h3>
                          <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
                            {sub.body}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}

                  {section.bullets && (
                    <ul className="list-disc pl-5 space-y-2 text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
                      {section.bullets.map((bullet, bIdx) => (
                        <li key={bIdx}>{bullet}</li>
                      ))}
                    </ul>
                  )}

                  {section.links && (
                    <ul className="space-y-2 pt-2 text-sm">
                      {section.links.map((linkItem) => (
                        <li key={linkItem.url}>
                          <a
                            href={linkItem.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-[var(--accent-cyan)] hover:underline underline-offset-2"
                          >
                            <span>{linkItem.label}</span>
                            <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          </a>
                        </li>
                      ))}
                    </ul>
                  )}

                  {section.includeCookieControls && (
                    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="text-xs sm:text-sm text-[var(--text-secondary)] space-y-1">
                        <p className="font-semibold text-[var(--text-primary)]">
                          {rich.cookies.stateTitle}
                        </p>
                        <p className="font-mono text-xs">
                          {rich.cookies.essentialActive} · {rich.cookies.analyticsLabel}{' '}
                          {preferences?.analytics ? rich.cookies.allowed : rich.cookies.disabled}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                        <button
                          type="button"
                          onClick={rejectOptional}
                          className="px-4 py-2 min-h-[40px] text-xs font-medium rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--accent-cyan)] cursor-pointer whitespace-nowrap"
                        >
                          {t.cookies.rejectOptional}
                        </button>
                        <button
                          type="button"
                          onClick={acceptAll}
                          className="px-4 py-2 min-h-[40px] text-xs font-semibold rounded-md bg-[var(--accent-cyan)] text-slate-950 hover:opacity-90 cursor-pointer whitespace-nowrap"
                        >
                          {t.cookies.acceptAll}
                        </button>
                        <button
                          type="button"
                          onClick={openSettings}
                          className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] text-xs font-medium rounded-md border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] cursor-pointer whitespace-nowrap"
                        >
                          <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{t.cookies.customize}</span>
                        </button>
                      </div>
                    </div>
                  )}
                </section>
              ))}
            </div>
          </div>
        </section>
      </>
    );
  }

  if (type === 'cookies') {
    const c = rich.cookies;
    const statusFor = (key: 'essential' | 'analytics' | 'functional' | 'marketing') => {
      if (key === 'essential') return t.cookies.alwaysOn;
      if (!preferences) return c.disabled;
      return preferences[key] ? c.allowed : c.disabled;
    };

    return (
      <>
        <PageMeta title={c.metaTitle} description={c.metaDescription} />
        <section className="py-14 lg:py-20">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-10">
            <header className="space-y-4 border-b border-[var(--border-subtle)] pb-8">
              <p className="font-mono text-xs tracking-widest text-[var(--accent-cyan)]">
                {c.eyebrow}
              </p>
              <h1 className="text-3xl sm:text-4xl font-bold text-[var(--text-primary)] tracking-tight">
                {c.title}
              </h1>
              <p className="font-mono text-xs text-[var(--text-muted)]">{c.lastModified}</p>
              <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed pt-1">
                {c.intro}
              </p>
            </header>

            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 flex flex-col md:flex-row md:items-center justify-between gap-5">
              <div className="space-y-1.5">
                <p className="text-sm font-semibold text-[var(--text-primary)]">{c.stateTitle}</p>
                <p className="font-mono text-xs text-[var(--text-secondary)] leading-relaxed">
                  {c.essentialActive} · {c.analyticsLabel}{' '}
                  {preferences?.analytics ? c.allowed : c.disabled} · {c.functionalLabel}{' '}
                  {preferences?.functional ? c.allowed : c.disabled} · {c.marketingLabel}{' '}
                  {preferences?.marketing ? c.allowed : c.disabled}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={rejectOptional}
                  className="px-4 py-2 min-h-[40px] text-xs font-medium rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--accent-cyan)] cursor-pointer whitespace-nowrap"
                >
                  {c.optOutBtn}
                </button>
                <button
                  type="button"
                  onClick={acceptAll}
                  className="px-4 py-2 min-h-[40px] text-xs font-semibold rounded-md bg-[var(--accent-cyan)] text-slate-950 hover:opacity-90 cursor-pointer whitespace-nowrap"
                >
                  {c.acceptBtn}
                </button>
                <button
                  type="button"
                  onClick={openSettings}
                  className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] text-xs font-medium rounded-md border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] cursor-pointer whitespace-nowrap"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{c.detailsBtn}</span>
                </button>
              </div>
            </div>

            <div className="space-y-4">
              <h2 className="text-xl font-semibold text-[var(--text-primary)]">
                {c.categoriesTitle}
              </h2>
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-muted)] font-mono text-xs">
                      <tr>
                        <th className="px-4 py-3 font-medium">{c.categoriesHeaders.category}</th>
                        <th className="px-4 py-3 font-medium">{c.categoriesHeaders.status}</th>
                        <th className="px-4 py-3 font-medium">{c.categoriesHeaders.purpose}</th>
                        <th className="px-4 py-3 font-medium">{c.categoriesHeaders.examples}</th>
                        <th className="px-4 py-3 font-medium">{c.categoriesHeaders.retention}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)] text-[var(--text-secondary)]">
                      {c.categories.map((cat) => (
                        <tr key={cat.statusKey}>
                          <td className="px-4 py-3.5 font-medium text-[var(--text-primary)] whitespace-nowrap">
                            {cat.name}
                          </td>
                          <td className="px-4 py-3.5 font-mono text-xs whitespace-nowrap">
                            <span
                              className={
                                cat.statusKey === 'essential' || preferences?.[cat.statusKey]
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-[var(--text-muted)]'
                              }
                            >
                              {statusFor(cat.statusKey)}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 min-w-[220px]">{cat.purpose}</td>
                          <td className="px-4 py-3.5 font-mono text-xs min-w-[180px]">
                            {cat.examples}
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap text-xs">{cat.retention}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <div className="space-y-5 text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
              <h2 className="text-xl font-semibold text-[var(--text-primary)]">{c.techTitle}</h2>
              {c.techItems.map((item, idx) => (
                <div key={idx} className="space-y-1.5">
                  <h3 className="text-base font-semibold text-[var(--text-primary)]">
                    {item.title}
                  </h3>
                  <p>{item.body}</p>
                </div>
              ))}

              <h2 className="text-xl font-semibold text-[var(--text-primary)] pt-3">
                {c.archTitle}
              </h2>
              <p>{c.archBody}</p>

              <h2 className="text-xl font-semibold text-[var(--text-primary)] pt-3">
                {c.choicesTitle}
              </h2>
              <p>
                {c.choicesBody}{' '}
                <Link
                  to="/legal/privacy"
                  className="text-[var(--accent-cyan)] underline underline-offset-2 font-medium"
                >
                  {c.privacyLinkLabel}
                </Link>
                .
              </p>
            </div>
          </div>
        </section>
      </>
    );
  }

  const tDoc = basicCopy.terms;
  return (
    <>
      <PageMeta title={tDoc.metaTitle} description={tDoc.metaDescription} />
      <section className="py-16 lg:py-20">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 space-y-6">
          <p className="font-mono text-xs tracking-widest text-[var(--accent-cyan)]">
            {tDoc.eyebrow}
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold text-[var(--text-primary)]">
            {tDoc.title}
          </h1>
          <div className="space-y-4 text-sm text-[var(--text-secondary)] leading-relaxed">
            <p>{tDoc.intro}</p>
            <h2 className="text-lg font-semibold text-[var(--text-primary)] pt-2">
              {tDoc.ossTitle}
            </h2>
            <p>
              {tDoc.ossPrefix}{' '}
              <a
                href={SPHINX_LINKS.githubLicense}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[var(--accent-cyan)] underline"
              >
                {tDoc.ossLicense}
              </a>{' '}
              {tDoc.ossSuffix}
            </p>
            <h2 className="text-lg font-semibold text-[var(--text-primary)] pt-2">
              {tDoc.spxTitle}
            </h2>
            <p>{tDoc.spxBody}</p>
          </div>
        </div>
      </section>
    </>
  );
}
