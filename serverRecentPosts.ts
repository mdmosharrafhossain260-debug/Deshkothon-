import dns from 'node:dns/promises';
import net from 'node:net';

export interface DiscoveredPost {
  title: string;
  url: string;
  publishedAtIso: string;
  publishedMs: number;
  minutesAgo: number;
  excerpt: string;
  sourceMethod: string;
}

export interface RecentPostsCheckResult {
  website: string;
  checkedUrl: string;
  checkedAtIso: string;
  windowMinutes: number;
  countLast60Min: number;
  postsLast60Min: DiscoveredPost[];
  latestPostsSample: DiscoveredPost[];
  checkedSources: string[];
}

const MAX_BODY_BYTES = 2 * 1024 * 1024;
const REQUEST_TIMEOUT_MS = 7000;
const MAX_SITE_CHECK_MS = 11500;
const ONE_HOUR_MS = 60 * 60 * 1000;
const CLOCK_SKEW_BUFFER_MS = 15 * 60 * 1000;

function isPrivateOrBlockedIpv4(ip: string): boolean {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT 100.64.0.0/10
  if (a === 127) return true; // loopback 127.0.0.0/8
  if (a === 169 && b === 254) return true; // link-local / cloud metadata 169.254.0.0/16
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a === 192 && b === 0 && parts[2] === 0) return true;
  if (a === 198 && (b === 18 || b === 19)) return true; // benchmark
  if (a >= 224) return true; // multicast & reserved
  return false;
}

function isPrivateOrBlockedIpv6(ip: string): boolean {
  const normalized = ip.toLowerCase();
  if (normalized === '::' || normalized === '::1') return true;
  if (normalized.startsWith('::ffff:')) {
    return isPrivateOrBlockedIpv4(normalized.slice(7));
  }
  if (normalized.startsWith('fe8') || normalized.startsWith('fe9') || normalized.startsWith('fea') || normalized.startsWith('feb')) {
    return true; // link-local fe80::/10
  }
  if (normalized.startsWith('fc') || normalized.startsWith('fd')) {
    return true; // unique local fc00::/7
  }
  if (normalized.startsWith('ff')) {
    return true; // multicast ff00::/8
  }
  return false;
}

function isBlockedIp(ip: string): boolean {
  const kind = net.isIP(ip);
  if (kind === 4) return isPrivateOrBlockedIpv4(ip);
  if (kind === 6) return isPrivateOrBlockedIpv6(ip);
  return true;
}

export async function assertSafeExternalUrl(rawInput: string): Promise<URL> {
  let candidate = rawInput.trim();
  if (!candidate) {
    throw new Error('অনুগ্রহ করে একটি বৈধ ওয়েবসাইট লিংক লিখুন।');
  }
  if (!/^https?:\/\//i.test(candidate)) {
    candidate = `https://${candidate}`;
  }

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    throw new Error('ওয়েবসাইটের লিংকটি সঠিক নয়। যেমন: https://example.com');
  }

  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new Error('শুধুমাত্র http বা https ওয়েবসাইট লিংক সমর্থিত।');
  }
  if (parsed.username || parsed.password) {
    throw new Error('লিংকে ইউজারনেম বা পাসওয়ার্ড থাকা যাবে না।');
  }
  if (parsed.port && !['80', '443'].includes(parsed.port)) {
    throw new Error('অসমর্থিত পোর্ট নম্বর ব্যবহার করা হয়েছে।');
  }

  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    throw new Error('লোকাল বা প্রাইভেট ঠিকানা অনুমোদিত নয়।');
  }

  if (net.isIP(host)) {
    if (isBlockedIp(host)) {
      throw new Error('প্রাইভেট বা লোকাল আইপি ঠিকানা অনুমোদিত নয়।');
    }
    return parsed;
  }

  const records = await dns.lookup(host, { all: true });
  if (!records || records.length === 0) {
    throw new Error('ওয়েবসাইটটির ডোমেইন খুঁজে পাওয়া যায়নি।');
  }
  for (const rec of records) {
    if (isBlockedIp(rec.address)) {
      throw new Error('প্রাইভেট নেটওয়ার্ক ঠিকানায় প্রবেশ অনুমোদিত নয়।');
    }
  }
  return parsed;
}

async function fetchSafeText(
  initialUrl: URL,
  acceptHeader = 'text/html,application/xhtml+xml,application/xml,application/rss+xml,application/atom+xml,application/json;q=0.9,*/*;q=0.8',
  timeoutMs = REQUEST_TIMEOUT_MS
): Promise<{ finalUrl: URL; contentType: string; text: string } | null> {
  let currentUrl = initialUrl;
  for (let hop = 0; hop < 6; hop++) {
    const res = await fetch(currentUrl.toString(), {
      method: 'GET',
      redirect: 'manual',
      signal: AbortSignal.timeout(timeoutMs),
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        Accept: acceptHeader,
        'Accept-Language': 'bn-BD,bn;q=0.95,en-US;q=0.85,en;q=0.75',
      },
    });

    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get('location');
      if (!loc) return null;
      const nextRaw = new URL(loc, currentUrl).toString();
      currentUrl = await assertSafeExternalUrl(nextRaw);
      continue;
    }

    if (!res.ok) return null;

    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    const reader = res.body?.getReader();
    if (!reader) {
      const text = (await res.text()).slice(0, MAX_BODY_BYTES);
      return { finalUrl: currentUrl, contentType, text };
    }

    const chunks: Uint8Array[] = [];
    let total = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        if (total + value.byteLength > MAX_BODY_BYTES) {
          const allowed = value.slice(0, MAX_BODY_BYTES - total);
          chunks.push(allowed);
          total += allowed.byteLength;
          try {
            await reader.cancel();
          } catch {
            // ignore
          }
          break;
        }
        chunks.push(value);
        total += value.byteLength;
      }
    }
    const merged = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      merged.set(chunk, offset);
      offset += chunk.byteLength;
    }
    const text = new TextDecoder('utf-8', { fatal: false }).decode(merged);
    return { finalUrl: currentUrl, contentType, text };
  }
  return null;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/gi, '$1')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, ' ')
    .replace(/&#(\d+);/g, (_m, dec) => {
      const code = Number(dec);
      return Number.isFinite(code) && code > 0 && code < 0x10ffff ? String.fromCodePoint(code) : '';
    })
    .replace(/&#x([0-9a-f]+);/gi, (_m, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 && code < 0x10ffff ? String.fromCodePoint(code) : '';
    });
}

function stripTagsAndClean(raw: string, maxLen = 280): string {
  const decoded = decodeHtmlEntities(raw);
  return decoded
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function toSafeHttpUrl(rawUrl: string, baseUrl: URL): string | null {
  try {
    const resolved = new URL(rawUrl.trim(), baseUrl);
    if (!['http:', 'https:'].includes(resolved.protocol)) return null;
    return resolved.toString();
  } catch {
    return null;
  }
}

const BN_DIGITS: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

function bnDigitsToAscii(str: string): string {
  return str.replace(/[০-৯]/g, (ch) => BN_DIGITS[ch] ?? ch);
}

const BN_MONTH_MAP: Array<[RegExp, string]> = [
  [/জানু(?:য়ারি|য়ারি|য়ারী|য়ারী)/g, 'January'],
  [/ফেব্রু(?:য়ারি|য়ারি|য়ারী|য়ারী)/g, 'February'],
  [/মার্চ/g, 'March'],
  [/এপ্রিল/g, 'April'],
  [/মে/g, 'May'],
  [/জুন/g, 'June'],
  [/জুলাই/g, 'July'],
  [/আগ(?:স্ট|ষ্ট)/g, 'August'],
  [/সেপ্টেম্বর/g, 'September'],
  [/অক্টোবর/g, 'October'],
  [/নভেম্বর/g, 'November'],
  [/ডিসেম্বর/g, 'December'],
];

function parseTimestampMs(raw: string, nowMs: number): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  let ascii = bnDigitsToAscii(trimmed);

  // Relative English & Bengali: "just now", "5m ago", "12 মি. আগে", "১৫ মিনিট পূর্বে", "১ ঘণ্টা আগে"
  if (/^(just now|moments? ago|a few seconds ago|এইমাত্র|কিছুক্ষণ আগে|সদ্য|এখনই)$/i.test(ascii)) {
    return nowMs - 30_000;
  }
  const relSecEn = ascii.match(/(\d+)\s*(?:seconds?|secs?|s)\s*(?:ago)?/i);
  if (relSecEn && /\bago\b/i.test(ascii)) {
    return nowMs - Number(relSecEn[1]) * 1000;
  }
  const relMinEn = ascii.match(/(\d+)\s*(?:minutes?|mins?|m)\s*ago/i);
  if (relMinEn) {
    return nowMs - Number(relMinEn[1]) * 60_000;
  }
  const relHrEn = ascii.match(/(\d+)\s*(?:hours?|hrs?|h)\s*ago/i);
  if (relHrEn) {
    return nowMs - Number(relHrEn[1]) * 3_600_000;
  }

  const relSecBn = ascii.match(/(\d+)\s*(?:সেকেন্ড|সে\.?)\s*(?:আগে|পূর্বে)/);
  if (relSecBn) {
    return nowMs - Number(relSecBn[1]) * 1000;
  }
  const relMinBn = ascii.match(/(\d+)\s*(?:মিনিট|মি\.?)\s*(?:আগে|পূর্বে)/);
  if (relMinBn) {
    return nowMs - Number(relMinBn[1]) * 60_000;
  }
  const relHrBn = ascii.match(/(\d+)\s*(?:ঘণ্টা|ঘন্টা|ঘ\.?)\s*(?:আগে|পূর্বে)/);
  if (relHrBn) {
    return nowMs - Number(relHrBn[1]) * 3_600_000;
  }

  // Translate Bengali calendar month names and AM/PM markers if present
  for (const [pattern, enMonth] of BN_MONTH_MAP) {
    ascii = ascii.replace(pattern, enMonth);
  }
  ascii = ascii
    .replace(/প্রকাশ\s*[:：]\s*/g, '')
    .replace(/আপডেট\s*[:：]\s*/g, '')
    .replace(/এএম/g, 'AM')
    .replace(/পিএম/g, 'PM')
    .replace(/\s+/g, ' ')
    .trim();

  // Check if string has explicit timezone indicator (Z, GMT, UTC, +HH:MM, -HH:MM, +HHMM)
  const hasExplicitTz = /(?:Z|GMT|UTC|[+-]\d{2}:?\d{2})$/i.test(ascii) || /\b(?:GMT|UTC)\b/i.test(ascii);

  // If no explicit timezone on a Bangladesh portal timestamp (e.g. "2026-12-07 22:10:00" or "7 December 2026, 22:10"),
  // Node parses naive dates as UTC, which can falsely look 6 hours in the future for Dhaka (UTC+6).
  // Try Dhaka (+06:00) when naive parse looks in the future or matches common SQL/ISO naive formats.
  const naiveSqlOrIso = /^\d{4}-\d{2}-\d{2}[T\s]\d{2}:\d{2}(?::\d{2})?$/.test(ascii);
  if (naiveSqlOrIso) {
    const dhakaMs = Date.parse(`${ascii.replace(' ', 'T')}+06:00`);
    if (!Number.isNaN(dhakaMs)) return dhakaMs;
  }

  const parsed = Date.parse(ascii);
  if (!Number.isNaN(parsed)) {
    if (!hasExplicitTz && parsed > nowMs + CLOCK_SKEW_BUFFER_MS) {
      const dhakaAdjusted = Date.parse(`${ascii} GMT+0600`);
      if (!Number.isNaN(dhakaAdjusted) && dhakaAdjusted <= nowMs + CLOCK_SKEW_BUFFER_MS) {
        return dhakaAdjusted;
      }
    }
    return parsed;
  }

  // Handle "DD Month YYYY, HH:MM" -> strip comma and parse as Dhaka (+06:00)
  const dmMatch = ascii.match(/(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})(?:[,.\s]+(\d{1,2}:\d{2}(?::\d{2})?(?:\s*[AP]M)?))?/i);
  if (dmMatch) {
    const candidate = `${dmMatch[2]} ${dmMatch[1]}, ${dmMatch[3]} ${dmMatch[4] || '00:00'} GMT+0600`;
    const ms = Date.parse(candidate);
    if (!Number.isNaN(ms)) return ms;
  }

  return null;
}

function extractXmlTag(block: string, tagNames: string[]): string {
  for (const tag of tagNames) {
    const escaped = tag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`<${escaped}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${escaped}>`, 'i');
    const match = block.match(re);
    if (match && match[1]) return match[1].trim();
  }
  return '';
}

function parseRssOrAtom(xml: string, baseUrl: URL, nowMs: number, sourceLabel: string): DiscoveredPost[] {
  const posts: DiscoveredPost[] = [];

  // RSS 2.0 <item>
  const itemMatches = xml.match(/<item\b[^>]*>[\s\S]*?<\/item>/gi) || [];
  for (const block of itemMatches.slice(0, 80)) {
    const title = stripTagsAndClean(extractXmlTag(block, ['title']), 240);
    const rawLink = stripTagsAndClean(extractXmlTag(block, ['link', 'guid']), 500);
    const dateRaw = stripTagsAndClean(
      extractXmlTag(block, ['pubDate', 'dc:date', 'published', 'updated']),
      100
    );
    const desc = stripTagsAndClean(
      extractXmlTag(block, ['description', 'content:encoded', 'summary']),
      220
    );
    const ms = parseTimestampMs(dateRaw, nowMs);
    const safeUrl = toSafeHttpUrl(rawLink, baseUrl);
    if (title && safeUrl && ms !== null) {
      posts.push({
        title,
        url: safeUrl,
        publishedAtIso: new Date(ms).toISOString(),
        publishedMs: ms,
        minutesAgo: Math.max(0, Math.round((nowMs - ms) / 60_000)),
        excerpt: desc,
        sourceMethod: sourceLabel,
      });
    }
  }

  // Atom <entry>
  const entryMatches = xml.match(/<entry\b[^>]*>[\s\S]*?<\/entry>/gi) || [];
  for (const block of entryMatches.slice(0, 80)) {
    const title = stripTagsAndClean(extractXmlTag(block, ['title']), 240);
    const linkAttrMatch = block.match(/<link\b[^>]*href=["']([^"']+)["'][^>]*>/i);
    const rawLink = linkAttrMatch?.[1] || stripTagsAndClean(extractXmlTag(block, ['id']), 500);
    const dateRaw = stripTagsAndClean(
      extractXmlTag(block, ['published', 'updated', 'dc:date']),
      100
    );
    const desc = stripTagsAndClean(extractXmlTag(block, ['summary', 'content']), 220);
    const ms = parseTimestampMs(dateRaw, nowMs);
    const safeUrl = toSafeHttpUrl(rawLink, baseUrl);
    if (title && safeUrl && ms !== null) {
      posts.push({
        title,
        url: safeUrl,
        publishedAtIso: new Date(ms).toISOString(),
        publishedMs: ms,
        minutesAgo: Math.max(0, Math.round((nowMs - ms) / 60_000)),
        excerpt: desc,
        sourceMethod: sourceLabel,
      });
    }
  }

  // News Sitemap <url>
  const urlMatches = xml.match(/<url\b[^>]*>[\s\S]*?<\/url>/gi) || [];
  for (const block of urlMatches.slice(0, 100)) {
    const rawLink = stripTagsAndClean(extractXmlTag(block, ['loc']), 500);
    const title =
      stripTagsAndClean(extractXmlTag(block, ['news:title', 'image:title']), 240) ||
      (() => {
        try {
          const seg = new URL(rawLink).pathname.split('/').filter(Boolean).pop() || '';
          return decodeURIComponent(seg).replace(/[-_]+/g, ' ').trim();
        } catch {
          return '';
        }
      })();
    const dateRaw = stripTagsAndClean(
      extractXmlTag(block, ['news:publication_date', 'lastmod']),
      100
    );
    const ms = parseTimestampMs(dateRaw, nowMs);
    const safeUrl = toSafeHttpUrl(rawLink, baseUrl);
    if (title && safeUrl && ms !== null) {
      posts.push({
        title,
        url: safeUrl,
        publishedAtIso: new Date(ms).toISOString(),
        publishedMs: ms,
        minutesAgo: Math.max(0, Math.round((nowMs - ms) / 60_000)),
        excerpt: '',
        sourceMethod: 'News Sitemap',
      });
    }
  }

  return posts;
}

function parseWpJson(rawText: string, baseUrl: URL, nowMs: number): DiscoveredPost[] {
  try {
    const data = JSON.parse(rawText);
    if (!Array.isArray(data)) return [];
    const posts: DiscoveredPost[] = [];
    for (const item of data.slice(0, 40)) {
      if (!item || typeof item !== 'object') continue;
      const obj = item as Record<string, unknown>;
      const titleObj = obj.title as { rendered?: unknown } | string | undefined;
      const rawTitle =
        typeof titleObj === 'string'
          ? titleObj
          : typeof titleObj?.rendered === 'string'
          ? titleObj.rendered
          : '';
      const title = stripTagsAndClean(rawTitle, 240);
      const rawLink = typeof obj.link === 'string' ? obj.link : '';
      const dateRaw =
        typeof obj.date_gmt === 'string'
          ? `${obj.date_gmt.endsWith('Z') ? obj.date_gmt : `${obj.date_gmt}Z`}`
          : typeof obj.date === 'string'
          ? obj.date
          : '';
      const excerptObj = obj.excerpt as { rendered?: unknown } | string | undefined;
      const rawExcerpt =
        typeof excerptObj === 'string'
          ? excerptObj
          : typeof excerptObj?.rendered === 'string'
          ? excerptObj.rendered
          : '';
      const excerpt = stripTagsAndClean(rawExcerpt, 220);
      const ms = parseTimestampMs(dateRaw, nowMs);
      const safeUrl = toSafeHttpUrl(rawLink, baseUrl);
      if (title && safeUrl && ms !== null) {
        posts.push({
          title,
          url: safeUrl,
          publishedAtIso: new Date(ms).toISOString(),
          publishedMs: ms,
          minutesAgo: Math.max(0, Math.round((nowMs - ms) / 60_000)),
          excerpt,
          sourceMethod: 'WordPress API',
        });
      }
    }
    return posts;
  } catch {
    return [];
  }
}

function collectJsonLdNodes(node: unknown, out: Record<string, unknown>[]) {
  if (!node) return;
  if (Array.isArray(node)) {
    for (const item of node) collectJsonLdNodes(item, out);
    return;
  }
  if (typeof node === 'object') {
    const obj = node as Record<string, unknown>;
    out.push(obj);
    if (obj['@graph']) collectJsonLdNodes(obj['@graph'], out);
    if (obj.itemListElement) collectJsonLdNodes(obj.itemListElement, out);
    if (obj.item) collectJsonLdNodes(obj.item, out);
  }
}

function parseHtmlPosts(html: string, baseUrl: URL, nowMs: number): {
  posts: DiscoveredPost[];
  feedLinks: string[];
} {
  const posts: DiscoveredPost[] = [];
  const feedLinks: string[] = [];

  // 1. Discover RSS/Atom links in <head>
  const linkTags = html.match(/<link\b[^>]+>/gi) || [];
  for (const tag of linkTags) {
    if (/(application\/rss\+xml|application\/atom\+xml)/i.test(tag)) {
      const hrefMatch = tag.match(/href=["']([^"']+)["']/i);
      if (hrefMatch?.[1]) {
        const safe = toSafeHttpUrl(hrefMatch[1], baseUrl);
        if (safe && !feedLinks.includes(safe)) feedLinks.push(safe);
      }
    }
  }

  // 2. JSON-LD NewsArticle / Article / BlogPosting
  const ldScripts = html.match(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi) || [];
  for (const script of ldScripts) {
    const inner = script.replace(/^<script[^>]*>/i, '').replace(/<\/script>$/i, '').trim();
    try {
      const json = JSON.parse(inner);
      const nodes: Record<string, unknown>[] = [];
      collectJsonLdNodes(json, nodes);
      for (const n of nodes) {
        const typeStr = String(n['@type'] || '');
        if (!/(Article|NewsArticle|BlogPosting|ReportageNewsArticle)/i.test(typeStr)) continue;
        const rawTitle = String(n.headline || n.name || '');
        const rawUrl = String(
          (typeof n.url === 'string' && n.url) ||
            (typeof n.mainEntityOfPage === 'string' && n.mainEntityOfPage) ||
            ''
        );
        const dateStr = String(n.datePublished || n.dateCreated || n.dateModified || '');
        const title = stripTagsAndClean(rawTitle, 240);
        const safeUrl = toSafeHttpUrl(rawUrl || baseUrl.toString(), baseUrl);
        const ms = parseTimestampMs(dateStr, nowMs);
        if (title && safeUrl && ms !== null) {
          posts.push({
            title,
            url: safeUrl,
            publishedAtIso: new Date(ms).toISOString(),
            publishedMs: ms,
            minutesAgo: Math.max(0, Math.round((nowMs - ms) / 60_000)),
            excerpt: stripTagsAndClean(String(n.description || ''), 220),
            sourceMethod: 'Web Metadata',
          });
        }
      }
    } catch {
      // ignore invalid JSON-LD
    }
  }

  // 3. __NEXT_DATA__ embedded JSON stories (common on modern Bangladeshi Next.js portals)
  const nextDataMatch = html.match(/<script\b[^>]*id=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/i);
  if (nextDataMatch?.[1]) {
    try {
      const nextJson = JSON.parse(nextDataMatch[1]);
      const seenNext = new Set<string>();
      const walkNext = (node: unknown, depth: number) => {
        if (!node || depth > 7) return;
        if (Array.isArray(node)) {
          for (const el of node.slice(0, 60)) walkNext(el, depth + 1);
          return;
        }
        if (typeof node === 'object') {
          const obj = node as Record<string, unknown>;
          const rawTitle =
            (typeof obj.headline === 'string' && obj.headline) ||
            (typeof obj.title === 'string' && obj.title) ||
            '';
          const rawLink =
            (typeof obj.url === 'string' && obj.url) ||
            (typeof obj.slug === 'string' && obj.slug) ||
            (typeof obj.canonical_url === 'string' && obj.canonical_url) ||
            (typeof obj['canonical-url'] === 'string' && obj['canonical-url']) ||
            '';
          const dateVal =
            obj['published-at'] ||
            obj.published_at ||
            obj.publishedAt ||
            obj.publish_date ||
            obj.updated_at ||
            obj.datePublished ||
            obj.created_at;

          if (rawTitle && rawLink && dateVal) {
            const title = stripTagsAndClean(rawTitle, 240);
            const safeUrl = toSafeHttpUrl(rawLink, baseUrl);
            const ms =
              typeof dateVal === 'number'
                ? dateVal > 1e12
                  ? dateVal
                  : dateVal * 1000
                : typeof dateVal === 'string'
                ? parseTimestampMs(dateVal, nowMs)
                : null;
            if (title.length >= 10 && safeUrl && ms !== null && !seenNext.has(safeUrl)) {
              seenNext.add(safeUrl);
              posts.push({
                title,
                url: safeUrl,
                publishedAtIso: new Date(ms).toISOString(),
                publishedMs: ms,
                minutesAgo: Math.max(0, Math.round((nowMs - ms) / 60_000)),
                excerpt: stripTagsAndClean(
                  String(obj.subheadline || obj.summary || obj.excerpt || obj.description || ''),
                  220
                ),
                sourceMethod: 'Next.js Metadata',
              });
            }
          }
          for (const v of Object.values(obj).slice(0, 40)) {
            if (v && typeof v === 'object') walkNext(v, depth + 1);
          }
        }
      };
      walkNext(nextJson, 0);
    } catch {
      // ignore invalid __NEXT_DATA__
    }
  }

  // 4. <article> blocks first (rarely nested), then <li>/<div> blocks with <time> or relative Bengali/English timestamp
  const articleTagBlocks = html.match(/<article\b[^>]*>[\s\S]{30,3500}?<\/article>/gi) || [];
  const cardBlocks = html.match(/<(?:li|div)\b[^>]*>[\s\S]{30,2200}?<\/(?:li|div)>/gi) || [];
  const combinedBlocks = [...articleTagBlocks.slice(0, 80), ...cardBlocks.slice(0, 120)];

  for (const block of combinedBlocks) {
    const timeAttrMatch =
      block.match(/<time\b[^>]*datetime=["']([^"']+)["'][^>]*>/i) ||
      block.match(/data-(?:published|time|timestamp)=["']([^"']+)["']/i);
    const timeBodyMatch = block.match(/<time\b[^>]*>([\s\S]*?)<\/time>/i);
    const relInlineMatch = block.match(
      /(?:[০-৯0-9]+\s*(?:মিনিট|মি\.|সেকেন্ড|ঘণ্টা|ঘন্টা)\s*(?:আগে|পূর্বে)|[০-৯0-9]+\s*(?:minutes?|mins?|seconds?|secs?|hours?|hrs?)\s*ago|এইমাত্র|সদ্য|just now)/i
    );
    const dateCandidate = timeAttrMatch?.[1] || timeBodyMatch?.[1] || relInlineMatch?.[0] || '';
    if (!dateCandidate) continue;

    const ms = parseTimestampMs(stripTagsAndClean(dateCandidate, 80), nowMs);
    if (ms === null) continue;

    const anchorMatch = block.match(/<a\b[^>]*href=["']([^"'#][^"']*)["'][^>]*>([\s\S]*?)<\/a>/i);
    const headingMatch = block.match(/<h[1-4]\b[^>]*>([\s\S]*?)<\/h[1-4]>/i);
    const title = stripTagsAndClean(headingMatch?.[1] || anchorMatch?.[2] || '', 240);
    const safeUrl = anchorMatch?.[1] ? toSafeHttpUrl(anchorMatch[1], baseUrl) : baseUrl.toString();

    if (title && title.length >= 8 && safeUrl) {
      posts.push({
        title,
        url: safeUrl,
        publishedAtIso: new Date(ms).toISOString(),
        publishedMs: ms,
        minutesAgo: Math.max(0, Math.round((nowMs - ms) / 60_000)),
        excerpt: '',
        sourceMethod: 'Web Page',
      });
    }
  }

  return { posts, feedLinks };
}

function cleanGoogleNewsTitle(rawTitle: string): string {
  // Google News RSS titles append " - Publisher Name" at the end
  const idx = rawTitle.lastIndexOf(' - ');
  if (idx > 12) {
    return rawTitle.slice(0, idx).trim();
  }
  return rawTitle;
}

export async function checkRecentPostsForWebsite(rawUrl: string): Promise<RecentPostsCheckResult> {
  const safeUrl = await assertSafeExternalUrl(rawUrl);
  const nowMs = Date.now();
  const cutoffMs = nowMs - ONE_HOUR_MS;

  const collected: DiscoveredPost[] = [];
  const checkedSources = new Set<string>();

  let resolvedFinalUrl = safeUrl;
  let primarySucceeded = false;

  const origin = safeUrl.origin;
  const bareHost = safeUrl.hostname.replace(/^www\./i, '');
  const cleanPath = safeUrl.pathname.replace(/\/+$/, '');
  const subpathPrefix = cleanPath && cleanPath !== '/' ? `${origin}${cleanPath}` : '';
  const googleNewsBdBnUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(
    `site:${bareHost}`
  )}&hl=bn&gl=BD&ceid=BD:bn`;
  const googleNewsBdEnUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(
    `site:${bareHost}`
  )}&hl=en-BD&gl=BD&ceid=BD:en`;

  const initialProbes = Array.from(
    new Set([
      googleNewsBdBnUrl,
      googleNewsBdEnUrl,
      ...(subpathPrefix
        ? [`${subpathPrefix}/rss.xml`, `${subpathPrefix}/feed`, `${subpathPrefix}/rss`]
        : []),
      `${origin}/feed`,
      `${origin}/feed/`,
      `${origin}/rss`,
      `${origin}/rss.xml`,
      `${origin}/rss/rss.xml`,
      `${origin}/bangla/rss.xml`,
      `${origin}/latest/rss`,
      `${origin}/atom.xml`,
      `${origin}/news-sitemap.xml`,
      `${origin}/sitemap-news.xml`,
      `${origin}/wp-json/wp/v2/posts?per_page=30&_fields=id,date_gmt,date,link,title,excerpt`,
    ])
  );

  const probeTarget = async (target: string, timeoutMs = REQUEST_TIMEOUT_MS) => {
    try {
      const targetUrl = await assertSafeExternalUrl(target);
      const resp = await fetchSafeText(targetUrl, undefined, timeoutMs);
      if (!resp) return;
      const isGoogleNews = targetUrl.hostname === 'news.google.com';
      const head = resp.text.trimStart().slice(0, 500);
      if (target.includes('wp-json') || resp.contentType.includes('json') || head.startsWith('[')) {
        const wp = parseWpJson(resp.text, resp.finalUrl, nowMs);
        if (wp.length > 0) {
          collected.push(...wp);
          checkedSources.add('WordPress API');
        }
      } else if (
        resp.contentType.includes('xml') ||
        head.startsWith('<?xml') ||
        /<(rss|feed|urlset)\b/i.test(head)
      ) {
        const xmlPosts = parseRssOrAtom(
          resp.text,
          resp.finalUrl,
          nowMs,
          isGoogleNews ? 'Google News Feed' : 'RSS Feed'
        );
        if (xmlPosts.length > 0) {
          if (isGoogleNews) {
            for (const item of xmlPosts) {
              item.title = cleanGoogleNewsTitle(item.title);
            }
          }
          collected.push(...xmlPosts);
          checkedSources.add(isGoogleNews ? 'Google News Index' : 'RSS Feed');
        }
      }
    } catch {
      // ignore individual probe errors
    }
  };

  const discoveredFeeds: string[] = [];

  const primaryTask = (async () => {
    const primary = await fetchSafeText(safeUrl, undefined, REQUEST_TIMEOUT_MS).catch(() => null);
    if (!primary) return;
    primarySucceeded = true;
    resolvedFinalUrl = primary.finalUrl;
    const trimmedPrimary = primary.text.trimStart();

    if (
      primary.contentType.includes('json') ||
      trimmedPrimary.startsWith('[') ||
      trimmedPrimary.startsWith('{')
    ) {
      const wp = parseWpJson(primary.text, primary.finalUrl, nowMs);
      if (wp.length > 0) {
        collected.push(...wp);
        checkedSources.add('WordPress API');
      }
    } else if (
      primary.contentType.includes('xml') ||
      trimmedPrimary.startsWith('<?xml') ||
      /<(rss|feed|urlset)\b/i.test(trimmedPrimary.slice(0, 500))
    ) {
      const xmlPosts = parseRssOrAtom(primary.text, primary.finalUrl, nowMs, 'RSS/XML Feed');
      if (xmlPosts.length > 0) {
        collected.push(...xmlPosts);
        checkedSources.add('RSS/XML Feed');
      }
    } else {
      checkedSources.add('Web Page');
      const { posts: htmlPosts, feedLinks } = parseHtmlPosts(primary.text, primary.finalUrl, nowMs);
      collected.push(...htmlPosts);
      discoveredFeeds.push(...feedLinks);
    }
  })();

  const parallelTask = Promise.allSettled([
    primaryTask,
    ...initialProbes.map((target) => probeTarget(target, REQUEST_TIMEOUT_MS)),
  ]);

  await Promise.race([
    parallelTask,
    new Promise<void>((resolve) => setTimeout(resolve, MAX_SITE_CHECK_MS)),
  ]);

  // If primary HTML discovered custom feed links not already probed, check up to 3 briefly
  const extraFeeds = discoveredFeeds.filter((f) => !initialProbes.includes(f)).slice(0, 3);
  if (extraFeeds.length > 0 && collected.length < 5) {
    await Promise.race([
      Promise.allSettled(extraFeeds.map((f) => probeTarget(f, 3000))),
      new Promise<void>((resolve) => setTimeout(resolve, 3100)),
    ]);
  }

  if (!primarySucceeded && collected.length === 0) {
    throw new Error('Unable to fetch stories from this portal. Verify the URL is accessible.');
  }

  // Deduplicate by normalized URL or title, preferring newest/richest entry
  const dedupedMap = new Map<string, DiscoveredPost>();
  for (const post of collected) {
    if (post.publishedMs > nowMs + CLOCK_SKEW_BUFFER_MS) continue;
    const clampedMs = Math.min(post.publishedMs, nowMs);
    const normalizedPost = clampedMs === post.publishedMs
      ? post
      : { ...post, publishedMs: clampedMs, publishedAtIso: new Date(clampedMs).toISOString(), minutesAgo: 0 };
    const normUrl = normalizedPost.url.replace(/\/+$/, '').toLowerCase();
    const normTitle = normalizedPost.title.toLowerCase();
    const key = `${normUrl}::${normTitle}`;
    const existing = dedupedMap.get(key);
    if (!existing || normalizedPost.publishedMs > existing.publishedMs) {
      dedupedMap.set(key, normalizedPost);
    }
  }

  const allSorted = Array.from(dedupedMap.values()).sort((a, b) => b.publishedMs - a.publishedMs);
  const postsLast60Min = allSorted.filter((p) => p.publishedMs >= cutoffMs);

  return {
    website: resolvedFinalUrl.hostname,
    checkedUrl: resolvedFinalUrl.toString(),
    checkedAtIso: new Date(nowMs).toISOString(),
    windowMinutes: 60,
    countLast60Min: postsLast60Min.length,
    postsLast60Min,
    latestPostsSample: allSorted.slice(0, 30),
    checkedSources: Array.from(checkedSources),
  };
}

export interface BatchWebsiteCheckItem {
  requestedUrl: string;
  ok: boolean;
  result?: RecentPostsCheckResult;
  error?: string;
}

export async function checkRecentPostsForWebsitesBatch(
  urls: string[]
): Promise<{
  checkedAtIso: string;
  windowMinutes: number;
  results: BatchWebsiteCheckItem[];
}> {
  const cleanUrls = urls.map((u) => u.trim()).filter(Boolean).slice(0, 50);
  const results: BatchWebsiteCheckItem[] = new Array(cleanUrls.length);
  const CONCURRENCY = 5;

  for (let start = 0; start < cleanUrls.length; start += CONCURRENCY) {
    const chunk = cleanUrls.slice(start, start + CONCURRENCY);
    await Promise.all(
      chunk.map(async (url, offset) => {
        const idx = start + offset;
        try {
          const result = await checkRecentPostsForWebsite(url);
          results[idx] = { requestedUrl: url, ok: true, result };
        } catch (err) {
          results[idx] = {
            requestedUrl: url,
            ok: false,
            error: err instanceof Error ? err.message : 'Unable to fetch portal.',
          };
        }
      })
    );
  }

  return {
    checkedAtIso: new Date().toISOString(),
    windowMinutes: 60,
    results,
  };
}

export interface ExtractedSourceArticle {
  fetchedOk: boolean;
  finalUrl: string;
  pageTitle: string;
  description: string;
  paragraphs: string[];
}

export async function fetchArticleContentForRewrite(rawUrl: string): Promise<ExtractedSourceArticle> {
  try {
    const safeUrl = await assertSafeExternalUrl(rawUrl);
    const resp = await fetchSafeText(
      safeUrl,
      'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      6000
    );
    if (!resp) {
      return { fetchedOk: false, finalUrl: safeUrl.toString(), pageTitle: '', description: '', paragraphs: [] };
    }

    const html = resp.text;
    const ogTitle =
      html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i)?.[1] ||
      html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ||
      '';
    const metaDesc =
      html.match(/<meta[^>]+(?:name|property)=["'](?:description|og:description)["'][^>]+content=["']([^"']+)["']/i)?.[1] ||
      '';

    const paragraphs: string[] = [];
    const seen = new Set<string>();

    // Extract structured articleBody from JSON-LD if available
    const ldScripts = html.match(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi) || [];
    for (const script of ldScripts) {
      try {
        const inner = script.replace(/^<script[^>]*>/i, '').replace(/<\/script>$/i, '').trim();
        const json = JSON.parse(inner);
        const nodes: Record<string, unknown>[] = [];
        collectJsonLdNodes(json, nodes);
        for (const n of nodes) {
          if (typeof n.articleBody === 'string' && n.articleBody.trim().length > 80) {
            const chunks = n.articleBody
              .split(/\n+|\.\s+(?=[A-Z])/)
              .map((s) => stripTagsAndClean(s, 800))
              .filter((s) => s.length >= 40);
            for (const c of chunks.slice(0, 12)) {
              if (!seen.has(c)) {
                seen.add(c);
                paragraphs.push(c);
              }
            }
          }
        }
      } catch {
        // ignore invalid JSON-LD
      }
    }

    // Remove script/style/noscript/nav/footer noise before collecting paragraphs
    const cleanedHtml = html
      .replace(/<(script|style|noscript|svg|nav|header|footer|aside)\b[\s\S]*?<\/\1>/gi, ' ');

    // Prefer <article> or <main> body first if available
    const articleMatch =
      cleanedHtml.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i) ||
      cleanedHtml.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i);
    const searchScope = articleMatch?.[1] || cleanedHtml;

    const pMatches = searchScope.match(/<p\b[^>]*>([\s\S]*?)<\/p>/gi) || [];
    for (const pTag of pMatches) {
      const text = stripTagsAndClean(pTag, 800);
      if (text.length < 35) continue;
      if (/cookie|privacy policy|copyright|terms of use|all rights reserved|subscribe now|sign up/i.test(text)) continue;
      if (!seen.has(text)) {
        seen.add(text);
        paragraphs.push(text);
      }
      if (paragraphs.length >= 20) break;
    }

    return {
      fetchedOk: true,
      finalUrl: resp.finalUrl.toString(),
      pageTitle: stripTagsAndClean(ogTitle, 260),
      description: stripTagsAndClean(metaDesc, 500),
      paragraphs,
    };
  } catch {
    return { fetchedOk: false, finalUrl: rawUrl, pageTitle: '', description: '', paragraphs: [] };
  }
}
