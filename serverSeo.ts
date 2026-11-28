import fs from 'node:fs';
import path from 'node:path';

export interface SeoArticleInput {
  id: string;
  title: string;
  slug: string;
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

function safeHttpBase(raw: string): string {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString().replace(/\/+$/, '');
    }
  } catch {
    // ignore
  }
  return 'https://deshkothon.vercel.app';
}

function resolveAbsoluteImageUrl(rawImg: string | undefined, base: string): string {
  const clean = (rawImg || '').trim();
  if (!clean) return `${base}/default-article.png`;
  if (/^https?:\/\//i.test(clean)) return clean;
  const rel = clean.startsWith('/') ? clean : `/${clean}`;
  return `${base}${rel}`;
}

export function readGoogleSubmissions(baseDir: string): GoogleSubmissionRecord[] {
  const filePath = getSafeStoragePath(baseDir, 'google-submissions.json');
  if (!fs.existsSync(filePath)) return [];
  try {
    const raw = fs.readFileSync(filePath, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as GoogleSubmissionRecord[]) : [];
  } catch {
    return [];
  }
}

function writeGoogleSubmissions(baseDir: string, records: GoogleSubmissionRecord[]): void {
  fs.mkdirSync(baseDir, { recursive: true });
  const filePath = getSafeStoragePath(baseDir, 'google-submissions.json');
  const tmpPath = `${filePath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(records.slice(0, 300), null, 2), 'utf-8');
  fs.renameSync(tmpPath, filePath);
}

export function readRecentSeoArticles(baseDir: string): SeoArticleInput[] {
  const filePath = getSafeStoragePath(baseDir, 'recent-articles-seo.json');
  if (!fs.existsSync(filePath)) return [];
  try {
    const raw = fs.readFileSync(filePath, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SeoArticleInput[]) : [];
  } catch {
    return [];
  }
}

export function upsertRecentSeoArticles(baseDir: string, incoming: SeoArticleInput[]): void {
  if (incoming.length === 0) return;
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

export function buildSitemapXml(baseDir: string, appBaseUrl: string, newsOnly: boolean): string {
  const base = safeHttpBase(appBaseUrl);
  const items = readRecentSeoArticles(baseDir);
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
        const keywords = Array.isArray(item.tags) && item.tags.length > 0
          ? `<news:keywords>${escapeXml(item.tags.slice(0, 8).join(', '))}</news:keywords>`
          : '';
        return `  <url>
    <loc>${escapeXml(loc)}</loc>
    <news:news>
      <news:publication>
        <news:name>DeshKothon</news:name>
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

  const staticRoutes = ['', '/latest', '/breaking', '/photos', '/videos', '/epaper'];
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

export function buildImageSitemapXml(baseDir: string, appBaseUrl: string): string {
  const base = safeHttpBase(appBaseUrl);
  const items = readRecentSeoArticles(baseDir);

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

export function buildRssFeedXml(baseDir: string, appBaseUrl: string): string {
  const base = safeHttpBase(appBaseUrl);
  const items = readRecentSeoArticles(baseDir);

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
    <title>দেশকথন (DeshKothon)</title>
    <link>${escapeXml(base)}</link>
    <description>সত্যের সাথে মানুষের কথা — সর্বশেষ বাংলা সংবাদ</description>
    <language>bn</language>
    <atom:link rel="hub" href="https://pubsubhubbub.appspot.com/" />
    <atom:link rel="self" href="${escapeXml(`${base}/feed.xml`)}" type="application/rss+xml" />
${itemXml}
  </channel>
</rss>`;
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
  writeGoogleSubmissions(baseDir, mergedLogs);

  return {
    submitted: newLogs,
    websubNotified,
    indexingApiConfigured,
  };
}
