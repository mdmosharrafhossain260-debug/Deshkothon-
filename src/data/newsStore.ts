import rawDatabase from './database.json';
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

export interface SangbadiDatabase {
  articles: Article[];
  categories: Category[];
  breakingNews: BreakingNewsItem[];
  adSlots: AdSlot[];
  settings: SiteSettings;
  comments: CommentItem[];
  homepageSections: HomepageSection[];
  affiliateProducts: AffiliateProduct[];
}

const db = rawDatabase as unknown as SangbadiDatabase;

export const INITIAL_ARTICLES: Article[] = db.articles || [];
export const INITIAL_CATEGORIES: Category[] = db.categories || [];
export const INITIAL_BREAKING_NEWS: BreakingNewsItem[] = db.breakingNews || [];
export const INITIAL_AD_SLOTS: AdSlot[] = db.adSlots || [];
export const INITIAL_SETTINGS: SiteSettings = db.settings;
export const INITIAL_COMMENTS: CommentItem[] = db.comments || [];
export const INITIAL_HOMEPAGE_SECTIONS: HomepageSection[] = db.homepageSections || [];
export const INITIAL_AFFILIATE_PRODUCTS: AffiliateProduct[] = db.affiliateProducts || [];

const COMMENTS_KEY = 'sangbadi_comments_v1';
const BOOKMARKS_KEY = 'sangbadi_bookmarks_v1';
const SUBSCRIBERS_KEY = 'sangbadi_subscribers_v1';
const VIEWS_KEY = 'sangbadi_views_v1';

if (typeof window !== 'undefined') {
  try {
    const legacyPrefix = ['desh', 'kothon_'].join('');
    (['comments_v1', 'bookmarks_v1', 'subscribers_v1', 'views_v1'] as const).forEach((suffix) => {
      const oldKey = `${legacyPrefix}${suffix}`;
      const newKey = `sangbadi_${suffix}`;
      const oldVal = localStorage.getItem(oldKey);
      if (oldVal && !localStorage.getItem(newKey)) {
        localStorage.setItem(newKey, oldVal);
      }
      if (oldVal !== null) {
        localStorage.removeItem(oldKey);
      }
    });
  } catch {
    // ignore storage access errors
  }
}

export function getStoredComments(articleId: string): CommentItem[] {
  const base = INITIAL_COMMENTS.filter((c) => c.articleId === articleId && c.status !== 'rejected');
  try {
    const raw = localStorage.getItem(COMMENTS_KEY);
    if (!raw) return base;
    const saved: CommentItem[] = JSON.parse(raw);
    return [...saved.filter((c) => c.articleId === articleId), ...base];
  } catch {
    return base;
  }
}

export function addStoredComment(comment: CommentItem): void {
  try {
    const raw = localStorage.getItem(COMMENTS_KEY);
    const saved: CommentItem[] = raw ? JSON.parse(raw) : [];
    localStorage.setItem(COMMENTS_KEY, JSON.stringify([comment, ...saved]));
  } catch {
    // ignore storage errors
  }
}

export function getBookmarks(): string[] {
  try {
    const raw = localStorage.getItem(BOOKMARKS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function toggleBookmark(articleId: string): boolean {
  const current = getBookmarks();
  const exists = current.includes(articleId);
  const next = exists ? current.filter((id) => id !== articleId) : [articleId, ...current];
  try {
    localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return !exists;
}

export function incrementArticleView(articleId: string): number {
  try {
    const raw = localStorage.getItem(VIEWS_KEY);
    const map: Record<string, number> = raw ? JSON.parse(raw) : {};
    map[articleId] = (map[articleId] || 0) + 1;
    localStorage.setItem(VIEWS_KEY, JSON.stringify(map));
    return map[articleId];
  } catch {
    return 1;
  }
}

export function getArticleViewBonus(articleId: string): number {
  try {
    const raw = localStorage.getItem(VIEWS_KEY);
    const map: Record<string, number> = raw ? JSON.parse(raw) : {};
    return map[articleId] || 0;
  } catch {
    return 0;
  }
}

export function saveSubscriber(email: string): void {
  try {
    const raw = localStorage.getItem(SUBSCRIBERS_KEY);
    const list: string[] = raw ? JSON.parse(raw) : [];
    if (!list.includes(email)) {
      localStorage.setItem(SUBSCRIBERS_KEY, JSON.stringify([email, ...list]));
    }
  } catch {
    // ignore
  }
}
