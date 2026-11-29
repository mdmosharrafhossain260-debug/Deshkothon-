import type { Article } from '../types/news';
import type { SupportedLanguage } from './bengali';

export interface ArticleSharePayload {
  rawUrl: string;
  encodedUrl: string;
  hashtagTokens: string[];
  hashtagsString: string;
  postBody: string;
  fullText: string;
  whatsappText: string;
  xTweetText: string;
  cardCaption: string;
  encodedTitle: string;
  encodedPostBody: string;
  encodedFullText: string;
  encodedWhatsappText: string;
  encodedXTweetText: string;
  encodedPrimaryHashtag: string;
  encodedTweetHashtags: string;
}

function sanitizeHashtagToken(raw: string): string {
  return String(raw || '')
    .trim()
    .replace(/^#+/, '')
    .replace(/[^\p{L}\p{N}\u0980-\u09FF_]+/gu, '_')
    .replace(/^_+|_+$/g, '');
}

const CATEGORY_HASHTAGS: Record<string, string[]> = {
  bangladesh: ['বাংলাদেশ', 'Bangladesh', 'BangladeshNews'],
  politics: ['রাজনীতি', 'BangladeshPolitics', 'নির্বাচন'],
  national: ['জাতীয়সংবাদ', 'NationalNews', 'Bangladesh'],
  economy: ['অর্থনীতি', 'BangladeshEconomy', 'BusinessNews'],
  business: ['ব্যবসাবাণিজ্য', 'BusinessBangladesh', 'MarketUpdate'],
  international: ['আন্তর্জাতিক', 'WorldNews', 'GlobalUpdate'],
  sports: ['খেলাধুলা', 'SportsNews', 'CricketBangladesh'],
  entertainment: ['বিনোদন', 'Showbiz', 'EntertainmentNews'],
  technology: ['তথ্যপ্রযুক্তি', 'TechNews', 'DigitalBangladesh'],
  education: ['শিক্ষা', 'EducationNews', 'Campus'],
  lifestyle: ['জীবনযাপন', 'Lifestyle', 'HealthAndLife'],
  health: ['স্বাস্থ্য', 'HealthNews', 'MedicalUpdate'],
  crime: ['আইনওঅপরাধ', 'CrimeReport', 'Bangladesh'],
  opinion: ['মতামত', 'Editorial', 'Column'],
  religion: ['ধর্মওজীবন', 'IslamicLife', 'Spirituality'],
  jobs: ['চাকরি', 'JobCircular', 'CareerBD'],
  special: ['বিশেষপ্রতিবেদন', 'SpecialReport', 'Investigative'],
};

export function buildArticleSharePayload(
  article: Article,
  rawUrlInput?: string,
  lang: SupportedLanguage = 'bn'
): ArticleSharePayload {
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://deshkothon.vercel.app';
  const rawUrl =
    rawUrlInput || `${origin}/article/${encodeURIComponent(article.slug || article.id)}`;

  const categoryExtras = CATEGORY_HASHTAGS[article.categoryId] || [];
  const rawItems = [
    ...(Array.isArray(article.tags) ? article.tags : []),
    article.categoryName,
    ...categoryExtras,
    'দেশকথন',
    'DeshKothon',
    'সর্বশেষখবর',
    'BanglaNews',
    'BreakingNews',
    'TodayNews',
  ];

  const hashtagTokens: string[] = [];
  const seen = new Set<string>();
  for (const raw of rawItems) {
    const cleaned = sanitizeHashtagToken(raw);
    if (!cleaned || cleaned.length < 2) continue;
    const lower = cleaned.toLowerCase();
    if (seen.has(lower)) continue;
    seen.add(lower);
    hashtagTokens.push(cleaned);
    if (hashtagTokens.length >= 9) break;
  }

  const hashtagsString = hashtagTokens.map((t) => `#${t}`).join(' ');

  const cleanTitle = (article.title || '').trim();
  const rawExcerpt = (article.excerpt || '').replace(/\s+/g, ' ').trim();
  const hasDistinctExcerpt =
    Boolean(rawExcerpt) &&
    rawExcerpt !== cleanTitle &&
    !cleanTitle.includes(rawExcerpt.slice(0, 40));
  const shortExcerpt = hasDistinctExcerpt
    ? rawExcerpt.length > 150
      ? `${rawExcerpt.slice(0, 147).trim()}...`
      : rawExcerpt
    : '';

  const categoryBadge = (article.categoryName || (lang === 'bn' ? 'সংবাদ' : 'News')).trim();
  const leadTag = article.isBreaking
    ? lang === 'bn'
      ? `🔴 ব্রেকিং · ${categoryBadge}`
      : `🔴 BREAKING · ${categoryBadge}`
    : `📰 ${categoryBadge} | ${lang === 'bn' ? 'দেশকথন' : 'DeshKothon'}`;

  const readPrompt =
    lang === 'bn'
      ? `🔗 বিস্তারিত পড়ুন ও শেয়ার করুন:`
      : `🔗 Read full story & share:`;

  const lines = [leadTag, cleanTitle];
  if (shortExcerpt) {
    lines.push('', shortExcerpt);
  }
  lines.push('', `${readPrompt} ${rawUrl}`, '', hashtagsString);

  const postBodyLines = [leadTag, cleanTitle];
  if (shortExcerpt) {
    postBodyLines.push('', shortExcerpt);
  }
  postBodyLines.push('', hashtagsString);

  const postBody = postBodyLines.join('\n').trim();
  const fullText = lines.join('\n').trim();

  const whatsappLines = [
    `*${leadTag}*`,
    `*${cleanTitle}*`,
    ...(shortExcerpt ? ['', shortExcerpt] : []),
    '',
    `👉 *${lang === 'bn' ? 'বিস্তারিত পড়ুন:' : 'Read more:'}* ${rawUrl}`,
    '',
    hashtagsString,
  ];
  const whatsappText = whatsappLines.join('\n').trim();

  // X/Twitter concise text (URL and hashtags are sent as dedicated intent parameters)
  const xTweetText = `${leadTag}\n${cleanTitle}`.slice(0, 200);

  const cardCaptionLines = [
    `📰 ${cleanTitle}`,
    ...(shortExcerpt ? ['', shortExcerpt] : []),
    '',
    lang === 'bn'
      ? `📌 বিস্তারিত প্রতিবেদন পড়তে কমেন্টের লিংকে ক্লিক করুন অথবা ভিজিট করুন: ${rawUrl}`
      : `📌 Read the full report in the comments or visit: ${rawUrl}`,
    '',
    hashtagsString,
  ];
  const cardCaption = cardCaptionLines.join('\n').trim();

  return {
    rawUrl,
    encodedUrl: encodeURIComponent(rawUrl),
    hashtagTokens,
    hashtagsString,
    postBody,
    fullText,
    whatsappText,
    xTweetText,
    cardCaption,
    encodedTitle: encodeURIComponent(cleanTitle),
    encodedPostBody: encodeURIComponent(postBody),
    encodedFullText: encodeURIComponent(fullText),
    encodedWhatsappText: encodeURIComponent(whatsappText),
    encodedXTweetText: encodeURIComponent(xTweetText),
    encodedPrimaryHashtag: encodeURIComponent(
      hashtagTokens[0] ? `#${hashtagTokens[0]}` : '#DeshKothon'
    ),
    encodedTweetHashtags: encodeURIComponent(hashtagTokens.slice(0, 5).join(',')),
  };
}
