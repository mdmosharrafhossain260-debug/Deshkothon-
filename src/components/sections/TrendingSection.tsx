import { Flame } from 'lucide-react';
import type { SectionRenderProps } from './sectionConfig';
import { formatRelativeBnTime, toBn } from '../../utils/bengali';
import { AdBanner } from '../AdBanner';

/**
 * সেকশন: ট্রেন্ডিং / আলোচিত সংবাদের নম্বরযুক্ত সারি (`type: "trending"`)
 * এডিট করতে: কার্ড সংখ্যা বা অ্যাকসেন্ট রঙ পরিবর্তন করুন।
 */
export function TrendingSection({
  section,
  articles,
  adSlots,
  onNavigate,
}: SectionRenderProps) {
  const showAd =
    section.adEnabled !== false &&
    (() => {
      const slotId = section.adSlotId || 'AD-02';
      const found = adSlots.find((s) => s.id === slotId);
      return !(found && !found.isEnabled);
    })();

  return (
    <section className="space-y-3 pt-1.5 border-t border-stone-200 dark:border-stone-800">
      {showAd && <AdBanner slotId={section.adSlotId || 'AD-02'} adSlots={adSlots} />}
      <div className="flex items-center gap-2 border-b-2 border-amber-500 pb-2">
        <Flame className="w-5 h-5 text-amber-500" />
        <h2 className="text-xl font-bold font-serif text-stone-900 dark:text-stone-100">
          {section.title}
        </h2>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {articles.slice(0, 4).map((art, i) => (
          <article
            key={art.id}
            onClick={() => onNavigate('article', art.slug)}
            className="p-4 bg-white dark:bg-stone-900 rounded-xs border border-stone-200 dark:border-stone-800 cursor-pointer hover:border-amber-500 transition-colors flex gap-3 items-start"
          >
            <span className="font-serif font-bold text-2xl text-amber-600/90 shrink-0 tabular-nums">
              {toBn(i + 1)}
            </span>
            <div className="space-y-1 min-w-0">
              <h4 className="text-sm font-bold font-serif line-clamp-2 leading-snug hover:text-rose-800 dark:hover:text-rose-400">
                {art.title}
              </h4>
              <span className="text-[11px] text-stone-400 block">
                {formatRelativeBnTime(art.publishedAt)}
              </span>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
