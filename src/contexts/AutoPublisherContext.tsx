import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { assignAuthorForCategory } from '../data/authors';
import { INITIAL_CATEGORIES } from '../data/newsStore';
import { TOP_50_BANGLADESHI_PORTALS, type PresetNewsPortal } from '../data/topNewsPortals';
import type { Article } from '../types/news';
import { useFirebase } from './FirebaseContext';

export { TOP_50_BANGLADESHI_PORTALS, type PresetNewsPortal };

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

const POSTED_LEDGER_KEY = 'sangbadi_auto_posted_ledger_v2';
const AUTO_SEARCH_STORAGE_KEY = 'sangbadi_auto_search_enabled_v1';
export const AUTO_SEARCH_INTERVAL_SECONDS = 30 * 60; // 30 minutes countdown

interface PostedLedgerEntry {
  url: string;
  resolvedUrl?: string;
  sourceTitle: string;
  publishedTitle: string;
  sourceName?: string;
  postedAt: number;
}

export type ItemPostStatus =
  | { state: 'idle' }
  | { state: 'processing'; step: string }
  | { state: 'published'; newTitle: string }
  | { state: 'duplicate'; reason: string }
  | { state: 'error'; message: string };

const STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'that', 'this', 'into', 'over', 'after',
  'before', 'about', 'under', 'between', 'among', 'during', 'while', 'where',
  'when', 'what', 'which', 'who', 'whom', 'whose', 'how', 'why', 'will', 'would',
  'could', 'should', 'have', 'has', 'had', 'are', 'was', 'were', 'been', 'being',
  'says', 'said', 'amid', 'new', 'more', 'most', 'some', 'such', 'than', 'then',
  'also', 'very', 'just', 'only', 'news', 'report', 'update', 'live', 'latest',
  'breaking', 'video', 'watch', 'read', 'photos', 'opinion', 'analysis', 'in',
  'on', 'to', 'of', 'at', 'by', 'as', 'is', 'it', 'its', 'or', 'an', 'be',
  'এবং', 'ও', 'বা', 'করে', 'করেছে', 'করেছেন', 'করেন', 'করতে', 'করা', 'হয়', 'হয়ে',
  'হয়েছে', 'হয়েছেন', 'হবে', 'হলো', 'থেকে', 'জন্য', 'নিয়ে', 'দিয়ে', 'মধ্যে', 'এই', 'সেই',
  'গত', 'আজ', 'আগামী', 'নতুন', 'পুরাতন', 'বলেন', 'বলেছেন', 'জানান', 'জানিয়েছেন',
  'জানা', 'গেছে', 'পাওয়া', 'যায়', 'থাকে', 'থাকেন', 'সাথে', 'সঙ্গে', 'অনুযায়ী', 'বিষয়ে',
  'একটি', 'দুই', 'তিন', 'আরও', 'সব', 'কিছু', 'তবে', 'কিন্তু', 'যদি', 'তাই', 'কারণে',
  'বাংলাদেশ', 'বাংলাদেশে', 'বাংলাদেশের', 'ঢাকা', 'ঢাকায়', 'ঢাকার', 'সরকার', 'সরকারের',
  'জাতীয়', 'প্রতিবেদন', 'সংবাদ', 'সংবাদী', 'খবর', 'বিশেষ', 'নিজস্ব', 'প্রতিবেদক', 'সূত্র',
  'সূত্রে', 'সর্বশেষ', 'আপডেট', 'হালনাগাদ', 'শুরু', 'শেষ', 'নিয়েছে', 'দিয়েছে', 'রয়েছে',
]);

function normalizeUrlKey(raw: string): string {
  try {
    const parsed = new URL(raw.trim());
    const params = new URLSearchParams(parsed.search);
    for (const key of [
      'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content',
      'fbclid', 'gclid', 'ref', 'oc', 'cmpid', 'taid',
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
    .replace(/\s[-|–—]\s[^-|–—]{2,40}$/, '')
    .replace(/[‘’'“”".,।!?:;()[\]{}–—/\\|-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function extractSignificantTokens(raw: string): string[] {
  return normalizeTitleText(raw)
    .split(' ')
    .filter((w) => w.length >= 3 && !STOPWORDS.has(w));
}

function stemToken(token: string): string {
  if (/[\u0980-\u09FF]/.test(token)) {
    return token.replace(/(?:গুলোর|গুলোতে|গুলো|সমূহের|সমূহ|দেরকে|দের|য়ের|ের|তে|কে|রা)$/, '') || token;
  }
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

function areTitlesSimilar(a: string, b: string, strictMode = false): boolean {
  const normA = normalizeTitleText(a);
  const normB = normalizeTitleText(b);
  if (!normA || !normB) return false;
  if (normA === normB) return true;

  const minLen = Math.min(normA.length, normB.length);
  const maxLen = Math.max(normA.length, normB.length);
  if (minLen >= 24 && minLen / maxLen >= 0.78 && (normA.includes(normB) || normB.includes(normA))) {
    return true;
  }

  const diceThreshold = strictMode ? 0.92 : 0.87;
  if (diceBigramSimilarity(normA, normB) >= diceThreshold) {
    return true;
  }

  if (strictMode) return false;

  const rawTokensA = extractSignificantTokens(a);
  const rawTokensB = extractSignificantTokens(b);
  if (rawTokensA.length < 4 || rawTokensB.length < 4) return false;

  const stemsA = new Set(rawTokensA.map(stemToken));
  const stemsB = new Set(rawTokensB.map(stemToken));
  let shared = 0;
  for (const t of stemsA) {
    if (stemsB.has(t)) shared += 1;
  }
  if (shared < 5) return false;
  const minSize = Math.min(stemsA.size, stemsB.size);
  const unionSize = stemsA.size + stemsB.size - shared;
  return unionSize > 0 && (shared / unionSize >= 0.74 || shared / minSize >= 0.84);
}

const waitMs = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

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
    const next = [entry, ...prev].slice(0, 1500);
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
  scanProgress: { scanned: number; total: number } | null;
  errorMsg: string | null;
  searchView: UnifiedSearchView | null;
  postStatusMap: Record<string, ItemPostStatus>;
  batchPosting: boolean;
  batchProgress: { current: number; total: number; currentTitle?: string } | null;
  batchSummary: string | null;
  clearBatchSummary: () => void;
  autoSearchEnabled: boolean;
  toggleAutoSearch: (next?: boolean) => void;
  countdownSeconds: number | null;
  autoCycleStatus: string | null;
  checkStrictDuplicate: (
    candidateTitle: string,
    candidateUrls: string[],
    postRewriteCheck?: boolean
  ) => { isDuplicate: boolean; reason?: string };
  handleSearchSingle: (overrideUrl?: string, presetSerial?: number) => Promise<void>;
  handleSearchAllPortals: () => Promise<UnifiedSearchView | null>;
  publishSinglePost: (
    post: DiscoveredPostItem
  ) => Promise<{ outcome: 'published' | 'duplicate' | 'error'; publishedTitle?: string }>;
  handleBatchPublishAll: (posts: DiscoveredPostItem[]) => Promise<void>;
  retryFailedPosts: () => Promise<void>;
  stopBatchPublish: () => void;
}

const AutoPublisherContext = createContext<AutoPublisherContextValue | null>(null);

export function AutoPublisherProvider({ children }: { children: ReactNode }) {
  const { user, isAdmin, articles, settings, saveAdminArticle, saveAdminSettings } = useFirebase();

  const [urlInput, setUrlInput] = useState('');
  const [activePresetSerial, setActivePresetSerial] = useState<number | null>(null);
  const [loadingSingle, setLoadingSingle] = useState(false);
  const [loadingAll, setLoadingAll] = useState(false);
  const [scanProgress, setScanProgress] = useState<{ scanned: number; total: number } | null>(null);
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

  const [autoSearchEnabled, setAutoSearchEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem(AUTO_SEARCH_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [countdownSeconds, setCountdownSeconds] = useState<number | null>(null);
  const [autoCycleStatus, setAutoCycleStatus] = useState<string | null>(null);

  const latestArticlesRef = useRef<Article[]>(articles);
  const userRef = useRef(user);
  const isAdminRef = useRef(isAdmin);
  const saveArticleRef = useRef(saveAdminArticle);
  const saveSettingsRef = useRef(saveAdminSettings);
  const autoSearchEnabledRef = useRef(autoSearchEnabled);
  const publishedUrlsRef = useRef<Set<string>>(new Set());
  const publishedTitlesRef = useRef<string[]>([]);
  const inFlightUrlsRef = useRef<Set<string>>(new Set());
  const batchRunningRef = useRef(false);
  const cancelBatchRef = useRef(false);
  const cycleRunningRef = useRef(false);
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

  useEffect(() => {
    saveSettingsRef.current = saveAdminSettings;
  }, [saveAdminSettings]);

  useEffect(() => {
    autoSearchEnabledRef.current = autoSearchEnabled;
  }, [autoSearchEnabled]);

  useEffect(() => {
    if (typeof settings.autoSearchEnabled === 'boolean') {
      setAutoSearchEnabled(settings.autoSearchEnabled);
      try {
        localStorage.setItem(AUTO_SEARCH_STORAGE_KEY, String(settings.autoSearchEnabled));
      } catch {
        // ignore
      }
    }
  }, [settings.autoSearchEnabled]);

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
      candidateUrls: string[],
      postRewriteCheck = false
    ): { isDuplicate: boolean; reason?: string } => {
      const ledger = readPostedLedger();

      for (const rawUrl of candidateUrls) {
        if (!rawUrl) continue;
        const key = normalizeUrlKey(rawUrl);
        if (publishedUrlsRef.current.has(key)) {
          return {
            isDuplicate: true,
            reason: 'এই সূত্রের সংবাদটি ইতোমধ্যে এই সেশনে প্রকাশিত হয়েছে।',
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
            reason: `ইতোমধ্যে প্রকাশিত ("${ledgerHit.publishedTitle.slice(0, 65)}...")`,
          };
        }
        const liveUrlHit = latestArticlesRef.current.find(
          (a) => a.sourceUrl && normalizeUrlKey(a.sourceUrl) === key
        );
        if (liveUrlHit) {
          return {
            isDuplicate: true,
            reason: `একই সূত্র থেকে প্রকাশিত ("${liveUrlHit.title.slice(0, 65)}...")`,
          };
        }
      }

      // Check title similarity conservatively so distinct Bangladeshi stories are not dropped
      const recentLedgerTitles = ledger
        .slice(0, 250)
        .map((e) => e.publishedTitle)
        .filter(Boolean);
      const allKnownTitles: string[] = [
        ...latestArticlesRef.current.map((a) => a.title),
        ...recentLedgerTitles,
        ...publishedTitlesRef.current,
      ].filter(Boolean);

      for (const known of allKnownTitles) {
        if (areTitlesSimilar(candidateTitle, known, postRewriteCheck)) {
          return {
            isDuplicate: true,
            reason: `অনুরূপ সংবাদ ইতোমধ্যে রয়েছে: "${known.slice(0, 70)}"`,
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
        setErrorMsg('অনুগ্রহ করে একটি সঠিক পোর্টাল লিংক দিন অথবা নিচের শীর্ষ ৫০ বাংলাদেশি পোর্টাল থেকে বেছে নিন।');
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
          signal: AbortSignal.timeout(22000),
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
              'ব্যাকএন্ড এপিআই (/api/*) এই মুহূর্তে পাওয়া যাচ্ছে না। অনুগ্রহ করে সার্ভার চালু আছে কিনা নিশ্চিত করুন।'
            );
          } else if (res.status === 504 || res.status === 502) {
            setErrorMsg('সংশ্লিষ্ট পোর্টাল সাড়া দিতে বেশি সময় নিচ্ছে। অনুগ্রহ করে আবার চেষ্টা করুন।');
          } else {
            setErrorMsg(data?.error || 'এই নিউজ পোর্টালটি স্ক্যান করা সম্ভব হয়নি।');
          }
          return;
        }

        const portalName =
          TOP_50_BANGLADESHI_PORTALS.find((p) => p.serial === presetSerial)?.name || data.website;

        setSearchView({
          mode: 'single',
          label: `${portalName} (${data.website})`,
          checkedAtIso: data.checkedAtIso,
          totalCountLast60Min: data.countLast60Min,
          postsLast60Min: data.postsLast60Min.map((p) => ({
            ...p,
            sourcePaperName: portalName,
            sourceDomain: data.website,
          })),
          latestPostsSample: data.latestPostsSample.map((p) => ({
            ...p,
            sourcePaperName: portalName,
            sourceDomain: data.website,
          })),
          checkedSources: data.checkedSources,
          siteSummaries: [
            {
              name: portalName,
              domain: data.website,
              ok: true,
              countLast60Min: data.countLast60Min,
            },
          ],
        });
      } catch {
        setSearchView(null);
        setErrorMsg('সার্ভারের সাথে সংযোগ বিচ্ছিন্ন হয়েছে। অনুগ্রহ করে পুনরায় চেষ্টা করুন।');
      } finally {
        setLoadingSingle(false);
      }
    },
    [urlInput, clearPostStatuses]
  );

  const handleSearchAllPortals = useCallback(async (): Promise<UnifiedSearchView | null> => {
    setLoadingAll(true);
    setActivePresetSerial(null);
    setErrorMsg(null);
    setBatchSummary(null);
    clearPostStatuses();
    setScanProgress({ scanned: 0, total: TOP_50_BANGLADESHI_PORTALS.length });

    try {
      const chunkSize = 5;
      const chunks: PresetNewsPortal[][] = [];
      for (let i = 0; i < TOP_50_BANGLADESHI_PORTALS.length; i += chunkSize) {
        chunks.push(TOP_50_BANGLADESHI_PORTALS.slice(i, i + chunkSize));
      }

      const chunkResponses: Array<{ chunk: PresetNewsPortal[]; data: BatchCheckResponse }> = [];
      let scannedCount = 0;

      // Bounded concurrency: run 2 batch requests (10 portals) at a time to avoid socket starvation & drops
      const MAX_INFLIGHT_CHUNKS = 2;
      for (let i = 0; i < chunks.length; i += MAX_INFLIGHT_CHUNKS) {
        const pair = chunks.slice(i, i + MAX_INFLIGHT_CHUNKS);
        const pairRes = await Promise.all(
          pair.map(async (chunk) => {
            try {
              const res = await fetch('/api/check-recent-posts-batch', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                signal: AbortSignal.timeout(42000),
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
                return {
                  chunk,
                  data: {
                    checkedAtIso: new Date().toISOString(),
                    windowMinutes: 60,
                    results: chunk.map((c) => ({
                      requestedUrl: c.url,
                      ok: false,
                      error: data?.error || 'অনুরোধ ব্যর্থ হয়েছে',
                    })),
                  },
                };
              }
              return { chunk, data };
            } catch (err) {
              return {
                chunk,
                data: {
                  checkedAtIso: new Date().toISOString(),
                  windowMinutes: 60,
                  results: chunk.map((c) => ({
                    requestedUrl: c.url,
                    ok: false,
                    error: err instanceof Error ? err.message : 'সময়সীমা উত্তীর্ণ',
                  })),
                },
              };
            } finally {
              scannedCount += chunk.length;
              setScanProgress({
                scanned: Math.min(TOP_50_BANGLADESHI_PORTALS.length, scannedCount),
                total: TOP_50_BANGLADESHI_PORTALS.length,
              });
            }
          })
        );
        chunkResponses.push(...pairRes);
      }

      const allItems: Array<{
        paper: PresetNewsPortal;
        ok: boolean;
        result?: RecentPostsResponse;
        error?: string;
      }> = [];
      let checkedAtIso = new Date().toISOString();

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
      const combinedSamples: DiscoveredPostItem[] = [];
      const seenCombinedKeys = new Set<string>();
      const seenSampleKeys = new Set<string>();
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

        for (const samplePost of item.result.latestPostsSample || []) {
          const urlKey = normalizeUrlKey(samplePost.url);
          if (seenSampleKeys.has(urlKey) || seenCombinedKeys.has(urlKey)) continue;
          seenSampleKeys.add(urlKey);
          combinedSamples.push({
            ...samplePost,
            sourcePaperName: paperName,
            sourceDomain: item.result.website,
          });
        }
      });

      combinedPosts.sort((a, b) => b.publishedMs - a.publishedMs);
      combinedSamples.sort((a, b) => b.publishedMs - a.publishedMs);

      const nextView: UnifiedSearchView = {
        mode: 'all',
        label: 'বাংলাদেশের শীর্ষ ৫০টি নিউজ পোর্টাল (একীভূত স্ক্যান)',
        checkedAtIso,
        totalCountLast60Min: combinedPosts.length,
        postsLast60Min: combinedPosts,
        latestPostsSample: combinedSamples.slice(0, 150),
        checkedSources: Array.from(sourcesSet),
        siteSummaries,
      };
      setSearchView(nextView);
      return nextView;
    } catch (err) {
      setSearchView(null);
      setErrorMsg(
        err instanceof Error &&
          err.message &&
          !/failed to fetch|load failed|network/i.test(err.message)
          ? err.message
          : 'শীর্ষ ৫০টি বাংলাদেশি পোর্টাল স্ক্যান সম্পন্ন করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।'
      );
      return null;
    } finally {
      setLoadingAll(false);
      setScanProgress(null);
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
            reason: preDup.reason || 'এই সংবাদটি ইতোমধ্যে সংবাদীতে প্রকাশিত হয়েছে।',
          });
          return { outcome: 'duplicate' };
        }

        updatePostStatus(itemKey, {
          state: 'processing',
          step: 'প্রমিত বাংলায় পুনর্লিখন ও অন-পেজ এসইও প্রস্তুত করা হচ্ছে...',
        });

        let prepData: Record<string, any> | null = null;
        let lastPrepErr: Error | null = null;
        for (let attempt = 0; attempt < 2; attempt += 1) {
          try {
            const prepRes = await fetch('/api/rewrite-and-publish-prep', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              signal: AbortSignal.timeout(45000),
              body: JSON.stringify({
                sourceUrl: post.url,
                originalTitle: post.title,
                originalExcerpt: post.excerpt,
                website: post.sourceDomain || '',
                sourceName: post.sourcePaperName || post.sourceDomain || '',
                categories: INITIAL_CATEGORIES.map((c) => ({ id: c.id, name: c.name })),
              }),
            });

            const rawText = await prepRes.text();
            let parsedJson: Record<string, any> | null = null;
            try {
              parsedJson = JSON.parse(rawText) as Record<string, any>;
            } catch {
              parsedJson = null;
            }

            if (prepRes.ok && parsedJson) {
              prepData = parsedJson;
              break;
            }

            const statusRetryable = prepRes.status === 429 || prepRes.status >= 500;
            lastPrepErr = new Error(
              parsedJson?.error || `সংবাদ পুনর্লিখন ও প্রস্তুতি ব্যর্থ হয়েছে (${prepRes.status})।`
            );
            if (!statusRetryable || attempt === 1) {
              throw lastPrepErr;
            }
          } catch (fetchErr) {
            lastPrepErr =
              fetchErr instanceof Error
                ? fetchErr
                : new Error('সংবাদ পুনর্লিখনে সংযোগ সমস্যা হয়েছে।');
            if (attempt === 1) throw lastPrepErr;
          }
          await waitMs(1200 * (attempt + 1));
        }

        if (!prepData) {
          throw lastPrepErr || new Error('সংবাদ পুনর্লিখন ও প্রস্তুতি ব্যর্থ হয়েছে।');
        }

        const resolvedUrl =
          typeof prepData.resolvedSourceUrl === 'string' ? prepData.resolvedSourceUrl : post.url;
        const sourcePortalName =
          (typeof prepData.sourceName === 'string' && prepData.sourceName) ||
          post.sourcePaperName ||
          post.sourceDomain ||
          'বাংলাদেশি সংবাদ মাধ্যম';

        const postDup = checkStrictDuplicate(prepData.title, [post.url, resolvedUrl], true);
        if (postDup.isDuplicate) {
          updatePostStatus(itemKey, {
            state: 'duplicate',
            reason: postDup.reason || 'দ্বৈত প্রকাশনা এড়াতে অনুরূপ সংবাদটি বাদ দেওয়া হয়েছে।',
          });
          return { outcome: 'duplicate' };
        }

        updatePostStatus(itemKey, {
          state: 'processing',
          step: 'সংবাদীতে প্রকাশ এবং গুগল নিউজ ও ইনডেক্সনাউ-তে জমা দেওয়া হচ্ছে...',
        });

        publishedUrlsRef.current.add(urlKey);
        if (resolvedUrl) publishedUrlsRef.current.add(normalizeUrlKey(resolvedUrl));
        publishedTitlesRef.current.push(post.title, prepData.title);

        const assignedAuthor = assignAuthorForCategory(prepData.categoryId);
        const articlePayload = {
          title: prepData.title,
          subTitle: prepData.subTitle || undefined,
          slug: prepData.seoSlug || '',
          seoTitle: prepData.seoTitle || '',
          seoDescription: prepData.seoDescription || '',
          excerpt: prepData.excerpt,
          content: prepData.content,
          keyTakeaways: Array.isArray(prepData.keyTakeaways) ? prepData.keyTakeaways : [],
          originalAnalysis: prepData.originalAnalysis || '',
          factCheckedBy: prepData.factCheckedBy || 'সংবাদী তথ্য যাচাই ডেস্ক',
          sourceName: sourcePortalName,
          sourceUrl: resolvedUrl,
          categoryId: prepData.categoryId,
          categoryName: prepData.categoryName,
          tags: Array.isArray(prepData.tags) ? prepData.tags : [],
          featuredImage: prepData.imageUrl,
          imageCaption: prepData.imageCaption || '',
          imageAlt: prepData.imageAlt || '',
          imagePhotographer: prepData.imagePhotographer || 'সংবাদী ফটো ও গ্রাফিক্স ডেস্ক',
          authorId: assignedAuthor.id,
          authorName: assignedAuthor.name,
          authorDesignation: assignedAuthor.designation,
          authorAvatar: assignedAuthor.avatar,
          authorBio: assignedAuthor.bio,
          readingTimeMinutes: Number(prepData.readingTimeMinutes || 3),
          isBreaking: true,
          isAutoPublished: true,
          publishedAt: new Date().toISOString(),
          status: 'published' as const,
        };

        let saved: Article | null = null;
        for (let saveAttempt = 0; saveAttempt < 2; saveAttempt += 1) {
          try {
            saved = await saveArticleRef.current(articlePayload);
            break;
          } catch (saveErr) {
            const msg = saveErr instanceof Error ? saveErr.message : '';
            if (/permission|insufficient|unauthorized/i.test(msg) || saveAttempt === 1) {
              throw saveErr;
            }
            await waitMs(1000);
          }
        }
        if (!saved) {
          throw new Error('ডাটাবেজে সংবাদ সংরক্ষণ করা যায়নি।');
        }

        // Fire subscriber email + Google Search Console / News + IndexNow ping
        if (userRef.current && saved.status === 'published') {
          try {
            const idToken = await userRef.current.getIdToken();
            void fetch('/api/notify-subscribers', {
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

            void fetch('/api/seo/indexnow', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${idToken}`,
              },
              body: JSON.stringify({
                urls: [`/article/${saved.slug || saved.id}`],
              }),
            }).catch(() => null);
          } catch {
            // ignore secondary notification errors
          }
        }

        savePostedLedgerEntry({
          url: post.url,
          resolvedUrl,
          sourceTitle: post.title,
          publishedTitle: prepData.title,
          sourceName: sourcePortalName,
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

      // Deduplicate URLs cleanly while preserving all unique discovered posts (zero arbitrary cap)
      const uniqueQueue: DiscoveredPostItem[] = [];
      const seenBatchUrls = new Set<string>();
      for (const item of posts) {
        const key = normalizeUrlKey(item.url);
        if (seenBatchUrls.has(key)) continue;
        seenBatchUrls.add(key);
        uniqueQueue.push(item);
      }

      let publishedCount = 0;
      let duplicateCount = 0;
      let completedCount = 0;
      const failedItems: DiscoveredPostItem[] = [];

      const runQueue = async (queue: DiscoveredPostItem[], totalLabelCount: number, isRecoveryPass = false) => {
        let nextIndex = 0;
        const CONCURRENCY = isRecoveryPass ? 2 : 3;
        const worker = async () => {
          while (!cancelBatchRef.current) {
            const idx = nextIndex;
            nextIndex += 1;
            if (idx >= queue.length) break;

            const post = queue[idx];
            const currentState = postStatusMapRef.current[post.url];
            if (currentState?.state === 'published') {
              if (!isRecoveryPass) {
                duplicateCount += 1;
                completedCount += 1;
              }
              continue;
            }

            setBatchProgress({
              current: Math.min(totalLabelCount, isRecoveryPass ? totalLabelCount : completedCount + 1),
              total: totalLabelCount,
              currentTitle: isRecoveryPass
                ? `পুনঃপ্রচেষ্টা: ${post.title}`
                : post.title,
            });

            const res = await publishSinglePost(post);
            if (!isRecoveryPass) {
              completedCount += 1;
            }
            if (res.outcome === 'published') {
              publishedCount += 1;
            } else if (res.outcome === 'duplicate') {
              duplicateCount += 1;
            } else if (!isRecoveryPass) {
              failedItems.push(post);
            }
          }
        };

        await Promise.all(
          Array.from({ length: Math.min(CONCURRENCY, queue.length) }, () => worker())
        );
      };

      await runQueue(uniqueQueue, uniqueQueue.length, false);

      // Automatic recovery pass for transient network/timeout errors so drops stay near zero
      let remainingErrors = 0;
      if (!cancelBatchRef.current && failedItems.length > 0) {
        await waitMs(1800);
        const recoveryTargets = failedItems.filter(
          (item) => postStatusMapRef.current[item.url]?.state === 'error'
        );
        if (recoveryTargets.length > 0) {
          let nextIdx = 0;
          const recoverWorker = async () => {
            while (!cancelBatchRef.current) {
              const idx = nextIdx;
              nextIdx += 1;
              if (idx >= recoveryTargets.length) break;
              const item = recoveryTargets[idx];
              setBatchProgress({
                current: idx + 1,
                total: recoveryTargets.length,
                currentTitle: `পুনরুদ্ধার হচ্ছে: ${item.title}`,
              });
              const r = await publishSinglePost(item);
              if (r.outcome === 'published') publishedCount += 1;
              else if (r.outcome === 'duplicate') duplicateCount += 1;
              else remainingErrors += 1;
            }
          };
          await Promise.all(
            Array.from({ length: Math.min(2, recoveryTargets.length) }, () => recoverWorker())
          );
        }
      }

      const summaryParts: string[] = [];
      if (publishedCount > 0) {
        summaryParts.push(
          `সম্পূর্ণ অন-পেজ এসইও ও গুগল নিউজ/ইনডেক্সনাউ সাবমিশনসহ ${publishedCount}টি নতুন সংবাদ প্রকাশিত হয়েছে`
        );
      }
      if (duplicateCount > 0) {
        summaryParts.push(`${duplicateCount}টি পূর্বে প্রকাশিত/ডুপ্লিকেট বাদ দেওয়া হয়েছে`);
      }
      if (remainingErrors > 0) {
        summaryParts.push(`${remainingErrors}টি অস্থায়ী ত্রুটির কারণে বাকি রয়েছে`);
      }
      if (cancelBatchRef.current) {
        summaryParts.push('(অ্যাডমিন কর্তৃক থামানো হয়েছে)');
      }

      setBatchProgress(null);
      setBatchSummary(summaryParts.join(' · ') || 'প্রকাশ করার মতো নতুন কোনো সংবাদ পাওয়া যায়নি।');
      batchRunningRef.current = false;
      setBatchPosting(false);
    },
    [publishSinglePost]
  );

  const retryFailedPosts = useCallback(async () => {
    if (!searchView || batchRunningRef.current) return;
    const candidates = [
      ...searchView.postsLast60Min,
      ...searchView.latestPostsSample,
    ].filter((p) => postStatusMapRef.current[p.url]?.state === 'error');
    if (candidates.length > 0) {
      await handleBatchPublishAll(candidates);
    }
  }, [searchView, handleBatchPublishAll]);

  const runFullAutoSearchCycle = useCallback(async () => {
    if (!autoSearchEnabledRef.current || !isAdminRef.current || !userRef.current) return;
    if (cycleRunningRef.current) return;

    cycleRunningRef.current = true;
    setCountdownSeconds(null);
    setAutoCycleStatus('বাংলাদেশের শীর্ষ ৫০টি নিউজ পোর্টালে স্বয়ংক্রিয় অনুসন্ধান চলছে...');

    try {
      const view = await handleSearchAllPortals();
      if (!autoSearchEnabledRef.current) {
        setAutoCycleStatus(null);
        return;
      }

      const publishTargets =
        view && view.postsLast60Min.length > 0
          ? view.postsLast60Min
          : (view?.latestPostsSample || []).filter((p) => p.minutesAgo <= 180);

      if (publishTargets.length > 0) {
        setAutoCycleStatus(
          `${publishTargets.length}টি নতুন সংবাদ পাওয়া গেছে — সব যোগ্য সংবাদ স্বয়ংক্রিয়ভাবে প্রকাশ হচ্ছে...`
        );
        await handleBatchPublishAll(publishTargets);
      } else {
        setAutoCycleStatus('স্ক্যান সম্পন্ন — সাম্প্রতিক সময়ে নতুন কোনো সংবাদ পাওয়া যায়নি।');
      }
    } finally {
      cycleRunningRef.current = false;
      if (autoSearchEnabledRef.current) {
        setCountdownSeconds(AUTO_SEARCH_INTERVAL_SECONDS);
        setAutoCycleStatus('পরবর্তী স্বয়ংক্রিয় অনুসন্ধান ও প্রকাশনা চক্র ৩০:০০ মিনিট পর শুরু হবে');
      } else {
        setCountdownSeconds(null);
        setAutoCycleStatus(null);
      }
    }
  }, [handleSearchAllPortals, handleBatchPublishAll]);

  const toggleAutoSearch = useCallback(
    (next?: boolean) => {
      const target = typeof next === 'boolean' ? next : !autoSearchEnabledRef.current;
      autoSearchEnabledRef.current = target;
      setAutoSearchEnabled(target);
      try {
        localStorage.setItem(AUTO_SEARCH_STORAGE_KEY, String(target));
      } catch {
        // ignore
      }
      if (isAdminRef.current && userRef.current) {
        void saveSettingsRef.current({ autoSearchEnabled: target }).catch(() => {});
      }

      if (target) {
        void runFullAutoSearchCycle();
      } else {
        cancelBatchRef.current = true;
        setCountdownSeconds(null);
        setAutoCycleStatus(null);
      }
    },
    [runFullAutoSearchCycle]
  );

  // Resume countdown cleanly if autoSearchEnabled is ON at mount/login and no cycle or timer is active
  useEffect(() => {
    if (!isAdmin || !user) return;
    if (autoSearchEnabled && countdownSeconds === null && !cycleRunningRef.current) {
      setCountdownSeconds(AUTO_SEARCH_INTERVAL_SECONDS);
      setAutoCycleStatus('অটো-সার্চ চালু রয়েছে — পরবর্তী চক্র ৩০:০০ মিনিট পর (অথবা ম্যানুয়ালি চালান)');
    }
    if (!autoSearchEnabled && countdownSeconds !== null) {
      setCountdownSeconds(null);
    }
  }, [isAdmin, user, autoSearchEnabled, countdownSeconds]);

  // 1-second tick for 30-minute countdown; restarts cycle when reaching 00:00
  useEffect(() => {
    if (!autoSearchEnabled || countdownSeconds === null || !isAdmin) return;
    if (countdownSeconds <= 0) {
      void runFullAutoSearchCycle();
      return;
    }
    const timer = window.setTimeout(() => {
      setCountdownSeconds((prev) => (prev !== null && prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [autoSearchEnabled, countdownSeconds, isAdmin, runFullAutoSearchCycle]);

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
        scanProgress,
        errorMsg,
        searchView,
        postStatusMap,
        batchPosting,
        batchProgress,
        batchSummary,
        clearBatchSummary,
        autoSearchEnabled,
        toggleAutoSearch,
        countdownSeconds,
        autoCycleStatus,
        checkStrictDuplicate,
        handleSearchSingle,
        handleSearchAllPortals,
        publishSinglePost,
        handleBatchPublishAll,
        retryFailedPosts,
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
