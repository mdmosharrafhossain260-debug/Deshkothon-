import { useState } from 'react';
import { ChevronRight, Pause, Play, Zap } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import type { Article, BreakingNewsItem, PageRoute } from '../types/news';

interface BreakingTickerProps {
  items: BreakingNewsItem[];
  articles: Article[];
  onNavigate: (route: PageRoute, param?: string) => void;
}

export function BreakingTicker({ items, articles, onNavigate }: BreakingTickerProps) {
  const { ui } = useLanguage();
  const [paused, setPaused] = useState(false);

  const activeItems = items.filter((item) => item.isActive);
  if (activeItems.length === 0) return null;

  const loopedItems = [...activeItems, ...activeItems];
  const totalChars = activeItems.reduce((sum, item) => sum + (item.title?.length || 0), 0);
  const durationSec = Math.max(425, Math.min(1100, Math.round(totalChars * 2.25)));

  const handleItemClick = (item: BreakingNewsItem) => {
    if (item.articleSlug) {
      onNavigate('article', item.articleSlug);
      return;
    }
    const found = articles.find((a) => a.id === item.articleId);
    if (found) {
      onNavigate('article', found.slug);
    } else {
      onNavigate('breaking');
    }
  };

  return (
    <div className="bg-[#881337] text-white border-b border-rose-950/60 print:hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-9 flex items-center gap-3">
        <button
          type="button"
          onClick={() => onNavigate('breaking')}
          className="flex items-center gap-1.5 bg-rose-950/80 hover:bg-rose-950 px-2.5 py-1 rounded text-xs font-bold tracking-wide shrink-0 transition-colors group cursor-pointer"
          title={ui('সব ব্রেকিং নিউজ দেখুন', 'View all breaking news')}
        >
          <Zap className="w-3.5 h-3.5 text-amber-300 group-hover:scale-110 transition-transform" />
          <span className="font-serif whitespace-nowrap">
            {ui('ব্রেকিং নিউজ', 'Breaking News')}
          </span>
          <ChevronRight className="w-3.5 h-3.5 text-amber-300 group-hover:translate-x-0.5 transition-transform" />
        </button>

        <div
          className="flex-1 overflow-hidden relative"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
        >
          <div
            className="inline-flex items-center gap-3 whitespace-nowrap"
            style={{
              animation: `tickerForward ${durationSec}s linear infinite`,
              animationPlayState: paused ? 'paused' : 'running',
              willChange: 'transform',
            }}
          >
            {loopedItems.map((item, idx) => (
              <button
                key={`${item.id}-${idx}`}
                type="button"
                onClick={() => handleItemClick(item)}
                className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium hover:text-amber-300 transition-colors text-white cursor-pointer group focus:outline-none"
                title={ui('বিস্তারিত খবর পড়তে ক্লিক করুন', 'Click to read full report')}
              >
                <span className="text-amber-400 font-bold" aria-hidden="true">
                  /
                </span>
                <span className="font-serif underline-offset-4 group-hover:underline">
                  {item.title}
                </span>
                <ChevronRight className="w-3.5 h-3.5 opacity-60 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all text-amber-200" />
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setPaused(!paused)}
          className="p-1.5 rounded text-white/80 hover:text-white hover:bg-black/20 shrink-0 transition-colors cursor-pointer"
          title={paused ? ui('চালু করুন', 'Resume') : ui('থামান', 'Pause')}
          aria-label={paused ? ui('চালু', 'Resume') : ui('থামান', 'Pause')}
        >
          {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
        </button>
      </div>
    </div>
  );
}
