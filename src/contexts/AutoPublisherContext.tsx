import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { INITIAL_CATEGORIES } from '../data/newsStore';
import type { Article } from '../types/news';
import { toBn } from '../utils/bengali';
import { useFirebase } from './FirebaseContext';

export interface DiscoveredPostItem {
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

export interface UnifiedSearchView {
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

export interface PresetNewspaper {
  serial: number;
  name: string;
  url: string;
  domain: string;
}

export const PRESET_BD_NEWSPAPERS: PresetNewspaper[] = [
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

export type ItemPostStatus =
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
  'এবং', 'ও', 'বা', 'করে', 'করেছে', 'করেছেন', 'করেন', 'করা', 'করার',
  'হয়', 'হয়ে', 'হয়েছে', 'হচ্ছে', 'হবে', 'থেকে', 'জন্য', 'নিয়ে', 'দিয়ে',
  'সাথে', 'সঙ্গে', 'এর', 'এই', 'সেই', 'একটি', 'দুই', 'গত', 'আজ', 'নতুন',
  'আরও', 'বলেন', 'জানান', 'জানিয়েছেন', 'বলা', 'ছিল', 'আছে', 'নেই', 'নয়',
  'না', 'কি', 'কী', 'যে', 'যা', 'তার', 'তাদের', 'আমাদের', 'দাবি', 'সূত্র',
  'খবর', 'প্রতিবেদন', 'আপডেট', 'বাংলাদেশ', 'বাংলাদেশের', 'ঢাকা',
  'the', 'and', 'for', 'with', 'from', 'that', 'this', 'in', 'on', 'to', 'of',
]);

function normalizeUrlKey(raw: string): string {
  try {
    const parsed = new URL(raw.trim());
    const params = new URLSearchParams(parsed.search);
    for (const key of [
      'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content',
      'fbclid', 'gclid', 'ref', 'oc',
    ]) {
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
  return normalizeTitleText(raw)
    .split(' ')
    .filter((w) => w.length >= 2 && !BN_STOPWORDS.has(w));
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
  return shared / unionSize >= 0.42 || (shared >= 3 && shared / minSize >= 0.5);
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

interface AutoPublisherContextValue {
  urlInput: string;
  setUrlInput: (val: string) => void;
  activePresetSerial: number | null;
  setActivePresetSerial: (val: number | null) => void;
  loadingSingle: boolean;
  loadingAll: boolean;
  errorMsg: string | null;
  searchView: UnifiedSearchView | null;
  postStatusMap: Record<string, ItemPostStatus>;
  batchPosting: boolean;
  batchProgress: { current: number; total: number; currentTitle?: string } | null;
  batchSummary: string | null;
  clearBatchSummary: () => void;
  checkStrictDuplicate: (
    candidateTitle: string,
    candidateUrls: string[]
  ) => { isDuplicate: boolean; reason?: string };
  handleSearchSingle: (overrideUrl?: string, presetSerial?: number) => Promise<void>;
  handleSearchAllTwentyWebsites: () => Promise<void>;
  publishSinglePost: (
    post: DiscoveredPostItem
  ) => Promise<{ outcome: 'published' | 'duplicate' | 'error'; publishedTitle?: string }>;
  handleBatchPublishAll: (posts: DiscoveredPostItem[]) => Promise<void>;
  stopBatchPublish: () => void;
}

const AutoPublisherContext = createContext<AutoPublisherContextValue | null>(null);

export function AutoPublisherProvider({ children }: { children: ReactNode }) {
  const { user, isAdmin, articles, saveAdminArticle } = useFirebase();

  const [urlInput, setUrlInput] = useState('');
  const [activePresetSerial, setActivePresetSerial] = useState<number | null>(null);
  const [loadingSingle, setLoadingSingle] = useState(false);
  const [loadingAll, setLoadingAll] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [searchView, setSearchView] = useState<UnifiedSearchView | null>(null);
  const [postStatusMap, setPostStatusMap] = useState<Record<string, ItemPostStatus>>({});
  const [batchPosting, setBatchPosting] = useState(false);
  const [batchProgress, setBatchProgress] = useState<{
    current: number;
    total: number;
    currentTitle?: string;
  } | null>(null);
  const [batchSummary, setBatchSummary] = useState<string | null>(null);

  const latestArticlesRef = useRef<Article[]>(articles);
  const userRef = useRef(user);
  const isAdminRef = useRef(isAdmin);
  const saveArticleRef = useRef(saveAdminArticle);
  const publishedUrlsRef = useRef<Set<string>>(new Set());
  const publishedTitlesRef = useRef<string[]>([]);
  const inFlightUrlsRef = useRef<Set<string>>(new Set());
  const batchRunningRef = useRef(false);
  const cancelBatchRef = useRef(false);
  const postStatusMapRef = useRef<Record<string, ItemPostStatus>>({});

  useEffect(() => {
    latestArticlesRef.current = articles;
  }, [articles]);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  useEffect(() => {
    isAdminRef.current = isAdmin;
  }, [isAdmin]);

  useEffect(() => {
    saveArticleRef.current = saveAdminArticle;
  }, [saveAdminArticle]);

  const updatePostStatus = useCallback((key: string, nextStatus: ItemPostStatus) => {
    postStatusMapRef.current = { ...postStatusMapRef.current, [key]: nextStatus };
    setPostStatusMap((prev) => ({ ...prev, [key]: nextStatus }));
  }, []);

  const clearPostStatuses = useCallback(() => {
    postStatusMapRef.current = {};
    setPostStatusMap({});
  }, []);

  const checkStrictDuplicate = useCallback(
    (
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
    },
    []
  );

  const handleSearchSingle = useCallback(
    async (overrideUrl?: string, presetSerial?: number) => {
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
      clearPostStatuses();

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
    },
    [urlInput, clearPostStatuses]
  );

  const handleSearchAllTwentyWebsites = useCallback(async () => {
    setLoadingAll(true);
    setActivePresetSerial(null);
    setErrorMsg(null);
    setBatchSummary(null);
    clearPostStatuses();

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
            body: JSON.stringify({ urls: chunk.map((p) => p.url) }),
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
        err instanceof Error &&
          err.message &&
          !/failed to fetch|load failed|network/i.test(err.message)
          ? err.message
          : 'সার্ভারের সাথে সংযোগ করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।'
      );
    } finally {
      setLoadingAll(false);
    }
  }, [clearPostStatuses]);

  const publishSinglePost = useCallback(
    async (
      post: DiscoveredPostItem
    ): Promise<{ outcome: 'published' | 'duplicate' | 'error'; publishedTitle?: string }> => {
      if (!userRef.current || !isAdminRef.current) {
        return { outcome: 'error' };
      }

      const itemKey = post.url;
      const urlKey = normalizeUrlKey(post.url);

      if (inFlightUrlsRef.current.has(urlKey)) {
        return { outcome: 'duplicate' };
      }
      inFlightUrlsRef.current.add(urlKey);

      try {
        const preDup = checkStrictDuplicate(post.title, [post.url]);
        if (preDup.isDuplicate) {
          updatePostStatus(itemKey, {
            state: 'duplicate',
            reason: preDup.reason || 'এই সংবাদটি ইতিমধ্যে ওয়েবসাইটে প্রকাশিত রয়েছে।',
          });
          return { outcome: 'duplicate' };
        }

        updatePostStatus(itemKey, {
          state: 'processing',
          step: 'সংবাদ রি-রাইট ও কপিরাইট-মুক্ত ছবি তৈরি হচ্ছে...',
        });

        const prepRes = await fetch('/api/rewrite-and-publish-prep', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sourceUrl: post.url,
            originalTitle: post.title,
            originalExcerpt: post.excerpt,
            website: post.sourceDomain || '',
            categories: INITIAL_CATEGORIES.map((c) => ({ id: c.id, name: c.name })),
          }),
        });

        const prepData = await prepRes.json();
        if (!prepRes.ok) {
          throw new Error(prepData?.error || 'স্বয়ংক্রিয় রি-রাইট ব্যর্থ হয়েছে।');
        }

        const resolvedUrl =
          typeof prepData.resolvedSourceUrl === 'string' ? prepData.resolvedSourceUrl : post.url;

        const postDup = checkStrictDuplicate(prepData.title, [post.url, resolvedUrl]);
        if (postDup.isDuplicate) {
          updatePostStatus(itemKey, {
            state: 'duplicate',
            reason: postDup.reason || 'একই বিষয়ের সংবাদ ইতিমধ্যে প্রকাশিত হওয়ায় বাদ দেওয়া হয়েছে।',
          });
          return { outcome: 'duplicate' };
        }

        updatePostStatus(itemKey, {
          state: 'processing',
          step: 'ওয়েবসাইটে প্রকাশ ও Google SEO সাবমিট হচ্ছে...',
        });

        publishedUrlsRef.current.add(urlKey);
        if (resolvedUrl) publishedUrlsRef.current.add(normalizeUrlKey(resolvedUrl));
        publishedTitlesRef.current.push(post.title, prepData.title);

        const saved = await saveArticleRef.current({
          title: prepData.title,
          subTitle: prepData.subTitle || undefined,
          slug: prepData.seoSlug || '',
          seoTitle: prepData.seoTitle || '',
          seoDescription: prepData.seoDescription || '',
          excerpt: prepData.excerpt,
          content: prepData.content,
          categoryId: prepData.categoryId,
          categoryName: prepData.categoryName,
          tags: Array.isArray(prepData.tags) ? prepData.tags : [],
          featuredImage: prepData.imageUrl,
          imageCaption: prepData.imageCaption || '',
          imageAlt: prepData.imageAlt || '',
          imagePhotographer: prepData.imagePhotographer || 'দেশকথন গ্রাফিক্স ডেস্ক',
          authorName: 'দেশকথন ডেস্ক',
          readingTimeMinutes: Number(prepData.readingTimeMinutes || 3),
          isBreaking: true,
          publishedAt: new Date().toISOString(),
          status: 'published',
        });

        // Fire subscriber email + Google Search Console / News SEO ping
        if (userRef.current && saved.status === 'published') {
          try {
            const idToken = await userRef.current.getIdToken();
            await fetch('/api/notify-subscribers', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${idToken}`,
              },
              body: JSON.stringify({
                article: {
                  id: saved.id,
                  title: saved.title,
                  excerpt: saved.excerpt,
                  categoryName: saved.categoryName,
                  featuredImage: saved.featuredImage,
                  imageCaption: saved.imageCaption,
                  imageAlt: saved.imageAlt || saved.imageCaption || saved.title,
                  seoTitle: saved.seoTitle,
                  seoDescription: saved.seoDescription,
                  tags: saved.tags,
                  slug: saved.slug,
                  publishedAt: saved.publishedAt,
                },
              }),
            }).catch(() => null);
          } catch {
            // ignore secondary notification error
          }
        }

        savePostedLedgerEntry({
          url: post.url,
          resolvedUrl,
          sourceTitle: post.title,
          publishedTitle: prepData.title,
          postedAt: Date.now(),
        });

        updatePostStatus(itemKey, {
          state: 'published',
          newTitle: prepData.title,
        });
        return { outcome: 'published', publishedTitle: prepData.title };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'সংবাদটি প্রকাশ করা সম্ভব হয়নি।';
        updatePostStatus(itemKey, { state: 'error', message: msg });
        return { outcome: 'error' };
      } finally {
        inFlightUrlsRef.current.delete(urlKey);
      }
    },
    [checkStrictDuplicate, updatePostStatus]
  );

  const handleBatchPublishAll = useCallback(
    async (posts: DiscoveredPostItem[]) => {
      if (
        !userRef.current ||
        !isAdminRef.current ||
        posts.length === 0 ||
        batchRunningRef.current
      ) {
        return;
      }

      batchRunningRef.current = true;
      cancelBatchRef.current = false;
      setBatchPosting(true);
      setBatchSummary(null);

      let publishedCount = 0;
      let duplicateCount = 0;
      let errorCount = 0;

      for (let i = 0; i < posts.length; i += 1) {
        if (cancelBatchRef.current) break;

        const post = posts[i];
        setBatchProgress({
          current: i + 1,
          total: posts.length,
          currentTitle: post.title,
        });

        const currentState = postStatusMapRef.current[post.url];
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
        summaryParts.push(
          `${toBn(publishedCount)}টি নতুন সংবাদ রি-রাইট, ইমেজ SEO ও Google সাবমিশনসহ প্রকাশিত হয়েছে`
        );
      }
      if (duplicateCount > 0) {
        summaryParts.push(
          `${toBn(duplicateCount)}টি ডুপ্লিকেট সংবাদ ২বার পোস্ট এড়াতে কঠোরভাবে বাদ দেওয়া হয়েছে`
        );
      }
      if (errorCount > 0) {
        summaryParts.push(`${toBn(errorCount)}টি সংবাদ প্রক্রিয়াকরণে সমস্যা হয়েছে`);
      }
      if (cancelBatchRef.current) {
        summaryParts.push('(অ্যাডমিন কর্তৃক থামানো হয়েছে)');
      }

      setBatchProgress(null);
      setBatchSummary(summaryParts.join(' · ') || 'কোনো নতুন পোস্ট প্রক্রিয়া করা হয়নি।');
      batchRunningRef.current = false;
      setBatchPosting(false);
    },
    [publishSinglePost]
  );

  const stopBatchPublish = useCallback(() => {
    cancelBatchRef.current = true;
  }, []);

  const clearBatchSummary = useCallback(() => {
    setBatchSummary(null);
  }, []);

  return (
    <AutoPublisherContext.Provider
      value={{
        urlInput,
        setUrlInput,
        activePresetSerial,
        setActivePresetSerial,
        loadingSingle,
        loadingAll,
        errorMsg,
        searchView,
        postStatusMap,
        batchPosting,
        batchProgress,
        batchSummary,
        clearBatchSummary,
        checkStrictDuplicate,
        handleSearchSingle,
        handleSearchAllTwentyWebsites,
        publishSinglePost,
        handleBatchPublishAll,
        stopBatchPublish,
      }}
    >
      {children}
    </AutoPublisherContext.Provider>
  );
}

export function useAutoPublisher(): AutoPublisherContextValue {
  const ctx = useContext(AutoPublisherContext);
  if (!ctx) {
    throw new Error('useAutoPublisher must be used inside AutoPublisherProvider');
  }
  return ctx;
}
