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

export interface DeshkothonDatabase {
  articles: Article[];
  categories: Category[];
  breakingNews: BreakingNewsItem[];
  adSlots: AdSlot[];
  settings: SiteSettings;
  comments: CommentItem[];
  homepageSections: HomepageSection[];
  affiliateProducts: AffiliateProduct[];
}

const db = rawDatabase as unknown as DeshkothonDatabase;

export const INITIAL_ARTICLES: Article[] = db.articles || [];
export const INITIAL_CATEGORIES: Category[] = db.categories || [];
export const INITIAL_BREAKING_NEWS: BreakingNewsItem[] = db.breakingNews || [];
export const INITIAL_AD_SLOTS: AdSlot[] = db.adSlots || [];
export const INITIAL_SETTINGS: SiteSettings = db.settings;
export const INITIAL_COMMENTS: CommentItem[] = db.comments || [];
export const INITIAL_HOMEPAGE_SECTIONS: HomepageSection[] = db.homepageSections || [];
export const INITIAL_AFFILIATE_PRODUCTS: AffiliateProduct[] = db.affiliateProducts || [];

const COMMENTS_KEY = 'deshkothon_comments_v1';
const BOOKMARKS_KEY = 'deshkothon_bookmarks_v1';
const SUBSCRIBERS_KEY = 'deshkothon_subscribers_v1';
const VIEWS_KEY = 'deshkothon_views_v1';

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
