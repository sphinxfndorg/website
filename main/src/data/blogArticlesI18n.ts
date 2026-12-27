import type { LanguageCode } from '../context/LanguageContext';
import type { BlogArticle } from './blog';
import { BLOG_SECTIONS_ID, BLOG_SECTIONS_ZH, type LocalizedSections } from './blogArticlesIdZh';
import { BLOG_SECTIONS_ES, BLOG_SECTIONS_FR } from './blogArticlesEsFr';

export const BLOG_SECTIONS_I18N: Record<LanguageCode, Record<string, LocalizedSections>> = {
  en: {},
  id: BLOG_SECTIONS_ID,
  zh: BLOG_SECTIONS_ZH,
  es: BLOG_SECTIONS_ES,
  fr: BLOG_SECTIONS_FR,
};

export function sectionsToMarkdown(sections: BlogArticle['sections']): string {
  return sections
    .map((sec) =>
      [
        `## ${sec.heading}`,
        ...sec.paragraphs,
        ...(sec.codeBlock ? [`\`\`\`\n${sec.codeBlock}\n\`\`\``] : []),
      ].join('\n\n')
    )
    .join('\n\n');
}

export function getLocalizedBlogContent(
  slug: string,
  language: LanguageCode
): string | null {
  if (language === 'en') return null;
  const sections = BLOG_SECTIONS_I18N[language][slug];
  if (!sections || sections.length === 0) return null;
  return sectionsToMarkdown(sections);
}
