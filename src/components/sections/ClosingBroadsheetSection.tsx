import { useLanguage } from '../../contexts/LanguageContext';
import type { AdSlot, Article, PageRoute } from '../../types/news';
import { formatRelativeBnTime, toBn } from '../../utils/bengali';
import { AdBanner } from '../AdBanner';
import { SectionHeader } from '../ArticleCards';
import { NewsImage } from '../NewsImage';

interface ClosingBroadsheetSectionProps {
  articles: Article[];
  adSlots: AdSlot[];
  onNavigate: (route: PageRoute, param?: string) => void;
}

/**
 * সেকশন: নিচের ৩-কলাম বিশিষ্ট ক্লোজিং ব্রডশিট গ্রিড
 * ("সর্বাধিক পঠিত · আলোচিত সংবাদ · সম্পাদকীয় ও বাছাই")
 */
export function ClosingBroadsheetSection({
  articles,
  adSlots,
  onNavigate,
}: ClosingBroadsheetSectionProps) {
  const { ui } = useLanguage();

  const mostRead = [...articles]
    .sort((a, b) => (b.viewCount || 0) - (a.viewCount || 0))
    .slice(0, 5);
  const trendingList = articles.filter((a) => a.isTrending).slice(0, 4);
  const trendingDisplay = trendingList.length >= 4 ? trendingList : articles.slice(7, 11);
  const editorPicks = articles.filter((a) => a.isFeatured || a.isPinned).slice(0, 4);
  const editorDisplay = editorPicks.length >= 4 ? editorPicks : articles.slice(3, 7);

  return (
    <section className="space-y-4 pt-1.5 border-t-2 border-stone-300 dark:border-stone-700">
      <AdBanner slotId="AD-20" adSlots={adSlots} />
      <SectionHeader
        title={ui('সম্পর্কিত আরও সংবাদ', 'More Related News')}
        onViewAll={() => onNavigate('latest')}
        accentColor="#b91c1c"
      />
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {/* সর্বাধিক পঠিত */}
        <div className="space-y-3">
          <div className="border-b border-stone-200 dark:border-stone-800 pb-2 flex items-center justify-between">
            <h3 className="font-bold font-serif text-base text-stone-950 dark:text-stone-50">
              {ui('সর্বাধিক পঠিত', 'Most Read')}
            </h3>
            <span className="text-[11px] text-stone-400">{ui('২৪ ঘণ্টা', '24 Hours')}</span>
          </div>
          <div className="divide-y divide-stone-200 dark:divide-stone-800">
            {mostRead.map((art, i) => (
              <article
                key={`most-${art.id}`}
                onClick={() => onNavigate('article', art.slug)}
                className="py-3 first:pt-0 last:pb-0 group cursor-pointer flex items-baseline gap-3"
              >
                <span className="text-2xl sm:text-3xl font-bold font-serif text-rose-800 dark:text-rose-500 leading-none shrink-0 w-6 text-center tabular-nums">
                  {toBn(i + 1)}
                </span>
                <div className="flex-1 min-w-0">
                  <h4 className="text-sm font-bold font-serif text-stone-900 dark:text-stone-100 group-hover:text-rose-800 dark:group-hover:text-rose-400 leading-snug line-clamp-2">
                    {art.title}
                  </h4>
                  <div className="text-[11px] text-stone-400 mt-1 flex items-center gap-2 tabular-nums">
                    <span>{art.categoryName}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {toBn(art.viewCount)} {ui('বার পঠিত', 'reads')}
                    </span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>

        {/* আলোচিত সংবাদ */}
        <div className="space-y-3">
          <div className="border-b border-stone-200 dark:border-stone-800 pb-2 flex items-center justify-between">
            <h3 className="font-bold font-serif text-base text-stone-950 dark:text-stone-50">
              {ui('আলোচিত সংবাদ', 'Top Stories')}
            </h3>
            <span className="text-[11px] text-stone-400">{ui('ট্রেন্ডিং', 'Trending')}</span>
          </div>
          <div className="divide-y divide-stone-200 dark:divide-stone-800">
            {trendingDisplay.map((art) => (
              <article
                key={`trend-${art.id}`}
                onClick={() => onNavigate('article', art.slug)}
                className="py-3 first:pt-0 last:pb-0 group cursor-pointer flex gap-3 items-start"
              >
                <div className="flex-1 min-w-0 space-y-1">
                  <span className="text-[11px] text-rose-700 dark:text-rose-400 font-semibold block">
                    {art.categoryName}
                  </span>
                  <h4 className="text-sm font-bold font-serif text-stone-900 dark:text-stone-100 group-hover:text-rose-800 dark:group-hover:text-rose-400 leading-snug line-clamp-2">
                    {art.title}
                  </h4>
                  <span className="text-[11px] text-stone-400 block">
                    {formatRelativeBnTime(art.publishedAt)}
                  </span>
                </div>
                <div className="w-20 shrink-0 aspect-16/10 overflow-hidden bg-stone-100 dark:bg-stone-800 rounded-xs">
                  <NewsImage
                    src={art.featuredImage}
                    alt={art.title}
                    className="w-full h-full object-cover group-hover:scale-103 transition-transform duration-300"
                  />
                </div>
              </article>
            ))}
          </div>
        </div>

        {/* সম্পাদকীয় ও বাছাই */}
        <div className="space-y-3 md:col-span-2 lg:col-span-1">
          <div className="border-b border-stone-200 dark:border-stone-800 pb-2 flex items-center justify-between">
            <h3 className="font-bold font-serif text-base text-stone-950 dark:text-stone-50">
              {ui('সম্পাদকীয় ও বাছাই', "Editor's Picks")}
            </h3>
            <span className="text-[11px] text-stone-400">{ui('দৃষ্টিপাত', 'Spotlight')}</span>
          </div>
          <div className="divide-y divide-stone-200 dark:divide-stone-800">
            {editorDisplay.map((art) => (
              <article
                key={`pick-${art.id}`}
                onClick={() => onNavigate('article', art.slug)}
                className="py-3 first:pt-0 last:pb-0 group cursor-pointer space-y-1"
              >
                <h4 className="text-sm font-bold font-serif text-stone-900 dark:text-stone-100 group-hover:text-rose-800 dark:group-hover:text-rose-400 leading-snug line-clamp-2">
                  {art.title}
                </h4>
                <p className="text-xs text-stone-500 dark:text-stone-400 line-clamp-2 leading-relaxed">
                  {art.excerpt}
                </p>
                <div className="text-[11px] text-stone-400 pt-0.5 flex items-center justify-between">
                  <span>{art.authorName}</span>
                  <span>{formatRelativeBnTime(art.publishedAt)}</span>
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
