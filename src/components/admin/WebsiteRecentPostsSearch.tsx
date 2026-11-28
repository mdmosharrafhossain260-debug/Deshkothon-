import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  Globe,
  Layers,
  Loader2,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type { Article, Category } from '../../types/news';
import { toBn } from '../../utils/bengali';

interface DiscoveredPostItem {
  title: string;
  url: string;
  publishedAtIso: string;
  publishedMs: number;
  minutesAgo: number;
  excerpt: string;
  sourceMethod: string;
  sourcePaperName?: string;
  sourceDomain?: string;
}

interface RecentPostsResponse {
  website: string;
  checkedUrl: string;
  checkedAtIso: string;
  windowMinutes: number;
  countLast60Min: number;
  postsLast60Min: DiscoveredPostItem[];
  latestPostsSample: DiscoveredPostItem[];
  checkedSources: string[];
  error?: string;
}

interface BatchCheckResponse {
  checkedAtIso: string;
  windowMinutes: number;
  results: Array<{
    requestedUrl: string;
    ok: boolean;
    result?: RecentPostsResponse;
    error?: string;
  }>;
  error?: string;
}

interface UnifiedSearchView {
  mode: 'single' | 'all';
  label: string;
  checkedAtIso: string;
  totalCountLast60Min: number;
  postsLast60Min: DiscoveredPostItem[];
  latestPostsSample: DiscoveredPostItem[];
  checkedSources: string[];
  siteSummaries: Array<{
    name: string;
    domain: string;
    ok: boolean;
    countLast60Min: number;
    error?: string;
  }>;
}

export interface AutoPublishPreparedPayload {
  title: string;
  subTitle: string;
  excerpt: string;
  content: string;
  categoryId: string;
  categoryName: string;
  tags: string[];
  featuredImage: string;
  imageCaption: string;
  imageAlt?: string;
  imagePhotographer?: string;
  seoTitle?: string;
  seoDescription?: string;
  slug?: string;
  readingTimeMinutes: number;
}

interface WebsiteRecentPostsSearchProps {
  onUseAsDraft?: (post: { title: string; excerpt: string; url: string }) => void;
  existingArticles?: Article[];
  categories?: Category[];
  onAutoPublish?: (payload: AutoPublishPreparedPayload) => Promise<void>;
}

interface PresetNewspaper {
  serial: number;
  name: string;
  url: string;
  domain: string;
}

const PRESET_BD_NEWSPAPERS: PresetNewspaper[] = [
  { serial: 1, name: 'প্রথম আলো', url: 'https://www.prothomalo.com', domain: 'prothomalo.com' },
  { serial: 2, name: 'বাংলাদেশ প্রতিদিন', url: 'https://www.bd-pratidin.com', domain: 'bd-pratidin.com' },
  { serial: 3, name: 'দৈনিক যুগান্তর', url: 'https://www.jugantor.com', domain: 'jugantor.com' },
  { serial: 4, name: 'কালের কণ্ঠ', url: 'https://www.kalerkantho.com', domain: 'kalerkantho.com' },
  { serial: 5, name: 'দৈনিক ইত্তেফাক', url: 'https://www.ittefaq.com.bd', domain: 'ittefaq.com.bd' },
  { serial: 6, name: 'সমকাল', url: 'https://samakal.com', domain: 'samakal.com' },
  { serial: 7, name: 'দৈনিক জনকণ্ঠ', url: 'https://www.dailyjanakantha.com', domain: 'dailyjanakantha.com' },
  { serial: 8, name: 'মানবজমিন', url: 'https://mzamin.com', domain: 'mzamin.com' },
  { serial: 9, name: 'দৈনিক ইনকিলাব', url: 'https://dailyinqilab.com', domain: 'dailyinqilab.com' },
  { serial: 10, name: 'দৈনিক নয়া দিগন্ত', url: 'https://dailynayadiganta.com', domain: 'dailynayadiganta.com' },
  { serial: 11, name: 'আমাদের সময়', url: 'https://www.dainikamadershomoy.com', domain: 'dainikamadershomoy.com' },
  { serial: 12, name: 'যায়যায়দিন', url: 'https://www.jaijaidinbd.com', domain: 'jaijaidinbd.com' },
  { serial: 13, name: 'কালবেলা', url: 'https://www.kalbela.com', domain: 'kalbela.com' },
  { serial: 14, name: 'দেশ রূপান্তর', url: 'https://www.deshrupantor.com', domain: 'deshrupantor.com' },
  { serial: 15, name: 'আজকের পত্রিকা', url: 'https://www.ajkerpatrika.com', domain: 'ajkerpatrika.com' },
  { serial: 16, name: 'বণিক বার্তা', url: 'https://bonikbarta.com', domain: 'bonikbarta.com' },
  { serial: 17, name: 'দৈনিক সংবাদ', url: 'https://sangbad.net.bd', domain: 'sangbad.net.bd' },
  { serial: 18, name: 'দৈনিক সংগ্রাম', url: 'https://dailysangram.com', domain: 'dailysangram.com' },
  { serial: 19, name: 'দৈনিক মানবকণ্ঠ', url: 'https://www.manobkantha.com.bd', domain: 'manobkantha.com.bd' },
  { serial: 20, name: 'আলোকিত বাংলাদেশ', url: 'https://www.alokitobangladesh.com', domain: 'alokitobangladesh.com' },
];

const POSTED_LEDGER_KEY = 'dk_auto_posted_ledger_v1';

interface PostedLedgerEntry {
  url: string;
  resolvedUrl?: string;
  sourceTitle: string;
  publishedTitle: string;
  postedAt: number;
}

type ItemPostStatus =
  | { state: 'idle' }
  | { state: 'processing'; step: string }
  | { state: 'published'; newTitle: string }
  | { state: 'duplicate'; reason: string }
  | { state: 'error'; message: string };

const BN_DIGITS_MAP: Record<string, string> = {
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

const BN_STOPWORDS = new Set([
  'এবং',
  'ও',
  'বা',
  'করে',
  'করেছে',
  'করেছেন',
  'করেন',
  'করা',
  'করার',
  'হয়',
  'হয়ে',
  'হয়েছে',
  'হচ্ছে',
  'হবে',
  'থেকে',
  'জন্য',
  'নিয়ে',
  'দিয়ে',
  'সাথে',
  'সঙ্গে',
  'এর',
  'এই',
  'সেই',
  'একটি',
  'দুই',
  'গত',
  'আজ',
  'নতুন',
  'আরও',
  'বলেন',
  'জানান',
  'জানিয়েছেন',
  'বলা',
  'ছিল',
  'আছে',
  'নেই',
  'নয়',
  'না',
  'কি',
  'কী',
  'যে',
  'যা',
  'তার',
  'তাদের',
  'আমাদের',
  'দাবি',
  'সূত্র',
  'খবর',
  'প্রতিবেদন',
  'আপডেট',
  'বাংলাদেশ',
  'বাংলাদেশের',
  'ঢাকা',
  'the',
  'and',
  'for',
  'with',
  'from',
  'that',
  'this',
  'in',
  'on',
  'to',
  'of',
]);

function normalizeUrlKey(raw: string): string {
  try {
    const parsed = new URL(raw.trim());
    const params = new URLSearchParams(parsed.search);
    const trackingKeys = [
      'utm_source',
      'utm_medium',
      'utm_campaign',
      'utm_term',
      'utm_content',
      'fbclid',
      'gclid',
      'ref',
      'oc',
    ];
    for (const key of trackingKeys) {
      params.delete(key);
    }
    const qs = params.toString();
    return `${parsed.hostname.replace(/^www\./i, '').toLowerCase()}${parsed.pathname.replace(/\/+$/, '')}${qs ? `?${qs}` : ''}`;
  } catch {
    return raw.trim().replace(/\/+$/, '').toLowerCase();
  }
}

function normalizeTitleText(raw: string): string {
  return raw
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[০-৯]/g, (ch) => BN_DIGITS_MAP[ch] ?? ch)
    .replace(/\s[-|–—]\s[^-|–—]{2,40}$/, '')
    .replace(/[‘’'“”".,।!?:;()[\]{}–—/\\|-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function extractSignificantTokens(raw: string): string[] {
  const norm = normalizeTitleText(raw);
  return norm.split(' ').filter((w) => w.length >= 2 && !BN_STOPWORDS.has(w));
}

function stemToken(token: string): string {
  if (token.length <= 4) return token;
  return token.slice(0, Math.max(4, token.length - 2));
}

function diceBigramSimilarity(a: string, b: string): number {
  const s1 = a.replace(/\s+/g, '');
  const s2 = b.replace(/\s+/g, '');
  if (s1.length < 4 || s2.length < 4) return 0;
  if (s1 === s2) return 1;

  const bigrams1 = new Map<string, number>();
  for (let i = 0; i < s1.length - 1; i += 1) {
    const bg = s1.slice(i, i + 2);
    bigrams1.set(bg, (bigrams1.get(bg) || 0) + 1);
  }

  let matches = 0;
  for (let i = 0; i < s2.length - 1; i += 1) {
    const bg = s2.slice(i, i + 2);
    const count = bigrams1.get(bg) || 0;
    if (count > 0) {
      matches += 1;
      bigrams1.set(bg, count - 1);
    }
  }

  return (2 * matches) / (s1.length - 1 + (s2.length - 1));
}

function areTitlesSimilar(a: string, b: string): boolean {
  const normA = normalizeTitleText(a);
  const normB = normalizeTitleText(b);
  if (!normA || !normB) return false;
  if (normA === normB) return true;
  if (normA.length >= 14 && normB.length >= 14 && (normA.includes(normB) || normB.includes(normA))) {
    return true;
  }

  if (diceBigramSimilarity(normA, normB) >= 0.6) {
    return true;
  }

  const rawTokensA = extractSignificantTokens(a);
  const rawTokensB = extractSignificantTokens(b);
  if (rawTokensA.length === 0 || rawTokensB.length === 0) return false;

  const stemsA = new Set(rawTokensA.map(stemToken));
  const stemsB = new Set(rawTokensB.map(stemToken));

  let shared = 0;
  for (const t of stemsA) {
    if (stemsB.has(t)) shared += 1;
  }
  if (shared === 0) return false;

  const minSize = Math.min(stemsA.size, stemsB.size);
  const unionSize = stemsA.size + stemsB.size - shared;
  const jaccard = shared / unionSize;
  const overlapMin = shared / minSize;

  return jaccard >= 0.42 || (shared >= 3 && overlapMin >= 0.5);
}

function readPostedLedger(): PostedLedgerEntry[] {
  try {
    const raw = localStorage.getItem(POSTED_LEDGER_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function savePostedLedgerEntry(entry: PostedLedgerEntry) {
  try {
    const prev = readPostedLedger();
    const next = [entry, ...prev].slice(0, 800);
    localStorage.setItem(POSTED_LEDGER_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
}

function isSafeHttpLink(url: string): boolean {
  return /^https?:\/\//i.test(url.trim());
}

/**
 * ১ ঘণ্টার মধ্যে প্রকাশিত সংবাদ খোঁজা (একক বা সব ২০টি ওয়েবসাইট একত্রে),
 * কঠোর ডুপ্লিকেট যাচাই, স্বয়ংক্রিয় রি-রাইট ও কপিরাইট-মুক্ত ছবিসহ একত্রে প্রকাশ।
 */
export function WebsiteRecentPostsSearch({
  onUseAsDraft,
  existingArticles = [],
  categories = [],
  onAutoPublish,
}: WebsiteRecentPostsSearchProps) {
  const [urlInput, setUrlInput] = useState('');
  const [activePresetSerial, setActivePresetSerial] = useState<number | null>(null);
  const [loadingSingle, setLoadingSingle] = useState(false);
  const [loadingAll, setLoadingAll] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [searchView, setSearchView] = useState<UnifiedSearchView | null>(null);
  const [postStatusMap, setPostStatusMap] = useState<Record<string, ItemPostStatus>>({});
  const [batchPosting, setBatchPosting] = useState(false);
  const [batchProgress, setBatchProgress] = useState<{ current: number; total: number } | null>(null);
  const [batchSummary, setBatchSummary] = useState<string | null>(null);

  // Synchronous refs eliminate race conditions during rapid / batch multi-site publishing
  const latestArticlesRef = useRef<Article[]>(existingArticles);
  const publishedUrlsRef = useRef<Set<string>>(new Set());
  const publishedTitlesRef = useRef<string[]>([]);
  const inFlightUrlsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    latestArticlesRef.current = existingArticles;
  }, [existingArticles]);

  const checkStrictDuplicate = (
    candidateTitle: string,
    candidateUrls: string[]
  ): { isDuplicate: boolean; reason?: string } => {
    const ledger = readPostedLedger();

    for (const rawUrl of candidateUrls) {
      if (!rawUrl) continue;
      const key = normalizeUrlKey(rawUrl);
      if (publishedUrlsRef.current.has(key)) {
        return {
          isDuplicate: true,
          reason: 'এই সংবাদের লিংকটি এই সেশনে বা ইতিমধ্যে প্রকাশিত হয়েছে।',
        };
      }
      const ledgerHit = ledger.find(
        (entry) =>
          normalizeUrlKey(entry.url) === key ||
          (entry.resolvedUrl && normalizeUrlKey(entry.resolvedUrl) === key)
      );
      if (ledgerHit) {
        return {
          isDuplicate: true,
          reason: `এই সংবাদের লিংকটি ইতিমধ্যে প্রকাশিত ("${ledgerHit.publishedTitle.slice(0, 65)}...")`,
        };
      }
    }

    const allKnownTitles: string[] = [
      ...latestArticlesRef.current.map((a) => a.title),
      ...ledger.flatMap((e) => [e.sourceTitle, e.publishedTitle]),
      ...publishedTitlesRef.current,
    ].filter(Boolean);

    for (const known of allKnownTitles) {
      if (areTitlesSimilar(candidateTitle, known)) {
        return {
          isDuplicate: true,
          reason: `অনুরূপ সংবাদ ইতিমধ্যে ওয়েবসাইটে রয়েছে: "${known.slice(0, 70)}"`,
        };
      }
    }

    return { isDuplicate: false };
  };

  const handleSearchSingle = async (overrideUrl?: string, presetSerial?: number) => {
    const target = (overrideUrl ?? urlInput).trim();
    if (overrideUrl !== undefined) {
      setUrlInput(overrideUrl);
    }
    setActivePresetSerial(presetSerial ?? null);

    if (!target) {
      setErrorMsg('অনুগ্রহ করে একটি ওয়েবসাইটের লিংক লিখুন অথবা নিচের তালিকা থেকে সার্চ করুন।');
      return;
    }

    setLoadingSingle(true);
    setErrorMsg(null);
    setBatchSummary(null);
    setPostStatusMap({});

    try {
      const res = await fetch('/api/check-recent-posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(18000),
        body: JSON.stringify({ url: target }),
      });

      const rawText = await res.text();
      let data: RecentPostsResponse | null = null;
      try {
        data = JSON.parse(rawText) as RecentPostsResponse;
      } catch {
        data = null;
      }

      if (!res.ok || !data) {
        setSearchView(null);
        if (res.status === 404 || rawText.trim().startsWith('<!')) {
          setErrorMsg(
            'এই হোস্টিংয়ে ব্যাকএন্ড সার্ভার API (/api/*) সক্রিয় নেই। সার্চ ফিচার ব্যবহার করতে Node সার্ভারসহ (server.ts) হোস্ট করুন।'
          );
        } else if (res.status === 504 || res.status === 502) {
          setErrorMsg('সার্ভার থেকে উত্তর আসতে বেশি সময় লাগছে। অনুগ্রহ করে আবার চেষ্টা করুন।');
        } else {
          setErrorMsg(data?.error || 'ওয়েবসাইটটি যাচাই করা সম্ভব হয়নি।');
        }
        return;
      }

      const paperName =
        PRESET_BD_NEWSPAPERS.find((p) => p.serial === presetSerial)?.name || data.website;

      setSearchView({
        mode: 'single',
        label: `${paperName} (${data.website})`,
        checkedAtIso: data.checkedAtIso,
        totalCountLast60Min: data.countLast60Min,
        postsLast60Min: data.postsLast60Min.map((p) => ({
          ...p,
          sourcePaperName: paperName,
          sourceDomain: data.website,
        })),
        latestPostsSample: data.latestPostsSample.map((p) => ({
          ...p,
          sourcePaperName: paperName,
          sourceDomain: data.website,
        })),
        checkedSources: data.checkedSources,
        siteSummaries: [
          {
            name: paperName,
            domain: data.website,
            ok: true,
            countLast60Min: data.countLast60Min,
          },
        ],
      });
    } catch {
      setSearchView(null);
      setErrorMsg('সার্ভারের সাথে সংযোগ করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।');
    } finally {
      setLoadingSingle(false);
    }
  };

  const handleSearchAllTwentyWebsites = async () => {
    setLoadingAll(true);
    setActivePresetSerial(null);
    setErrorMsg(null);
    setBatchSummary(null);
    setPostStatusMap({});

    try {
      const chunkSize = 5;
      const chunks: PresetNewspaper[][] = [];
      for (let i = 0; i < PRESET_BD_NEWSPAPERS.length; i += chunkSize) {
        chunks.push(PRESET_BD_NEWSPAPERS.slice(i, i + chunkSize));
      }

      const allItems: Array<{
        paper: PresetNewspaper;
        ok: boolean;
        result?: RecentPostsResponse;
        error?: string;
      }> = [];
      let checkedAtIso = new Date().toISOString();

      const chunkResponses = await Promise.all(
        chunks.map(async (chunk) => {
          const res = await fetch('/api/check-recent-posts-batch', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: AbortSignal.timeout(22000),
            body: JSON.stringify({
              urls: chunk.map((p) => p.url),
            }),
          });
          const rawText = await res.text();
          let data: BatchCheckResponse | null = null;
          try {
            data = JSON.parse(rawText) as BatchCheckResponse;
          } catch {
            data = null;
          }
          if (!res.ok || !data || !Array.isArray(data.results)) {
            if (res.status === 404 || rawText.trim().startsWith('<!')) {
              throw new Error(
                'এই হোস্টিংয়ে ব্যাকএন্ড সার্ভার API (/api/*) সক্রিয় নেই। সার্চ ফিচার ব্যবহার করতে Node সার্ভারসহ (server.ts) হোস্ট করুন।'
              );
            }
            throw new Error(data?.error || 'সবগুলো ওয়েবসাইট একত্রে সার্চ করা সম্ভব হয়নি।');
          }
          return { chunk, data };
        })
      );

      for (const { chunk, data } of chunkResponses) {
        if (data.checkedAtIso) checkedAtIso = data.checkedAtIso;
        data.results.forEach((item, index) => {
          const paper = chunk[index];
          allItems.push({
            paper,
            ok: item.ok,
            result: item.result,
            error: item.error,
          });
        });
      }

      const combinedPosts: DiscoveredPostItem[] = [];
      const seenCombinedKeys = new Set<string>();
      const siteSummaries: UnifiedSearchView['siteSummaries'] = [];
      const sourcesSet = new Set<string>();

      allItems.forEach((item) => {
        const paperName = item.paper?.name || item.result?.website || '';
        const paperDomain = item.paper?.domain || item.result?.website || '';

        if (!item.ok || !item.result) {
          siteSummaries.push({
            name: paperName,
            domain: paperDomain,
            ok: false,
            countLast60Min: 0,
            error: item.error,
          });
          return;
        }

        item.result.checkedSources.forEach((s) => sourcesSet.add(s));
        siteSummaries.push({
          name: paperName,
          domain: item.result.website,
          ok: true,
          countLast60Min: item.result.countLast60Min,
        });

        for (const post of item.result.postsLast60Min) {
          const urlKey = normalizeUrlKey(post.url);
          if (seenCombinedKeys.has(urlKey)) continue;
          seenCombinedKeys.add(urlKey);
          combinedPosts.push({
            ...post,
            sourcePaperName: paperName,
            sourceDomain: item.result.website,
          });
        }
      });

      combinedPosts.sort((a, b) => b.publishedMs - a.publishedMs);

      setSearchView({
        mode: 'all',
        label: '২০টি জাতীয় সংবাদপত্র (একত্রে সার্চ ফলাফল)',
        checkedAtIso,
        totalCountLast60Min: combinedPosts.length,
        postsLast60Min: combinedPosts,
        latestPostsSample: [],
        checkedSources: Array.from(sourcesSet),
        siteSummaries,
      });
    } catch (err) {
      setSearchView(null);
      setErrorMsg(
        err instanceof Error && err.message && !/failed to fetch|load failed|network/i.test(err.message)
          ? err.message
          : 'সার্ভারের সাথে সংযোগ করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।'
      );
    } finally {
      setLoadingAll(false);
    }
  };

  const publishSinglePost = async (
    post: DiscoveredPostItem
  ): Promise<{ outcome: 'published' | 'duplicate' | 'error'; publishedTitle?: string }> => {
    if (!onAutoPublish) {
      return { outcome: 'error' };
    }

    const itemKey = post.url;
    const urlKey = normalizeUrlKey(post.url);

    // Prevent concurrent double-clicks on the same item
    if (inFlightUrlsRef.current.has(urlKey)) {
      return { outcome: 'duplicate' };
    }
    inFlightUrlsRef.current.add(urlKey);

    try {
      // ধাপ ১: রি-রাইট শুরু করার আগেই কঠোর ডুপ্লিকেট চেক
      const preDup = checkStrictDuplicate(post.title, [post.url]);
      if (preDup.isDuplicate) {
        setPostStatusMap((prev) => ({
          ...prev,
          [itemKey]: {
            state: 'duplicate',
            reason: preDup.reason || 'এই সংবাদটি ইতিমধ্যে ওয়েবসাইটে প্রকাশিত রয়েছে।',
          },
        }));
        return { outcome: 'duplicate' };
      }

      setPostStatusMap((prev) => ({
        ...prev,
        [itemKey]: { state: 'processing', step: 'সংবাদ রি-রাইট ও কপিরাইট-মুক্ত ছবি তৈরি হচ্ছে...' },
      }));

      const prepRes = await fetch('/api/rewrite-and-publish-prep', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sourceUrl: post.url,
          originalTitle: post.title,
          originalExcerpt: post.excerpt,
          website: post.sourceDomain || '',
          categories: categories.map((c) => ({ id: c.id, name: c.name })),
        }),
      });

      const prepData = await prepRes.json();
      if (!prepRes.ok) {
        throw new Error(prepData?.error || 'স্বয়ংক্রিয় রি-রাইট ব্যর্থ হয়েছে।');
      }

      const resolvedUrl =
        typeof prepData.resolvedSourceUrl === 'string' ? prepData.resolvedSourceUrl : post.url;

      // ধাপ ২: রি-রাইট করা শিরোনাম ও চূড়ান্ত ক্যানোনিকাল লিংক দিয়ে পুনরায় কঠোর ডুপ্লিকেট চেক
      const postDup = checkStrictDuplicate(prepData.title, [post.url, resolvedUrl]);
      if (postDup.isDuplicate) {
        setPostStatusMap((prev) => ({
          ...prev,
          [itemKey]: {
            state: 'duplicate',
            reason: postDup.reason || 'একই বিষয়ের সংবাদ ইতিমধ্যে প্রকাশিত হওয়ায় বাদ দেওয়া হয়েছে।',
          },
        }));
        return { outcome: 'duplicate' };
      }

      setPostStatusMap((prev) => ({
        ...prev,
        [itemKey]: { state: 'processing', step: 'ওয়েবসাইটে প্রকাশ করা হচ্ছে...' },
      }));

      // ধাপ ৩: প্রকাশের ঠিক আগে সিঙ্ক্রোনাস লক/রেকর্ড আপডেট যাতে ২য় কোনো কপি কোনোভাবেই ঢুকতে না পারে
      publishedUrlsRef.current.add(urlKey);
      if (resolvedUrl) publishedUrlsRef.current.add(normalizeUrlKey(resolvedUrl));
      publishedTitlesRef.current.push(post.title, prepData.title);

      await onAutoPublish({
        title: prepData.title,
        subTitle: prepData.subTitle || '',
        excerpt: prepData.excerpt,
        content: prepData.content,
        categoryId: prepData.categoryId,
        categoryName: prepData.categoryName,
        tags: Array.isArray(prepData.tags) ? prepData.tags : [],
        featuredImage: prepData.imageUrl,
        imageCaption: prepData.imageCaption || '',
        imageAlt: prepData.imageAlt || '',
        imagePhotographer: prepData.imagePhotographer || 'দেশকথন ডেস্ক',
        seoTitle: prepData.seoTitle || '',
        seoDescription: prepData.seoDescription || '',
        slug: prepData.seoSlug || '',
        readingTimeMinutes: Number(prepData.readingTimeMinutes || 3),
      });

      savePostedLedgerEntry({
        url: post.url,
        resolvedUrl,
        sourceTitle: post.title,
        publishedTitle: prepData.title,
        postedAt: Date.now(),
      });

      setPostStatusMap((prev) => ({
        ...prev,
        [itemKey]: { state: 'published', newTitle: prepData.title },
      }));
      return { outcome: 'published', publishedTitle: prepData.title };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'সংবাদটি প্রকাশ করা সম্ভব হয়নি।';
      setPostStatusMap((prev) => ({
        ...prev,
        [itemKey]: { state: 'error', message: msg },
      }));
      return { outcome: 'error' };
    } finally {
      inFlightUrlsRef.current.delete(urlKey);
    }
  };

  const handleBatchPublishAll = async (posts: DiscoveredPostItem[]) => {
    if (!onAutoPublish || posts.length === 0 || batchPosting) return;
    setBatchPosting(true);
    setBatchSummary(null);

    let publishedCount = 0;
    let duplicateCount = 0;
    let errorCount = 0;

    for (let i = 0; i < posts.length; i += 1) {
      const post = posts[i];
      setBatchProgress({ current: i + 1, total: posts.length });

      const currentState = postStatusMap[post.url];
      if (currentState?.state === 'published') {
        duplicateCount += 1;
        continue;
      }

      const res = await publishSinglePost(post);
      if (res.outcome === 'published') {
        publishedCount += 1;
      } else if (res.outcome === 'duplicate') {
        duplicateCount += 1;
      } else {
        errorCount += 1;
      }
    }

    const summaryParts: string[] = [];
    if (publishedCount > 0) {
      summaryParts.push(`${toBn(publishedCount)}টি নতুন সংবাদ রি-রাইট ও কপিরাইট-মুক্ত ছবিসহ প্রকাশিত হয়েছে`);
    }
    if (duplicateCount > 0) {
      summaryParts.push(`${toBn(duplicateCount)}টি ডুপ্লিকেট সংবাদ ২বার পোস্ট এড়াতে কঠোরভাবে বাদ দেওয়া হয়েছে`);
    }
    if (errorCount > 0) {
      summaryParts.push(`${toBn(errorCount)}টি সংবাদ প্রক্রিয়াকরণে সমস্যা হয়েছে`);
    }
    setBatchProgress(null);
    setBatchSummary(summaryParts.join(' · ') || 'কোনো নতুন পোস্ট প্রক্রিয়া করা হয়নি।');
    setBatchPosting(false);
  };

  const anySearching = loadingSingle || loadingAll;

  return (
    <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-4 rounded-xs space-y-4 text-xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-stone-200 dark:border-stone-800 pb-2">
        <div>
          <h2 className="text-sm font-bold font-serif text-stone-900 dark:text-stone-100 flex items-center gap-1.5">
            <Globe className="w-4 h-4 text-rose-800" />
            <span>অন্য ওয়েবসাইটে শেষ ১ ঘণ্টার পোস্ট খুঁজুন ও একত্রে প্রকাশ করুন</span>
          </h2>
          <p className="text-[11px] text-stone-500">
            যেকোনো একটি বা সব ২০টি সংবাদপত্র একত্রে সার্চ করে শেষ ১ ঘণ্টার সংবাদ রি-রাইট, কপিরাইট-মুক্ত ছবি ও কঠোর ডুপ্লিকেট-চেকসহ প্রকাশ করুন
          </p>
        </div>
        <span className="inline-flex items-center gap-1 px-2 py-1 rounded bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300 text-[10px] font-bold shrink-0">
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>কঠোর ডুপ্লিকেট প্রতিরোধ সক্রিয়</span>
        </span>
      </div>

      {/* সার্চ বক্স */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-2.5" />
          <input
            type="url"
            value={urlInput}
            onChange={(e) => {
              setUrlInput(e.target.value);
              setActivePresetSerial(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void handleSearchSingle();
              }
            }}
            placeholder="ওয়েবসাইটের লিংক লিখুন (যেমন: https://www.prothomalo.com বা example.com)"
            className="w-full pl-8 pr-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded text-xs"
          />
        </div>
        <button
          type="button"
          disabled={anySearching}
          onClick={() => void handleSearchSingle()}
          className="px-4 py-2 bg-rose-900 hover:bg-rose-800 disabled:opacity-60 text-white font-bold rounded flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
        >
          {loadingSingle && activePresetSerial === null ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>খোঁজা হচ্ছে...</span>
            </>
          ) : (
            <>
              <Search className="w-3.5 h-3.5" />
              <span>১ ঘণ্টার পোস্ট দেখুন</span>
            </>
          )}
        </button>
      </div>

      {/* ২০টি বাংলাদেশের প্রধান সংবাদপত্র + সবগুলো একত্রে সার্চ বাটন */}
      <div className="space-y-2">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-bold text-stone-800 dark:text-stone-200">
              জনপ্রিয় ২০টি জাতীয় সংবাদপত্র (সরাসরি ও একত্রে সার্চ তালিকা)
            </h3>
            <span className="text-[10px] text-stone-500">
              আলাদাভাবে ডান পাশের &ldquo;সার্চ&rdquo; বাটনে ক্লিক করুন অথবা ২০টি একত্রে সার্চ করুন
            </span>
          </div>
          <button
            type="button"
            disabled={anySearching}
            onClick={() => void handleSearchAllTwentyWebsites()}
            className="px-3.5 py-2 rounded bg-stone-900 hover:bg-stone-800 dark:bg-rose-800 dark:hover:bg-rose-700 disabled:opacity-60 text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
          >
            {loadingAll ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>সব ২০টি ওয়েবসাইট সার্চ হচ্ছে...</span>
              </>
            ) : (
              <>
                <Layers className="w-3.5 h-3.5" />
                <span>সবগুলো ওয়েবসাইট একত্রে সার্চ করুন (২০টি)</span>
              </>
            )}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5 max-h-80 overflow-y-auto pr-0.5">
          {PRESET_BD_NEWSPAPERS.map((paper) => {
            const isActive = activePresetSerial === paper.serial;
            return (
              <div
                key={paper.serial}
                className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded border transition-colors ${
                  isActive
                    ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-300 dark:border-rose-800'
                    : 'bg-stone-50 dark:bg-stone-950/50 border-stone-200 dark:border-stone-800 hover:bg-stone-100 dark:hover:bg-stone-800/60'
                }`}
              >
                <div className="min-w-0 flex items-center gap-2">
                  <span className="w-6 h-5 rounded bg-stone-200 dark:bg-stone-800 text-stone-800 dark:text-stone-200 font-bold text-[11px] inline-flex items-center justify-center shrink-0">
                    {toBn(paper.serial)}
                  </span>
                  <div className="min-w-0">
                    <p className="font-bold text-stone-900 dark:text-stone-100 text-xs truncate">
                      {paper.name}
                    </p>
                    <p className="text-[10px] text-stone-500 truncate">{paper.domain}</p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={anySearching}
                  onClick={() => void handleSearchSingle(paper.url, paper.serial)}
                  className="px-2.5 py-1 rounded bg-rose-900 hover:bg-rose-800 disabled:opacity-50 text-white font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  {loadingSingle && isActive ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Search className="w-3 h-3" />
                  )}
                  <span>সার্চ</span>
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {errorMsg && (
        <div className="p-2.5 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-300 rounded text-[11px] font-medium">
          {errorMsg}
        </div>
      )}

      {batchSummary && (
        <div className="p-2.5 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-emerald-900 dark:text-emerald-200 rounded text-[11px] font-bold flex items-center gap-1.5">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
          <span>{batchSummary}</span>
        </div>
      )}

      {searchView && (
        <div className="space-y-3 pt-2 border-t border-stone-200 dark:border-stone-800">
          <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 rounded-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold text-stone-900 dark:text-stone-100">
                {searchView.label}
              </span>
              <span className="px-2 py-0.5 rounded bg-rose-900 text-white font-extrabold text-xs">
                শেষ ১ ঘণ্টায় মোট পোস্ট: {toBn(searchView.totalCountLast60Min)}টি
              </span>
              {searchView.checkedSources.length > 0 && (
                <span className="text-[11px] text-stone-500">
                  ({searchView.checkedSources.join(', ')})
                </span>
              )}
            </div>

            {onAutoPublish && searchView.postsLast60Min.length > 0 && (
              <button
                type="button"
                disabled={batchPosting}
                onClick={() => void handleBatchPublishAll(searchView.postsLast60Min)}
                className="px-3.5 py-1.5 rounded bg-emerald-700 hover:bg-emerald-600 disabled:opacity-60 text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                {batchPosting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>
                      {batchProgress
                        ? `পোস্ট চলছে (${toBn(batchProgress.current)}/${toBn(batchProgress.total)})...`
                        : 'রি-রাইট ও পোস্ট চলছে...'}
                    </span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>
                      সব পোস্ট একত্রে পোস্ট করুন ({toBn(searchView.postsLast60Min.length)}টি)
                    </span>
                  </>
                )}
              </button>
            )}
          </div>

          {/* ২০টি ওয়েবসাইটের সংক্ষিপ্ত ফলাফল সারসংক্ষেপ (যখন একত্রে সার্চ করা হয়) */}
          {searchView.mode === 'all' && searchView.siteSummaries.length > 0 && (
            <div className="flex flex-wrap gap-1.5 p-2 bg-stone-50 dark:bg-stone-950/50 border border-stone-200 dark:border-stone-800 rounded">
              {searchView.siteSummaries.map((site, i) => (
                <span
                  key={`${site.domain}-${i}`}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold border ${
                    !site.ok
                      ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300'
                      : site.countLast60Min > 0
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300'
                      : 'bg-white dark:bg-stone-900 border-stone-200 dark:border-stone-800 text-stone-500'
                  }`}
                >
                  <span>{site.name}:</span>
                  <strong>{site.ok ? `${toBn(site.countLast60Min)}টি` : 'ব্যর্থ'}</strong>
                </span>
              ))}
            </div>
          )}

          {searchView.postsLast60Min.length > 0 ? (
            <div className="divide-y divide-stone-200 dark:divide-stone-800 border border-stone-200 dark:border-stone-800 rounded-xs max-h-[30rem] overflow-y-auto">
              {searchView.postsLast60Min.map((post, idx) => {
                const status = postStatusMap[post.url] || { state: 'idle' };
                const liveDupPreview =
                  status.state === 'idle'
                    ? checkStrictDuplicate(post.title, [post.url])
                    : { isDuplicate: false };

                return (
                  <div
                    key={`${post.url}-${idx}`}
                    className="p-3 hover:bg-stone-50 dark:hover:bg-stone-800/40 space-y-2"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-rose-800 dark:text-rose-400">
                          {toBn(idx + 1)}.
                        </span>
                        {post.sourcePaperName && (
                          <span className="px-1.5 py-0.5 rounded bg-stone-200 dark:bg-stone-800 text-stone-800 dark:text-stone-200 text-[10px] font-bold">
                            {post.sourcePaperName}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 text-[10px] font-bold">
                          <Clock className="w-2.5 h-2.5" />
                          {post.minutesAgo === 0
                            ? 'এইমাত্র'
                            : `${toBn(post.minutesAgo)} মিনিট আগে`}
                        </span>
                        <span className="text-[10px] text-stone-400">({post.sourceMethod})</span>
                        {liveDupPreview.isDuplicate && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 text-[10px] font-bold">
                            <AlertTriangle className="w-2.5 h-2.5" />
                            ইতিমধ্যে প্রকাশিত (বাদ পড়বে)
                          </span>
                        )}
                      </div>
                      <p className="font-bold text-stone-900 dark:text-stone-100 text-xs leading-snug">
                        {post.title}
                      </p>
                      {post.excerpt && (
                        <p className="text-[11px] text-stone-500 line-clamp-2">{post.excerpt}</p>
                      )}
                    </div>

                    {/* প্রতিটি সংবাদের নিচে পোস্ট ও অন্যান্য অ্যাকশন বাটন */}
                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      {onAutoPublish && (
                        <button
                          type="button"
                          disabled={
                            batchPosting ||
                            status.state === 'processing' ||
                            status.state === 'published'
                          }
                          onClick={() => void publishSinglePost(post)}
                          className="px-3 py-1.5 rounded bg-rose-900 hover:bg-rose-800 disabled:opacity-55 text-white text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          {status.state === 'processing' ? (
                            <>
                              <Loader2 className="w-3 h-3 animate-spin" />
                              <span>প্রক্রিয়া চলছে...</span>
                            </>
                          ) : status.state === 'published' ? (
                            <>
                              <CheckCircle2 className="w-3 h-3" />
                              <span>পোস্ট হয়েছে</span>
                            </>
                          ) : (
                            <>
                              <Send className="w-3 h-3" />
                              <span>পোস্ট করুন</span>
                            </>
                          )}
                        </button>
                      )}

                      {onUseAsDraft && (
                        <button
                          type="button"
                          onClick={() =>
                            onUseAsDraft({
                              title: post.title,
                              excerpt: post.excerpt,
                              url: post.url,
                            })
                          }
                          className="px-2.5 py-1.5 rounded bg-stone-100 dark:bg-stone-800 hover:bg-rose-50 hover:text-rose-800 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <FileText className="w-3 h-3" />
                          <span>ফর্মে নিন</span>
                        </button>
                      )}

                      {isSafeHttpLink(post.url) && (
                        <a
                          href={post.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1.5 rounded bg-stone-800 text-white hover:bg-stone-700 text-[11px] font-semibold inline-flex items-center gap-1"
                        >
                          <span>মূল লিংক</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>

                    {status.state === 'processing' && (
                      <p className="text-[11px] text-amber-700 dark:text-amber-300 font-semibold flex items-center gap-1.5">
                        <Loader2 className="w-3 h-3 animate-spin" />
                        <span>{status.step}</span>
                      </p>
                    )}

                    {status.state === 'published' && (
                      <div className="p-2 rounded bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-200 text-[11px]">
                        <span className="font-bold">সফলভাবে ওয়েবসাইটে প্রকাশিত হয়েছে:</span>{' '}
                        {status.newTitle}
                      </div>
                    )}

                    {status.state === 'duplicate' && (
                      <div className="p-2 rounded bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-amber-900 dark:text-amber-200 text-[11px] flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-600" />
                        <span>
                          <strong>ডুপ্লিকেট বাদ দেওয়া হয়েছে:</strong> {status.reason}
                        </span>
                      </div>
                    )}

                    {status.state === 'error' && (
                      <div className="p-2 rounded bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-200 text-[11px]">
                        {status.message}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-[11px] text-stone-600 dark:text-stone-400 bg-stone-50 dark:bg-stone-950/40 p-2.5 rounded border border-stone-200 dark:border-stone-800">
                শেষ ১ ঘণ্টার মধ্যে কোনো নতুন পোস্ট পাওয়া যায়নি।
              </p>
              {searchView.latestPostsSample.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold text-stone-500">
                    সাইটটিতে পাওয়া সর্বশেষ কয়েকটি পোস্ট (১ ঘণ্টার আগে প্রকাশিত):
                  </p>
                  <div className="divide-y divide-stone-200 dark:divide-stone-800 border border-stone-200 dark:border-stone-800 rounded-xs max-h-64 overflow-y-auto">
                    {searchView.latestPostsSample.map((post, idx) => {
                      const status = postStatusMap[post.url] || { state: 'idle' };
                      return (
                        <div key={`sample-${post.url}-${idx}`} className="p-2.5 space-y-1.5 text-[11px]">
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <span className="font-semibold text-stone-800 dark:text-stone-200 block truncate">
                                {post.title}
                              </span>
                              <span className="text-[10px] text-stone-400">
                                {toBn(post.minutesAgo)} মিনিট আগে · {post.sourceMethod}
                              </span>
                            </div>
                            {isSafeHttpLink(post.url) && (
                              <a
                                href={post.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-rose-800 dark:text-rose-400 hover:underline shrink-0 inline-flex items-center gap-0.5 font-semibold"
                              >
                                <span>লিংক</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                          </div>
                          {onAutoPublish && (
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={
                                  batchPosting ||
                                  status.state === 'processing' ||
                                  status.state === 'published'
                                }
                                onClick={() => void publishSinglePost(post)}
                                className="px-2.5 py-1 rounded bg-rose-900 hover:bg-rose-800 disabled:opacity-55 text-white text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Send className="w-2.5 h-2.5" />
                                <span>
                                  {status.state === 'published' ? 'পোস্ট হয়েছে' : 'পোস্ট করুন'}
                                </span>
                              </button>
                              {status.state === 'duplicate' && (
                                <span className="text-[10px] text-amber-700 font-semibold">
                                  ডুপ্লিকেট — বাদ দেওয়া হয়েছে
                                </span>
                              )}
                              {status.state === 'published' && (
                                <span className="text-[10px] text-emerald-700 font-semibold">
                                  প্রকাশিত হয়েছে
                                </span>
                              )}
                              {status.state === 'error' && (
                                <span className="text-[10px] text-rose-700 font-semibold">
                                  {status.message}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
