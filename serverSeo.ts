import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface SeoArticleInput {
  id: string;
  title: string;
  slug: string;
  categoryId?: string;
  categoryName?: string;
  publishedAt?: string;
  excerpt?: string;
  featuredImage?: string;
  imageCaption?: string;
  imageAlt?: string;
  seoTitle?: string;
  seoDescription?: string;
  tags?: string[];
  authorName?: string;
}

export interface GoogleSubmissionRecord {
  articleId: string;
  title: string;
  slug: string;
  url: string;
  submittedAt: string;
  websubNotified: boolean;
  websubStatus: number | null;
  indexingApiNotified: boolean;
  indexingApiStatus: number | null;
}

interface HydratedSeoCache {
  ts: number;
  articles: SeoArticleInput[];
}

let hydratedCache: HydratedSeoCache | null = null;
const HYDRATED_TTL_MS = 30_000;

const CATEGORY_RASTER_FALLBACKS: Record<string, string> = {
  bangladesh: '/src/assets/images/hero_dhaka_metro_1795069583224.jpg',
  politics: '/src/assets/images/politics_parliament_1795069582288.jpg',
  international: '/src/assets/images/international_summit_1795069582862.jpg',
  economy: '/src/assets/images/business_chattogram_port_1795069583082.jpg',
  business: '/src/assets/images/business_chattogram_port_1795069583082.jpg',
  sports: '/src/assets/images/sports_cricket_1795069582822.jpg',
  entertainment: '/src/assets/images/entertainment_cinema_1795069582717.jpg',
  tech: '/src/assets/images/tech_dhaka_lab_1795069582524.jpg',
  lifestyle: '/src/assets/images/health_campus_feature_1795069582713.jpg',
  education: '/src/assets/images/health_campus_feature_1795069582713.jpg',
  opinion: '/src/assets/images/politics_parliament_1795069582288.jpg',
  jobs: '/src/assets/images/business_chattogram_port_1795069583082.jpg',
};

function getSafeStoragePath(baseDir: string, filename: string): string {
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(resolvedBase, filename);
  if (!resolvedTarget.startsWith(resolvedBase + path.sep)) {
    throw new Error('Invalid storage path');
  }
  return resolvedTarget;
}

function escapeXml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function sanitizeSeoBrand(raw: string | undefined): string {
  if (!raw) return '';
  return raw
    .replace(/দেশকথনের/g, 'সংবাদীর')
    .replace(/দেশকথন-এর/g, 'সংবাদী-র')
    .replace(/দেশকথন-এ/g, 'সংবাদী-তে')
    .replace(/দেশকথন/g, 'সংবাদী')
    .replace(/DeshKothon|Deshkothon/gi, 'সংবাদী');
}

function safeHttpBase(raw: string): string {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString().replace(/\/+$/, '');
    }
  } catch {
    // ignore
  }
  return 'https://sangbadi.com';
}

export function resolveAbsoluteImageUrl(rawImg: string | undefined, base: string): string {
  const clean = (rawImg || '').trim();
  if (!clean) {
    return `${base}/assets/aistudio/Bangladesh_News_Banner_with_River_Sunrise_aa821fe4.png`;
  }
  if (/^https?:\/\//i.test(clean)) return clean;
  const rel = clean.startsWith('/') ? clean : `/${clean}`;
  return `${base}${rel}`;
}

export function resolveAbsoluteRasterShareImageUrl(
  rawImg: string | undefined,
  categoryId: string | undefined,
  base: string
): string {
  const clean = (rawImg || '').trim();
  const isSvgOrEmpty =
    !clean ||
    clean === '/assets/aistudio/Bangladesh_News_Banner_with_River_Sunrise_aa821fe4.png' ||
    clean === '/default-article.png' ||
    clean === '/logo.png' ||
    clean === '/footer-logo.png' ||
    /\.svg(\?.*)?$/i.test(clean);

  if (isSvgOrEmpty) {
    const fallback =
      (categoryId && CATEGORY_RASTER_FALLBACKS[categoryId]) ||
      '/assets/aistudio/Bangladesh_News_Banner_with_River_Sunrise_aa821fe4.png';
    return `${base}${fallback}`;
  }
  return resolveAbsoluteImageUrl(clean, base);
}

function readJsonArraySafe<T>(filePath: string): T[] {
  if (!fs.existsSync(filePath)) return [];
  try {
    const raw = fs.readFileSync(filePath, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

export function readGoogleSubmissions(baseDir: string): GoogleSubmissionRecord[] {
  const runtimePath = getSafeStoragePath(baseDir, 'google-submissions.json');
  const runtimeList = readJsonArraySafe<GoogleSubmissionRecord>(runtimePath);
  if (runtimeList.length > 0) return runtimeList;

  const repoPath = path.resolve(__dirname, 'generated-media', 'google-submissions.json');
  return readJsonArraySafe<GoogleSubmissionRecord>(repoPath);
}

function writeGoogleSubmissions(baseDir: string, records: GoogleSubmissionRecord[]): void {
  fs.mkdirSync(baseDir, { recursive: true });
  const filePath = getSafeStoragePath(baseDir, 'google-submissions.json');
  const tmpPath = `${filePath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(records.slice(0, 300), null, 2), 'utf-8');
  fs.renameSync(tmpPath, filePath);
}

export function readRecentSeoArticles(baseDir: string): SeoArticleInput[] {
  const runtimePath = getSafeStoragePath(baseDir, 'recent-articles-seo.json');
  const runtimeItems = readJsonArraySafe<SeoArticleInput>(runtimePath);
  const repoSeoPath = path.resolve(__dirname, 'generated-media', 'recent-articles-seo.json');
  const repoItems = repoSeoPath !== runtimePath ? readJsonArraySafe<SeoArticleInput>(repoSeoPath) : [];

  const byId = new Map<string, SeoArticleInput>();
  [...runtimeItems, ...repoItems].forEach((a) => {
    if (a?.id && a?.title && !byId.has(a.id)) {
      byId.set(a.id, a);
    }
  });
  return Array.from(byId.values());
}

export function upsertRecentSeoArticles(baseDir: string, incoming: SeoArticleInput[]): void {
  if (incoming.length === 0) return;
  hydratedCache = null;
  try {
    fs.mkdirSync(baseDir, { recursive: true });
    const existing = readRecentSeoArticles(baseDir);
    const byId = new Map<string, SeoArticleInput>();
    [...incoming, ...existing].forEach((a) => {
      if (a.id && a.title && !byId.has(a.id)) {
        byId.set(a.id, a);
      }
    });
    const merged = Array.from(byId.values())
      .sort((a, b) => Date.parse(b.publishedAt || '') - Date.parse(a.publishedAt || ''))
      .slice(0, 250);
    const filePath = getSafeStoragePath(baseDir, 'recent-articles-seo.json');
    const tmpPath = `${filePath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(merged, null, 2), 'utf-8');
    fs.renameSync(tmpPath, filePath);
  } catch {
    // ignore ephemeral write issues
  }
}

function readSeedArticles(): SeoArticleInput[] {
  const candidates = [
    path.resolve(__dirname, 'src', 'data', 'database.json'),
    path.resolve(process.cwd(), 'src', 'data', 'database.json'),
  ];
  for (const candidate of candidates) {
    if (!fs.existsSync(candidate)) continue;
    try {
      const raw = fs.readFileSync(candidate, 'utf-8');
      const parsed = JSON.parse(raw) as { articles?: Array<Record<string, unknown>> };
      if (Array.isArray(parsed.articles)) {
        return parsed.articles
          .filter((a) => a && a.status !== 'draft' && typeof a.id === 'string' && typeof a.title === 'string')
          .map((a) => ({
            id: String(a.id),
            title: String(a.title),
            slug: typeof a.slug === 'string' && a.slug.trim() ? a.slug : String(a.id),
            categoryId: typeof a.categoryId === 'string' ? a.categoryId : undefined,
            categoryName: typeof a.categoryName === 'string' ? a.categoryName : 'সংবাদ',
            publishedAt: typeof a.publishedAt === 'string' ? a.publishedAt : undefined,
            excerpt: typeof a.excerpt === 'string' ? a.excerpt : '',
            featuredImage: typeof a.featuredImage === 'string' ? a.featuredImage : undefined,
            imageCaption: typeof a.imageCaption === 'string' ? a.imageCaption : undefined,
            imageAlt: typeof a.imageAlt === 'string' ? a.imageAlt : undefined,
            seoTitle: typeof a.seoTitle === 'string' ? a.seoTitle : undefined,
            seoDescription: typeof a.seoDescription === 'string' ? a.seoDescription : undefined,
            tags: Array.isArray(a.tags) ? a.tags.map(String) : undefined,
            authorName: typeof a.authorName === 'string' ? a.authorName : undefined,
          }));
      }
    } catch {
      // try next path
    }
  }
  return [];
}

function readFirebaseConfigSafe(): { projectId?: string; firestoreDatabaseId?: string } {
  const candidates = [
    path.resolve(__dirname, 'firebase-applet-config.json'),
    path.resolve(process.cwd(), 'firebase-applet-config.json'),
  ];
  for (const p of candidates) {
    if (!fs.existsSync(p)) continue;
    try {
      return JSON.parse(fs.readFileSync(p, 'utf-8')) as {
        projectId?: string;
        firestoreDatabaseId?: string;
      };
    } catch {
      // ignore
    }
  }
  return {};
}

interface FirestoreFieldValue {
  stringValue?: string;
  arrayValue?: { values?: Array<{ stringValue?: string }> };
}

async function fetchPublishedArticlesFromFirestore(): Promise<SeoArticleInput[]> {
  const cfg = readFirebaseConfigSafe();
  const projectId = cfg.projectId?.trim();
  const databaseId = cfg.firestoreDatabaseId?.trim() || '(default)';
  if (!projectId) return [];

  const endpoint = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId
  )}/databases/${encodeURIComponent(databaseId)}/documents:runQuery`;

  try {
    const resp = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(5500),
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: 'articles' }],
          where: {
            fieldFilter: {
              field: { fieldPath: 'status' },
              op: 'EQUAL',
              value: { stringValue: 'published' },
            },
          },
          limit: 150,
        },
      }),
    });
    if (!resp.ok) return [];
    const rows = (await resp.json()) as Array<{
      document?: { name?: string; fields?: Record<string, FirestoreFieldValue> };
    }>;
    if (!Array.isArray(rows)) return [];

    const out: SeoArticleInput[] = [];
    for (const row of rows) {
      const f = row.document?.fields;
      if (!f) continue;
      const docIdFromName = row.document?.name?.split('/').pop() || '';
      const id = (f.id?.stringValue || docIdFromName).trim();
      const title = (f.title?.stringValue || '').trim();
      if (!id || !title) continue;
      const tags =
        f.tags?.arrayValue?.values?.map((v) => (v.stringValue || '').trim()).filter(Boolean) || [];
      out.push({
        id,
        title,
        slug: (f.slug?.stringValue || id).trim(),
        categoryId: f.categoryId?.stringValue?.trim(),
        categoryName: f.categoryName?.stringValue?.trim() || 'সংবাদ',
        publishedAt: f.publishedAt?.stringValue?.trim(),
        excerpt: sanitizeSeoBrand(f.excerpt?.stringValue?.trim() || ''),
        featuredImage: f.featuredImage?.stringValue?.trim(),
        imageCaption: sanitizeSeoBrand(f.imageCaption?.stringValue?.trim()) || undefined,
        imageAlt: sanitizeSeoBrand(f.imageAlt?.stringValue?.trim()) || undefined,
        seoTitle: sanitizeSeoBrand(f.seoTitle?.stringValue?.trim()) || undefined,
        seoDescription: sanitizeSeoBrand(f.seoDescription?.stringValue?.trim()) || undefined,
        tags: tags.map((t) => sanitizeSeoBrand(t) || t),
        authorName: sanitizeSeoBrand(f.authorName?.stringValue?.trim()) || undefined,
      });
    }
    return out;
  } catch {
    return [];
  }
}

export async function getHydratedSeoArticles(baseDir: string): Promise<SeoArticleInput[]> {
  if (hydratedCache && Date.now() - hydratedCache.ts < HYDRATED_TTL_MS) {
    return hydratedCache.articles;
  }

  const [firestoreItems] = await Promise.all([fetchPublishedArticlesFromFirestore()]);
  const localSeoItems = readRecentSeoArticles(baseDir);
  const seedItems = readSeedArticles();

  const byId = new Map<string, SeoArticleInput>();
  // Priority: live Firestore > recent SEO cache > bundled seed
  for (const item of [...firestoreItems, ...localSeoItems, ...seedItems]) {
    if (!item?.id || !item?.title) continue;
    if (!byId.has(item.id)) {
      byId.set(item.id, item);
    }
  }

  const merged = Array.from(byId.values()).sort(
    (a, b) => (Date.parse(b.publishedAt || '') || 0) - (Date.parse(a.publishedAt || '') || 0)
  );
  hydratedCache = { ts: Date.now(), articles: merged };
  return merged;
}

export async function findPublishedArticleForShare(
  baseDir: string,
  slugOrId: string
): Promise<SeoArticleInput | null> {
  const clean = decodeURIComponent(slugOrId || '').trim();
  if (!clean) return null;
  const all = await getHydratedSeoArticles(baseDir);
  const exact = all.find((a) => a.slug === clean || a.id === clean);
  if (exact) return exact;
  const lower = clean.toLowerCase();
  return all.find((a) => a.slug.toLowerCase() === lower || a.id.toLowerCase() === lower) || null;
}

function buildImageTagXml(item: SeoArticleInput, base: string): string {
  const imgUrl = resolveAbsoluteImageUrl(item.featuredImage, base);
  const imgTitle = (item.imageAlt || item.title).slice(0, 220);
  const imgCaption = (item.imageCaption || item.excerpt || item.title).slice(0, 350);
  return `    <image:image>
      <image:loc>${escapeXml(imgUrl)}</image:loc>
      <image:title>${escapeXml(imgTitle)}</image:title>
      <image:caption>${escapeXml(imgCaption)}</image:caption>
    </image:image>`;
}

export async function buildSitemapXml(
  baseDir: string,
  appBaseUrl: string,
  newsOnly: boolean
): Promise<string> {
  const base = safeHttpBase(appBaseUrl);
  const items = await getHydratedSeoArticles(baseDir);
  const nowIso = new Date().toISOString();

  if (newsOnly) {
    const urls = items
      .slice(0, 120)
      .map((item) => {
        const loc = `${base}/article/${encodeURIComponent(item.slug || item.id)}`;
        const pubDate =
          item.publishedAt && Number.isFinite(Date.parse(item.publishedAt))
            ? new Date(item.publishedAt).toISOString()
            : nowIso;
        const keywords =
          Array.isArray(item.tags) && item.tags.length > 0
            ? `<news:keywords>${escapeXml(item.tags.slice(0, 8).join(', '))}</news:keywords>`
            : '';
        return `  <url>
    <loc>${escapeXml(loc)}</loc>
    <news:news>
      <news:publication>
        <news:name>সংবাদী</news:name>
        <news:language>bn</news:language>
      </news:publication>
      <news:publication_date>${escapeXml(pubDate)}</news:publication_date>
      <news:title>${escapeXml(item.title)}</news:title>${keywords ? `\n      ${keywords}` : ''}
    </news:news>
${buildImageTagXml(item, base)}
  </url>`;
      })
      .join('\n');

    return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:news="http://www.google.com/schemas/sitemap-news/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urls}
</urlset>`;
  }

  const staticRoutes = [
    '',
    '/latest',
    '/breaking',
    '/photos',
    '/videos',
    '/epaper',
    '/opinion',
    '/jobs',
    '/special',
    '/category/bangladesh',
    '/category/politics',
    '/category/international',
    '/category/economy',
    '/category/business',
    '/category/sports',
    '/category/entertainment',
    '/category/tech',
    '/category/lifestyle',
    '/category/education',
    '/category/opinion',
    '/category/religion',
    '/category/jobs',
    '/category/special',
    '/about',
    '/contact',
    '/editorial-policy',
    '/corrections-policy',
    '/privacy-policy',
    '/terms',
    '/ad-policy',
    '/author/rafiqul-islam',
    '/author/nusrat-jahan',
    '/author/mahmud-hasan',
    '/author/farhana-rahman',
    '/author/tanvir-ahmed',
    '/author/sangbadi-editorial-desk',
  ];
  const staticUrls = staticRoutes
    .map(
      (r) => `  <url>
    <loc>${escapeXml(`${base}${r}`)}</loc>
    <lastmod>${escapeXml(nowIso)}</lastmod>
    <changefreq>hourly</changefreq>
  </url>`
    )
    .join('\n');

  const articleUrls = items
    .slice(0, 250)
    .map((item) => {
      const loc = `${base}/article/${encodeURIComponent(item.slug || item.id)}`;
      const lastmod =
        item.publishedAt && Number.isFinite(Date.parse(item.publishedAt))
          ? new Date(item.publishedAt).toISOString()
          : nowIso;
      return `  <url>
    <loc>${escapeXml(loc)}</loc>
    <lastmod>${escapeXml(lastmod)}</lastmod>
    <changefreq>daily</changefreq>
${buildImageTagXml(item, base)}
  </url>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${staticUrls}
${articleUrls}
</urlset>`;
}

export async function buildImageSitemapXml(baseDir: string, appBaseUrl: string): Promise<string> {
  const base = safeHttpBase(appBaseUrl);
  const items = await getHydratedSeoArticles(baseDir);

  const imageEntries = items
    .slice(0, 250)
    .map((item) => {
      const loc = `${base}/article/${encodeURIComponent(item.slug || item.id)}`;
      return `  <url>
    <loc>${escapeXml(loc)}</loc>
${buildImageTagXml(item, base)}
  </url>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${imageEntries}
</urlset>`;
}

export async function buildRssFeedXml(baseDir: string, appBaseUrl: string): Promise<string> {
  const base = safeHttpBase(appBaseUrl);
  const items = await getHydratedSeoArticles(baseDir);

  const itemXml = items
    .slice(0, 60)
    .map((item) => {
      const link = `${base}/article/${encodeURIComponent(item.slug || item.id)}`;
      const imgUrl = resolveAbsoluteImageUrl(item.featuredImage, base);
      const pub =
        item.publishedAt && Number.isFinite(Date.parse(item.publishedAt))
          ? new Date(item.publishedAt).toUTCString()
          : new Date().toUTCString();
      return `    <item>
      <title>${escapeXml(item.seoTitle || item.title)}</title>
      <link>${escapeXml(link)}</link>
      <guid isPermaLink="true">${escapeXml(link)}</guid>
      <pubDate>${escapeXml(pub)}</pubDate>
      <description>${escapeXml(item.seoDescription || item.excerpt || item.title)}</description>
      <category>${escapeXml(item.categoryName || 'সংবাদ')}</category>
      <media:content url="${escapeXml(imgUrl)}" medium="image">
        <media:title>${escapeXml(item.imageAlt || item.title)}</media:title>
        <media:description>${escapeXml(item.imageCaption || item.excerpt || item.title)}</media:description>
      </media:content>
    </item>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"
     xmlns:atom="http://www.w3.org/2005/Atom"
     xmlns:media="http://search.yahoo.com/mrss/">
  <channel>
    <title>সংবাদী</title>
    <link>${escapeXml(base)}</link>
    <description>সত্যের সাথে মানুষের কথা দেশের কথা — বাংলাদেশের শীর্ষস্থানীয় বস্তুনিষ্ঠ বাংলা সংবাদ পোর্টাল</description>
    <language>bn</language>
    <atom:link rel="hub" href="https://pubsubhubbub.appspot.com/" />
    <atom:link rel="self" href="${escapeXml(`${base}/feed.xml`)}" type="application/rss+xml" />
${itemXml}
  </channel>
</rss>`;
}

export async function buildJsonFeedDocument(
  baseDir: string,
  appBaseUrl: string
): Promise<Record<string, unknown>> {
  const base = safeHttpBase(appBaseUrl);
  const items = await getHydratedSeoArticles(baseDir);

  return {
    version: 'https://jsonfeed.org/version/1.1',
    title: 'সংবাদী — বাংলাদেশের বস্তুনিষ্ঠ বাংলা সংবাদ পোর্টাল',
    home_page_url: base,
    feed_url: `${base}/feed.json`,
    description:
      'বাংলাদেশের শীর্ষস্থানীয় আধুনিক ও বস্তুনিষ্ঠ অনলাইন বাংলা সংবাদ পোর্টাল। সত্যের সাথে মানুষের কথা দেশের কথা।',
    language: 'bn-BD',
    icon: `${base}/assets/aistudio/Bengali_News_Globe_Emblem__1__3ee19f52.png`,
    favicon: `${base}/assets/aistudio/Bengali_News_Globe_Emblem__1__3ee19f52.png`,
    items: items.slice(0, 60).map((item) => {
      const url = `${base}/article/${encodeURIComponent(item.slug || item.id)}`;
      return {
        id: url,
        url,
        title: item.seoTitle || item.title,
        summary: item.seoDescription || item.excerpt || item.title,
        image: resolveAbsoluteImageUrl(item.featuredImage, base),
        date_published:
          item.publishedAt && Number.isFinite(Date.parse(item.publishedAt))
            ? new Date(item.publishedAt).toISOString()
            : new Date().toISOString(),
        authors: [{ name: item.authorName || 'সংবাদী সম্পাদকীয় ডেস্ক' }],
        tags: Array.isArray(item.tags) ? item.tags.slice(0, 8) : [],
      };
    }),
  };
}

export const DEFAULT_INDEXNOW_KEY = 'sangbadi-indexnow-2026';

export async function submitToIndexNow(
  appBaseUrl: string,
  urls: string[],
  indexNowKey = DEFAULT_INDEXNOW_KEY
): Promise<{
  ok: boolean;
  status: number | null;
  submittedCount: number;
  endpoint: string;
}> {
  const base = safeHttpBase(appBaseUrl);
  const cleanKey = (indexNowKey || DEFAULT_INDEXNOW_KEY).trim();
  const urlList = urls
    .map((u) => u.trim())
    .filter((u) => /^https?:\/\//i.test(u))
    .slice(0, 100);

  if (urlList.length === 0) {
    return { ok: false, status: null, submittedCount: 0, endpoint: 'https://api.indexnow.org/indexnow' };
  }

  let host = 'sangbadi.com';
  try {
    host = new URL(base).host;
  } catch {
    // ignore
  }

  try {
    const resp = await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      signal: AbortSignal.timeout(8000),
      body: JSON.stringify({
        host,
        key: cleanKey,
        keyLocation: `${base}/${cleanKey}.txt`,
        urlList,
      }),
    });
    return {
      ok: resp.ok || resp.status === 202,
      status: resp.status,
      submittedCount: urlList.length,
      endpoint: 'https://api.indexnow.org/indexnow',
    };
  } catch {
    return {
      ok: false,
      status: null,
      submittedCount: urlList.length,
      endpoint: 'https://api.indexnow.org/indexnow',
    };
  }
}

export async function submitArticlesToGoogleServices(
  baseDir: string,
  articles: SeoArticleInput[],
  appBaseUrl: string
): Promise<{
  submitted: GoogleSubmissionRecord[];
  websubNotified: boolean;
  indexingApiConfigured: boolean;
}> {
  const base = safeHttpBase(appBaseUrl);
  upsertRecentSeoArticles(baseDir, articles);

  // 1. Automatically notify Google WebSub hub for feed, news sitemap, main sitemap & image sitemap
  let websubNotified = false;
  let websubStatus: number | null = null;
  for (const hubTarget of [
    `${base}/feed.xml`,
    `${base}/news-sitemap.xml`,
    `${base}/image-sitemap.xml`,
    `${base}/sitemap.xml`,
  ]) {
    try {
      const formBody = new URLSearchParams({
        'hub.mode': 'publish',
        'hub.url': hubTarget,
      });
      const resp = await fetch('https://pubsubhubbub.appspot.com/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: formBody.toString(),
        signal: AbortSignal.timeout(7000),
      });
      websubStatus = resp.status;
      if (resp.ok || resp.status === 204) {
        websubNotified = true;
      }
    } catch {
      // ignore transient external hub timeout
    }
  }

  // 2. Optional Google Search Console Indexing API if access token is configured
  const indexingToken = process.env.GOOGLE_INDEXING_ACCESS_TOKEN?.trim() || '';
  const indexingApiConfigured = Boolean(indexingToken);

  const existingLogs = readGoogleSubmissions(baseDir);
  const newLogs: GoogleSubmissionRecord[] = [];
  const submittedAt = new Date().toISOString();

  for (const art of articles) {
    const url = `${base}/article/${encodeURIComponent(art.slug || art.id)}`;
    let indexingApiNotified = false;
    let indexingApiStatus: number | null = null;

    if (indexingToken) {
      try {
        const idxResp = await fetch('https://indexing.googleapis.com/v3/urlNotifications:publish', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${indexingToken}`,
          },
          body: JSON.stringify({
            url,
            type: 'URL_UPDATED',
          }),
          signal: AbortSignal.timeout(7000),
        });
        indexingApiStatus = idxResp.status;
        indexingApiNotified = idxResp.ok;
      } catch {
        // ignore transient network error
      }
    }

    newLogs.push({
      articleId: art.id,
      title: art.title,
      slug: art.slug || art.id,
      url,
      submittedAt,
      websubNotified,
      websubStatus,
      indexingApiNotified,
      indexingApiStatus,
    });
  }

  const submittedIds = new Set(newLogs.map((r) => r.articleId));
  const mergedLogs = [
    ...newLogs,
    ...existingLogs.filter((old) => !submittedIds.has(old.articleId)),
  ];
  try {
    writeGoogleSubmissions(baseDir, mergedLogs);
  } catch {
    // ignore read-only fs errors
  }

  return {
    submitted: newLogs,
    websubNotified,
    indexingApiConfigured,
  };
}
