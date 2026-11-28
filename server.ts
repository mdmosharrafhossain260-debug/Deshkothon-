import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  checkRecentPostsForWebsite,
  checkRecentPostsForWebsitesBatch,
} from './serverRecentPosts.ts';
import { rewriteAndPrepareNewsPost } from './serverNewsPublisher.ts';
import {
  getSubscriptionStats,
  notifySubscribersOfArticle,
  subscribeEmail,
  unsubscribeSubscriber,
  verifyAdminFirebaseToken,
} from './serverNewsletter.ts';
import {
  buildImageSitemapXml,
  buildRssFeedXml,
  buildSitemapXml,
  readGoogleSubmissions,
  submitArticlesToGoogleServices,
  upsertRecentSeoArticles,
  type SeoArticleInput,
} from './serverSeo.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const GENERATED_MEDIA_DIR = path.resolve(__dirname, 'generated-media');
const ADMIN_EMAIL = 'mdmosharrafhossain260@gmail.com';
const FIREBASE_WEB_CONFIG = (() => {
  try {
    const raw = fs.readFileSync(path.resolve(__dirname, 'firebase-applet-config.json'), 'utf-8');
    return JSON.parse(raw) as { apiKey?: string };
  } catch {
    return {};
  }
})();

const TARGET_LANG_NAMES: Record<string, string> = {
  en: 'English',
  zh: 'Mandarin Chinese (Simplified)',
  es: 'Spanish',
  fr: 'French',
  ar: 'Arabic',
  de: 'German',
  ja: 'Japanese',
  pt: 'Portuguese',
  ru: 'Russian',
  hi: 'Hindi',
  bn: 'Bengali',
  id: 'Indonesian',
  ur: 'Urdu',
  pcm: 'Nigerian Pidgin',
};

const serverTranslationCache = new Map<string, string>();
const MAX_CACHE_ENTRIES = 6000;
const modelCooldownUntil: Record<string, number> = {};
let serverTranslateChain: Promise<void> = Promise.resolve();

function setServerCache(key: string, value: string) {
  if (serverTranslationCache.size >= MAX_CACHE_ENTRIES) {
    const firstKey = serverTranslationCache.keys().next().value;
    if (firstKey !== undefined) serverTranslationCache.delete(firstKey);
  }
  serverTranslationCache.set(key, value);
}

function enqueueServerTask<T>(task: () => Promise<T>): Promise<T> {
  const next = serverTranslateChain.then(task, task);
  serverTranslateChain = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

function extractRetrySeconds(err: unknown): number {
  const msg =
    typeof err === 'object' && err !== null && 'message' in err
      ? String((err as { message?: unknown }).message ?? '')
      : String(err ?? '');

  const retryInfoMatch = msg.match(/"retryDelay"\s*:\s*"(\d+)s"/i);
  if (retryInfoMatch) {
    return Math.max(5, Math.min(120, Number(retryInfoMatch[1]) + 2));
  }
  const pleaseRetryMatch = msg.match(/Please retry in\s+([\d.]+)s/i);
  if (pleaseRetryMatch) {
    return Math.max(5, Math.min(120, Math.ceil(Number(pleaseRetryMatch[1])) + 2));
  }
  return 60;
}

const NON_LATIN_LANGS = new Set(['zh', 'ar', 'ja', 'ru', 'hi', 'ur']);
const MULTI_WORD_ASCII_RE = /[a-zA-Z]{2,}\s+[a-zA-Z]{2,}/;

function isRateLimitError(err: unknown): boolean {
  if (typeof err === 'object' && err !== null && 'status' in err) {
    if (Number((err as { status?: unknown }).status) === 429) return true;
  }
  const msg =
    typeof err === 'object' && err !== null && 'message' in err
      ? String((err as { message?: unknown }).message ?? '')
      : String(err ?? '');
  return msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED') || msg.includes('Quota exceeded');
}

function isTransientError(err: unknown): boolean {
  if (typeof err === 'object' && err !== null) {
    if ('name' in err) {
      const name = String((err as { name?: unknown }).name ?? '');
      if (name === 'AbortError' || name === 'TimeoutError') return true;
    }
    if ('status' in err) {
      const code = Number((err as { status?: unknown }).status);
      if (code === 500 || code === 502 || code === 503 || code === 504) return true;
    }
  }
  const msg =
    typeof err === 'object' && err !== null && 'message' in err
      ? String((err as { message?: unknown }).message ?? '')
      : String(err ?? '');
  return (
    msg.includes('503') ||
    msg.includes('502') ||
    msg.includes('504') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('INTERNAL') ||
    msg.includes('high demand') ||
    msg.includes('DEADLINE_EXCEEDED') ||
    msg.includes('aborted') ||
    msg.includes('AbortError') ||
    msg.includes('TimeoutError') ||
    msg.includes('timeout') ||
    msg.includes('ETIMEDOUT') ||
    msg.includes('ECONNRESET') ||
    msg.includes('fetch failed') ||
    msg.includes('UND_ERR_')
  );
}

function isValidTranslatedOutput(sourceText: string, candidate: string | undefined, targetLang: string): boolean {
  if (!candidate || !candidate.trim()) return false;
  const clean = candidate.trim();
  if (HAS_BENGALI_SCRIPT_RE.test(clean)) return false;
  if (
    NON_LATIN_LANGS.has(targetLang) &&
    MULTI_WORD_ASCII_RE.test(sourceText) &&
    clean.toLowerCase() === sourceText.trim().toLowerCase()
  ) {
    return false;
  }
  return true;
}

const HAS_BENGALI_SCRIPT_RE = /[\u0980-\u09FF]/;

async function translateBatchWithModel(
  ai: GoogleGenAI,
  model: string,
  missingTexts: string[],
  targetLang: string,
  targetLangName: string
): Promise<Map<number, string>> {
  const payload = missingTexts.map((text, id) => ({ id, text }));
  const response = await ai.models.generateContent({
    model,
    contents: [
      {
        role: 'user',
        parts: [
          {
            text:
              `Translate EVERY item in the input array into natural, accurate, publication-grade journalistic ${targetLangName} (${targetLang}).\n` +
              `Strict rules:\n` +
              `- Keep every "id" integer unchanged and return EVERY id from 0 to ${missingTexts.length - 1}.\n` +
              `- Translate ALL text 100% into ${targetLangName}: headlines, full multi-paragraph news articles, section headings, category/subcategory names, buttons, and calendar/date strings (including Bangla/Hijri month & era names).\n` +
              `- Never leave Bengali script or untranslated English sentences, and never summarize or skip paragraphs (keep only brand name "DeshKothon", URLs, email addresses, or standard acronyms like ICT/GDP).\n` +
              `- Keep short navigation/category/button labels concise (1-3 words).\n` +
              `- Preserve numbers, dates, and paragraph breaks (\\n\\n).\n\n` +
              JSON.stringify(payload),
          },
        ],
      },
    ],
    config: {
      abortSignal: AbortSignal.timeout(45000),
      ...(model === 'gemini-4-hydrogen' ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } } : {}),
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          items: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.INTEGER },
                translated: { type: Type.STRING },
              },
              required: ['id', 'translated'],
            },
          },
        },
        required: ['items'],
      },
    },
  });

  const raw = response.text || '{}';
  const parsed = JSON.parse(raw) as { items?: Array<{ id?: number | string; translated?: string }> };
  const map = new Map<number, string>();
  if (Array.isArray(parsed.items)) {
    for (const item of parsed.items) {
      const numId = typeof item?.id === 'number' ? item.id : Number(item?.id);
      if (Number.isInteger(numId) && typeof item?.translated === 'string' && item.translated.trim()) {
        map.set(numId, item.translated.trim());
      }
    }
  }
  return map;
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT || 3000);
  fs.mkdirSync(GENERATED_MEDIA_DIR, { recursive: true });

  app.use(express.json({ limit: '2mb' }));

  app.get('/generated-media/:filename', (req, res) => {
    const raw = String(req.params.filename || '');
    if (!/^[a-z0-9_-]+\.(svg|png|jpg|webp)$/i.test(raw)) {
      return res.status(400).send('Invalid filename');
    }
    const resolved = path.resolve(GENERATED_MEDIA_DIR, raw);
    if (!resolved.startsWith(GENERATED_MEDIA_DIR + path.sep)) {
      return res.status(403).send('Forbidden');
    }
    if (!fs.existsSync(resolved)) {
      return res.status(404).send('Not found');
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    if (raw.toLowerCase().endsWith('.svg')) {
      res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; sandbox");
      res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
    }
    return res.sendFile(resolved);
  });

  app.post('/api/translate', async (req, res) => {
    try {
      const texts: string[] = Array.isArray(req.body?.texts)
        ? req.body.texts
            .slice(0, 120)
            .map((t: unknown) => (typeof t === 'string' ? t.trim() : ''))
        : [];

      if (texts.length === 0) {
        return res.json({ translations: [] });
      }

      const rawTarget = typeof req.body?.targetLang === 'string' ? req.body.targetLang.trim() : 'en';
      const targetLang = TARGET_LANG_NAMES[rawTarget] ? rawTarget : 'en';
      const targetLangName = TARGET_LANG_NAMES[targetLang];

      if (targetLang === 'bn') {
        return res.json({ translations: texts });
      }

      const results: (string | null)[] = texts.map((t) => {
        if (!t) return '';
        const hit = serverTranslationCache.get(`${targetLang}::${t}`);
        if (hit && !isValidTranslatedOutput(t, hit, targetLang)) {
          serverTranslationCache.delete(`${targetLang}::${t}`);
          return null;
        }
        return hit ?? null;
      });

      const missingIndices: number[] = [];
      const missingTexts: string[] = [];
      results.forEach((val, idx) => {
        if (val === null) {
          missingIndices.push(idx);
          missingTexts.push(texts[idx]);
        }
      });

      if (missingTexts.length === 0) {
        return res.json({ translations: results.map((v) => v ?? '') });
      }

      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return res.status(503).json({
          error: 'Translation service is not configured yet.',
          translations: [],
        });
      }

      const outcome = await enqueueServerTask(async () => {
        // Re-check cache in case an earlier queued task already filled these keys
        const remainingIndices: number[] = [];
        const remainingTexts: string[] = [];
        missingIndices.forEach((origIdx, idx) => {
          const hit = serverTranslationCache.get(`${targetLang}::${texts[origIdx]}`);
          if (hit !== undefined && isValidTranslatedOutput(texts[origIdx], hit, targetLang)) {
            results[origIdx] = hit;
          } else {
            remainingIndices.push(origIdx);
            remainingTexts.push(missingTexts[idx]);
          }
        });

        if (remainingTexts.length === 0) {
          return { ok: true as const, translations: results.map((v) => v ?? '') };
        }

        const now = Date.now();
        const candidateModels = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'].filter(
          (m) => (modelCooldownUntil[m] ?? 0) <= now
        );

        if (candidateModels.length === 0) {
          const earliestReady = Math.min(
            modelCooldownUntil['gemini-4-hydrogen'] ?? now + 15000,
            modelCooldownUntil['gemini-3.1-flash-lite'] ?? now + 15000
          );
          const retryAfterSec = Math.max(4, Math.ceil((earliestReady - now) / 1000));
          return { ok: false as const, status: 503, retryAfterSec };
        }

        const ai = new GoogleGenAI({
          apiKey,
          httpOptions: {
            headers: {
              'User-Agent': 'aistudio-build',
            },
          },
        });

        let lastErr: unknown = null;
        let maxRetrySec = 60;
        let sawRateLimit = false;
        let sawTransient = false;

        for (const model of candidateModels) {
          try {
            const translatedMap = await translateBatchWithModel(
              ai,
              model,
              remainingTexts,
              targetLang,
              targetLangName
            );

            let validCount = 0;
            remainingIndices.forEach((origIdx, i) => {
              const candidate = translatedMap.get(i);
              if (candidate && isValidTranslatedOutput(texts[origIdx], candidate, targetLang)) {
                const clean = candidate.trim();
                results[origIdx] = clean;
                setServerCache(`${targetLang}::${texts[origIdx]}`, clean);
                validCount += 1;
              } else {
                results[origIdx] = '';
              }
            });

            if (validCount === 0) {
              sawTransient = true;
              modelCooldownUntil[model] = Date.now() + 8000;
              maxRetrySec = Math.min(maxRetrySec, 8);
              continue;
            }

            return { ok: true as const, translations: results.map((v) => v ?? '') };
          } catch (err) {
            lastErr = err;
            const errMsg = err instanceof Error ? err.message : String(err);
            if (isRateLimitError(err)) {
              sawRateLimit = true;
              const waitSec = extractRetrySeconds(err);
              modelCooldownUntil[model] = Date.now() + waitSec * 1000;
              maxRetrySec = Math.min(maxRetrySec, waitSec);
            } else if (isTransientError(err)) {
              sawTransient = true;
              modelCooldownUntil[model] = Date.now() + 8000;
              maxRetrySec = Math.min(maxRetrySec, 8);
            } else {
              console.warn(`Translation model ${model} failed, trying fallback:`, errMsg.slice(0, 180));
            }
            continue;
          }
        }

        if (sawRateLimit || sawTransient || isRateLimitError(lastErr) || isTransientError(lastErr)) {
          const status = sawRateLimit && !sawTransient ? 429 : 503;
          const wait = status === 429 ? Math.max(5, maxRetrySec) : Math.max(5, Math.min(15, maxRetrySec));
          return { ok: false as const, status, retryAfterSec: wait };
        }
        throw lastErr ?? new Error('Translation failed');
      });

      if (!outcome.ok) {
        res.setHeader('Retry-After', String(outcome.retryAfterSec));
        return res.status(outcome.status).json({
          error: `Translation service busy. Retrying in ${outcome.retryAfterSec}s.`,
          retryAfterSec: outcome.retryAfterSec,
          translations: [],
        });
      }

      return res.json({ translations: outcome.translations });
    } catch (err) {
      if (isRateLimitError(err) || isTransientError(err)) {
        const retryAfterSec = isRateLimitError(err) ? extractRetrySeconds(err) : 10;
        const status = isRateLimitError(err) ? 429 : 503;
        res.setHeader('Retry-After', String(retryAfterSec));
        return res.status(status).json({
          error: `Translation service busy. Retrying in ${retryAfterSec}s.`,
          retryAfterSec,
          translations: [],
        });
      }
      const msg = err instanceof Error ? err.message : String(err);
      console.error('Translation API error:', msg);
      return res.status(500).json({ error: 'Translation failed', translations: [] });
    }
  });

  const recentPostRateMap = new Map<string, number>();

  app.post('/api/check-recent-posts', async (req, res) => {
    try {
      const urlInput = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
      if (!urlInput || urlInput.length > 500) {
        return res.status(400).json({
          error: 'অনুগ্রহ করে ৫০০ অক্ষরের মধ্যে একটি বৈধ ওয়েবসাইট লিংক দিন।',
        });
      }

      const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
      const now = Date.now();
      const lastReq = recentPostRateMap.get(clientIp) || 0;
      if (now - lastReq < 1500) {
        return res.status(429).json({
          error: 'অনুগ্রহ করে ২ সেকেন্ড পর আবার সার্চ করুন।',
        });
      }
      recentPostRateMap.set(clientIp, now);
      if (recentPostRateMap.size > 500) {
        recentPostRateMap.clear();
      }

      const result = await checkRecentPostsForWebsite(urlInput);
      return res.json(result);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'ওয়েবসাইটটি থেকে পোস্ট যাচাই করা সম্ভব হয়নি।';
      return res.status(400).json({ error: msg });
    }
  });

  app.post('/api/check-recent-posts-batch', async (req, res) => {
    try {
      const rawUrls = Array.isArray(req.body?.urls) ? req.body.urls : [];
      const urls = rawUrls
        .slice(0, 25)
        .map((u: unknown) => (typeof u === 'string' ? u.trim() : ''))
        .filter((u: string) => u.length > 0 && u.length <= 500);

      if (urls.length === 0) {
        return res.status(400).json({ error: 'কমপক্ষে একটি বৈধ ওয়েবসাইট লিংক প্রয়োজন।' });
      }

      const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
      const now = Date.now();
      const lastReq = recentPostRateMap.get(`batch:${clientIp}`) || 0;
      if (now - lastReq < 3000) {
        return res.status(429).json({
          error: 'অনুগ্রহ করে ৩ সেকেন্ড পর আবার সবগুলো ওয়েবসাইট সার্চ করুন।',
        });
      }
      recentPostRateMap.set(`batch:${clientIp}`, now);
      if (recentPostRateMap.size > 500) {
        recentPostRateMap.clear();
      }

      const batchResult = await checkRecentPostsForWebsitesBatch(urls);
      return res.json(batchResult);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'সবগুলো ওয়েবসাইট একত্রে সার্চ করা সম্ভব হয়নি।';
      return res.status(400).json({ error: msg });
    }
  });

  app.post('/api/rewrite-and-publish-prep', async (req, res) => {
    try {
      const sourceUrl = typeof req.body?.sourceUrl === 'string' ? req.body.sourceUrl.trim() : '';
      const originalTitle =
        typeof req.body?.originalTitle === 'string' ? req.body.originalTitle.trim() : '';
      const originalExcerpt =
        typeof req.body?.originalExcerpt === 'string' ? req.body.originalExcerpt.trim() : '';
      const website = typeof req.body?.website === 'string' ? req.body.website.trim() : '';
      const rawCategories = Array.isArray(req.body?.categories) ? req.body.categories : [];

      if (!sourceUrl || sourceUrl.length > 700 || !/^https?:\/\//i.test(sourceUrl)) {
        return res.status(400).json({ error: 'সঠিক সংবাদ লিংক পাওয়া যায়নি।' });
      }
      if (!originalTitle || originalTitle.length > 350) {
        return res.status(400).json({ error: 'মূল সংবাদের শিরোনাম প্রয়োজন।' });
      }

      const categories = rawCategories
        .slice(0, 25)
        .map((c: unknown) => {
          const obj = (c && typeof c === 'object' ? c : {}) as { id?: unknown; name?: unknown };
          return {
            id: typeof obj.id === 'string' ? obj.id.trim().slice(0, 64) : '',
            name: typeof obj.name === 'string' ? obj.name.trim().slice(0, 80) : '',
          };
        })
        .filter((c: { id: string; name: string }) => c.id && c.name);

      const prepared = await rewriteAndPrepareNewsPost({
        sourceUrl,
        originalTitle,
        originalExcerpt: originalExcerpt.slice(0, 800),
        website: website.slice(0, 120),
        categories,
        generatedMediaDir: GENERATED_MEDIA_DIR,
      });

      return res.json(prepared);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'সংবাদটি রি-রাইট ও ছবি তৈরি করা সম্ভব হয়নি।';
      return res.status(400).json({ error: msg });
    }
  });

  app.get('/api/subscribe/status', (_req, res) => {
    try {
      return res.json(getSubscriptionStats(GENERATED_MEDIA_DIR));
    } catch {
      return res.json({ subscriberCount: 0, smtpConfigured: false });
    }
  });

  app.post('/api/subscribe', (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const lastReq = recentPostRateMap.get(`sub:${clientIp}`) || 0;
    if (now - lastReq < 1200) {
      return res.status(429).json({ error: 'অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।' });
    }
    recentPostRateMap.set(`sub:${clientIp}`, now);

    const outcome = subscribeEmail(GENERATED_MEDIA_DIR, req.body?.email);
    if (!outcome.ok) {
      return res.status(400).json({ error: outcome.error });
    }
    return res.json({
      ok: true,
      alreadySubscribed: outcome.alreadySubscribed,
      totalSubscribers: outcome.totalSubscribers,
    });
  });

  app.post('/api/unsubscribe', (req, res) => {
    const removed = unsubscribeSubscriber(GENERATED_MEDIA_DIR, {
      email: req.body?.email,
      token: req.body?.token,
    });
    return res.json({ ok: true, removed });
  });

  app.post('/api/notify-subscribers', async (req, res) => {
    try {
      const authCheck = await verifyAdminFirebaseToken(
        req.headers.authorization,
        FIREBASE_WEB_CONFIG.apiKey || '',
        ADMIN_EMAIL
      );
      if (!authCheck.ok) {
        return res.status(authCheck.status).json({ error: authCheck.error });
      }

      const rawArt = (req.body?.article && typeof req.body.article === 'object'
        ? req.body.article
        : req.body) as Record<string, unknown>;
      const id = typeof rawArt?.id === 'string' ? rawArt.id.trim().slice(0, 128) : '';
      const title = typeof rawArt?.title === 'string' ? rawArt.title.trim().slice(0, 300) : '';
      const slug = typeof rawArt?.slug === 'string' ? rawArt.slug.trim().slice(0, 220) : id;
      const excerpt = typeof rawArt?.excerpt === 'string' ? rawArt.excerpt.trim().slice(0, 1000) : '';
      const categoryName =
        typeof rawArt?.categoryName === 'string' ? rawArt.categoryName.trim().slice(0, 120) : 'সংবাদ';
      const featuredImage =
        typeof rawArt?.featuredImage === 'string' ? rawArt.featuredImage.trim().slice(0, 500) : '';
      const imageCaption =
        typeof rawArt?.imageCaption === 'string' ? rawArt.imageCaption.trim().slice(0, 400) : '';
      const imageAlt =
        typeof rawArt?.imageAlt === 'string' ? rawArt.imageAlt.trim().slice(0, 250) : '';
      const seoTitle =
        typeof rawArt?.seoTitle === 'string' ? rawArt.seoTitle.trim().slice(0, 120) : '';
      const seoDescription =
        typeof rawArt?.seoDescription === 'string'
          ? rawArt.seoDescription.trim().slice(0, 300)
          : '';
      const tags = Array.isArray(rawArt?.tags)
        ? rawArt.tags.map((t) => String(t).trim().slice(0, 60)).filter(Boolean).slice(0, 10)
        : [];
      const publishedAt =
        typeof rawArt?.publishedAt === 'string' && rawArt.publishedAt.trim()
          ? rawArt.publishedAt.trim().slice(0, 64)
          : new Date().toISOString();

      if (!id || !title) {
        return res.status(400).json({ error: 'সংবাদের আইডি এবং শিরোনাম প্রয়োজন।' });
      }

      const reqOrigin =
        typeof req.headers.origin === 'string' && /^https?:\/\//i.test(req.headers.origin)
          ? req.headers.origin
          : '';
      const appBaseUrl = process.env.APP_URL || reqOrigin || 'https://deshkothon.vercel.app';

      const seoInput: SeoArticleInput = {
        id,
        title,
        slug: slug || id,
        categoryName,
        publishedAt,
        excerpt,
        featuredImage,
        imageCaption,
        imageAlt,
        seoTitle,
        seoDescription,
        tags,
      };

      const [result, seoRes] = await Promise.all([
        notifySubscribersOfArticle(
          GENERATED_MEDIA_DIR,
          { id, title, slug, excerpt, categoryName, featuredImage },
          appBaseUrl
        ),
        submitArticlesToGoogleServices(GENERATED_MEDIA_DIR, [seoInput], appBaseUrl).catch(() => null),
      ]);

      return res.json({
        ...result,
        seoAutoSubmitted: Boolean(seoRes),
        googleSubmission: seoRes?.submitted?.[0] || null,
        allSubmissions: readGoogleSubmissions(GENERATED_MEDIA_DIR),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'নোটিফিকেশন পাঠানো সম্ভব হয়নি।';
      return res.status(500).json({ error: msg });
    }
  });

  const resolveRequestBaseUrl = (req: express.Request): string => {
    const reqOrigin =
      typeof req.headers.origin === 'string' && /^https?:\/\//i.test(req.headers.origin)
        ? req.headers.origin
        : '';
    return process.env.APP_URL || reqOrigin || 'https://deshkothon.vercel.app';
  };

  app.get('/robots.txt', (req, res) => {
    const base = resolveRequestBaseUrl(req).replace(/\/+$/, '');
    res.type('text/plain; charset=utf-8');
    return res.send(
      `User-agent: *\nAllow: /\n\nSitemap: ${base}/sitemap.xml\nSitemap: ${base}/news-sitemap.xml\nSitemap: ${base}/image-sitemap.xml\n`
    );
  });

  app.get('/sitemap.xml', (req, res) => {
    res.type('application/xml; charset=utf-8');
    return res.send(buildSitemapXml(GENERATED_MEDIA_DIR, resolveRequestBaseUrl(req), false));
  });

  app.get('/news-sitemap.xml', (req, res) => {
    res.type('application/xml; charset=utf-8');
    return res.send(buildSitemapXml(GENERATED_MEDIA_DIR, resolveRequestBaseUrl(req), true));
  });

  app.get('/image-sitemap.xml', (req, res) => {
    res.type('application/xml; charset=utf-8');
    return res.send(buildImageSitemapXml(GENERATED_MEDIA_DIR, resolveRequestBaseUrl(req)));
  });

  app.get('/feed.xml', (req, res) => {
    res.type('application/rss+xml; charset=utf-8');
    return res.send(buildRssFeedXml(GENERATED_MEDIA_DIR, resolveRequestBaseUrl(req)));
  });

  app.get('/api/seo/submissions', async (req, res) => {
    try {
      const authCheck = await verifyAdminFirebaseToken(
        req.headers.authorization,
        FIREBASE_WEB_CONFIG.apiKey || '',
        ADMIN_EMAIL
      );
      if (!authCheck.ok) {
        return res.status(authCheck.status).json({ error: authCheck.error });
      }
      return res.json({
        submissions: readGoogleSubmissions(GENERATED_MEDIA_DIR),
        indexingApiConfigured: Boolean(process.env.GOOGLE_INDEXING_ACCESS_TOKEN?.trim()),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'এসইও সাবমিশন তথ্য পাওয়া যায়নি।';
      return res.status(500).json({ error: msg });
    }
  });

  app.post('/api/seo/sync', async (req, res) => {
    try {
      const authCheck = await verifyAdminFirebaseToken(
        req.headers.authorization,
        FIREBASE_WEB_CONFIG.apiKey || '',
        ADMIN_EMAIL
      );
      if (!authCheck.ok) {
        return res.status(authCheck.status).json({ error: authCheck.error });
      }
      const rawList = Array.isArray(req.body?.articles) ? req.body.articles : [];
      const items: SeoArticleInput[] = [];
      for (const item of rawList.slice(0, 120)) {
        if (!item || typeof item !== 'object') continue;
        const obj = item as Record<string, unknown>;
        const id = typeof obj.id === 'string' ? obj.id.trim().slice(0, 128) : '';
        const title = typeof obj.title === 'string' ? obj.title.trim().slice(0, 300) : '';
        if (!id || !title) continue;
        items.push({
          id,
          title,
          slug: typeof obj.slug === 'string' && obj.slug.trim() ? obj.slug.trim().slice(0, 220) : id,
          categoryName:
            typeof obj.categoryName === 'string' ? obj.categoryName.trim().slice(0, 120) : 'সংবাদ',
          publishedAt:
            typeof obj.publishedAt === 'string' ? obj.publishedAt.trim().slice(0, 64) : undefined,
          excerpt: typeof obj.excerpt === 'string' ? obj.excerpt.trim().slice(0, 1000) : '',
          featuredImage:
            typeof obj.featuredImage === 'string' ? obj.featuredImage.trim().slice(0, 500) : '',
          imageCaption:
            typeof obj.imageCaption === 'string' ? obj.imageCaption.trim().slice(0, 400) : '',
          imageAlt: typeof obj.imageAlt === 'string' ? obj.imageAlt.trim().slice(0, 250) : '',
          tags: Array.isArray(obj.tags)
            ? obj.tags.map((t) => String(t).trim().slice(0, 60)).filter(Boolean).slice(0, 10)
            : [],
        });
      }
      upsertRecentSeoArticles(GENERATED_MEDIA_DIR, items);
      return res.json({ ok: true, syncedCount: items.length });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'এসইও সিঙ্ক করা সম্ভব হয়নি।';
      return res.status(500).json({ error: msg });
    }
  });

  app.post('/api/seo/submit-news', async (req, res) => {
    try {
      const authCheck = await verifyAdminFirebaseToken(
        req.headers.authorization,
        FIREBASE_WEB_CONFIG.apiKey || '',
        ADMIN_EMAIL
      );
      if (!authCheck.ok) {
        return res.status(authCheck.status).json({ error: authCheck.error });
      }

      const rawList = Array.isArray(req.body?.articles)
        ? req.body.articles
        : req.body?.article
          ? [req.body.article]
          : [];

      if (rawList.length === 0) {
        return res.status(400).json({ error: 'সাবমিট করার জন্য কমপক্ষে একটি সংবাদ নির্বাচন করুন।' });
      }

      const validated: SeoArticleInput[] = [];
      for (const item of rawList.slice(0, 30)) {
        if (!item || typeof item !== 'object') continue;
        const obj = item as Record<string, unknown>;
        const id = typeof obj.id === 'string' ? obj.id.trim().slice(0, 128) : '';
        const title = typeof obj.title === 'string' ? obj.title.trim().slice(0, 300) : '';
        const slug = typeof obj.slug === 'string' ? obj.slug.trim().slice(0, 220) : id;
        const categoryName =
          typeof obj.categoryName === 'string' ? obj.categoryName.trim().slice(0, 120) : 'সংবাদ';
        const excerpt = typeof obj.excerpt === 'string' ? obj.excerpt.trim().slice(0, 1000) : '';
        const publishedAt =
          typeof obj.publishedAt === 'string' && obj.publishedAt.trim()
            ? obj.publishedAt.trim().slice(0, 64)
            : new Date().toISOString();
        const featuredImage =
          typeof obj.featuredImage === 'string' ? obj.featuredImage.trim().slice(0, 500) : '';
        const imageCaption =
          typeof obj.imageCaption === 'string' ? obj.imageCaption.trim().slice(0, 400) : '';
        const imageAlt =
          typeof obj.imageAlt === 'string' ? obj.imageAlt.trim().slice(0, 250) : '';
        const tags = Array.isArray(obj.tags)
          ? obj.tags.map((t) => String(t).trim().slice(0, 60)).filter(Boolean).slice(0, 10)
          : [];

        if (!id || !title) continue;

        validated.push({
          id,
          title,
          slug: slug || id,
          categoryName,
          publishedAt,
          excerpt,
          featuredImage,
          imageCaption,
          imageAlt,
          tags,
        });
      }

      if (validated.length === 0) {
        return res.status(400).json({
          error: 'সাবমিট করার জন্য বৈধ সংবাদ তথ্য পাওয়া যায়নি।',
        });
      }

      const result = await submitArticlesToGoogleServices(
        GENERATED_MEDIA_DIR,
        validated,
        resolveRequestBaseUrl(req)
      );

      return res.json({
        ok: true,
        ...result,
        allSubmissions: readGoogleSubmissions(GENERATED_MEDIA_DIR),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google-এ সাবমিট করা সম্ভব হয়নি।';
      return res.status(500).json({ error: msg });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Not Found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
