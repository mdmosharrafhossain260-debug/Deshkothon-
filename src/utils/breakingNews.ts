import type { Article, BreakingNewsItem } from '../types/news';
import { toBn } from './bengali';

export const BREAKING_WINDOW_MS = 6 * 60 * 60 * 1000;

/**
 * Automatically populates Breaking News from published articles posted within the last 6 hours.
 * Older articles automatically drop out once 6 hours elapse, while newly published posts immediately appear.
 */
export function getAutoBreakingItems(
  articles: Article[],
  nowMs: number = Date.now()
): BreakingNewsItem[] {
  const eligible = articles
    .filter((art) => {
      if (art.status === 'draft') return false;
      const pubMs = Date.parse(art.publishedAt || '');
      if (!Number.isFinite(pubMs)) return false;
      const ageMs = nowMs - pubMs;
      return ageMs >= -5 * 60 * 1000 && ageMs <= BREAKING_WINDOW_MS;
    })
    .sort((a, b) => Date.parse(b.publishedAt || '') - Date.parse(a.publishedAt || ''));

  return eligible.map((art, idx) => ({
    id: `brk-${art.id}`,
    title: art.title,
    articleId: art.id,
    articleSlug: art.slug,
    priority: idx + 1,
    startTime: art.publishedAt,
    isActive: true,
  }));
}

export function formatRemainingBreakingTime(
  publishedAtIso: string | undefined,
  nowMs: number = Date.now()
): string {
  if (!publishedAtIso) return '';
  const pubMs = Date.parse(publishedAtIso);
  if (!Number.isFinite(pubMs)) return '';
  const remainingMs = Math.max(0, pubMs + BREAKING_WINDOW_MS - nowMs);
  const totalMinutes = Math.ceil(remainingMs / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours > 0 && minutes > 0) {
    return `${toBn(hours)} ঘণ্টা ${toBn(minutes)} মিনিট বাকি`;
  }
  if (hours > 0) {
    return `${toBn(hours)} ঘণ্টা বাকি`;
  }
  return `${toBn(minutes)} মিনিট বাকি`;
}
