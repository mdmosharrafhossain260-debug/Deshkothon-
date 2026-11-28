import type { Article, Category, PageRoute, SiteSettings } from '../types/news';

const BN_STOPWORDS = new Set([
  'এবং',
  'ও',
  'বা',
  'করে',
  'করেছে',
  'করেছেন',
  'করেন',
  'হয়',
  'হয়েছে',
  'হবে',
  'থেকে',
  'নিয়ে',
  'জন্য',
  'মধ্যে',
  'দিয়ে',
  'পর',
  'আগে',
  'নতুন',
  'আজ',
  'গত',
  'এই',
  'সেই',
  'তার',
  'তাদের',
  'তিনি',
  'বলেন',
  'বলেছেন',
  'জানান',
  'জানিয়েছেন',
  'সংবাদ',
  'খবর',
]);

export function buildSeoSlug(title: string, fallbackId: string): string {
  const cleaned = (title || '')
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 90);

  const shortSuffix = (fallbackId || '')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(-8);

  if (cleaned && shortSuffix) {
    return `${cleaned}-${shortSuffix}`.slice(0, 180);
  }
  return cleaned || shortSuffix || `news-${Date.now()}`;
}

export function autoEnrichArticleSeo(input: {
  id?: string;
  title: string;
  subTitle?: string;
  excerpt?: string;
  content: string;
  categoryId: string;
  categoryName: string;
  slug?: string;
  featuredImage?: string;
  imageCaption?: string;
  tags?: string[];
}): {
  slug: string;
  excerpt: string;
  imageCaption: string;
  tags: string[];
  seoTitle: string;
  seoDescription: string;
  imageAlt: string;
} {
  const title = input.title.trim();
  const categoryName = input.categoryName.trim() || 'সংবাদ';
  const cleanContent = input.content.replace(/\s+/g, ' ').trim();

  // 1. Clean URL slug (auto-upgrade plain id-only slugs or empty slugs)
  const rawSlug = (input.slug || '').trim();
  const isGenericIdSlug = !rawSlug || /^art-\d+$/i.test(rawSlug);
  const slug = isGenericIdSlug
    ? buildSeoSlug(title, input.id || String(Date.now()))
    : rawSlug.slice(0, 180);

  // 2. Ideal 145-160 char meta description / excerpt
  const rawExcerpt = (input.excerpt || '').replace(/\s+/g, ' ').trim();
  const baseSummary = rawExcerpt.length >= 40 ? rawExcerpt : cleanContent;
  const excerpt =
    baseSummary.length > 210
      ? `${baseSummary.slice(0, 207).trim()}...`
      : baseSummary || `${title} — ${categoryName} সংক্রান্ত সর্বশেষ প্রতিবেদন।`;

  const seoDescription =
    excerpt.length > 160 ? `${excerpt.slice(0, 157).trim()}...` : excerpt;

  // 3. SEO Title (30-65 chars)
  const seoTitle =
    title.length <= 52 ? `${title} | দেশকথন` : title.slice(0, 70);

  // 4. Auto keyword tags (preserve existing + extract top topic keywords)
  const existingTags = Array.isArray(input.tags)
    ? input.tags.map((t) => t.trim()).filter((t) => t.length >= 2)
    : [];
  const tokenPool = `${title} ${input.subTitle || ''}`
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 3 && !BN_STOPWORDS.has(w.toLowerCase()));

  const tagSet = new Set<string>(existingTags);
  if (categoryName) tagSet.add(categoryName);
  for (const word of tokenPool) {
    if (tagSet.size >= 6) break;
    tagSet.add(word);
  }
  if (tagSet.size < 4) tagSet.add('বাংলাদেশ');
  if (tagSet.size < 5) tagSet.add('দেশকথন');
  const tags = Array.from(tagSet).slice(0, 8);

  // 5. Descriptive Picture / Image SEO Caption & Alt
  const rawCaption = (input.imageCaption || '').trim();
  const imageCaption = rawCaption
    ? rawCaption.slice(0, 380)
    : `${title} — ${categoryName} | দেশকথন সংবাদচিত্র`.slice(0, 380);
  const imageAlt = rawCaption && rawCaption !== title
    ? `${rawCaption} | ${title}`.slice(0, 220)
    : `${title} (${categoryName}) — দেশকথন`.slice(0, 220);

  return {
    slug,
    excerpt,
    imageCaption,
    tags,
    seoTitle,
    seoDescription,
    imageAlt,
  };
}

function upsertMetaTag(attr: 'name' | 'property', key: string, content: string) {
  if (typeof document === 'undefined') return;
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href: string) {
  if (typeof document === 'undefined') return;
  let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

function upsertJsonLd(data: Record<string, unknown> | Record<string, unknown>[]) {
  if (typeof document === 'undefined') return;
  let script = document.head.querySelector<HTMLScriptElement>('#dk-seo-jsonld');
  if (!script) {
    script = document.createElement('script');
    script.id = 'dk-seo-jsonld';
    script.type = 'application/ld+json';
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(data);
}

function toAbsoluteUrl(rawUrl: string, origin: string): string {
  if (!rawUrl) return `${origin}/default-article.png`;
  if (/^https?:\/\//i.test(rawUrl)) return rawUrl;
  const cleanPath = rawUrl.startsWith('/') ? rawUrl : `/${rawUrl}`;
  return `${origin}${cleanPath}`;
}

export function applyPageSeoMeta(params: {
  route: PageRoute;
  lang: string;
  article?: Article;
  category?: Category;
  settings: SiteSettings;
}) {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;

  const { route, lang, article, category, settings } = params;
  const origin = window.location.origin;
  const canonicalUrl = `${origin}${window.location.pathname}`;
  const siteName =
    lang !== 'bn'
      ? settings.siteNameEn || 'DeshKothon'
      : settings.siteName || 'দেশকথন';
  const defaultTagline =
    lang !== 'bn'
      ? settings.tagline || 'Truth with the People'
      : settings.tagline || 'সত্যের সাথে মানুষের কথা';
  const defaultDesc =
    settings.siteDescription ||
    'দেশকথন - বাংলাদেশের শীর্ষস্থানীয় আধুনিক ও বস্তুনিষ্ঠ বাংলা সংবাদ পোর্টাল।';

  upsertMetaTag(
    'name',
    'robots',
    route === 'admin'
      ? 'noindex, nofollow'
      : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'
  );

  if (route === 'article' && article) {
    const pageTitle = article.seoTitle || `${article.title} | ${siteName}`;
    const descSource = article.seoDescription || article.excerpt || article.content || defaultDesc;
    const pageDesc = descSource.replace(/\s+/g, ' ').trim().slice(0, 160);
    const imageUrl = toAbsoluteUrl(article.featuredImage, origin);
    const imageAlt =
      article.imageAlt || article.imageCaption || `${article.title} — ${article.categoryName}`;
    const keywords = [
      article.categoryName,
      ...(Array.isArray(article.tags) ? article.tags : []),
      siteName,
    ]
      .filter(Boolean)
      .join(', ');

    document.title = pageTitle;
    upsertCanonical(canonicalUrl);
    upsertMetaTag('name', 'description', pageDesc);
    upsertMetaTag('name', 'keywords', keywords);
    upsertMetaTag('property', 'og:type', 'article');
    upsertMetaTag('property', 'og:title', pageTitle);
    upsertMetaTag('property', 'og:description', pageDesc);
    upsertMetaTag('property', 'og:url', canonicalUrl);
    upsertMetaTag('property', 'og:site_name', siteName);
    upsertMetaTag('property', 'og:image', imageUrl);
    upsertMetaTag('property', 'og:image:alt', imageAlt);
    upsertMetaTag('property', 'article:published_time', article.publishedAt);
    upsertMetaTag('property', 'article:modified_time', article.updatedAt || article.publishedAt);
    upsertMetaTag('property', 'article:section', article.categoryName);
    upsertMetaTag('name', 'twitter:card', 'summary_large_image');
    upsertMetaTag('name', 'twitter:title', pageTitle);
    upsertMetaTag('name', 'twitter:description', pageDesc);
    upsertMetaTag('name', 'twitter:image', imageUrl);
    upsertMetaTag('name', 'twitter:image:alt', imageAlt);

    upsertJsonLd([
      {
        '@context': 'https://schema.org',
        '@type': 'NewsArticle',
        headline: article.title.slice(0, 110),
        alternativeHeadline: article.subTitle || undefined,
        description: pageDesc,
        url: canonicalUrl,
        mainEntityOfPage: {
          '@type': 'WebPage',
          '@id': canonicalUrl,
        },
        datePublished: article.publishedAt,
        dateModified: article.updatedAt || article.publishedAt,
        articleSection: article.categoryName,
        keywords,
        inLanguage: lang === 'bn' ? 'bn-BD' : lang,
        author: {
          '@type': 'Person',
          name: article.authorName || `${siteName} ডেস্ক`,
        },
        publisher: {
          '@type': 'NewsMediaOrganization',
          name: siteName,
          url: origin,
          logo: {
            '@type': 'ImageObject',
            url: toAbsoluteUrl(settings.logoUrl || '/footer-logo.png', origin),
          },
        },
        image: {
          '@type': 'ImageObject',
          url: imageUrl,
          caption: imageAlt,
          representativeOfPage: true,
          width: 1200,
          height: 675,
        },
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: siteName,
            item: origin,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: article.categoryName,
            item: `${origin}/category/${encodeURIComponent(article.categoryId)}`,
          },
          {
            '@type': 'ListItem',
            position: 3,
            name: article.title,
            item: canonicalUrl,
          },
        ],
      },
    ]);
    return;
  }

  const pageTitle =
    route === 'category' && category
      ? `${category.name} | ${siteName}`
      : route === 'latest'
        ? `${lang !== 'bn' ? 'Latest News' : 'সর্বশেষ সংবাদ'} | ${siteName}`
        : route === 'breaking'
          ? `${lang !== 'bn' ? 'Breaking News' : 'ব্রেকিং নিউজ'} | ${siteName}`
          : `${siteName} | ${defaultTagline}`;

  const pageDesc =
    route === 'category' && category?.description
      ? category.description
      : defaultDesc.slice(0, 160);
  const logoImage = toAbsoluteUrl('/default-article.png', origin);

  document.title = pageTitle;
  upsertCanonical(canonicalUrl);
  upsertMetaTag('name', 'description', pageDesc);
  upsertMetaTag('property', 'og:type', 'website');
  upsertMetaTag('property', 'og:title', pageTitle);
  upsertMetaTag('property', 'og:description', pageDesc);
  upsertMetaTag('property', 'og:url', canonicalUrl);
  upsertMetaTag('property', 'og:site_name', siteName);
  upsertMetaTag('property', 'og:image', logoImage);
  upsertMetaTag('property', 'og:image:alt', pageTitle);
  upsertMetaTag('name', 'twitter:card', 'summary_large_image');
  upsertMetaTag('name', 'twitter:title', pageTitle);
  upsertMetaTag('name', 'twitter:description', pageDesc);
  upsertMetaTag('name', 'twitter:image', logoImage);

  upsertJsonLd([
    {
      '@context': 'https://schema.org',
      '@type': 'NewsMediaOrganization',
      name: siteName,
      alternateName: settings.siteNameEn || 'DeshKothon',
      url: origin,
      logo: {
        '@type': 'ImageObject',
        url: toAbsoluteUrl(settings.logoUrl || '/footer-logo.png', origin),
      },
      description: pageDesc,
    },
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: siteName,
      url: origin,
      potentialAction: {
        '@type': 'SearchAction',
        target: `${origin}/search?q={search_term_string}`,
        'query-input': 'required name=search_term_string',
      },
    },
  ]);
}
