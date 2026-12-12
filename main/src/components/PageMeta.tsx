import { useEffect } from 'react';

interface PageMetaProps {
  title: string;
  description: string;
  keywords?: string;
}

export function PageMeta({ title, description, keywords }: PageMetaProps) {
  useEffect(() => {
    document.title = title;
    const pathname = window.location.pathname;
    const canonicalPath = pathname === '/' ? '/' : pathname.replace(/\/+$/, '');
    const canonicalUrl = `${window.location.origin}${canonicalPath}`;

    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) {
      metaDesc.setAttribute('content', description);
    }
    const titleMeta = document.querySelector('meta[name="title"]');
    if (titleMeta) {
      titleMeta.setAttribute('content', title);
    }
    const ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle) {
      ogTitle.setAttribute('content', title);
    }
    const ogDesc = document.querySelector('meta[property="og:description"]');
    if (ogDesc) {
      ogDesc.setAttribute('content', description);
    }
    const twitterTitle = document.querySelector('meta[name="twitter:title"]');
    if (twitterTitle) {
      twitterTitle.setAttribute('content', title);
    }
    const twitterDesc = document.querySelector('meta[name="twitter:description"]');
    if (twitterDesc) {
      twitterDesc.setAttribute('content', description);
    }
    const ogUrl = document.querySelector('meta[property="og:url"]');
    if (ogUrl) {
      ogUrl.setAttribute('content', canonicalUrl);
    }
    const twitterUrl = document.querySelector('meta[name="twitter:url"]');
    if (twitterUrl) {
      twitterUrl.setAttribute('content', canonicalUrl);
    }
    const canonical = document.querySelector('link[rel="canonical"]');
    if (canonical) {
      canonical.setAttribute('href', canonicalUrl);
    }
    document.querySelectorAll<HTMLLinkElement>('link[rel="alternate"][hreflang]').forEach((alternate) => {
      alternate.setAttribute('href', canonicalUrl);
    });
    let pageSchema = document.querySelector<HTMLScriptElement>('#route-page-schema');
    if (!pageSchema) {
      pageSchema = document.createElement('script');
      pageSchema.id = 'route-page-schema';
      pageSchema.type = 'application/ld+json';
      document.head.appendChild(pageSchema);
    }
    pageSchema.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: title,
      description,
      url: canonicalUrl,
      inLanguage: 'en',
      isPartOf: { '@id': 'https://sphinxfnd.org/#website' },
    });
    const robots = document.querySelector('meta[name="robots"]');
    if (robots) {
      robots.setAttribute(
        'content',
        pathname.startsWith('/admin/')
          ? 'noindex,nofollow'
          : 'index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1'
      );
    }
    if (keywords) {
      const keywordMeta = document.querySelector('meta[name="keywords"]');
      if (keywordMeta) {
        keywordMeta.setAttribute('content', keywords);
      }
    }
  }, [title, description, keywords]);

  return null;
}
