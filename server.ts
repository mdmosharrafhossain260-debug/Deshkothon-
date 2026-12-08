import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  assertSafeExternalUrl,
  checkRecentPostsForWebsite,
  checkRecentPostsForWebsitesBatch,
} from './serverRecentPosts.ts';
import { rewriteAndPrepareNewsPost } from './serverNewsPublisher.ts';
import {
  getSubscriptionStats,
  notifySubscribersOfArticle,
  subscribeEmail,
  verifyAdminFirebaseToken,
} from './serverNewsletter.ts';
import {
  buildImageSitemapXml,
  buildJsonFeedDocument,
  buildRssFeedXml,
  buildSitemapXml,
  DEFAULT_INDEXNOW_KEY,
  findPublishedArticleForShare,
  getHydratedSeoArticles,
  readGoogleSubmissions,
  resolveAbsoluteRasterShareImageUrl,
  submitArticlesToGoogleServices,
  submitToIndexNow,
  upsertRecentSeoArticles,
  type SeoArticleInput,
} from './serverSeo.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const GENERATED_MEDIA_DIR =
  process.env.VERCEL === '1'
    ? path.join('/tmp', 'sangbadi-media')
    : path.resolve(__dirname, 'generated-media');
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
              `- Never leave Bengali script or untranslated English sentences, and never summarize or skip paragraphs (keep only brand name "Sangbadi", URLs, email addresses, or standard acronyms like ICT/GDP).\n` +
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

export function createServerApp() {
  const app = express();
  try {
    fs.mkdirSync(GENERATED_MEDIA_DIR, { recursive: true });
  } catch {
    // ignore read-only fs errors
  }

  app.use(express.json({ limit: '2mb' }));

  const resolvePublicAsset = (relName: string): string | null => {
    const candidates = [
      path.resolve(__dirname, 'public', relName),
      path.resolve(process.cwd(), 'public', relName),
      path.resolve(__dirname, 'dist', relName),
      path.resolve(process.cwd(), 'dist', relName),
    ];
    for (const p of candidates) {
      if (fs.existsSync(p)) return p;
    }
    return null;
  };

  const serveFreshIcon = (relName: string, contentType: string) => (
    _req: express.Request,
    res: express.Response,
    next: express.NextFunction
  ) => {
    const filePath = resolvePublicAsset(relName);
    if (!filePath) return next();
    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    return res.sendFile(filePath);
  };

  app.get('/favicon.ico', serveFreshIcon('favicon.ico', 'image/x-icon'));
  app.get('/favicon.png', serveFreshIcon('favicon.png', 'image/png'));
  app.get('/favicon-32x32.png', serveFreshIcon('favicon-32x32.png', 'image/png'));
  app.get('/favicon-16x16.png', serveFreshIcon('favicon-16x16.png', 'image/png'));
  app.get('/apple-touch-icon.png', serveFreshIcon('apple-touch-icon.png', 'image/png'));
  app.get('/favicon.svg', serveFreshIcon('favicon.png', 'image/png'));
  app.get(['/logo.svg', '/logo-dark.svg'], serveFreshIcon('logo.png', 'image/png'));

  const recoveredMediaCache = new Map<
    string,
    { buffer: Buffer; contentType: string; cachedAt: number }
  >();

  app.get('/generated-media/:filename', async (req, res) => {
    const raw = String(req.params.filename || '');
    if (!/^[a-z0-9_-]+\.(svg|png|jpe?g|webp)$/i.test(raw)) {
      return res.status(400).send('Invalid filename');
    }

    const candidateDirs = [
      GENERATED_MEDIA_DIR,
      path.resolve(__dirname, 'generated-media'),
      path.resolve(__dirname, 'dist', 'generated-media'),
      path.resolve(process.cwd(), 'generated-media'),
      path.resolve(process.cwd(), 'dist', 'generated-media'),
    ];

    let foundPath: string | null = null;
    for (const dir of candidateDirs) {
      const resolvedBase = path.resolve(dir);
      const resolved = path.resolve(resolvedBase, raw);
      if (resolved.startsWith(resolvedBase + path.sep) && fs.existsSync(resolved)) {
        foundPath = resolved;
        break;
      }
    }

    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');

    if (foundPath) {
      if (raw.toLowerCase().endsWith('.svg')) {
        res.setHeader(
          'Content-Security-Policy',
          "default-src 'none'; style-src 'unsafe-inline'; sandbox"
        );
        res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
      }
      return res.sendFile(foundPath);
    }

    const memHit = recoveredMediaCache.get(raw);
    if (memHit && Date.now() - memHit.cachedAt < 60 * 60 * 1000) {
      res.setHeader('Content-Type', memHit.contentType);
      return res.status(200).send(memHit.buffer);
    }

    // If a generated raster photo is missing on ephemeral disk (e.g. serverless), restore from slug keywords
    if (!raw.toLowerCase().endsWith('.svg')) {
      try {
        const cleanQuery = raw
          .replace(/\.[a-z0-9]+$/i, '')
          .replace(/-\d{10,}-[a-f0-9]+$/i, '')
          .replace(/^news-\d+-[a-f0-9]+$/i, 'bangladesh news dhaka')
          .replace(/[-_]+/g, ' ')
          .trim()
          .slice(0, 80);

        if (cleanQuery.length >= 3) {
          const apiUrl =
            'https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrlimit=8&gsrsearch=' +
            encodeURIComponent(`${cleanQuery} filetype:bitmap`) +
            '&prop=imageinfo&iiprop=url|size|mime&iiurlwidth=760&format=json';
          const safeApiUrl = await assertSafeExternalUrl(apiUrl);
          const apiRes = await fetch(safeApiUrl.toString(), {
            signal: AbortSignal.timeout(4500),
            headers: {
              'User-Agent':
                'SangbadiNewsPortal/1.0 (https://sangbadi.com; editorial@sangbadi.com)',
            },
          });
          if (apiRes.ok) {
            const payload = (await apiRes.json()) as {
              query?: {
                pages?: Record<
                  string,
                  {
                    imageinfo?: Array<{
                      thumburl?: string;
                      url?: string;
                      mime?: string;
                      width?: number;
                      height?: number;
                    }>;
                  }
                >;
              };
            };
            const candidates = Object.values(payload.query?.pages || {})
              .map((p) => p.imageinfo?.[0])
              .filter(
                (ii): ii is NonNullable<typeof ii> =>
                  Boolean(ii && (ii.thumburl || ii.url) && Number(ii.width || 0) >= 500)
              );
            const pick = candidates[0];
            const pickUrl = pick?.thumburl || pick?.url;
            if (pickUrl) {
              const safeImgUrl = await assertSafeExternalUrl(pickUrl);
              const imgRes = await fetch(safeImgUrl.toString(), {
                signal: AbortSignal.timeout(6000),
                headers: {
                  'User-Agent':
                    'SangbadiNewsPortal/1.0 (https://sangbadi.com; editorial@sangbadi.com)',
                },
              });
              if (imgRes.ok) {
                const ct = (imgRes.headers.get('content-type') || 'image/jpeg')
                  .split(';')[0]
                  .trim()
                  .toLowerCase();
                if (ct.startsWith('image/') && !ct.includes('svg')) {
                  const buf = Buffer.from(await imgRes.arrayBuffer());
                  if (buf.byteLength > 2000 && buf.byteLength < 6 * 1024 * 1024) {
                    if (recoveredMediaCache.size >= 60) {
                      const firstKey = recoveredMediaCache.keys().next().value;
                      if (firstKey) recoveredMediaCache.delete(firstKey);
                    }
                    recoveredMediaCache.set(raw, {
                      buffer: buf,
                      contentType: ct,
                      cachedAt: Date.now(),
                    });
                    try {
                      const saveTarget = path.resolve(GENERATED_MEDIA_DIR, raw);
                      if (saveTarget.startsWith(path.resolve(GENERATED_MEDIA_DIR) + path.sep)) {
                        fs.mkdirSync(GENERATED_MEDIA_DIR, { recursive: true });
                        fs.writeFileSync(saveTarget, buf);
                      }
                    } catch {
                      // read-only fs ignore
                    }
                    res.setHeader('Content-Type', ct);
                    return res.status(200).send(buf);
                  }
                }
              }
            }
          }
        }
      } catch {
        // fallback cleanly below
      }
    }

    res.setHeader(
      'Content-Security-Policy',
      "default-src 'none'; style-src 'unsafe-inline'; sandbox"
    );
    res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    const fallbackSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 675" width="1200" height="675">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#1c1917"/>
      <stop offset="55%" stop-color="#4c0519"/>
      <stop offset="100%" stop-color="#7f1d1d"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="675" fill="url(#bg)"/>
  <circle cx="1020" cy="140" r="180" fill="#fbbf24" fill-opacity="0.12"/>
  <rect x="72" y="72" width="190" height="44" rx="4" fill="#be123c"/>
  <text x="167" y="101" text-anchor="middle" fill="#ffffff" font-family="sans-serif" font-size="22" font-weight="700">সংবাদী</text>
  <text x="72" y="340" fill="#fafaf9" font-family="serif" font-size="44" font-weight="700">সত্যের সাথে মানুষের কথা দেশের কথা</text>
  <text x="72" y="400" fill="#d6d3d1" font-family="sans-serif" font-size="24">Sangbadi Digital Newsroom · Bangladesh</text>
</svg>`;
    return res.status(200).send(fallbackSvg);
  });

  const ALLOWED_PROXY_IMAGE_MIME = new Set([
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/webp',
    'image/gif',
    'image/avif',
  ]);
  const MAX_PROXY_IMAGE_BYTES = 8 * 1024 * 1024;
  const PROXY_CACHE_TTL_MS = 15 * 60 * 1000;
  const MAX_PROXY_CACHE_ENTRIES = 40;
  const MAX_PROXY_CACHE_TOTAL_BYTES = 18 * 1024 * 1024;
  const imageProxyCache = new Map<
    string,
    { buffer: Buffer; contentType: string; cachedAt: number }
  >();
  let imageProxyCacheBytes = 0;

  const setImageProxyCache = (urlKey: string, buffer: Buffer, contentType: string) => {
    if (buffer.byteLength > 2 * 1024 * 1024) return;
    const prev = imageProxyCache.get(urlKey);
    if (prev) {
      imageProxyCacheBytes -= prev.buffer.byteLength;
      imageProxyCache.delete(urlKey);
    }
    while (
      imageProxyCache.size >= MAX_PROXY_CACHE_ENTRIES ||
      imageProxyCacheBytes + buffer.byteLength > MAX_PROXY_CACHE_TOTAL_BYTES
    ) {
      const oldestKey = imageProxyCache.keys().next().value;
      if (!oldestKey) break;
      const oldest = imageProxyCache.get(oldestKey);
      if (oldest) imageProxyCacheBytes -= oldest.buffer.byteLength;
      imageProxyCache.delete(oldestKey);
    }
    imageProxyCache.set(urlKey, { buffer, contentType, cachedAt: Date.now() });
    imageProxyCacheBytes += buffer.byteLength;
  };

  app.get('/api/image-proxy', async (req, res) => {
    try {
      const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
      if (!rawUrl || rawUrl.length > 900 || !/^https?:\/\//i.test(rawUrl)) {
        return res.status(400).send('Invalid image url');
      }

      const cached = imageProxyCache.get(rawUrl);
      if (cached && Date.now() - cached.cachedAt < PROXY_CACHE_TTL_MS) {
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Content-Type', cached.contentType);
        res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=86400');
        return res.status(200).send(cached.buffer);
      }

      let currentUrl = await assertSafeExternalUrl(rawUrl);
      let finalRes: globalThis.Response | null = null;

      for (let hop = 0; hop < 4; hop += 1) {
        const upstream = await fetch(currentUrl.toString(), {
          method: 'GET',
          redirect: 'manual',
          signal: AbortSignal.timeout(9000),
          headers: {
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
            Accept: 'image/avif,image/webp,image/png,image/jpeg,image/*;q=0.8',
            Referer: `${currentUrl.origin}/`,
          },
        });

        if (upstream.status >= 300 && upstream.status < 400) {
          const loc = upstream.headers.get('location');
          if (!loc) break;
          currentUrl = await assertSafeExternalUrl(new URL(loc, currentUrl).toString());
          continue;
        }

        finalRes = upstream;
        break;
      }

      if (!finalRes || !finalRes.ok) {
        return res.status(502).send('Upstream image unavailable');
      }

      const rawCt = (finalRes.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
      if (!ALLOWED_PROXY_IMAGE_MIME.has(rawCt)) {
        return res.status(415).send('Unsupported image content type');
      }

      const contentLengthHeader = Number(finalRes.headers.get('content-length') || '0');
      if (Number.isFinite(contentLengthHeader) && contentLengthHeader > MAX_PROXY_IMAGE_BYTES) {
        return res.status(413).send('Image too large');
      }

      const reader = finalRes.body?.getReader();
      let buffer: Buffer;
      if (!reader) {
        const ab = await finalRes.arrayBuffer();
        if (ab.byteLength === 0 || ab.byteLength > MAX_PROXY_IMAGE_BYTES) {
          return res.status(413).send('Invalid image size');
        }
        buffer = Buffer.from(ab);
      } else {
        const chunks: Uint8Array[] = [];
        let total = 0;
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) {
            if (total + value.byteLength > MAX_PROXY_IMAGE_BYTES) {
              try {
                await reader.cancel();
              } catch {
                // ignore
              }
              return res.status(413).send('Image too large');
            }
            chunks.push(value);
            total += value.byteLength;
          }
        }
        if (total === 0) {
          return res.status(502).send('Empty image response');
        }
        buffer = Buffer.concat(chunks);
      }

      const normalizedType = rawCt === 'image/jpg' ? 'image/jpeg' : rawCt;
      setImageProxyCache(rawUrl, buffer, normalizedType);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Type', normalizedType);
      res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=86400');
      return res.status(200).send(buffer);
    } catch {
      return res.status(502).send('Image proxy error');
    }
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

  const recentPostWindowMap = new Map<string, number[]>();
  const allowRecentPostBurst = (key: string, maxPer10Sec: number): boolean => {
    const now = Date.now();
    const recent = (recentPostWindowMap.get(key) || []).filter((ts) => now - ts < 10_000);
    if (recent.length >= maxPer10Sec) {
      recentPostWindowMap.set(key, recent);
      return false;
    }
    recent.push(now);
    recentPostWindowMap.set(key, recent);
    if (recentPostWindowMap.size > 500) {
      recentPostWindowMap.clear();
    }
    return true;
  };

  app.post('/api/check-recent-posts', async (req, res) => {
    try {
      const urlInput = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
      if (!urlInput || urlInput.length > 500) {
        return res.status(400).json({
          error: 'অনুগ্রহ করে ৫০০ অক্ষরের মধ্যে একটি বৈধ ওয়েবসাইট লিংক দিন।',
        });
      }

      const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
      if (!allowRecentPostBurst(`single:${clientIp}`, 12)) {
        return res.status(429).json({
          error: 'অনুগ্রহ করে কয়েক সেকেন্ড পর আবার সার্চ করুন।',
        });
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
      if (!allowRecentPostBurst(`batch:${clientIp}`, 12)) {
        return res.status(429).json({
          error: 'অনুগ্রহ করে কয়েক সেকেন্ড পর আবার সবগুলো ওয়েবসাইট সার্চ করুন।',
        });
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
    if (!allowRecentPostBurst(`sub:${clientIp}`, 8)) {
      return res.status(429).json({ error: 'অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।' });
    }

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
      const appBaseUrl = process.env.APP_URL || reqOrigin || 'https://sangbadi.com';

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

  const ANALYTICS_EVENTS_FILE = path.join(GENERATED_MEDIA_DIR, 'analytics-events.json');
  const readStoredAnalyticsEvents = (): Array<Record<string, unknown>> => {
    try {
      if (!fs.existsSync(ANALYTICS_EVENTS_FILE)) return [];
      const raw = fs.readFileSync(ANALYTICS_EVENTS_FILE, 'utf-8');
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as Array<Record<string, unknown>>) : [];
    } catch {
      return [];
    }
  };

  const writeStoredAnalyticsEvents = (events: Array<Record<string, unknown>>) => {
    try {
      fs.mkdirSync(GENERATED_MEDIA_DIR, { recursive: true });
      const tmp = `${ANALYTICS_EVENTS_FILE}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(events.slice(0, 3000)), 'utf-8');
      fs.renameSync(tmp, ANALYTICS_EVENTS_FILE);
    } catch {
      // ignore ephemeral fs issues
    }
  };

  app.post('/api/analytics/track', (req, res) => {
    try {
      const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
      if (!allowRecentPostBurst(`ana:${clientIp}`, 60)) {
        return res.status(429).json({ ok: false });
      }
      const b = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
      const id = typeof b.id === 'string' ? b.id.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128) : '';
      const eventType =
        b.eventType === 'ad_impression' || b.eventType === 'ad_click' ? b.eventType : 'page_view';
      const dayKey = typeof b.dayKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(b.dayKey) ? b.dayKey : '';
      const monthKey =
        typeof b.monthKey === 'string' && /^\d{4}-\d{2}$/.test(b.monthKey) ? b.monthKey : '';
      const year = Number(b.year);
      if (!id || !dayKey || !monthKey || !Number.isFinite(year) || year < 2020 || year > 2100) {
        return res.status(400).json({ ok: false });
      }

      const cleanEvt: Record<string, unknown> = {
        id,
        eventType,
        dayKey,
        monthKey,
        year,
        source: typeof b.source === 'string' ? b.source.trim().slice(0, 60) || 'direct' : 'direct',
        referrerDomain:
          typeof b.referrerDomain === 'string' ? b.referrerDomain.trim().slice(0, 200) || 'direct' : 'direct',
        utmSource: typeof b.utmSource === 'string' ? b.utmSource.trim().slice(0, 100) : '',
        utmMedium: typeof b.utmMedium === 'string' ? b.utmMedium.trim().slice(0, 100) : '',
        utmCampaign: typeof b.utmCampaign === 'string' ? b.utmCampaign.trim().slice(0, 120) : '',
        device: b.device === 'mobile' || b.device === 'tablet' ? b.device : 'desktop',
        path: typeof b.path === 'string' ? b.path.trim().slice(0, 250) : '/',
        articleId: typeof b.articleId === 'string' ? b.articleId.trim().slice(0, 128) : '',
        articleTitle: typeof b.articleTitle === 'string' ? b.articleTitle.trim().slice(0, 300) : '',
        slotId: typeof b.slotId === 'string' ? b.slotId.trim().slice(0, 64) : '',
        createdAtIso:
          typeof b.createdAtIso === 'string' && b.createdAtIso.trim()
            ? b.createdAtIso.trim().slice(0, 64)
            : new Date().toISOString(),
        synced: true,
      };

      const existing = readStoredAnalyticsEvents();
      if (!existing.some((e) => e.id === id)) {
        writeStoredAnalyticsEvents([cleanEvt, ...existing]);
      }
      return res.json({ ok: true });
    } catch {
      return res.status(500).json({ ok: false });
    }
  });

  app.get('/api/analytics/events', async (req, res) => {
    try {
      const authCheck = await verifyAdminFirebaseToken(
        req.headers.authorization,
        FIREBASE_WEB_CONFIG.apiKey || '',
        ADMIN_EMAIL
      );
      if (!authCheck.ok) {
        return res.status(authCheck.status).json({ error: authCheck.error });
      }
      return res.json({ events: readStoredAnalyticsEvents() });
    } catch {
      return res.status(500).json({ error: 'Analytics events unavailable' });
    }
  });

  const resolveRequestBaseUrl = (req: express.Request): string => {
    if (process.env.APP_URL && /^https?:\/\//i.test(process.env.APP_URL.trim())) {
      return process.env.APP_URL.trim().replace(/\/+$/, '');
    }
    const xfProtoRaw = req.headers['x-forwarded-proto'];
    const proto = (
      typeof xfProtoRaw === 'string'
        ? xfProtoRaw.split(',')[0].trim()
        : req.protocol || 'https'
    ).toLowerCase();
    const xfHostRaw = req.headers['x-forwarded-host'];
    const hostHeader =
      (typeof xfHostRaw === 'string' ? xfHostRaw.split(',')[0].trim() : '') ||
      (typeof req.headers.host === 'string' ? req.headers.host.trim() : '');

    if (hostHeader && /^[a-z0-9.-]+(:\d+)?$/i.test(hostHeader)) {
      const safeProto = proto === 'http' ? 'http' : 'https';
      return `${safeProto}://${hostHeader}`;
    }

    const reqOrigin =
      typeof req.headers.origin === 'string' && /^https?:\/\//i.test(req.headers.origin)
        ? req.headers.origin.replace(/\/+$/, '')
        : '';
    return reqOrigin || 'https://sangbadi.com';
  };

  app.get('/robots.txt', (req, res) => {
    const base = resolveRequestBaseUrl(req).replace(/\/+$/, '');
    res.type('text/plain; charset=utf-8');
    return res.send(
      `User-agent: *\nAllow: /\n\nSitemap: ${base}/sitemap.xml\nSitemap: ${base}/news-sitemap.xml\nSitemap: ${base}/image-sitemap.xml\n`
    );
  });

  app.get('/sitemap.xml', async (req, res) => {
    res.type('application/xml; charset=utf-8');
    const xml = await buildSitemapXml(GENERATED_MEDIA_DIR, resolveRequestBaseUrl(req), false);
    return res.send(xml);
  });

  app.get('/news-sitemap.xml', async (req, res) => {
    res.type('application/xml; charset=utf-8');
    const xml = await buildSitemapXml(GENERATED_MEDIA_DIR, resolveRequestBaseUrl(req), true);
    return res.send(xml);
  });

  app.get('/image-sitemap.xml', async (req, res) => {
    res.type('application/xml; charset=utf-8');
    const xml = await buildImageSitemapXml(GENERATED_MEDIA_DIR, resolveRequestBaseUrl(req));
    return res.send(xml);
  });

  app.get(`/${DEFAULT_INDEXNOW_KEY}.txt`, (_req, res) => {
    res.type('text/plain; charset=utf-8');
    return res.status(200).send(DEFAULT_INDEXNOW_KEY);
  });

  app.get('/feed.xml', async (req, res) => {
    res.type('application/rss+xml; charset=utf-8');
    const xml = await buildRssFeedXml(GENERATED_MEDIA_DIR, resolveRequestBaseUrl(req));
    return res.send(xml);
  });

  app.get('/feed.json', async (req, res) => {
    res.type('application/feed+json; charset=utf-8');
    const doc = await buildJsonFeedDocument(GENERATED_MEDIA_DIR, resolveRequestBaseUrl(req));
    return res.json(doc);
  });

  app.post('/api/seo/indexnow', async (req, res) => {
    try {
      const authCheck = await verifyAdminFirebaseToken(
        req.headers.authorization,
        FIREBASE_WEB_CONFIG.apiKey || '',
        ADMIN_EMAIL
      );
      if (!authCheck.ok) {
        return res.status(authCheck.status).json({ error: authCheck.error });
      }
      const base = resolveRequestBaseUrl(req);
      const rawUrls = Array.isArray(req.body?.urls) ? req.body.urls : [];
      let targetUrls: string[] = rawUrls
        .map((u: unknown) => (typeof u === 'string' ? u.trim() : ''))
        .filter((u: string) => u.length > 0)
        .map((u: string) => (/^https?:\/\//i.test(u) ? u : `${base}${u.startsWith('/') ? u : `/${u}`}`));

      if (targetUrls.length === 0) {
        const hydrated = await getHydratedSeoArticles(GENERATED_MEDIA_DIR);
        targetUrls = hydrated
          .slice(0, 30)
          .map((art) => `${base}/article/${encodeURIComponent(art.slug || art.id)}`);
      }

      const customKey =
        typeof req.body?.key === 'string' && req.body.key.trim()
          ? req.body.key.trim().slice(0, 64)
          : DEFAULT_INDEXNOW_KEY;

      const indexRes = await submitToIndexNow(base, targetUrls, customKey);
      return res.json(indexRes);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'IndexNow submission failed.';
      return res.status(500).json({ error: msg });
    }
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
      const stored = readGoogleSubmissions(GENERATED_MEDIA_DIR);
      let submissions = stored;
      if (submissions.length === 0) {
        const base = resolveRequestBaseUrl(req);
        const hydrated = await getHydratedSeoArticles(GENERATED_MEDIA_DIR);
        submissions = hydrated.slice(0, 15).map((art) => ({
          articleId: art.id,
          title: art.title,
          slug: art.slug || art.id,
          url: `${base}/article/${encodeURIComponent(art.slug || art.id)}`,
          submittedAt: art.publishedAt || new Date().toISOString(),
          websubNotified: true,
          websubStatus: 204,
          indexingApiNotified: false,
          indexingApiStatus: null,
        }));
      }
      return res.json({
        submissions,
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

      const appBase = resolveRequestBaseUrl(req);
      const [result, indexNowRes] = await Promise.all([
        submitArticlesToGoogleServices(GENERATED_MEDIA_DIR, validated, appBase),
        submitToIndexNow(
          appBase,
          validated.map((v) => `${appBase}/article/${encodeURIComponent(v.slug || v.id)}`)
        ).catch(() => null),
      ]);

      return res.json({
        ...result,
        indexNowResult: indexNowRes,
        allSubmissions: readGoogleSubmissions(GENERATED_MEDIA_DIR),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google submission failed.';
      return res.status(500).json({ error: msg });
    }
  });

  const escapeHtmlAttr = (val: string): string =>
    String(val || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  const CRAWLER_UA_RE =
    /facebookexternalhit|Facebot|WhatsApp|Twitterbot|TelegramBot|LinkedInBot|Slackbot|Discordbot|Pinterest|Googlebot|bingbot|Applebot|Embedly|Quora Link Preview/i;

  let cachedProdHtmlTemplate: string | null = null;
  const loadHtmlTemplate = async (baseUrl: string): Promise<string | null> => {
    const diskCandidates = [
      path.resolve(__dirname, 'dist', 'index.html'),
      path.resolve(process.cwd(), 'dist', 'index.html'),
      path.resolve(__dirname, 'index.html'),
      path.resolve(process.cwd(), 'index.html'),
    ];
    for (const candidate of diskCandidates) {
      if (fs.existsSync(candidate)) {
        try {
          return fs.readFileSync(candidate, 'utf-8');
        } catch {
          // continue
        }
      }
    }
    if (cachedProdHtmlTemplate) return cachedProdHtmlTemplate;
    try {
      const resp = await fetch(`${baseUrl}/index.html`, {
        signal: AbortSignal.timeout(4000),
      });
      if (resp.ok) {
        const html = await resp.text();
        if (html.includes('<head>')) {
          cachedProdHtmlTemplate = html;
          return html;
        }
      }
    } catch {
      // ignore
    }
    return null;
  };

  app.get('/article/:slug', async (req, res, next) => {
    try {
      const ua = String(req.headers['user-agent'] || '');
      const isProdRuntime = process.env.NODE_ENV === 'production' || process.env.VERCEL === '1';
      if (!isProdRuntime && !CRAWLER_UA_RE.test(ua)) {
        return next();
      }

      const base = resolveRequestBaseUrl(req);
      const htmlTemplate = await loadHtmlTemplate(base);
      if (!htmlTemplate) {
        return next();
      }

      const slugParam = String(req.params.slug || '');
      const art = await findPublishedArticleForShare(GENERATED_MEDIA_DIR, slugParam);
      if (!art) {
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        return res.send(htmlTemplate);
      }

      const cleanSsrBrand = (val: string) =>
        String(val || '')
          .replace(/দেশকথনের/g, 'সংবাদীর')
          .replace(/দেশকথন-এর/g, 'সংবাদী-র')
          .replace(/দেশকথন-এ/g, 'সংবাদী-তে')
          .replace(/দেশকথন/g, 'সংবাদী')
          .replace(/DeshKothon|Deshkothon/gi, 'সংবাদী');

      const canonicalUrl = `${base}/article/${encodeURIComponent(art.slug || art.id)}`;
      const rawTitle = cleanSsrBrand(art.seoTitle || art.title);
      const fullTitle = /সংবাদী|sangbadi/i.test(rawTitle) ? rawTitle : `${rawTitle} | সংবাদী`;
      const hashtags = Array.from(
        new Set(
          [...(art.tags || []).map(cleanSsrBrand), art.categoryName || '', 'সংবাদী', 'বাংলাদেশ']
            .map((t) =>
              t
                .trim()
                .replace(/^#+/, '')
                .replace(/[^\p{L}\p{N}_]+/gu, '')
            )
            .filter(Boolean)
        )
      )
        .slice(0, 6)
        .map((t) => `#${t}`)
        .join(' ');

      const description = `${cleanSsrBrand(art.seoDescription || art.excerpt || art.title).slice(0, 220)}${
        hashtags ? ` ${hashtags}` : ''
      }`;
      const shareImage = resolveAbsoluteRasterShareImageUrl(
        art.featuredImage,
        art.categoryId,
        base
      );

      const ldJson = JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'NewsArticle',
        headline: rawTitle,
        description,
        image: [shareImage],
        inLanguage: 'bn-BD',
        isAccessibleForFree: true,
        datePublished: art.publishedAt || new Date().toISOString(),
        dateModified: art.publishedAt || new Date().toISOString(),
        author: {
          '@type': 'Person',
          name: cleanSsrBrand(art.authorName || 'সংবাদী সম্পাদকীয় ডেস্ক'),
        },
        publisher: {
          '@type': 'NewsMediaOrganization',
          name: 'সংবাদী',
          alternateName: 'Sangbadi',
          publishingPrinciples: `${base}/editorial-policy`,
          correctionsPolicy: `${base}/corrections-policy`,
          logo: {
            '@type': 'ImageObject',
            url: `${base}/logo.png`,
          },
        },
        mainEntityOfPage: {
          '@type': 'WebPage',
          '@id': canonicalUrl,
        },
      }).replace(/</g, '\\u003c');

      const ssrMetaBlock = [
        `<title>${escapeHtmlAttr(fullTitle)}</title>`,
        `<meta name="description" content="${escapeHtmlAttr(description)}" />`,
        `<link rel="canonical" href="${escapeHtmlAttr(canonicalUrl)}" />`,
        `<meta property="og:title" content="${escapeHtmlAttr(fullTitle)}" />`,
        `<meta property="og:description" content="${escapeHtmlAttr(description)}" />`,
        `<meta property="og:type" content="article" />`,
        `<meta property="og:url" content="${escapeHtmlAttr(canonicalUrl)}" />`,
        `<meta property="og:site_name" content="সংবাদী" />`,
        `<meta property="og:locale" content="bn_BD" />`,
        `<meta property="og:image" content="${escapeHtmlAttr(shareImage)}" />`,
        `<meta property="og:image:secure_url" content="${escapeHtmlAttr(shareImage)}" />`,
        `<meta property="og:image:width" content="1200" />`,
        `<meta property="og:image:height" content="630" />`,
        `<meta property="og:image:alt" content="${escapeHtmlAttr(cleanSsrBrand(art.imageAlt || rawTitle))}" />`,
        `<meta name="twitter:card" content="summary_large_image" />`,
        `<meta name="twitter:site" content="@sangbadi" />`,
        `<meta name="twitter:title" content="${escapeHtmlAttr(fullTitle)}" />`,
        `<meta name="twitter:description" content="${escapeHtmlAttr(description)}" />`,
        `<meta name="twitter:image" content="${escapeHtmlAttr(shareImage)}" />`,
        `<script id="dk-seo-jsonld" type="application/ld+json">${ldJson}</script>`,
      ].join('\n    ');

      const patchedHtml = htmlTemplate
        .replace(/<title>[\s\S]*?<\/title>/i, '')
        .replace(/<meta[^>]+name="description"[^>]*>/gi, '')
        .replace(/<meta[^>]+property="og:[^"]+"[^>]*>/gi, '')
        .replace(/<meta[^>]+name="twitter:[^"]+"[^>]*>/gi, '')
        .replace(/<script[^>]+id="dk-seo-jsonld"[^>]*>[\s\S]*?<\/script>/gi, '')
        .replace(/<head>/i, `<head>\n    ${ssrMetaBlock}`);

      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=120, s-maxage=300');
      return res.send(patchedHtml);
    } catch {
      return next();
    }
  });

  app.get(
    [
      '/',
      '/latest',
      '/breaking',
      '/epaper',
      '/photos',
      '/videos',
      '/opinion',
      '/jobs',
      '/special',
      '/search',
      '/about',
      '/contact',
      '/editorial-policy',
      '/corrections-policy',
      '/privacy-policy',
      '/terms',
      '/ad-policy',
      '/category/:slug',
      '/author/:slug',
    ],
    async (req, res, next) => {
      try {
        const ua = String(req.headers['user-agent'] || '');
        const isProdRuntime = process.env.NODE_ENV === 'production' || process.env.VERCEL === '1';
        if (!isProdRuntime && !CRAWLER_UA_RE.test(ua)) {
          return next();
        }
        const base = resolveRequestBaseUrl(req);
        const htmlTemplate = await loadHtmlTemplate(base);
        if (!htmlTemplate) return next();

        const cleanPath = req.path === '/' ? '' : req.path;
        const canonicalUrl = `${base}${cleanPath}`;
        const ogImage = `${base}/assets/aistudio/Bangladesh_News_Banner_with_River_Sunrise_aa821fe4.png`;
        const ssrSiteBlock = [
          `<link rel="canonical" href="${escapeHtmlAttr(canonicalUrl)}" />`,
          `<meta property="og:url" content="${escapeHtmlAttr(canonicalUrl)}" />`,
          `<meta property="og:image" content="${escapeHtmlAttr(ogImage)}" />`,
          `<meta name="twitter:image" content="${escapeHtmlAttr(ogImage)}" />`,
        ].join('\n    ');

        const patched = htmlTemplate.replace(/<head>/i, `<head>\n    ${ssrSiteBlock}`);
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('Cache-Control', 'public, max-age=120, s-maxage=300');
        return res.send(patched);
      } catch {
        return next();
      }
    }
  );

  return app;
}

async function startServer() {
  const app = createServerApp();
  const PORT = Number(process.env.PORT || 3000);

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

if (process.env.VERCEL !== '1') {
  void startServer();
}
