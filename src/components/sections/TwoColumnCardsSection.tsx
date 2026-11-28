import type { SectionRenderProps } from './sectionConfig';
import { formatRelativeBnTime } from '../../utils/bengali';
import { AdBanner } from '../AdBanner';
import { SectionHeader } from '../ArticleCards';
import { NewsImage } from '../NewsImage';

/**
 * সেকশন: ২-কলাম বড় ফিচার কার্ড (`type: "two_column_cards"`)
 * এডিট করতে: কার্ড ডিজাইন, গ্যাপ বা প্রদর্শিত কার্ড সংখ্যা পরিবর্তন করুন।
 */
export function TwoColumnCardsSection({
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
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {articles.slice(0, 2).map((art) => (
          <article
            key={art.id}
            onClick={() => onNavigate('article', art.slug)}
            className="group cursor-pointer bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xs overflow-hidden shadow-2xs hover:shadow-sm transition-shadow"
          >
            <div className="aspect-16/10 w-full overflow-hidden bg-stone-100 dark:bg-stone-800">
              <NewsImage
                src={art.featuredImage}
                alt={art.title}
                className="w-full h-full object-cover group-hover:scale-102 transition-transform duration-300"
              />
            </div>
            <div className="p-4 space-y-2">
              <span className="text-[11px] font-semibold text-rose-800 dark:text-rose-400">
                {art.categoryName}
              </span>
              <h3 className="text-lg font-bold font-serif leading-snug group-hover:text-rose-800 dark:group-hover:text-rose-400">
                {art.title}
              </h3>
              <p className="text-xs text-stone-600 dark:text-stone-400 line-clamp-2 leading-relaxed">
                {art.excerpt}
              </p>
              <span className="text-[11px] text-stone-400 block pt-1">
                {formatRelativeBnTime(art.publishedAt)}
              </span>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
