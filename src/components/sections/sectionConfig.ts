import type { AdSlot, Article, Category, HomepageSection, PageRoute } from '../../types/news';

/**
 * প্রতিটি হোমপেজ সেকশনের রঙ ও ব্র্যান্ড অ্যাকসেন্ট কনফিগারেশন।
 * যেকোনো ডেভেলপার নতুন ক্যাটাগরি যোগ করলে এখানে তার রঙ যুক্ত করতে পারবেন।
 */
export const SECTION_ACCENT_MAP: Record<string, string> = {
  bangladesh: '#047857',
  national: '#047857',
  politics: '#991b1b',
  international: '#1d4ed8',
  economy: '#b45309',
  business: '#0f766e',
  sports: '#15803d',
  entertainment: '#db2777',
  technology: '#4338ca',
  education: '#0369a1',
  lifestyle: '#be185d',
  health: '#059669',
  crime: '#475569',
  jobs: '#4338ca',
  opinion: '#7c2d12',
  special: '#9f1239',
};

export interface SectionTypeDescriptor {
  type: string;
  label: string;
  componentFile: string;
  description: string;
}

/**
 * ওয়েবসাইটের প্রতিটি সেকশনের ডেভেলপার ম্যাপ — কোন সেকশন কোন ফাইলে রয়েছে তা সহজে বোঝার জন্য।
 */
export const SECTION_TYPE_REGISTRY: Record<string, SectionTypeDescriptor> = {
  hero: {
    type: 'hero',
    label: 'হিরো লিড সেকশন',
    componentFile: 'src/components/sections/HeroLeadSection.tsx',
    description: '১টি বড় লিড নিউজ ও পাশে ৪টি শীর্ষ সংবাদ',
  },
  hero_lead: {
    type: 'hero_lead',
    label: 'হিরো লিড সেকশন',
    componentFile: 'src/components/sections/HeroLeadSection.tsx',
    description: '১টি বড় লিড নিউজ ও পাশে ৪টি শীর্ষ সংবাদ',
  },
  category_grid: {
    type: 'category_grid',
    label: '৪-কলাম গ্রিড সেকশন',
    componentFile: 'src/components/sections/CategoryGridSection.tsx',
    description: '৪ কলামে ছবি ও শিরোনামসহ বিভাগীয় সংবাদ',
  },
  category_split: {
    type: 'category_split',
    label: 'স্প্লিট (বড় কার্ড + তালিকা)',
    componentFile: 'src/components/sections/CategorySplitSection.tsx',
    description: 'বামে ১টি বড় ফিচার্ড সংবাদ ও ডানে ৪টি সংবাদের তালিকা',
  },
  opinion: {
    type: 'opinion',
    label: 'মতামত ও সম্পাদকীয় সেকশন',
    componentFile: 'src/components/sections/CategorySplitSection.tsx',
    description: 'মতামত ও কলামের জন্য স্প্লিট লেআউট',
  },
  two_column_cards: {
    type: 'two_column_cards',
    label: '২-কলাম বড় ফিচার কার্ড',
    componentFile: 'src/components/sections/TwoColumnCardsSection.tsx',
    description: '২ কলামে বড় বর্ডারযুক্ত ফিচার্ড কার্ড',
  },
  trending: {
    type: 'trending',
    label: 'আলোচিত / ট্রেন্ডিং সারি',
    componentFile: 'src/components/sections/TrendingSection.tsx',
    description: 'নম্বরযুক্ত ৪ কলামের ট্রেন্ডিং সংবাদ',
  },
  photo_gallery: {
    type: 'photo_gallery',
    label: 'ফটো গ্যালারি শোকেস',
    componentFile: 'src/components/sections/PhotoGallerySection.tsx',
    description: 'ডার্ক ব্যাকগ্রাউন্ডে ৪ কলামের ফটো ফিচার গ্যালারি',
  },
  video: {
    type: 'video',
    label: 'ভিডিও সংবাদ শোকেস',
    componentFile: 'src/components/sections/VideoSection.tsx',
    description: 'ডার্ক ব্যাকগ্রাউন্ডে ৩ কলামের ভিডিও সংবাদ',
  },
};

export interface SectionRenderProps {
  section: HomepageSection;
  articles: Article[];
  allArticles: Article[];
  category?: Category;
  adSlots: AdSlot[];
  accentColor: string;
  onNavigate: (route: PageRoute, param?: string) => void;
}

/**
 * নির্দিষ্ট বিভাগ/সেকশনের জন্য প্রকাশিত সর্বশেষ সংবাদ ফিল্টার ও সাজানো।
 */
export function getSectionArticles(
  articles: Article[],
  categoryId?: string,
  count = 4
): Article[] {
  const published = articles.filter((a) => a.status === 'published' || !a.status);
  const filtered = categoryId
    ? published.filter(
        (a) =>
          a.categoryId === categoryId ||
          a.categoryId === categoryId.toLowerCase() ||
          a.categoryName === categoryId
      )
    : published;

  const sorted = [...filtered].sort(
    (a, b) =>
      new Date(b.publishedAt || b.updatedAt || 0).getTime() -
      new Date(a.publishedAt || a.updatedAt || 0).getTime()
  );

  if (sorted.length >= count) return sorted.slice(0, count);
  const filler = published.filter((a) => !sorted.some((s) => s.id === a.id));
  return [...sorted, ...filler].slice(0, count);
}

/**
 * হোমপেজের সকল সক্রিয় সেকশন ও অতিরিক্ত অ্যাকটিভ ক্যাটাগরিগুলো অর্ডার অনুযায়ী সাজায়।
 */
export function buildOrderedSections(
  sections: HomepageSection[],
  categories: Category[]
): HomepageSection[] {
  const enabled = sections
    .filter((s) => s.isEnabled)
    .sort((a, b) => a.order - b.order);

  const next = [...enabled];
  let maxOrder = Math.max(...next.map((s) => s.order || 0), 0);

  categories.forEach((cat) => {
    const exists = next.some(
      (s) =>
        s.categoryId === cat.id ||
        s.categoryId === cat.slug ||
        s.title?.toLowerCase() === cat.name.toLowerCase()
    );
    if (!exists && cat.isActive !== false) {
      maxOrder += 1;
      next.push({
        id: `sec-${cat.id}`,
        title: cat.name,
        type: 'category_grid',
        categoryId: cat.id,
        postCount: 4,
        order: maxOrder,
        isEnabled: true,
        adEnabled: true,
        adSlotId: `AD-CAT-${cat.id}`,
      });
    }
  });

  return next.sort((a, b) => a.order - b.order);
}
