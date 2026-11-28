import type { SectionRenderProps } from './sectionConfig';
import { formatRelativeBnTime } from '../../utils/bengali';
import { AdBanner } from '../AdBanner';
import { SectionHeader } from '../ArticleCards';
import { NewsImage } from '../NewsImage';

/**
 * সেকশন: ৪-কলাম ক্যাটাগরি গ্রিড (`type: "category_grid"`)
 * এডিট করতে: কলাম সংখ্যা, কার্ডের স্টাইল বা উপ-বিভাগ ফিল্টার পরিবর্তন করুন।
 */
export function CategoryGridSection({
  section,
  articles,
  category,
  adSlots,
  accentColor,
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
      <SectionHeader
        title={section.title}
        subCategories={category?.subCategories?.filter((s) => s.showInMenu).slice(0, 4)}
        onSelectSub={(subId) => {
          const found = category?.subCategories?.find((s) => s.id === subId);
          onNavigate('search', found?.name || section.title);
        }}
        onViewAll={() => category && onNavigate('category', category.slug)}
        accentColor={accentColor}
      />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {articles.slice(0, 4).map((art) => (
          <article
            key={art.id}
            onClick={() => onNavigate('article', art.slug)}
            className="group cursor-pointer space-y-2"
          >
            <div className="aspect-16/10 w-full overflow-hidden bg-stone-100 dark:bg-stone-800 rounded-xs">
              <NewsImage
                src={art.featuredImage}
                alt={art.title}
                className="w-full h-full object-cover group-hover:scale-103 transition-transform duration-300"
              />
            </div>
            <h4 className="text-sm sm:text-base font-bold font-serif line-clamp-2 leading-snug group-hover:text-rose-800 dark:group-hover:text-rose-400">
              {art.title}
            </h4>
            <p className="text-xs text-stone-500 dark:text-stone-400 line-clamp-2 leading-relaxed">
              {art.excerpt}
            </p>
            <span className="text-[11px] text-stone-400 block">
              {formatRelativeBnTime(art.publishedAt)}
            </span>
          </article>
        ))}
      </div>
    </section>
  );
}
