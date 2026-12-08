import type { Article, Category, PageRoute, SiteSettings } from '../types/news';
import { resolveAuthorProfile } from '../data/authors';

const EN_STOPWORDS = new Set([
  'the', 'and', 'for', 'are', 'but', 'not', 'you', 'all', 'can', 'had', 'her', 'was',
  'one', 'our', 'out', 'day', 'get', 'has', 'him', 'his', 'how', 'man', 'new', 'now',
  'old', 'see', 'two', 'way', 'who', 'did', 'its', 'let', 'put', 'say', 'she', 'too',
  'use', 'with', 'that', 'this', 'from', 'they', 'will', 'have', 'more', 'when', 'what',
  'were', 'said', 'about', 'after', 'into', 'over', 'year', 'years', 'news', 'report',
  'says', 'amid', 'could', 'would', 'should', 'their', 'there', 'which', 'while', 'where',
]);

const BN_STOPWORDS = new Set([
  'এবং', 'ও', 'বা', 'করে', 'করেছে', 'করেছেন', 'করেন', 'হয়', 'হয়েছে', 'হবে',
  'থেকে', 'নিয়ে', 'জন্য', 'মধ্যে', 'দিয়ে', 'পর', 'আগে', 'নতুন', 'আজ', 'গত',
  'এই', 'সেই', 'তার', 'তাদের', 'তিনি', 'বলেন', 'বলেছেন', 'জানান', 'জানিয়েছেন', 'সংবাদ', 'খবর',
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
  const categoryName = input.categoryName.trim() || 'বাংলাদেশ';
  const cleanContent = input.content.replace(/\s+/g, ' ').trim();

  // 1. Clean URL slug (auto-upgrade plain id-only slugs or empty slugs)
  const rawSlug = (input.slug || '').trim();
  const isGenericIdSlug = !rawSlug || /^art-\d+$/i.test(rawSlug);
  const slug = isGenericIdSlug
    ? buildSeoSlug(title, input.id || String(Date.now()))
    : rawSlug.slice(0, 180);

  // 2. Ideal 140-160 char meta description / excerpt
  const rawExcerpt = (input.excerpt || '').replace(/\s+/g, ' ').trim();
  const baseSummary = rawExcerpt.length >= 40 ? rawExcerpt : cleanContent;
  const excerpt =
    baseSummary.length > 210
      ? `${baseSummary.slice(0, 207).trim()}...`
      : baseSummary || `${title} — ${categoryName} বিভাগের সর্বশেষ যাচাইকৃত সংবাদ ও বিশ্লেষণ পড়ুন সংবাদী-তে।`;

  const seoDescription =
    excerpt.length > 160 ? `${excerpt.slice(0, 157).trim()}...` : excerpt;

  // 3. SEO Title (50-65 chars optimal)
  const seoTitle =
    title.length <= 52 ? `${title} | সংবাদী` : title.slice(0, 68);

  // 4. Auto keyword tags (preserve existing + extract top topic keywords)
  const existingTags = Array.isArray(input.tags)
    ? input.tags.map((t) => t.trim()).filter((t) => t.length >= 2)
    : [];
  const tokenPool = `${title} ${input.subTitle || ''}`
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => {
      const lower = w.toLowerCase();
      return w.length >= 3 && !EN_STOPWORDS.has(lower) && !BN_STOPWORDS.has(lower);
    });

  const tagSet = new Set<string>(existingTags);
  if (categoryName) tagSet.add(categoryName);
  for (const word of tokenPool) {
    if (tagSet.size >= 6) break;
    tagSet.add(word);
  }
  if (tagSet.size < 4) tagSet.add('বাংলাদেশ');
  if (tagSet.size < 5) tagSet.add('সংবাদী');
  const tags = Array.from(tagSet).slice(0, 8);

  // 5. Descriptive Picture / Image SEO Caption & Alt
  const rawCaption = (input.imageCaption || '').trim();
  const imageCaption = rawCaption
    ? rawCaption.slice(0, 380)
    : `${title} — ${categoryName} | ছবি: সংবাদী`.slice(0, 380);
  const imageAlt =
    rawCaption && rawCaption !== title
      ? `${rawCaption} | ${title}`.slice(0, 220)
      : `${title} (${categoryName}) — সংবাদী`.slice(0, 220);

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

function upsertHreflangLinks(href: string) {
  if (typeof document === 'undefined') return;
  const langs = ['bn-BD', 'bn', 'x-default'];
  langs.forEach((hl) => {
    let link = document.head.querySelector<HTMLLinkElement>(
      `link[rel="alternate"][hreflang="${hl}"]`
    );
    if (!link) {
      link = document.createElement('link');
      link.setAttribute('rel', 'alternate');
      link.setAttribute('hreflang', hl);
      document.head.appendChild(link);
    }
    link.setAttribute('href', href);
  });
}

const DEFAULT_FAVICON_URL =
  '/assets/aistudio/Bengali_News_Globe_Emblem__1__3ee19f52.png?v=sangbadi3';

function upsertFavicon(rawHref?: string) {
  if (typeof document === 'undefined') return;
  const clean = (rawHref || '').trim();
  const useDefault =
    !clean ||
    clean === '/favicon.ico' ||
    clean === '/favicon.png' ||
    clean === '/favicon.svg' ||
    clean.includes('Bengali_News_Globe_Emblem__1__3ee19f52.png');
  const href = useDefault ? DEFAULT_FAVICON_URL : clean;

  const iconLinks = document.head.querySelectorAll<HTMLLinkElement>(
    'link[rel="icon"], link[rel="shortcut icon"]'
  );
  if (iconLinks.length === 0) {
    const link = document.createElement('link');
    link.setAttribute('rel', 'icon');
    link.setAttribute('type', 'image/png');
    link.setAttribute('href', href);
    document.head.appendChild(link);
    return;
  }
  iconLinks.forEach((link) => {
    const rel = (link.getAttribute('rel') || '').toLowerCase();
    const sizes = (link.getAttribute('sizes') || '').trim();
    if (rel === 'shortcut icon') {
      link.setAttribute('href', '/favicon.ico?v=sangbadi3');
    } else if (sizes === '32x32') {
      link.setAttribute('href', '/favicon-32x32.png?v=sangbadi3');
    } else if (sizes === '16x16') {
      link.setAttribute('href', '/favicon-16x16.png?v=sangbadi3');
    } else {
      link.setAttribute('href', href);
    }
  });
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
  if (!rawUrl) {
    return `${origin}/assets/aistudio/Bangladesh_News_Banner_with_River_Sunrise_aa821fe4.png`;
  }
  if (/^https?:\/\//i.test(rawUrl)) return rawUrl;
  const cleanPath = rawUrl.startsWith('/') ? rawUrl : `/${rawUrl}`;
  return `${origin}${cleanPath}`;
}

function sanitizeBrandForSeo(raw: string, isEn: boolean): string {
  if (!raw) return '';
  let out = raw
    .replace(/দেশকথনের/g, 'সংবাদীর')
    .replace(/দেশকথন-এর/g, 'সংবাদী-র')
    .replace(/দেশকথন-এ/g, 'সংবাদী-তে')
    .replace(/দেশকথন/g, 'সংবাদী')
    .replace(/deshkothon\.com|desherkotha\.com/gi, 'sangbadi.com')
    .replace(/DeshKothon|Deshkothon/gi, isEn ? 'Sangbadi' : 'সংবাদী');
  if (!isEn) {
    out = out.replace(/\bসংবাদী\s*[-–|]\s*Sangbadi\b/gi, 'সংবাদী');
  }
  return out;
}

const ROUTE_SEO_COPY: Partial<
  Record<
    PageRoute,
    {
      bnTitle: string;
      enTitle: string;
      bnDesc: string;
      enDesc: string;
      bnKeywords: string[];
      enKeywords: string[];
    }
  >
> = {
  latest: {
    bnTitle: 'সর্বশেষ সংবাদ',
    enTitle: 'Latest News',
    bnDesc: 'সংবাদী-তে দেখুন বাংলাদেশ ও বিশ্বের সর্বশেষ তাৎক্ষণিক সংবাদ, আপডেট ও বিশেষ প্রতিবেদন।',
    enDesc: 'Read the latest breaking news, updates, and special reports from Bangladesh and around the world on Sangbadi.',
    bnKeywords: ['সর্বশেষ সংবাদ', 'তাৎক্ষণিক খবর', 'বাংলাদেশ'],
    enKeywords: ['Latest News', 'Bangladesh News', 'Live Updates'],
  },
  breaking: {
    bnTitle: 'ব্রেকিং নিউজ',
    enTitle: 'Breaking News',
    bnDesc: 'এই মুহূর্তের সবচেয়ে গুরুত্বপূর্ণ ও ব্রেকিং নিউজ সবার আগে পড়ুন সংবাদী-তে।',
    enDesc: 'Stay ahead with breaking news alerts and urgent top stories on Sangbadi.',
    bnKeywords: ['ব্রেকিং নিউজ', 'জরুরি খবর', 'লাইভ আপডেট'],
    enKeywords: ['Breaking News', 'Top Alerts', 'Live News'],
  },
  search: {
    bnTitle: 'সংবাদ অনুসন্ধান',
    enTitle: 'Search News',
    bnDesc: 'সংবাদী আর্কাইভ থেকে যেকোনো সংবাদ, বিষয়, প্রতিবেদক বা কিওয়ার্ড দিয়ে দ্রুত খুঁজে নিন।',
    enDesc: 'Search Sangbadi archives for articles, topics, reporters, and breaking stories.',
    bnKeywords: ['সংবাদ অনুসন্ধান', 'খবর খুঁজুন', 'আর্কাইভ'],
    enKeywords: ['Search News', 'News Archive', 'Sangbadi Search'],
  },
  epaper: {
    bnTitle: 'ই-পেপার',
    enTitle: 'E-Paper',
    bnDesc: 'সংবাদী দৈনিক ই-পেপার ও ডিজিটাল সংস্করণ পড়ুন এবং যেকোনো সংবাদ কাটিং করে শেয়ার করুন।',
    enDesc: 'Read the daily Sangbadi E-Paper digital edition and clip articles easily.',
    bnKeywords: ['সংবাদী ই-পেপার', 'ডিজিটাল পত্রিকা', 'আজকের পত্রিকা'],
    enKeywords: ['Sangbadi E-Paper', 'Digital Newspaper', 'Today Paper'],
  },
  'photo-gallery': {
    bnTitle: 'ছবি ঘর',
    enTitle: 'Photo Gallery',
    bnDesc: 'দেশ-বিদেশের আলোচিত ঘটনা ও বিশেষ মুহূর্তের সংবাদচিত্র দেখুন সংবাদী ছবি ঘরে।',
    enDesc: 'Explore curated photojournalism and visual stories from Bangladesh and beyond on Sangbadi.',
    bnKeywords: ['ছবি ঘর', 'সংবাদচিত্র', 'ফটো গ্যালারি'],
    enKeywords: ['Photo Gallery', 'Photojournalism', 'News Photos'],
  },
  video: {
    bnTitle: 'ভিডিও সংবাদ',
    enTitle: 'Video News',
    bnDesc: 'সংবাদী ভিডিও গ্যালারিতে দেখুন সমসাময়িক বিশ্লেষণ, প্রতিবেদন ও সরাসরি সংবাদ ভিডিও।',
    enDesc: 'Watch video reports, interviews, and news analysis on Sangbadi.',
    bnKeywords: ['ভিডিও সংবাদ', 'লাইভ ভিডিও', 'প্রতিবেদন'],
    enKeywords: ['Video News', 'News Videos', 'Special Video Reports'],
  },
  opinion: {
    bnTitle: 'মতামত ও কলাম',
    enTitle: 'Opinion & Columns',
    bnDesc: 'সমসাময়িক রাজনীতি, সমাজ ও অর্থনীতি নিয়ে বিশ্লেষণধর্মী কলাম ও সম্পাদকীয় পড়ুন সংবাদী-তে।',
    enDesc: 'Read insightful editorials, columns, and expert opinions on Sangbadi.',
    bnKeywords: ['মতামত', 'সম্পাদকীয়', 'কলাম'],
    enKeywords: ['Opinion', 'Editorial', 'Columns'],
  },
  jobs: {
    bnTitle: 'চাকরি ও ক্যারিয়ার',
    enTitle: 'Jobs & Career',
    bnDesc: 'সরকারি-বেসরকারি চাকরির বিজ্ঞপ্তি, ক্যারিয়ার গাইডলাইন ও নিয়োগ সংবাদ দেখুন সংবাদী-তে।',
    enDesc: 'Latest job circulars, career advice, and recruitment updates on Sangbadi.',
    bnKeywords: ['চাকরির খবর', 'ক্যারিয়ার', 'নিয়োগ বিজ্ঞপ্তি'],
    enKeywords: ['Jobs', 'Career', 'Recruitment Bangladesh'],
  },
  special: {
    bnTitle: 'বিশেষ প্রতিবেদন',
    enTitle: 'Special Reports',
    bnDesc: 'গভীর অনুসন্ধানী ও তথ্যভিত্তিক বিশেষ প্রতিবেদন পড়ুন সংবাদী পোর্টালে।',
    enDesc: 'In-depth investigative journalism and special reports on Sangbadi.',
    bnKeywords: ['বিশেষ প্রতিবেদন', 'অনুসন্ধান', 'ফিচার'],
    enKeywords: ['Special Reports', 'Investigative News', 'Features'],
  },
  about: {
    bnTitle: 'আমাদের সম্পর্কে',
    enTitle: 'About Us',
    bnDesc: 'সংবাদী বাংলা সংবাদ পোর্টালের লক্ষ্য, সম্পাদকীয় নীতি ও টিম সম্পর্কে বিস্তারিত জানুন।',
    enDesc: 'Learn about Sangbadi, our editorial mission, team, and commitment to objective journalism.',
    bnKeywords: ['সংবাদী পরিচিতি', 'আমাদের সম্পর্কে'],
    enKeywords: ['About Sangbadi', 'Editorial Mission'],
  },
  contact: {
    bnTitle: 'যোগাযোগ',
    enTitle: 'Contact Us',
    bnDesc: 'সংবাদী বার্তাকক্ষ, বিজ্ঞাপন বিভাগ ও পাঠক সেবার সাথে যোগাযোগের ঠিকানা ও মাধ্যম।',
    enDesc: 'Contact the Sangbadi newsroom, editorial desk, and advertising team.',
    bnKeywords: ['যোগাযোগ', 'সংবাদী অফিস', 'বার্তাকক্ষ'],
    enKeywords: ['Contact Sangbadi', 'Newsroom Contact'],
  },
  'editorial-policy': {
    bnTitle: 'সম্পাদকীয় নীতিমালা',
    enTitle: 'Editorial Policy',
    bnDesc: 'বস্তুনিষ্ঠ, নিরপেক্ষ ও দায়িত্বশীল সাংবাদিকতার প্রতি সংবাদী-র সম্পাদকীয় নীতিমালা।',
    enDesc: 'Read Sangbadi editorial standards and commitment to accurate, unbiased journalism.',
    bnKeywords: ['সম্পাদকীয় নীতিমালা', 'সাংবাদিকতা নীতি'],
    enKeywords: ['Editorial Policy', 'Journalism Standards'],
  },
  'corrections-policy': {
    bnTitle: 'সংশোধনী নীতিমালা',
    enTitle: 'Corrections Policy',
    bnDesc: 'তথ্যগত ত্রুটি সংশোধন ও স্বচ্ছতা বজায় রাখতে সংবাদী-র সংশোধনী নীতিমালা।',
    enDesc: 'Learn how Sangbadi handles factual corrections and editorial transparency.',
    bnKeywords: ['সংশোধনী নীতিমালা', 'তথ্য যাচাই'],
    enKeywords: ['Corrections Policy', 'Fact Checking'],
  },
  'privacy-policy': {
    bnTitle: 'গোপনীয়তা নীতি',
    enTitle: 'Privacy Policy',
    bnDesc: 'পাঠকদের তথ্যের নিরাপত্তা ও গোপনীয়তা রক্ষায় সংবাদী-র নীতিমালা।',
    enDesc: 'Read the Sangbadi Privacy Policy explaining how reader data is protected.',
    bnKeywords: ['গোপনীয়তা নীতি', 'তথ্য সুরক্ষা'],
    enKeywords: ['Privacy Policy', 'Data Protection'],
  },
  terms: {
    bnTitle: 'ব্যবহারের শর্তাবলি',
    enTitle: 'Terms of Use',
    bnDesc: 'সংবাদী ওয়েবসাইট ও ডিজিটাল সেবা ব্যবহারের নিয়মাবলি ও শর্তসমূহ।',
    enDesc: 'Terms and conditions for using Sangbadi digital news services.',
    bnKeywords: ['ব্যবহারের শর্তাবলি', 'নিয়মাবলি'],
    enKeywords: ['Terms of Use', 'Service Terms'],
  },
  'ad-policy': {
    bnTitle: 'বিজ্ঞাপন নীতিমালা',
    enTitle: 'Advertising Policy',
    bnDesc: 'সংবাদী-তে বিজ্ঞাপন ও স্পন্সরড কন্টেন্ট প্রকাশের নীতিমালা ও নির্দেশনা।',
    enDesc: 'Guidelines and policies for advertising and sponsored content on Sangbadi.',
    bnKeywords: ['বিজ্ঞাপন নীতিমালা', 'স্পন্সরশিপ'],
    enKeywords: ['Advertising Policy', 'Sponsored Content'],
  },
  author: {
    bnTitle: 'লেখক ও প্রতিবেদক',
    enTitle: 'Author & Journalist Profile',
    bnDesc: 'সংবাদী নিউজরুমের সাংবাদিক ও সম্পাদকের বিস্তারিত প্রোফাইল ও প্রকাশিত প্রতিবেদন।',
    enDesc: 'Meet Sangbadi journalists, editorial credentials, beat coverage, and published investigative reporting.',
    bnKeywords: ['সংবাদী প্রতিবেদক', 'লেখক পরিচিতি'],
    enKeywords: ['Sangbadi Author', 'Journalist Profile', 'Editorial Staff'],
  },
  admin: {
    bnTitle: 'অ্যাডমিন প্যানেল',
    enTitle: 'Admin Console',
    bnDesc: 'সংবাদী সম্পাদকীয় নিয়ন্ত্রণ ও প্রকাশনা ব্যবস্থাপনা কনসোল।',
    enDesc: 'Sangbadi editorial management and publishing console.',
    bnKeywords: ['সংবাদী অ্যাডমিন'],
    enKeywords: ['Sangbadi Admin'],
  },
};

export function applyPageSeoMeta(params: {
  route: PageRoute;
  lang: string;
  article?: Article;
  category?: Category;
  settings: SiteSettings;
}) {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;

  const { route, lang, article, category, settings } = params;
  const isEn = lang !== 'bn';
  const origin = window.location.origin;
  const canonicalUrl = `${origin}${window.location.pathname}`;
  document.documentElement.lang = lang === 'bn' ? 'bn' : 'en';
  upsertFavicon(settings.faviconUrl);
  upsertHreflangLinks(canonicalUrl);

  const rawSiteName = isEn
    ? settings.siteNameEn || 'Sangbadi'
    : settings.siteName || 'সংবাদী';
  const siteName = sanitizeBrandForSeo(rawSiteName, isEn) || (isEn ? 'Sangbadi' : 'সংবাদী');

  const defaultTagline =
    sanitizeBrandForSeo(
      isEn
        ? 'Truth, People, and Global Independent Journalism'
        : settings.tagline || 'সত্যের সাথে মানুষের কথা দেশের কথা',
      isEn
    ) || (isEn ? 'Truth, People, and Global Independent Journalism' : 'সত্যের সাথে মানুষের কথা দেশের কথা');

  const defaultDesc = sanitizeBrandForSeo(
    isEn
      ? 'Sangbadi - Leading Bangladeshi digital news portal delivering breaking Bangladesh news, national affairs, politics, economy, sports, and analysis.'
      : settings.siteDescription ||
          'সংবাদী - বাংলাদেশের শীর্ষস্থানীয় আধুনিক ও বস্তুনিষ্ঠ বাংলা সংবাদ পোর্টাল। সর্বশেষ জাতীয়, আন্তর্জাতিক, রাজনীতি, অর্থনীতি ও খেলাধুলার খবর।',
    isEn
  );

  const ogLogoUrl = toAbsoluteUrl(
    settings.logoUrl || '/assets/aistudio/_______News_Logo_with_Globe_and_Pen_799b5d6c.png',
    origin
  );

  upsertMetaTag('name', 'application-name', siteName);
  upsertMetaTag('name', 'apple-mobile-web-app-title', siteName);
  upsertMetaTag('name', 'author', isEn ? 'Sangbadi Editorial Desk' : 'সংবাদী সম্পাদকীয় ডেস্ক');
  upsertMetaTag('name', 'twitter:site', '@sangbadi');
  upsertMetaTag('property', 'og:locale', isEn ? 'en_US' : 'bn_BD');
  upsertMetaTag(
    'name',
    'robots',
    route === 'admin'
      ? 'noindex, nofollow'
      : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'
  );

  if (route === 'article' && article) {
    const cleanTitle = sanitizeBrandForSeo(article.title, isEn);
    const cleanSeoTitle = article.seoTitle ? sanitizeBrandForSeo(article.seoTitle, isEn) : '';
    const pageTitle = cleanSeoTitle
      ? cleanSeoTitle.includes(siteName)
        ? cleanSeoTitle
        : `${cleanSeoTitle} | ${siteName}`
      : `${cleanTitle} | ${siteName}`;
    const descSource = sanitizeBrandForSeo(
      article.seoDescription || article.excerpt || article.content || defaultDesc,
      isEn
    );
    const pageDesc = descSource.replace(/\s+/g, ' ').trim().slice(0, 160);
    const imageUrl = toAbsoluteUrl(article.featuredImage, origin);
    const imageAlt = sanitizeBrandForSeo(
      article.imageAlt || article.imageCaption || `${cleanTitle} — ${article.categoryName} | ${siteName}`,
      isEn
    );
    const authorProfile = resolveAuthorProfile(
      article.authorId,
      sanitizeBrandForSeo(article.authorName, isEn),
      article.authorDesignation,
      article.authorBio
    );
    const authorUrl = `${origin}/author/${encodeURIComponent(authorProfile.slug)}`;
    const keywords = Array.from(
      new Set(
        [
          article.categoryName,
          ...(Array.isArray(article.tags) ? article.tags.map((t) => sanitizeBrandForSeo(t, isEn)) : []),
          siteName,
          isEn ? 'Breaking News' : 'বাংলাদেশের খবর',
        ].filter(Boolean)
      )
    ).join(', ');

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
        headline: cleanTitle.slice(0, 110),
        alternativeHeadline: article.subTitle || undefined,
        description: pageDesc,
        url: canonicalUrl,
        isAccessibleForFree: true,
        mainEntityOfPage: {
          '@type': 'WebPage',
          '@id': canonicalUrl,
        },
        datePublished: article.publishedAt,
        dateModified: article.updatedAt || article.publishedAt,
        articleSection: article.categoryName,
        keywords,
        inLanguage: lang === 'bn' ? 'bn-BD' : 'en-US',
        speakable: {
          '@type': 'SpeakableSpecification',
          cssSelector: ['article h1', 'article header p', '.article-key-takeaways'],
        },
        author: {
          '@type': 'Person',
          name: authorProfile.name,
          jobTitle: authorProfile.designation,
          url: authorUrl,
        },
        publisher: {
          '@type': 'NewsMediaOrganization',
          name: siteName,
          alternateName: isEn ? 'সংবাদী' : 'Sangbadi',
          url: origin,
          publishingPrinciples: `${origin}/editorial-policy`,
          correctionsPolicy: `${origin}/corrections-policy`,
          logo: {
            '@type': 'ImageObject',
            url: ogLogoUrl,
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
            name: cleanTitle,
            item: canonicalUrl,
          },
        ],
      },
    ]);
    return;
  }

  const routeMeta = ROUTE_SEO_COPY[route];
  const pageTitle =
    route === 'category' && category
      ? `${category.name} | ${siteName}`
      : routeMeta
        ? `${isEn ? routeMeta.enTitle : routeMeta.bnTitle} | ${siteName}`
        : `${siteName} | ${defaultTagline}`;

  const pageDesc =
    route === 'category' && category?.description
      ? sanitizeBrandForSeo(category.description, isEn).slice(0, 160)
      : routeMeta
        ? (isEn ? routeMeta.enDesc : routeMeta.bnDesc).slice(0, 160)
        : defaultDesc.slice(0, 160);

  const pageKeywords = Array.from(
    new Set([
      siteName,
      isEn ? 'Sangbadi News' : 'সংবাদী',
      ...(category?.name ? [category.name] : []),
      ...(routeMeta ? (isEn ? routeMeta.enKeywords : routeMeta.bnKeywords) : []),
      isEn
        ? 'Bangladesh News, Bangla News, Dhaka News, Breaking News, National, Politics, Economy, Sports, Sangbadi'
        : 'বাংলা সংবাদ, বাংলাদেশের খবর, সর্বশেষ সংবাদ, ব্রেকিং নিউজ, আজকের খবর, জাতীয়, রাজনীতি, অর্থনীতি, খেলাধুলা, চাকরি, ই-পেপার',
    ])
  ).join(', ');

  const logoImage = toAbsoluteUrl(
    '/assets/aistudio/Bangladesh_News_Banner_with_River_Sunrise_aa821fe4.png',
    origin
  );

  document.title = pageTitle;
  upsertCanonical(canonicalUrl);
  upsertMetaTag('name', 'description', pageDesc);
  upsertMetaTag('name', 'keywords', pageKeywords);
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

  const jsonLdNodes: Record<string, unknown>[] = [
    {
      '@context': 'https://schema.org',
      '@type': 'NewsMediaOrganization',
      name: siteName,
      alternateName: isEn ? 'সংবাদী' : settings.siteNameEn || 'Sangbadi',
      url: origin,
      publishingPrinciples: `${origin}/editorial-policy`,
      correctionsPolicy: `${origin}/corrections-policy`,
      logo: {
        '@type': 'ImageObject',
        url: ogLogoUrl,
      },
      description: pageDesc,
      sameAs: [
        settings.facebookUrl,
        settings.xUrl,
        settings.youtubeUrl,
        settings.instagramUrl,
        settings.telegramUrl,
      ].filter((u) => typeof u === 'string' && /^https?:\/\//i.test(u)),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: siteName,
      alternateName: isEn ? 'সংবাদী' : 'Sangbadi',
      url: origin,
      inLanguage: lang === 'bn' ? 'bn-BD' : 'en-US',
      potentialAction: {
        '@type': 'SearchAction',
        target: `${origin}/search?q={search_term_string}`,
        'query-input': 'required name=search_term_string',
      },
    },
  ];

  if (route !== 'home') {
    const label =
      route === 'category' && category
        ? category.name
        : routeMeta
          ? isEn
            ? routeMeta.enTitle
            : routeMeta.bnTitle
          : siteName;
    jsonLdNodes.push({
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
          name: label,
          item: canonicalUrl,
        },
      ],
    });
  }

  upsertJsonLd(jsonLdNodes);
}
