import { Film } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import type { SectionRenderProps } from './sectionConfig';
import { AdBanner } from '../AdBanner';
import { VideoFeatureCard } from '../ArticleCards';

/**
 * সেকশন: ভিডিও সংবাদ শোকেস (`type: "video"`)
 * এডিট করতে: ভিডিও কার্ড কলাম বা থিম স্টাইল পরিবর্তন করুন।
 */
export function VideoSection({
  section,
  articles,
  adSlots,
  onNavigate,
}: SectionRenderProps) {
  const { ui } = useLanguage();
  const showAd =
    section.adEnabled !== false &&
    (() => {
      const slotId = section.adSlotId || 'AD-19';
      const found = adSlots.find((s) => s.id === slotId);
      return !(found && !found.isEnabled);
    })();

  return (
    <section className="space-y-3 pt-1.5 border-t border-stone-200 dark:border-stone-800">
      {showAd && <AdBanner slotId={section.adSlotId || 'AD-19'} adSlots={adSlots} />}
      <div className="bg-[#12141a] text-white p-5 sm:p-7 rounded-xs space-y-5">
        <div className="flex items-center justify-between border-b border-stone-800 pb-3">
          <div className="flex items-center gap-2">
            <Film className="w-5 h-5 text-red-500" />
            <h2 className="text-xl sm:text-2xl font-bold font-serif text-white">
              {section.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('video')}
            className="px-3 py-1.5 bg-red-800 hover:bg-red-700 text-xs rounded transition-colors cursor-pointer"
          >
            {ui('সব ভিডিও', 'All Videos')}
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {articles.slice(0, 3).map((art) => (
            <VideoFeatureCard
              key={`video-${art.id}`}
              article={art}
              onClick={() => onNavigate('article', art.slug)}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
