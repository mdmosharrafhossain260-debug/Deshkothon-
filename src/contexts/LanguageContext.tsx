import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import enDictRaw from '../data/enTranslations.json';
import { lookupInstantUiLabel } from '../data/multiLangMenus';
import type {
  AdSlot,
  AffiliateProduct,
  Article,
  BreakingNewsItem,
  Category,
  CommentItem,
  HomepageSection,
  SiteSettings,
} from '../types/news';
import {
  setActiveLanguage,
  SUPPORTED_LANGUAGES,
  toEnDigits,
  type LanguageMeta,
  type SupportedLanguage,
} from '../utils/bengali';

const EN_DICT: Record<string, string> = enDictRaw as Record<string, string>;
const HAS_BENGALI_RE = /[\u0980-\u09FF]/;
const HAS_LETTERS_RE = /[a-zA-Z]{2,}/;
const NON_TRANSLATABLE_RE = /^(https?:\/\/|mailto:|tel:|[^\s@]+@[^\s@]+\.[^\s@]+|\/[a-zA-Z0-9_./-]+)$/;

const NON_LATIN_SCRIPTS = new Set<SupportedLanguage>(['zh', 'ar', 'ja', 'ru', 'hi', 'ur']);
const MULTI_WORD_ASCII_RE = /[a-zA-Z]{2,}\s+[a-zA-Z]{2,}/;

function isValidClientTranslation(
  sourceText: string,
  translated: string | undefined,
  targetLang: SupportedLanguage
): boolean {
  if (typeof translated !== 'string' || !translated.trim()) return false;
  const clean = translated.trim();
  if (HAS_BENGALI_RE.test(clean)) return false;
  if (
    NON_LATIN_SCRIPTS.has(targetLang) &&
    MULTI_WORD_ASCII_RE.test(sourceText) &&
    clean.toLowerCase() === sourceText.trim().toLowerCase()
  ) {
    return false;
  }
  return true;
}

function getLangCacheKey(lang: SupportedLanguage): string {
  return lang === 'en' ? 'dk_en_dynamic_v3' : `dk_tr_v5_${lang}`;
}

function loadLangCache(lang: SupportedLanguage): Record<string, string> {
  if (typeof window === 'undefined' || lang === 'bn') return {};
  try {
    const raw = localStorage.getItem(getLangCacheKey(lang));
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, string>;
    const clean: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (isValidClientTranslation(k, v, lang)) {
        clean[k] = v.trim();
      }
    }
    return clean;
  } catch {
    return {};
  }
}

function saveLangCache(lang: SupportedLanguage, map: Record<string, string>): void {
  if (typeof window === 'undefined' || lang === 'bn') return;
  try {
    localStorage.setItem(getLangCacheKey(lang), JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

function resolvePatternTranslation(
  text: string,
  lookupEn: (raw: string) => string
): string | null {
  const trimmed = text.trim();

  if (trimmed.endsWith('| ছবি: সংবাদী') || trimmed.endsWith('| ছবি: দেশকথন')) {
    const suffixLen = trimmed.endsWith('| ছবি: সংবাদী')
      ? '| ছবি: সংবাদী'.length
      : '| ছবি: দেশকথন'.length;
    const base = trimmed.slice(0, -suffixLen).trim();
    return `${lookupEn(base)} | Photo: Sangbadi`;
  }

  const collectedPhotoMatch = trimmed.match(/^(.*)\|\s*ছবি:\s*সংগৃহীত\s*\((.+)\)$/);
  if (collectedPhotoMatch) {
    const base = collectedPhotoMatch[1].trim();
    const source = collectedPhotoMatch[2].trim();
    return `${lookupEn(base)} | Photo: Courtesy (${lookupEn(source)})`;
  }

  if (trimmed.endsWith('| সংবাদী') || trimmed.endsWith('| দেশকথন')) {
    const suffixLen = trimmed.endsWith('| সংবাদী') ? '| সংবাদী'.length : '| দেশকথন'.length;
    const base = trimmed.slice(0, -suffixLen).trim();
    return `${lookupEn(base)} | Sangbadi`;
  }

  const inquiryMatch = trimmed.match(
    /^(.+?)\s+সংক্রান্ত সার্বিক পরিস্থিতি ও সাম্প্রতিক অগ্রগতি নিয়ে (?:সংবাদীর|দেশকথনের) বিশেষ অনুসন্ধান।$/
  );
  if (inquiryMatch) {
    return `Sangbadi special report examining recent developments and key trends in ${lookupEn(inquiryMatch[1])}.`;
  }

  const opinionMatch = trimmed.match(
    /^(.+?)\s+বিষয়ে বিভিন্ন মহলের মতামত ও তথ্যানুসন্ধানে জানা গেছে,\s*সঠিক পরিকল্পনা ও সময়োপযোগী পদক্ষেপে এ খাতে টেকসই উন্নয়ন সম্ভব।\s*তৃণমূল মানুষও এই ইতিবাচক পরিবর্তনের সুফল আশা করছেন।$/
  );
  if (opinionMatch) {
    return `Stakeholder insights and field assessments on ${lookupEn(opinionMatch[1])} show that sound planning and timely action can deliver sustainable progress, bringing tangible benefits to communities nationwide.`;
  }

  const symbolicPhotoMatch = trimmed.match(/^(.+?)\s+সংক্রান্ত প্রতীকী আলোকচিত্র$/);
  if (symbolicPhotoMatch) {
    return `Representative photograph for ${lookupEn(symbolicPhotoMatch[1])}`;
  }

  const investigativeMatch = trimmed.match(
    /^(.+?)\s+সংক্রান্ত বিশেষ অনুসন্ধানী সংবাদ প্রতিবেদন\s*(\d+|[০-৯]+)?$/
  );
  if (investigativeMatch) {
    const cat = lookupEn(investigativeMatch[1]);
    const num = investigativeMatch[2] ? ` #${toEnDigits(investigativeMatch[2])}` : '';
    return `Special Investigative Report on ${cat}${num}`;
  }

  if (trimmed.startsWith('বিজ্ঞাপন স্থান | ')) {
    const rest = trimmed.slice('বিজ্ঞাপন স্থান | '.length).trim();
    return `Ad Space | ${lookupEn(rest)}`;
  }

  if (trimmed.startsWith('বিজ্ঞাপন | ')) {
    const rest = trimmed.slice('বিজ্ঞাপন | '.length).trim();
    return `Advertisement | ${lookupEn(rest)}`;
  }

  return null;
}

interface PendingJob {
  targetLang: SupportedLanguage;
  cacheKeys: Set<string>;
  sourceText: string;
  priority: boolean;
  retries?: number;
}

interface LanguageContextValue {
  lang: SupportedLanguage;
  isEnglish: boolean;
  languages: LanguageMeta[];
  setLanguage: (next: SupportedLanguage) => void;
  toggleLanguage: () => void;
  ui: (bn: string, en: string) => string;
  t: (text: string | undefined | null) => string;
  translateArticle: (article: Article, includeFullDetail?: boolean, passiveOnly?: boolean) => Article;
  translateCategory: (category: Category) => Category;
  translateAdSlot: (slot: AdSlot) => AdSlot;
  translateSettings: (settings: SiteSettings) => SiteSettings;
  translateBreakingItem: (item: BreakingNewsItem) => BreakingNewsItem;
  translateSection: (sec: HomepageSection) => HomepageSection;
  translateAffiliate: (aff: AffiliateProduct) => AffiliateProduct;
  translateComment: (cmt: CommentItem) => CommentItem;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<SupportedLanguage>(() => {
    setActiveLanguage('bn');
    return 'bn';
  });

  const [dynamicByLang, setDynamicByLang] = useState<Record<string, Record<string, string>>>({});

  const langRef = useRef<SupportedLanguage>(lang);
  langRef.current = lang;

  const pendingMapRef = useRef<Map<string, PendingJob>>(new Map());
  const inFlightRef = useRef<Set<string>>(new Set());
  const flushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isFlushingRef = useRef(false);
  const cooldownUntilRef = useRef(0);
  const lastFlushAtRef = useRef(0);

  useEffect(() => {
    setActiveLanguage(lang);
    if (lang !== 'bn') {
      setDynamicByLang((prev) => {
        if (prev[lang]) return prev;
        return { ...prev, [lang]: loadLangCache(lang) };
      });
    }
    try {
      document.documentElement.lang = lang;
    } catch {
      // ignore
    }
  }, [lang]);

  const scheduleFlush = useCallback((delayMs: number) => {
    if (flushTimerRef.current) clearTimeout(flushTimerRef.current);
    flushTimerRef.current = setTimeout(() => {
      flushTimerRef.current = null;
      void flushTranslationQueueRef.current();
    }, delayMs);
  }, []);

  const flushTranslationQueueRef = useRef<() => Promise<void>>(async () => {});

  const flushTranslationQueue = useCallback(async () => {
    if (isFlushingRef.current || pendingMapRef.current.size === 0) return;

    const now = Date.now();
    if (cooldownUntilRef.current > now) {
      scheduleFlush(Math.max(1000, cooldownUntilRef.current - now));
      return;
    }

    const sinceLast = now - lastFlushAtRef.current;
    if (lastFlushAtRef.current > 0 && sinceLast < 250) {
      scheduleFlush(250 - sinceLast);
      return;
    }

    const currentLang = langRef.current;
    if (currentLang === 'bn') {
      pendingMapRef.current.clear();
      return;
    }

    // Prioritize UI labels, menus, breaking news, and section titles ahead of article summaries
    const activeEntries = Array.from(pendingMapRef.current.entries())
      .filter(([, job]) => job.targetLang === currentLang)
      .sort((a, b) => Number(b[1].priority) - Number(a[1].priority));
    if (activeEntries.length === 0) {
      pendingMapRef.current.clear();
      return;
    }

    const batch: Array<{ mapKey: string; job: PendingJob }> = [];
    let totalChars = 0;
    const isLongLead = (activeEntries[0]?.[1]?.sourceText.length ?? 0) > 260;
    const maxItems = isLongLead ? 2 : 14;
    const maxChars = isLongLead ? 1600 : 1400;

    for (const [mapKey, job] of activeEntries) {
      if (batch.length > 0 && isLongLead !== (job.sourceText.length > 260)) {
        break;
      }
      if (batch.length >= maxItems || (batch.length > 0 && totalChars + job.sourceText.length > maxChars)) {
        break;
      }
      batch.push({ mapKey, job });
      totalChars += job.sourceText.length;
    }

    if (batch.length === 0) return;

    isFlushingRef.current = true;
    lastFlushAtRef.current = Date.now();

    batch.forEach(({ mapKey }) => {
      pendingMapRef.current.delete(mapKey);
      inFlightRef.current.add(mapKey);
    });

    let nextDelay = 350;

    const requeueItems = (items: Array<{ mapKey: string; job: PendingJob }>, maxRetries = 3) => {
      if (langRef.current !== currentLang) return;
      items.forEach(({ mapKey, job }) => {
        const nextRetries = (job.retries ?? 0) + 1;
        if (nextRetries <= maxRetries && !pendingMapRef.current.has(mapKey)) {
          pendingMapRef.current.set(mapKey, { ...job, retries: nextRetries });
        }
      });
    };

    try {
      const res = await fetch('/api/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: typeof AbortSignal !== 'undefined' && 'timeout' in AbortSignal ? AbortSignal.timeout(55000) : undefined,
        body: JSON.stringify({
          texts: batch.map((b) => b.job.sourceText),
          targetLang: currentLang,
        }),
      });

      if (res.status === 429 || res.status === 503) {
        let retrySec = res.status === 503 ? 10 : 45;
        try {
          const errBody = (await res.json()) as { retryAfterSec?: number };
          if (typeof errBody.retryAfterSec === 'number' && errBody.retryAfterSec > 0) {
            retrySec = errBody.retryAfterSec;
          }
        } catch {
          const hdr = Number(res.headers.get('Retry-After'));
          if (Number.isFinite(hdr) && hdr > 0) retrySec = hdr;
        }
        cooldownUntilRef.current = Date.now() + retrySec * 1000;
        nextDelay = retrySec * 1000;

        requeueItems(batch, 12);
        return;
      }

      if (!res.ok) {
        requeueItems(batch, 3);
        nextDelay = 1800;
        return;
      }

      const data = (await res.json()) as { translations?: string[] };
      const list = Array.isArray(data.translations) ? data.translations : [];
      const failedItems: Array<{ mapKey: string; job: PendingJob }> = [];

      if (list.length > 0) {
        setDynamicByLang((prev) => {
          const prevForLang = prev[currentLang] || loadLangCache(currentLang);
          const nextForLang = { ...prevForLang };
          batch.forEach(({ mapKey, job }, i) => {
            const val = list[i];
            if (isValidClientTranslation(job.sourceText, val, currentLang)) {
              const cleanVal = val.trim();
              nextForLang[job.sourceText] = cleanVal;
              job.cacheKeys.forEach((ck) => {
                if (ck) nextForLang[ck] = cleanVal;
              });
            } else {
              failedItems.push({ mapKey, job });
            }
          });
          saveLangCache(currentLang, nextForLang);
          return { ...prev, [currentLang]: nextForLang };
        });
      } else {
        failedItems.push(...batch);
      }

      if (failedItems.length > 0) {
        requeueItems(failedItems, 3);
        nextDelay = 1200;
      }
    } catch {
      requeueItems(batch, 6);
      nextDelay = 3000;
    } finally {
      batch.forEach(({ mapKey }) => inFlightRef.current.delete(mapKey));
      isFlushingRef.current = false;

      if (pendingMapRef.current.size > 0 && langRef.current !== 'bn') {
        scheduleFlush(nextDelay);
      }
    }
  }, [scheduleFlush]);

  flushTranslationQueueRef.current = flushTranslationQueue;

  const scheduleDynamicTranslation = useCallback(
    (targetLang: SupportedLanguage, cacheKey: string, sourceText: string, priority = false) => {
      if (targetLang === 'bn' || targetLang !== langRef.current) return;
      const cleanKey = cacheKey.trim();
      const cleanSrc = sourceText.trim();
      if (!cleanKey || !cleanSrc) return;
      if (NON_TRANSLATABLE_RE.test(cleanSrc) || cleanSrc === 'Sangbadi') return;

      const existing = dynamicByLang[targetLang]?.[cleanKey] || dynamicByLang[targetLang]?.[cleanSrc];
      if (existing) return;

      const mapKey = `${targetLang}::${cleanSrc}`;
      if (inFlightRef.current.has(mapKey)) return;
      const existingPending = pendingMapRef.current.get(mapKey);
      if (existingPending) {
        existingPending.cacheKeys.add(cleanKey);
        if (priority && !existingPending.priority) {
          existingPending.priority = true;
        }
        return;
      }

      const cacheKeys = new Set<string>([cleanKey, cleanSrc]);
      pendingMapRef.current.set(mapKey, {
        targetLang,
        cacheKeys,
        sourceText: cleanSrc,
        priority,
      });

      if (!isFlushingRef.current) {
        const now = Date.now();
        const cooldownWait = cooldownUntilRef.current > now ? cooldownUntilRef.current - now : 0;
        scheduleFlush(Math.max(120, cooldownWait));
      }
    },
    [dynamicByLang, scheduleFlush]
  );

  const lookupEnSync = useCallback(
    (raw: string): string => {
      const trimmed = raw.trim();
      if (!trimmed) return raw;
      if (EN_DICT[trimmed]) return EN_DICT[trimmed];
      const enDyn = dynamicByLang.en?.[trimmed];
      if (enDyn) return enDyn;
      const pattern = resolvePatternTranslation(trimmed, lookupEnSync);
      if (pattern) return pattern;
      return toEnDigits(raw);
    },
    [dynamicByLang.en]
  );

  const resolveSync = useCallback(
    (raw: string, allowSchedule: boolean, priority = false): string => {
      const trimmed = raw.trim();
      if (!trimmed) return raw;
      if (lang === 'bn') return raw;

      const enHint = EN_DICT[trimmed];
      const instant = lookupInstantUiLabel(lang, trimmed, enHint);
      if (instant) return instant;

      const cached = dynamicByLang[lang]?.[trimmed];
      if (cached) return cached;

      if (lang === 'en') {
        if (EN_DICT[trimmed]) return EN_DICT[trimmed];
        const patternResult = resolvePatternTranslation(trimmed, lookupEnSync);
        if (patternResult) return patternResult;
        if (allowSchedule && HAS_BENGALI_RE.test(trimmed)) {
          scheduleDynamicTranslation('en', trimmed, trimmed, priority);
        }
        return toEnDigits(raw);
      }

      // Non-English, non-Bengali target language: resolve localized ad-space / photo-credit patterns first
      if (trimmed.startsWith('বিজ্ঞাপন স্থান | ')) {
        const rest = trimmed.slice('বিজ্ঞাপন স্থান | '.length).trim();
        const prefixTr = lookupInstantUiLabel(lang, 'বিজ্ঞাপন স্থান', 'Ad Space');
        const restTr =
          lookupInstantUiLabel(lang, rest, EN_DICT[rest]) ||
          dynamicByLang[lang]?.[rest];
        if (prefixTr && restTr) return `${prefixTr} | ${restTr}`;
      }
      if (trimmed.startsWith('বিজ্ঞাপন | ')) {
        const rest = trimmed.slice('বিজ্ঞাপন | '.length).trim();
        const prefixTr = lookupInstantUiLabel(lang, 'বিজ্ঞাপন', 'Advertisement');
        const restTr =
          lookupInstantUiLabel(lang, rest, EN_DICT[rest]) ||
          dynamicByLang[lang]?.[rest];
        if (prefixTr && restTr) return `${prefixTr} | ${restTr}`;
      }

      if (enHint && dynamicByLang[lang]?.[enHint]) {
        return dynamicByLang[lang][enHint];
      }

      if (allowSchedule && (HAS_BENGALI_RE.test(trimmed) || HAS_LETTERS_RE.test(trimmed))) {
        scheduleDynamicTranslation(lang, trimmed, trimmed, priority);
      }
      return raw;
    },
    [lang, dynamicByLang, lookupEnSync, scheduleDynamicTranslation]
  );

  const lookupSync = useCallback(
    (raw: string): string => resolveSync(raw, true, false),
    [resolveSync]
  );

  const lookupPriority = useCallback(
    (raw: string): string => resolveSync(raw, true, true),
    [resolveSync]
  );

  const lookupPassive = useCallback(
    (raw: string): string => resolveSync(raw, false, false),
    [resolveSync]
  );

  const setLanguage = useCallback((next: SupportedLanguage) => {
    pendingMapRef.current.clear();
    setActiveLanguage(next);
    setLangState(next);
  }, []);

  const toggleLanguage = useCallback(() => {
    pendingMapRef.current.clear();
    setLangState((prev) => {
      const next: SupportedLanguage = prev === 'bn' ? 'en' : 'bn';
      setActiveLanguage(next);
      return next;
    });
  }, []);

  const ui = useCallback(
    (bn: string, en: string): string => {
      if (lang === 'bn') return bn;
      const instant = lookupInstantUiLabel(lang, bn, en);
      if (instant) return instant;
      if (lang === 'en') return en;

      const cached = dynamicByLang[lang]?.[bn] || dynamicByLang[lang]?.[en];
      if (cached) return cached;

      if (HAS_BENGALI_RE.test(bn) || HAS_LETTERS_RE.test(en)) {
        scheduleDynamicTranslation(lang, bn, en || bn, true);
      }
      return bn;
    },
    [lang, dynamicByLang, scheduleDynamicTranslation]
  );

  const t = useCallback(
    (text: string | undefined | null): string => {
      if (!text) return '';
      if (lang === 'bn') return text;
      return lookupPriority(text);
    },
    [lang, lookupPriority]
  );

  const translateAffiliate = useCallback(
    (aff: AffiliateProduct): AffiliateProduct => {
      if (lang === 'bn') return aff;
      return {
        ...aff,
        title: lookupSync(aff.title),
        badgeText: aff.badgeText ? lookupSync(aff.badgeText) : aff.badgeText,
        priceText: aff.priceText ? lookupSync(aff.priceText) : aff.priceText,
        ctaText: aff.ctaText ? lookupSync(aff.ctaText) : aff.ctaText,
        keywords: aff.keywords ? aff.keywords.map((k) => lookupPassive(k)) : aff.keywords,
      };
    },
    [lang, lookupSync, lookupPassive]
  );

  const translateArticle = useCallback(
    (article: Article, includeFullDetail = false, passiveOnly = false): Article => {
      if (lang === 'bn') return article;
      const headLookup = passiveOnly ? lookupPassive : includeFullDetail ? lookupPriority : lookupSync;
      const fieldLookup = passiveOnly ? lookupPassive : includeFullDetail ? lookupPriority : lookupPassive;
      return {
        ...article,
        title: headLookup(article.title),
        subTitle: article.subTitle ? fieldLookup(article.subTitle) : article.subTitle,
        subtitle: article.subtitle ? fieldLookup(article.subtitle) : article.subtitle,
        excerpt: headLookup(article.excerpt),
        content: fieldLookup(article.content),
        categoryName: headLookup(article.categoryName),
        authorName: headLookup(article.authorName),
        authorDesignation: article.authorDesignation
          ? fieldLookup(article.authorDesignation)
          : article.authorDesignation,
        imageCaption: article.imageCaption ? fieldLookup(article.imageCaption) : article.imageCaption,
        imagePhotographer: article.imagePhotographer
          ? fieldLookup(article.imagePhotographer)
          : article.imagePhotographer,
        tags: Array.isArray(article.tags) ? article.tags.map((tag) => fieldLookup(tag)) : [],
        keyTakeaways: Array.isArray(article.keyTakeaways)
          ? article.keyTakeaways.map((item) => fieldLookup(item))
          : article.keyTakeaways,
        originalAnalysis: article.originalAnalysis
          ? fieldLookup(article.originalAnalysis)
          : article.originalAnalysis,
        factCheckedBy: article.factCheckedBy
          ? lookupPassive(article.factCheckedBy)
          : article.factCheckedBy,
        correctionNote: article.correctionNote
          ? fieldLookup(article.correctionNote)
          : article.correctionNote,
        seoTitle: article.seoTitle ? lookupPassive(article.seoTitle) : article.seoTitle,
        seoDescription: article.seoDescription
          ? lookupPassive(article.seoDescription)
          : article.seoDescription,
        affiliateProduct: article.affiliateProduct
          ? translateAffiliate(article.affiliateProduct)
          : article.affiliateProduct,
      };
    },
    [lang, lookupPriority, lookupSync, lookupPassive, translateAffiliate]
  );

  const translateCategory = useCallback(
    (category: Category): Category => {
      if (lang === 'bn') return category;
      return {
        ...category,
        name: lookupPriority(category.name),
        description: category.description ? lookupSync(category.description) : category.description,
        subCategories: category.subCategories
          ? category.subCategories.map((sub) => ({
              ...sub,
              name: lookupPriority(sub.name),
            }))
          : undefined,
      };
    },
    [lang, lookupPriority, lookupSync]
  );

  const translateAdSlot = useCallback(
    (slot: AdSlot): AdSlot => {
      if (lang === 'bn') return slot;
      return {
        ...slot,
        name: lookupPassive(slot.name),
        adText: slot.adText ? lookupPriority(slot.adText) : slot.adText,
      };
    },
    [lang, lookupPriority, lookupPassive]
  );

  const translateSettings = useCallback(
    (settings: SiteSettings): SiteSettings => {
      if (lang === 'bn') return settings;
      return {
        ...settings,
        siteName: settings.siteNameEn || lookupPriority(settings.siteName),
        tagline: lookupPriority(settings.tagline),
        siteDescription: lookupPassive(settings.siteDescription),
        epaperPrice: lookupPassive(settings.epaperPrice),
        epaperEdition: lookupPriority(settings.epaperEdition),
        epaperVolume: lookupPassive(settings.epaperVolume),
        epaperIssue: lookupPassive(settings.epaperIssue),
        headerNoticeText: settings.headerNoticeText
          ? lookupPriority(settings.headerNoticeText)
          : settings.headerNoticeText,
        contactPhone: toEnDigits(settings.contactPhone),
        officeAddress: lookupPassive(settings.officeAddress),
        editorName: lookupPriority(settings.editorName),
        publisherName: lookupPriority(settings.publisherName),
      };
    },
    [lang, lookupPriority, lookupPassive]
  );

  const translateBreakingItem = useCallback(
    (item: BreakingNewsItem): BreakingNewsItem => {
      if (lang === 'bn') return item;
      return {
        ...item,
        title: lookupPriority(item.title),
      };
    },
    [lang, lookupPriority]
  );

  const translateSection = useCallback(
    (sec: HomepageSection): HomepageSection => {
      if (lang === 'bn') return sec;
      return {
        ...sec,
        title: lookupPriority(sec.title),
        adTitle: sec.adTitle ? lookupPriority(sec.adTitle) : sec.adTitle,
      };
    },
    [lang, lookupPriority]
  );

  const translateComment = useCallback(
    (cmt: CommentItem): CommentItem => {
      if (lang === 'bn') return cmt;
      return {
        ...cmt,
        name: lookupSync(cmt.name),
        content: lookupSync(cmt.content),
        articleTitle: cmt.articleTitle ? lookupSync(cmt.articleTitle) : cmt.articleTitle,
      };
    },
    [lang, lookupSync]
  );

  return (
    <LanguageContext.Provider
      value={{
        lang,
        isEnglish: lang === 'en',
        languages: SUPPORTED_LANGUAGES,
        setLanguage,
        toggleLanguage,
        ui,
        t,
        translateArticle,
        translateCategory,
        translateAdSlot,
        translateSettings,
        translateBreakingItem,
        translateSection,
        translateAffiliate,
        translateComment,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used inside LanguageProvider');
  return ctx;
}
