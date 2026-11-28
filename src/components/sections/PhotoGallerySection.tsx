import { Camera } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import type { SectionRenderProps } from './sectionConfig';
import { AdBanner } from '../AdBanner';
import { PhotoFeatureCard } from '../ArticleCards';

/**
 * সেকশন: ফটো গ্যালারি শোকেস (`type: "photo_gallery"`)
 * এডিট করতে: ডার্ক ব্যাকগ্রাউন্ড থিম বা প্রদর্শিত ছবির সংখ্যা পরিবর্তন করুন।
 */
export function PhotoGallerySection({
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
      <div className="bg-stone-900 text-white p-5 sm:p-7 rounded-xs space-y-5">
        <div className="flex items-center justify-between border-b border-stone-800 pb-3">
          <div className="flex items-center gap-2">
            <Camera className="w-5 h-5 text-rose-500" />
            <h2 className="text-xl sm:text-2xl font-bold font-serif text-white">
              {section.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('photo-gallery')}
            className="px-3 py-1.5 bg-rose-900 hover:bg-rose-800 text-xs rounded transition-colors cursor-pointer"
          >
            {ui('সব ছবি দেখুন', 'View All Photos')}
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {articles.slice(0, 4).map((art) => (
            <PhotoFeatureCard
              key={`photo-${art.id}`}
              article={art}
              onClick={() => onNavigate('article', art.slug)}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
