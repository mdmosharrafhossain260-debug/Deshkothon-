import { useMemo } from 'react';
import type { AdSlot, Article, Category, HomepageSection, PageRoute } from '../types/news';
import { AdBanner } from './AdBanner';
import {
  buildOrderedSections,
  CategorySplitSection,
  ClosingBroadsheetSection,
  getSectionArticles,
  SECTION_ACCENT_MAP,
  SECTION_RENDERERS,
} from './sections';

interface HomePageProps {
  articles: Article[];
  categories: Category[];
  adSlots: AdSlot[];
  sections: HomepageSection[];
  onNavigate: (route: PageRoute, param?: string) => void;
}

/**
 * হোমপেজ অর্কেস্ট্রেটর — প্রতিটি সেকশন আলাদা ফাইলে `src/components/sections/` ফোল্ডারে সাজানো আছে।
 * যেকোনো সেকশন এডিট বা আপডেট করতে সংশ্লিষ্ট সেকশন ফাইলটি পরিবর্তন করলেই হবে।
 */
export function HomePage({
  articles,
  categories,
  adSlots,
  sections,
  onNavigate,
}: HomePageProps) {
  const orderedSections = useMemo(
    () => buildOrderedSections(sections, categories),
    [sections, categories]
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-1 pb-4 sm:pt-1.5 sm:pb-6 space-y-5">
      <AdBanner slotId="AD-01" adSlots={adSlots} />

      <div className="space-y-5">
        {orderedSections.map((section) => {
          const sectionArticles = getSectionArticles(
            articles,
            section.categoryId,
            section.postCount || 4
          );
          if (sectionArticles.length === 0) return null;

          const category = categories.find(
            (c) => c.id === section.categoryId || c.slug === section.categoryId
          );
          const accentColor = SECTION_ACCENT_MAP[section.categoryId || ''] || '#881337';
          const SectionComponent = SECTION_RENDERERS[section.type] || CategorySplitSection;

          return (
            <SectionComponent
              key={section.id}
              section={section}
              articles={sectionArticles}
              allArticles={articles}
              category={category}
              adSlots={adSlots}
              accentColor={accentColor}
              onNavigate={onNavigate}
            />
          );
        })}
      </div>

      <ClosingBroadsheetSection
        articles={articles}
        adSlots={adSlots}
        onNavigate={onNavigate}
      />

      <AdBanner slotId="AD-08" adSlots={adSlots} className="-mt-2!" />
    </div>
  );
}
