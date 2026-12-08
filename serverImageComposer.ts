import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { assertSafeExternalUrl } from './serverRecentPosts.ts';

export type VisualSceneType =
  | 'parliament'
  | 'cityscape'
  | 'economy'
  | 'diplomacy'
  | 'stadium'
  | 'court'
  | 'tech'
  | 'campus'
  | 'hospital'
  | 'nature'
  | 'newsroom';

export type VisualMood = 'serious' | 'hopeful' | 'urgent' | 'analytical';

export interface CustomPaletteHex {
  bgStart?: string;
  bgMid?: string;
  bgEnd?: string;
  accent?: string;
}

export interface EditorialVisualSpec {
  sceneType: VisualSceneType;
  mood: VisualMood;
  categoryName: string;
  seedText: string;
  outputDir: string;
  seoSlug?: string;
  imageSearchQueries?: string[];
  customColors?: CustomPaletteHex;
}

function buildSeoFilePrefix(rawSlug: string | undefined, queries: string[]): string {
  const candidate = (rawSlug || queries[0] || 'sangbadi-news')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
  return candidate && /^[a-z0-9-]+$/.test(candidate) ? candidate : 'sangbadi-news';
}

interface Palette {
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  glow: string;
  primary: string;
  secondary: string;
  accent: string;
  grid: string;
}

const WIKIMEDIA_USER_AGENT =
  'SangbadiNewsPortal/1.0 (https://sangbadi.com; editorial@sangbadi.com)';
const MAX_DOWNLOAD_BYTES = 5 * 1024 * 1024;
const USED_LEDGER_FILENAME = '.used-media.json';
const HEX_COLOR_RE = /^#[0-9a-f]{6}$/i;

const FALLBACK_QUERY_BY_SCENE: Record<VisualSceneType, string[]> = {
  parliament: ['united states capitol washington dc', 'government building conference'],
  cityscape: ['new york city street skyline', 'manhattan urban avenue architecture'],
  economy: ['wall street stock exchange finance', 'cargo shipping container port'],
  diplomacy: ['international diplomatic summit flags', 'united nations conference hall'],
  stadium: ['american football stadium floodlights', 'basketball arena crowd'],
  court: ['supreme court building pillars', 'courthouse justice gavel'],
  tech: ['server room technology computer', 'fiber optic network microchip'],
  campus: ['university campus library students', 'graduation academic lecture hall'],
  hospital: ['hospital medical clinic doctor', 'modern healthcare laboratory'],
  nature: ['wind turbines renewable energy landscape', 'forest mountain climate river'],
  newsroom: ['newspaper printing press journalism', 'television news studio microphone'],
};

function sanitizeHex(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  return HEX_COLOR_RE.test(trimmed) ? trimmed : null;
}

function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function readUsedMediaLedger(outputDir: string): { usedPageIds: number[] } {
  const ledgerPath = path.resolve(outputDir, USED_LEDGER_FILENAME);
  if (!ledgerPath.startsWith(path.resolve(outputDir) + path.sep)) {
    return { usedPageIds: [] };
  }
  try {
    if (!fs.existsSync(ledgerPath)) return { usedPageIds: [] };
    const parsed = JSON.parse(fs.readFileSync(ledgerPath, 'utf8'));
    const ids = Array.isArray(parsed?.usedPageIds)
      ? parsed.usedPageIds.filter((n: unknown) => typeof n === 'number' && Number.isFinite(n))
      : [];
    return { usedPageIds: ids };
  } catch {
    return { usedPageIds: [] };
  }
}

function recordUsedPageId(outputDir: string, pageId: number) {
  const ledgerPath = path.resolve(outputDir, USED_LEDGER_FILENAME);
  if (!ledgerPath.startsWith(path.resolve(outputDir) + path.sep)) return;
  try {
    const prev = readUsedMediaLedger(outputDir);
    const next = Array.from(new Set([pageId, ...prev.usedPageIds])).slice(0, 800);
    fs.writeFileSync(ledgerPath, JSON.stringify({ usedPageIds: next }), 'utf8');
  } catch {
    // ignore ledger write errors
  }
}

async function fetchBinarySafe(
  rawUrl: string
): Promise<{ buffer: Buffer; ext: 'jpg' | 'png' | 'webp' } | null> {
  let currentUrl = await assertSafeExternalUrl(rawUrl);

  for (let hop = 0; hop < 4; hop += 1) {
    const res = await fetch(currentUrl.toString(), {
      method: 'GET',
      redirect: 'manual',
      signal: AbortSignal.timeout(6000),
      headers: {
        'User-Agent': WIKIMEDIA_USER_AGENT,
        Accept: 'image/jpeg,image/png,image/webp,image/*;q=0.8',
      },
    });

    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get('location');
      if (!loc) return null;
      currentUrl = await assertSafeExternalUrl(new URL(loc, currentUrl).toString());
      continue;
    }

    if (!res.ok) return null;

    const ct = (res.headers.get('content-type') || '').toLowerCase();
    let ext: 'jpg' | 'png' | 'webp' | null = null;
    if (ct.includes('image/jpeg') || ct.includes('image/jpg')) ext = 'jpg';
    else if (ct.includes('image/webp')) ext = 'webp';
    else if (ct.includes('image/png')) ext = 'png';
    if (!ext) return null;

    const reader = res.body?.getReader();
    if (!reader) {
      const ab = await res.arrayBuffer();
      if (ab.byteLength === 0 || ab.byteLength > MAX_DOWNLOAD_BYTES) return null;
      return { buffer: Buffer.from(ab), ext };
    }

    const chunks: Uint8Array[] = [];
    let total = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        if (total + value.byteLength > MAX_DOWNLOAD_BYTES) {
          try {
            await reader.cancel();
          } catch {
            // ignore
          }
          return null;
        }
        chunks.push(value);
        total += value.byteLength;
      }
    }

    if (total < 4000) return null; // skip tiny broken thumbnails
    return { buffer: Buffer.concat(chunks), ext };
  }

  return null;
}

interface WikimediaCandidate {
  pageid: number;
  title: string;
  thumburl: string;
  mime: string;
  width: number;
  height: number;
  license: string;
}

async function tryFetchUnusedWikimediaPhoto(
  queries: string[],
  outputDir: string,
  seedBytes: Buffer,
  seoPrefix: string
): Promise<{ filename: string; publicPath: string; photographer: string } | null> {
  const { usedPageIds } = readUsedMediaLedger(outputDir);
  const usedSet = new Set<number>(usedPageIds);
  const blockedTitlePattern =
    /\b(logo|icon|seal|emblem|flag|coat_of_arms|coat of arms|map|locator|diagram|chart|signature|passport|stamp|symbol|badge)\b/i;
  const startedAt = Date.now();

  for (const rawQuery of queries.slice(0, 2)) {
    if (Date.now() - startedAt > 6500) break;
    const q = rawQuery.trim();
    if (!q) continue;
    try {
      const apiUrl =
        'https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrlimit=12&gsrsearch=' +
        encodeURIComponent(`${q} filetype:bitmap`) +
        '&prop=imageinfo&iiprop=url|size|mime|extmetadata&iiurlwidth=760&format=json';

      const safeApiUrl = await assertSafeExternalUrl(apiUrl);
      const res = await fetch(safeApiUrl.toString(), {
        signal: AbortSignal.timeout(3000),
        headers: { 'User-Agent': WIKIMEDIA_USER_AGENT },
      });
      if (!res.ok) continue;

      const data = (await res.json()) as {
        query?: {
          pages?: Record<
            string,
            {
              pageid?: number;
              title?: string;
              imageinfo?: Array<{
                thumburl?: string;
                url?: string;
                mime?: string;
                width?: number;
                height?: number;
                extmetadata?: {
                  LicenseShortName?: { value?: string };
                };
              }>;
            }
          >;
        };
      };

      const pages = Object.values(data.query?.pages || {});
      const candidates: WikimediaCandidate[] = [];

      for (const p of pages) {
        const pageid = Number(p.pageid);
        const title = String(p.title || '');
        const ii = p.imageinfo?.[0];
        if (!pageid || !ii || usedSet.has(pageid)) continue;
        if (blockedTitlePattern.test(title)) continue;

        const mime = String(ii.mime || '').toLowerCase();
        if (!['image/jpeg', 'image/webp', 'image/png'].includes(mime)) continue;

        const width = Number(ii.width || 0);
        const height = Number(ii.height || 0);
        if (width < 700 || height < 400) continue;
        const aspect = width / height;
        if (aspect < 1.12 || aspect > 2.5) continue;

        const license = String(ii.extmetadata?.LicenseShortName?.value || '');
        if (!/CC0|Public domain|CC BY/i.test(license)) continue;

        const imgUrl = ii.thumburl || ii.url || '';
        if (!imgUrl) continue;

        candidates.push({
          pageid,
          title,
          thumburl: imgUrl,
          mime,
          width,
          height,
          license,
        });
      }

      if (candidates.length === 0) continue;

      candidates.sort((a, b) => {
        const aJpg = a.mime === 'image/jpeg' ? 0 : 1;
        const bJpg = b.mime === 'image/jpeg' ? 0 : 1;
        return aJpg - bJpg;
      });

      const jpgPool = candidates.filter((c) => c.mime === 'image/jpeg');
      const pool = jpgPool.length > 0 ? jpgPool : candidates;
      const startOffset = seedBytes[4] % pool.length;

      for (let attempt = 0; attempt < Math.min(pool.length, 2); attempt += 1) {
        if (Date.now() - startedAt > 7000) break;
        const chosen = pool[(startOffset + attempt) % pool.length];
        const licenseLabel = chosen.license.replace(/<[^>]+>/g, '').slice(0, 28);

        if (process.env.VERCEL === '1' && chosen.thumburl.length <= 490) {
          recordUsedPageId(outputDir, chosen.pageid);
          return {
            filename: `${seoPrefix}-${chosen.pageid}.jpg`,
            publicPath: chosen.thumburl,
            photographer: `সংবাদী আর্কাইভ ছবি (${licenseLabel})`,
          };
        }

        const downloaded = await fetchBinarySafe(chosen.thumburl);
        if (!downloaded) continue;

        const filename = `${seoPrefix}-${Date.now()}-${crypto.randomBytes(3).toString('hex')}.${downloaded.ext}`;
        const targetPath = path.resolve(outputDir, filename);
        if (!targetPath.startsWith(path.resolve(outputDir) + path.sep)) {
          continue;
        }
        fs.writeFileSync(targetPath, downloaded.buffer);
        recordUsedPageId(outputDir, chosen.pageid);

        return {
          filename,
          publicPath: `/generated-media/${filename}`,
          photographer: `সংবাদী আর্কাইভ ছবি (${licenseLabel})`,
        };
      }
    } catch {
      // try next query or fall back to unique procedural SVG composer
    }
  }

  return null;
}

function hslToHex(h: number, s: number, l: number): string {
  const hue = ((h % 360) + 360) % 360;
  const sat = Math.max(0, Math.min(100, s)) / 100;
  const lig = Math.max(0, Math.min(100, l)) / 100;
  const k = (n: number) => (n + hue / 30) % 12;
  const a = sat * Math.min(lig, 1 - lig);
  const f = (n: number) => lig - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
  const toHex = (x: number) => Math.round(255 * x).toString(16).padStart(2, '0');
  return `#${toHex(f(0))}${toHex(f(8))}${toHex(f(4))}`;
}

function buildUniquePalette(seedBytes: Buffer, custom?: CustomPaletteHex): Palette {
  const baseHue = (seedBytes[0] * 3 + seedBytes[1] * 7) % 360;
  const accentHue = (baseHue + 135 + (seedBytes[2] % 70)) % 360;

  const skyTop = sanitizeHex(custom?.bgStart) || hslToHex(baseHue, 58, 12);
  const skyMid = sanitizeHex(custom?.bgMid) || hslToHex((baseHue + 18) % 360, 62, 26);
  const skyBottom = sanitizeHex(custom?.bgEnd) || hslToHex((baseHue + 34) % 360, 48, 16);
  const accent = sanitizeHex(custom?.accent) || hslToHex(accentHue, 86, 62);

  return {
    skyTop,
    skyMid,
    skyBottom,
    glow: hslToHex(accentHue, 92, 68),
    primary: hslToHex(baseHue, 45, 8),
    secondary: hslToHex((baseHue + 12) % 360, 44, 20),
    accent,
    grid: hslToHex((baseHue + 40) % 360, 70, 82),
  };
}

function buildBackgroundPatternVariant(variantIdx: number, p: Palette, seedBytes: Buffer): string {
  const shiftX = 120 + (seedBytes[5] % 240);
  const shiftY = 60 + (seedBytes[6] % 180);

  switch (variantIdx % 6) {
    case 0:
      return `
        <path d="M-40 ${420 + (shiftY % 90)} Q 320 ${280 + (shiftX % 80)}, 640 ${390 + (shiftY % 60)} T 1260 ${350 + (shiftX % 70)}" fill="none" stroke="${p.glow}" stroke-opacity="0.22" stroke-width="64" />
        <path d="M-40 ${490 + (shiftY % 60)} Q 380 ${360 + (shiftX % 60)}, 740 ${450} T 1260 ${430}" fill="none" stroke="${p.accent}" stroke-opacity="0.16" stroke-width="28" />
      `;
    case 1:
      return `
        <polygon points="0,0 ${480 + shiftX},0 ${260 + shiftX},675 0,675" fill="${p.secondary}" fill-opacity="0.28" />
        <polygon points="${860 - (shiftX % 180)},0 1200,0 1200,675 ${640 - (shiftX % 150)},675" fill="${p.glow}" fill-opacity="0.09" />
      `;
    case 2:
      return `
        <circle cx="${820 + (shiftX % 220)}" cy="${180 + (shiftY % 150)}" r="260" fill="none" stroke="${p.accent}" stroke-opacity="0.16" stroke-width="2" />
        <circle cx="${820 + (shiftX % 220)}" cy="${180 + (shiftY % 150)}" r="190" fill="none" stroke="${p.glow}" stroke-opacity="0.24" stroke-width="3" stroke-dasharray="14 10" />
        <circle cx="${220 + (shiftY % 150)}" cy="${480}" r="140" fill="${p.secondary}" fill-opacity="0.25" />
      `;
    case 3:
      return `
        <rect x="${120 + (shiftX % 200)}" y="95" width="380" height="440" rx="22" transform="rotate(-11 310 315)" fill="${p.secondary}" fill-opacity="0.22" stroke="${p.grid}" stroke-opacity="0.15" />
        <rect x="${650 + (shiftY % 160)}" y="130" width="320" height="360" rx="22" transform="rotate(8 810 310)" fill="${p.glow}" fill-opacity="0.08" stroke="${p.accent}" stroke-opacity="0.22" />
      `;
    case 4:
      return `
        <line x1="0" y1="${shiftY + 180}" x2="1200" y2="${shiftY + 40}" stroke="${p.accent}" stroke-opacity="0.16" stroke-width="4" />
        <line x1="0" y1="${shiftY + 250}" x2="1200" y2="${shiftY + 110}" stroke="${p.glow}" stroke-opacity="0.14" stroke-width="2" />
        <line x1="0" y1="${shiftY + 320}" x2="1200" y2="${shiftY + 180}" stroke="${p.grid}" stroke-opacity="0.12" stroke-width="2" />
      `;
    default:
      return `
        <ellipse cx="600" cy="340" rx="${460 + (shiftX % 120)}" ry="${220 + (shiftY % 70)}" fill="none" stroke="${p.glow}" stroke-opacity="0.18" stroke-width="2" />
        <ellipse cx="600" cy="340" rx="${340 + (shiftY % 90)}" ry="${150 + (shiftX % 50)}" fill="${p.secondary}" fill-opacity="0.18" />
      `;
  }
}

function buildSceneMotif(sceneType: VisualSceneType, p: Palette, seedBytes: Buffer): string {
  const offsetX = (seedBytes[7] % 140) - 70;

  switch (sceneType) {
    case 'parliament':
      return `
        <path d="M0 545 L1200 545 L1200 675 L0 675 Z" fill="${p.primary}" />
        <g transform="translate(${offsetX}, 0)">
          <rect x="330" y="340" width="540" height="205" fill="${p.secondary}" />
          <rect x="440" y="260" width="320" height="285" fill="${p.primary}" stroke="${p.accent}" stroke-opacity="0.4" stroke-width="2" />
          <path d="M510 260 L600 185 L690 260 Z" fill="${p.secondary}" />
          <circle cx="600" cy="360" r="46" fill="none" stroke="${p.accent}" stroke-width="4" stroke-opacity="0.75" />
          <polygon points="560,440 640,440 620,545 580,545" fill="${p.glow}" fill-opacity="0.25" />
        </g>
      `;
    case 'economy':
      return `
        <path d="M0 560 L1200 560 L1200 675 L0 675 Z" fill="${p.primary}" />
        <g transform="translate(${offsetX}, 0)">
          <rect x="180" y="420" width="68" height="140" fill="${p.secondary}" rx="4" />
          <rect x="295" y="360" width="68" height="200" fill="${p.secondary}" rx="4" />
          <rect x="410" y="390" width="68" height="170" fill="${p.secondary}" rx="4" />
          <rect x="525" y="295" width="68" height="265" fill="${p.secondary}" rx="4" />
          <rect x="640" y="245" width="68" height="315" fill="${p.secondary}" rx="4" />
          <rect x="755" y="285" width="68" height="275" fill="${p.secondary}" rx="4" />
          <rect x="870" y="195" width="68" height="365" fill="${p.secondary}" rx="4" />
          <polyline points="160,450 329,340 444,375 559,270 674,215 789,255 935,160" fill="none" stroke="${p.accent}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" />
          <circle cx="935" cy="160" r="11" fill="${p.accent}" />
        </g>
      `;
    case 'stadium':
      return `
        <ellipse cx="600" cy="545" rx="520" ry="120" fill="${p.secondary}" stroke="${p.glow}" stroke-opacity="0.4" stroke-width="3" />
        <ellipse cx="600" cy="555" rx="340" ry="68" fill="${p.primary}" stroke="${p.accent}" stroke-opacity="0.6" stroke-width="2" />
        <line x1="${230 + offsetX}" y1="210" x2="${270 + offsetX}" y2="430" stroke="${p.secondary}" stroke-width="12" />
        <line x1="${970 + offsetX}" y1="210" x2="${930 + offsetX}" y2="430" stroke="${p.secondary}" stroke-width="12" />
        <circle cx="${230 + offsetX}" cy="200" r="24" fill="${p.glow}" fill-opacity="0.85" />
        <circle cx="${970 + offsetX}" cy="200" r="24" fill="${p.glow}" fill-opacity="0.85" />
      `;
    case 'tech':
      return `
        <path d="M0 580 L1200 580 L1200 675 L0 675 Z" fill="${p.primary}" />
        <g transform="translate(${offsetX}, 0)">
          <circle cx="600" cy="330" r="145" fill="none" stroke="${p.glow}" stroke-width="2.5" stroke-dasharray="10 8" stroke-opacity="0.65" />
          <circle cx="600" cy="330" r="95" fill="${p.secondary}" fill-opacity="0.7" stroke="${p.accent}" stroke-width="3" />
          <circle cx="340" cy="260" r="18" fill="${p.glow}" fill-opacity="0.75" />
          <circle cx="860" cy="240" r="18" fill="${p.glow}" fill-opacity="0.75" />
          <line x1="340" y1="260" x2="515" y2="310" stroke="${p.glow}" stroke-width="2" stroke-opacity="0.65" />
          <line x1="860" y1="240" x2="685" y2="310" stroke="${p.glow}" stroke-width="2" stroke-opacity="0.65" />
        </g>
      `;
    case 'diplomacy':
      return `
        <g transform="translate(${offsetX}, 0)">
          <circle cx="600" cy="340" r="180" fill="none" stroke="${p.glow}" stroke-width="2" stroke-opacity="0.5" />
          <ellipse cx="600" cy="340" rx="85" ry="180" fill="none" stroke="${p.glow}" stroke-width="2" stroke-opacity="0.45" />
          <ellipse cx="600" cy="340" rx="180" ry="65" fill="none" stroke="${p.glow}" stroke-width="2" stroke-opacity="0.45" />
        </g>
        <path d="M0 555 L1200 555 L1200 675 L0 675 Z" fill="${p.primary}" />
      `;
    case 'court':
      return `
        <path d="M0 545 L1200 545 L1200 675 L0 675 Z" fill="${p.primary}" />
        <g transform="translate(${offsetX}, 0)">
          <rect x="310" y="250" width="580" height="28" fill="${p.secondary}" />
          <polygon points="280,250 600,145 920,250" fill="${p.secondary}" stroke="${p.accent}" stroke-opacity="0.45" stroke-width="2" />
          <rect x="360" y="278" width="42" height="267" fill="${p.secondary}" />
          <rect x="470" y="278" width="42" height="267" fill="${p.secondary}" />
          <rect x="579" y="278" width="42" height="267" fill="${p.secondary}" />
          <rect x="690" y="278" width="42" height="267" fill="${p.secondary}" />
          <rect x="800" y="278" width="42" height="267" fill="${p.secondary}" />
        </g>
      `;
    case 'hospital':
      return `
        <path d="M0 555 L1200 555 L1200 675 L0 675 Z" fill="${p.primary}" />
        <g transform="translate(${offsetX}, 0)">
          <rect x="555" y="200" width="90" height="250" rx="12" fill="${p.accent}" fill-opacity="0.82" />
          <rect x="475" y="280" width="250" height="90" rx="12" fill="${p.accent}" fill-opacity="0.82" />
          <polyline points="120,460 340,460 385,390 430,515 475,355 520,480 565,460 1080,460" fill="none" stroke="${p.glow}" stroke-width="4" stroke-opacity="0.7" />
        </g>
      `;
    case 'campus':
      return `
        <path d="M0 545 L1200 545 L1200 675 L0 675 Z" fill="${p.primary}" />
        <g transform="translate(${offsetX}, 0)">
          <path d="M360 440 Q600 380 840 440 L840 500 Q600 440 360 500 Z" fill="${p.secondary}" stroke="${p.accent}" stroke-width="3" />
          <polygon points="600,190 790,260 600,330 410,260" fill="${p.secondary}" stroke="${p.accent}" stroke-width="3" />
        </g>
      `;
    case 'nature':
      return `
        <path d="M0 ${445 + (offsetX % 30)} Q280 355 560 435 T1200 415 L1200 675 L0 675 Z" fill="${p.secondary}" fill-opacity="0.85" />
        <path d="M0 515 Q320 465 640 520 T1200 500 L1200 675 L0 675 Z" fill="${p.primary}" />
        <path d="M120 580 Q440 545 720 585 T1160 570" fill="none" stroke="${p.glow}" stroke-width="4" stroke-opacity="0.55" />
      `;
    case 'cityscape':
      return `
        <path d="M0 565 L1200 565 L1200 675 L0 675 Z" fill="${p.primary}" />
        <g transform="translate(${offsetX}, 0)">
          <rect x="110" y="340" width="90" height="225" fill="${p.secondary}" />
          <rect x="220" y="250" width="110" height="315" fill="${p.primary}" />
          <rect x="355" y="295" width="95" height="270" fill="${p.secondary}" />
          <rect x="480" y="185" width="125" height="380" fill="${p.primary}" />
          <rect x="630" y="235" width="115" height="330" fill="${p.secondary}" />
          <rect x="770" y="310" width="100" height="255" fill="${p.primary}" />
          <rect x="895" y="265" width="115" height="300" fill="${p.secondary}" />
        </g>
      `;
    case 'newsroom':
    default:
      return `
        <path d="M0 545 L1200 545 L1200 675 L0 675 Z" fill="${p.primary}" />
        <g transform="translate(${offsetX}, 0)">
          <rect x="330" y="225" width="540" height="230" rx="14" fill="${p.secondary}" fill-opacity="0.78" stroke="${p.glow}" stroke-opacity="0.4" stroke-width="2" />
          <rect x="375" y="268" width="240" height="22" rx="4" fill="${p.accent}" fill-opacity="0.88" />
          <rect x="375" y="310" width="430" height="14" rx="4" fill="#ffffff" fill-opacity="0.34" />
          <rect x="375" y="338" width="380" height="14" rx="4" fill="#ffffff" fill-opacity="0.24" />
        </g>
      `;
  }
}

export async function composeEditorialImage(spec: EditorialVisualSpec): Promise<{
  filename: string;
  publicPath: string;
  photographer: string;
}> {
  fs.mkdirSync(spec.outputDir, { recursive: true });
  const seedBytes = crypto
    .createHash('sha256')
    .update(`${spec.seedText}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`)
    .digest();

  // ১. প্রথমেই প্রতি সংবাদের বিষয়বস্তু অনুযায়ী আলাদা স্বত্বমুক্ত বাস্তব আলোকচিত্র (Wikimedia Commons) খোঁজা ও সংরক্ষণ
  const candidateQueries = [
    ...(spec.imageSearchQueries || []),
    ...(FALLBACK_QUERY_BY_SCENE[spec.sceneType] || []),
  ];
  const seoPrefix = buildSeoFilePrefix(spec.seoSlug, candidateQueries);
  const photoHit = await tryFetchUnusedWikimediaPhoto(
    candidateQueries,
    spec.outputDir,
    seedBytes,
    seoPrefix
  );
  if (photoHit) {
    return photoHit;
  }

  // ২. যদি কোনো মুক্ত ছবি না পাওয়া যায় তবে প্রতি পোস্টের জন্য সম্পূর্ণ ভিন্ন রঙ ও লেআউটে গ্রাফিক্স তৈরি
  const palette = buildUniquePalette(seedBytes, spec.customColors);
  const sunX = 180 + (seedBytes[0] % 840);
  const sunY = 120 + (seedBytes[1] % 180);
  const sunRadius = spec.mood === 'urgent' ? 115 : 85 + (seedBytes[2] % 45);
  const safeCategory = escapeXml(spec.categoryName.trim().slice(0, 36) || 'News');
  const patternVariant = seedBytes[3] % 6;

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 675" width="1200" height="675" role="img" aria-label="${safeCategory}">
  <defs>
    <linearGradient id="bgSky" x1="${(seedBytes[8] % 2) * 100}%" y1="0%" x2="${100 - (seedBytes[8] % 2) * 100}%" y2="100%">
      <stop offset="0%" stop-color="${palette.skyTop}" />
      <stop offset="55%" stop-color="${palette.skyMid}" />
      <stop offset="100%" stop-color="${palette.skyBottom}" />
    </linearGradient>
    <radialGradient id="orbGlow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="${palette.glow}" stop-opacity="0.58" />
      <stop offset="65%" stop-color="${palette.glow}" stop-opacity="0.14" />
      <stop offset="100%" stop-color="${palette.glow}" stop-opacity="0" />
    </radialGradient>
    <pattern id="subtleGrid" width="48" height="48" patternUnits="userSpaceOnUse">
      <path d="M 48 0 L 0 0 0 48" fill="none" stroke="${palette.grid}" stroke-opacity="0.09" stroke-width="1" />
    </pattern>
  </defs>
  <rect width="1200" height="675" fill="url(#bgSky)" />
  <rect width="1200" height="675" fill="url(#subtleGrid)" />
  ${buildBackgroundPatternVariant(patternVariant, palette, seedBytes)}
  <circle cx="${sunX}" cy="${sunY}" r="${sunRadius * 2.2}" fill="url(#orbGlow)" />
  <circle cx="${sunX}" cy="${sunY}" r="${Math.round(sunRadius * 0.55)}" fill="${palette.accent}" fill-opacity="0.32" />
  ${buildSceneMotif(spec.sceneType, palette, seedBytes)}
  <rect x="44" y="42" width="14" height="42" rx="3" fill="${palette.accent}" />
  <text x="72" y="70" fill="#ffffff" fill-opacity="0.94" font-family="'Newsreader', Georgia, serif" font-size="26" font-weight="700">${safeCategory}</text>
  <text x="1156" y="642" text-anchor="end" fill="#ffffff" fill-opacity="0.55" font-family="sans-serif" font-size="16" font-weight="600">SANGBADI EDITORIAL GRAPHIC</text>
</svg>`;

  const filename = `${seoPrefix}-${Date.now()}-${crypto.randomBytes(3).toString('hex')}.svg`;
  const targetPath = path.resolve(spec.outputDir, filename);
  if (!targetPath.startsWith(path.resolve(spec.outputDir) + path.sep)) {
    throw new Error('Invalid image output path.');
  }
  fs.writeFileSync(targetPath, svg, 'utf8');

  return {
    filename,
    publicPath: `/generated-media/${filename}`,
    photographer: 'Sangbadi Graphics Desk',
  };
}
