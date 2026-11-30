import { useEffect, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Clock,
  Film,
  Filter,
  Mail,
  MapPin,
  Phone,
  Play,
  Search,
  X,
} from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import type { AdSlot, Article, BreakingNewsItem, Category, PageRoute } from '../types/news';
import { formatRelativeBnTime, toBn } from '../utils/bengali';
import { AdBanner } from './AdBanner';
import { GridCard, HorizontalCard, LeadCard } from './ArticleCards';
import { NewsImage } from './NewsImage';

export function CategoryPage({
  category,
  articles,
  adSlots,
  onNavigate,
}: {
  category: Category;
  articles: Article[];
  adSlots: AdSlot[];
  onNavigate: (route: PageRoute, param?: string) => void;
}) {
  const { ui } = useLanguage();
  const [selectedSub, setSelectedSub] = useState<string>('all');

  useEffect(() => {
    setSelectedSub('all');
  }, [category.id]);

  const subLower = selectedSub.toLowerCase();
  const filtered =
    selectedSub === 'all'
      ? articles
      : articles.filter(
          (a) =>
            a.title.toLowerCase().includes(subLower) ||
            a.excerpt.toLowerCase().includes(subLower) ||
            a.tags.some((t) => t.toLowerCase().includes(subLower))
        );

  const displayList = filtered.length > 0 ? filtered : articles;
  const lead = displayList[0];
  const rest = displayList.slice(1);
  const firstRowPair = rest.slice(0, 3);
  const remaining = rest.slice(3);
  const twoRowChunks: Article[][] = [];
  for (let i = 0; i < remaining.length; i += 6) {
    twoRowChunks.push(remaining.slice(i, i + 6));
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-1.5 pb-6 sm:pt-2 sm:pb-8 space-y-4">
      <AdBanner slotId="AD-02" adSlots={adSlots} />

      <div className="border-b-2 border-stone-200 dark:border-stone-800 pb-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="text-xs font-semibold text-rose-800 dark:text-rose-400 block mb-1">
            {ui('সংবাদ বিভাগ', 'News Category')}
          </span>
          <h1 className="text-3xl sm:text-4xl font-bold font-serif text-stone-950 dark:text-stone-50">
            {category.name}
          </h1>
          {category.description && (
            <p className="text-xs sm:text-sm text-stone-500 dark:text-stone-400 mt-1">
              {category.description}
            </p>
          )}
        </div>

        {category.subCategories && category.subCategories.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedSub('all')}
              className={`px-3 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${
                selectedSub === 'all'
                  ? 'bg-rose-900 text-white'
                  : 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 hover:bg-stone-200'
              }`}
            >
              {ui('সব খবর', 'All News')}
            </button>
            {category.subCategories.map((sub) => (
              <button
                key={sub.id}
                type="button"
                onClick={() => setSelectedSub(sub.name)}
                className={`px-3 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${
                  selectedSub === sub.name
                    ? 'bg-rose-900 text-white'
                    : 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 hover:bg-stone-200'
                }`}
              >
                {sub.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Ad directly below Category header */}
      <AdBanner slotId="AD-CAT-TOP" adSlots={adSlots} />

      {lead ? (
        <div className="space-y-6">
          <LeadCard article={lead} onClick={() => onNavigate('article', lead.slug)} />
          {firstRowPair.length > 0 && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {firstRowPair.map((art) => (
                  <GridCard
                    key={art.id}
                    article={art}
                    onClick={() => onNavigate('article', art.slug)}
                  />
                ))}
              </div>
              <AdBanner slotId="AD-CAT-ROW" adSlots={adSlots} className="-mt-1!" />
            </>
          )}
          {twoRowChunks.map((chunk, chunkIdx) => (
            <div key={`cat-chunk-${chunkIdx}`} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {chunk.map((art) => (
                  <GridCard
                    key={art.id}
                    article={art}
                    onClick={() => onNavigate('article', art.slug)}
                  />
                ))}
              </div>
              <AdBanner slotId="AD-CAT-ROW" adSlots={adSlots} className="-mt-1!" />
            </div>
          ))}
        </div>
      ) : (
        <div className="text-center py-16 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xs">
          <p className="text-sm text-stone-500">
            {ui(
              'এই বিভাগে এখনো কোনো সংবাদ প্রকাশিত হয়নি।',
              'No articles have been published in this category yet.'
            )}
          </p>
        </div>
      )}

      {firstRowPair.length === 0 && <AdBanner slotId="AD-08" adSlots={adSlots} />}
    </div>
  );
}

export function LatestPage({
  articles,
  adSlots,
  onNavigate,
}: {
  articles: Article[];
  adSlots: AdSlot[];
  onNavigate: (route: PageRoute, param?: string) => void;
}) {
  const { ui } = useLanguage();
  const [page, setPage] = useState(1);
  const perPage = 100;

  const sorted = [...articles].sort(
    (a, b) =>
      new Date(b.publishedAt || 0).getTime() - new Date(a.publishedAt || 0).getTime()
  );

  const topLead = sorted[0];
  const quickHeadlines = sorted.slice(1, 5);
  const listSource = sorted.slice(1);
  const totalPages = Math.max(1, Math.ceil(listSource.length / perPage));
  const paginated = listSource.slice((page - 1) * perPage, page * perPage);

  const latestRowChunks: Article[][] = [];
  for (let i = 0; i < paginated.length; i += 8) {
    latestRowChunks.push(paginated.slice(i, i + 8));
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-1.5 pb-6 sm:pt-2 sm:pb-8 space-y-4">
      {/* Ad directly below Breaking News */}
      <AdBanner slotId="AD-LATEST-TOP" adSlots={adSlots} />

      <div className="border-b-2 border-stone-200 dark:border-stone-800 pb-4 flex items-center justify-between">
        <h1 className="text-3xl font-bold font-serif text-stone-950 dark:text-stone-50">
          {ui('সর্বশেষ সংবাদ', 'Latest News')}
        </h1>
      </div>

      {topLead && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pb-2">
          <div className="lg:col-span-8">
            <div
              className="relative group cursor-pointer"
              onClick={() => onNavigate('article', topLead.slug)}
            >
              <div className="relative aspect-16/9 w-full overflow-hidden rounded-xs bg-stone-100 dark:bg-stone-800 border border-stone-200 dark:border-stone-800">
                <NewsImage
                  src={topLead.featuredImage}
                  alt={topLead.title}
                  priority
                  className="w-full h-full object-cover group-hover:scale-102 transition-transform duration-500"
                />
                <div className="absolute top-3 left-3 bg-rose-800 text-white text-[11px] font-bold px-2.5 py-1 rounded shadow flex items-center gap-1">
                  <Clock className="w-3 h-3 text-amber-300" />
                  <span>
                    {ui('সর্বশেষ প্রকাশ:', 'Published:')} {formatRelativeBnTime(topLead.publishedAt)}
                  </span>
                </div>
              </div>
              <div className="pt-3">
                <span className="text-xs font-bold text-rose-700 dark:text-rose-400 block mb-1">
                  {topLead.categoryName}
                </span>
                <h2 className="text-2xl sm:text-3xl font-bold font-serif text-stone-900 dark:text-stone-100 group-hover:text-rose-800 dark:group-hover:text-rose-400 leading-snug">
                  {topLead.title}
                </h2>
                <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-300 line-clamp-3 mt-2">
                  {topLead.excerpt}
                </p>
                <div className="text-[11px] text-stone-400 pt-2 flex items-center gap-3 tabular-nums">
                  <span>{topLead.authorName}</span>
                  <span>·</span>
                  <span>
                    {toBn(topLead.readingTimeMinutes)} {ui('মিনিট পাঠ', 'min read')}
                  </span>
                  <span>·</span>
                  <span>
                    {toBn(topLead.viewCount)} {ui('বার পঠিত', 'views')}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-4 space-y-3 divide-y divide-stone-200 dark:divide-stone-800">
            <h3 className="text-xs font-bold text-stone-500 pb-1">
              {ui('তাত্ক্ষণিক শিরোনাম', 'Top Headlines')}
            </h3>
            {quickHeadlines.map((art) => (
              <div
                key={`side-${art.id}`}
                onClick={() => onNavigate('article', art.slug)}
                className="pt-3 first:pt-0 group cursor-pointer space-y-1.5"
              >
                <span className="text-[11px] text-rose-700 dark:text-rose-400 font-semibold block">
                  {art.categoryName} · {formatRelativeBnTime(art.publishedAt)}
                </span>
                <h4 className="text-sm font-bold font-serif text-stone-900 dark:text-stone-100 group-hover:text-rose-800 dark:group-hover:text-rose-400 leading-snug">
                  {art.title}
                </h4>
                <p className="text-xs text-stone-500 line-clamp-2">{art.excerpt}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      <AdBanner slotId="AD-02" adSlots={adSlots} className="-mt-1!" />

      <div className="space-y-4 pt-2">
        <h3 className="text-lg font-bold font-serif text-stone-900 dark:text-stone-100 border-b border-stone-200 dark:border-stone-800 pb-2">
          {ui('ক্রমবর্ধমান সর্বশেষ সংবাদ তালিকা', 'Chronological News Feed')}
        </h3>
        {latestRowChunks.map((chunk, chunkIdx) => (
          <div key={`latest-chunk-${chunkIdx}`} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
              {chunk.map((art) => (
                <GridCard
                  key={art.id}
                  article={art}
                  showExcerpt
                  onClick={() => onNavigate('article', art.slug)}
                />
              ))}
            </div>
            <AdBanner slotId="AD-LATEST-ROW" adSlots={adSlots} className="-mt-1!" />
          </div>
        ))}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 pt-8 border-t border-stone-200 dark:border-stone-800">
          <button
            type="button"
            disabled={page === 1}
            onClick={() => {
              setPage((p) => Math.max(1, p - 1));
              window.scrollTo({ top: 300, behavior: 'smooth' });
            }}
            className="px-3 py-1.5 text-xs bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 rounded disabled:opacity-40 hover:bg-stone-200 cursor-pointer"
          >
            {ui('পূর্ববর্তী পাতা', 'Previous Page')}
          </button>
          <span className="text-xs text-stone-600 dark:text-stone-400 px-3 tabular-nums">
            {ui('পাতা', 'Page')} {toBn(page)} / {toBn(totalPages)}
          </span>
          <button
            type="button"
            disabled={page === totalPages}
            onClick={() => {
              setPage((p) => Math.min(totalPages, p + 1));
              window.scrollTo({ top: 300, behavior: 'smooth' });
            }}
            className="px-3 py-1.5 text-xs bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 rounded disabled:opacity-40 hover:bg-stone-200 cursor-pointer"
          >
            {ui('পরবর্তী পাতা', 'Next Page')}
          </button>
        </div>
      )}

      {latestRowChunks.length === 0 && <AdBanner slotId="AD-08" adSlots={adSlots} />}
    </div>
  );
}

export function SearchPage({
  initialQuery = '',
  articles,
  categories,
  adSlots = [],
  onNavigate,
}: {
  initialQuery?: string;
  articles: Article[];
  categories: Category[];
  adSlots?: AdSlot[];
  onNavigate: (route: PageRoute, param?: string) => void;
}) {
  const { lang, ui, t } = useLanguage();
  const [query, setQuery] = useState(initialQuery);
  const [catFilter, setCatFilter] = useState('all');

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  const popularKeywords =
    lang === 'bn'
      ? ['মেট্রোরেল', 'সংসদ', 'ক্রিকেট', 'চট্টগ্রাম বন্দর', 'বাজেট', 'আইসিটি', 'জলবায়ু']
      : ['Metro Rail', 'Parliament', 'Cricket', 'Chattogram Port', 'Budget', 'ICT', 'Climate'].map(
          (kw) => (lang === 'en' ? kw : t(kw))
        );

  const results = articles.filter((art) => {
    const q = query.toLowerCase().trim();
    const matchText =
      !q ||
      art.title.toLowerCase().includes(q) ||
      art.excerpt.toLowerCase().includes(q) ||
      art.tags.some((t) => t.toLowerCase().includes(q)) ||
      art.authorName.toLowerCase().includes(q) ||
      art.categoryName.toLowerCase().includes(q);
    const matchCat = catFilter === 'all' || art.categoryId === catFilter;
    return matchText && matchCat;
  });

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-2 pb-8 space-y-6">
      <AdBanner slotId="AD-02" adSlots={adSlots} />
      <div className="border-b border-stone-200 dark:border-stone-800 pb-4">
        <h1 className="text-2xl sm:text-3xl font-bold font-serif text-stone-900 dark:text-stone-100 mb-4">
          {ui('সংবাদ অনুসন্ধান', 'Search News')}
        </h1>
        <div className="relative">
          <Search className="absolute left-3.5 top-3.5 w-5 h-5 text-stone-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={ui(
              'শিরোনাম, মূল শব্দ, বিষয় বা প্রতিবেদকের নাম লিখুন...',
              'Search headlines, keywords, topics, or reporter names...'
            )}
            className="w-full pl-11 pr-10 py-3 bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 rounded text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-rose-800"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-3.5 top-3.5 text-stone-400 hover:text-stone-600 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2 mt-3 text-xs text-stone-500">
          <span className="font-semibold text-stone-700 dark:text-stone-300">
            {ui('জনপ্রিয় বিষয়:', 'Trending Topics:')}
          </span>
          {popularKeywords.map((kw) => (
            <button
              key={kw}
              type="button"
              onClick={() => setQuery(kw)}
              className="px-2 py-0.5 bg-stone-100 dark:bg-stone-800 hover:bg-rose-50 hover:text-rose-900 rounded transition-colors cursor-pointer"
            >
              #{kw}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
        <span className="text-xs font-semibold text-stone-500 flex items-center gap-1 shrink-0">
          <Filter className="w-3.5 h-3.5" />
          <span>{ui('বিভাগ:', 'Category:')}</span>
        </span>
        <button
          type="button"
          onClick={() => setCatFilter('all')}
          className={`px-3 py-1 rounded text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
            catFilter === 'all'
              ? 'bg-rose-900 text-white'
              : 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 hover:bg-stone-200'
          }`}
        >
          {ui('সব বিভাগ', 'All Categories')}
        </button>
        {categories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setCatFilter(cat.id)}
            className={`px-3 py-1 rounded text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
              catFilter === cat.id
                ? 'bg-rose-900 text-white'
                : 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 hover:bg-stone-200'
            }`}
          >
            {cat.name}
          </button>
        ))}
      </div>

      <div className="flex items-center justify-between text-xs text-stone-500 pb-2">
        <span>
          {ui('ফলাফল:', 'Results:')}{' '}
          <strong className="text-stone-800 dark:text-stone-200 tabular-nums">
            {toBn(results.length)}
          </strong>{' '}
          {ui('টি সংবাদ পাওয়া গেছে', 'articles found')}
        </span>
      </div>

      <div className="space-y-4">
        {results.length === 0 ? (
          <div className="text-center py-16 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xs">
            <p className="text-stone-500 text-sm">
              {ui(
                `দুঃখিত, “${query}” দিয়ে কোনো সংবাদ খুঁজে পাওয়া যায়নি।`,
                `Sorry, no articles found matching "${query}".`
              )}
            </p>
            <p className="text-xs text-stone-400 mt-1">
              {ui('অন্য কোনো শব্দ বা বিষয়ে অনুসন্ধান করুন।', 'Try searching with another keyword or topic.')}
            </p>
          </div>
        ) : (
          results.map((art) => (
            <HorizontalCard
              key={art.id}
              article={art}
              onClick={() => onNavigate('article', art.slug)}
            />
          ))
        )}
      </div>
    </div>
  );
}

export function PhotoGalleryPage({
  articles,
  adSlots = [],
}: {
  articles: Article[];
  adSlots?: AdSlot[];
}) {
  const { ui } = useLanguage();
  const [selectedPhoto, setSelectedPhoto] = useState<{
    url: string;
    title: string;
    caption: string;
    photographer: string;
  } | null>(null);

  const photoItems = articles.filter((a) => a.featuredImage).slice(0, 24);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-2 pb-8 space-y-6">
      <AdBanner slotId="AD-02" adSlots={adSlots} />
      <div className="border-b border-stone-200 dark:border-stone-800 pb-4">
        <span className="text-xs font-bold text-rose-800 dark:text-rose-400 block mb-1">
          {ui('ফটোগ্রাফিক জার্নালিজম', 'Photojournalism')}
        </span>
        <h1 className="text-3xl font-bold font-serif text-stone-900 dark:text-stone-100 flex items-center gap-2">
          <Camera className="w-7 h-7 text-rose-800" />
          <span>{ui('ফটো গ্যালারি ও চিত্রভাষ্য', 'Photo Gallery & Visual Stories')}</span>
        </h1>
        <p className="text-xs sm:text-sm text-stone-500 mt-1">
          {ui(
            'ক্যামেরার লেন্সে ধরা পড়া বাংলাদেশ ও বিশ্বের আলোচিত মুহূর্ত',
            'Defining moments from Bangladesh and around the world captured through the lens'
          )}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
        {photoItems.map((art) => (
          <div
            key={art.id}
            onClick={() =>
              setSelectedPhoto({
                url: art.featuredImage,
                title: art.title,
                caption: art.imageCaption || art.excerpt,
                photographer: art.imagePhotographer || ui('সংবাদী ফটো', 'Sangbadi Photo'),
              })
            }
            className="group cursor-pointer bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xs overflow-hidden transition-all hover:shadow-md"
          >
            <div className="aspect-16/10 w-full overflow-hidden bg-stone-100 dark:bg-stone-800 relative">
              <NewsImage
                src={art.featuredImage}
                alt={art.title}
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
              <span className="absolute bottom-2 right-2 bg-black/75 text-white text-[11px] px-2 py-0.5 rounded">
                {ui('ছবি দেখুন', 'View Photo')}
              </span>
            </div>
            <div className="p-3.5 space-y-1">
              <span className="text-[11px] font-bold text-rose-800 dark:text-rose-400">
                {art.categoryName}
              </span>
              <h3 className="text-sm font-bold font-serif text-stone-900 dark:text-stone-100 group-hover:text-rose-800 transition-colors">
                {art.title}
              </h3>
            </div>
          </div>
        ))}
      </div>

      {selectedPhoto && (
        <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="relative max-w-4xl w-full bg-stone-950 text-white rounded-xs overflow-hidden border border-stone-800">
            <button
              type="button"
              onClick={() => setSelectedPhoto(null)}
              className="absolute top-3 right-3 p-2 bg-black/70 rounded-full text-white hover:bg-rose-900 transition-colors z-10 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="aspect-16/9 w-full bg-black flex items-center justify-center">
              <NewsImage
                src={selectedPhoto.url}
                alt={selectedPhoto.title}
                className="max-h-full max-w-full object-contain"
              />
            </div>
            <div className="p-4 sm:p-6 bg-stone-900 space-y-2">
              <h2 className="text-lg sm:text-xl font-bold font-serif">{selectedPhoto.title}</h2>
              <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">
                {selectedPhoto.caption}
              </p>
              <span className="text-[11px] text-stone-400 block pt-1">
                {ui('আলোকচিত্রী:', 'Photographer:')} {selectedPhoto.photographer}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function VideoPage({
  articles,
  adSlots = [],
  onNavigate,
}: {
  articles: Article[];
  adSlots?: AdSlot[];
  onNavigate: (route: PageRoute, param?: string) => void;
}) {
  const { ui } = useLanguage();
  const videoItems = articles.slice(0, 16);
  const [featured, setFeatured] = useState<Article | undefined>(videoItems[0]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-2 pb-8 space-y-8">
      <AdBanner slotId="AD-02" adSlots={adSlots} />
      <div className="border-b border-stone-200 dark:border-stone-800 pb-4">
        <span className="text-xs font-bold text-rose-800 dark:text-rose-400 block mb-1">
          {ui('মাল্টিমিডিয়া ডেস্ক', 'Multimedia Desk')}
        </span>
        <h1 className="text-3xl font-bold font-serif text-stone-900 dark:text-stone-100 flex items-center gap-2">
          <Film className="w-7 h-7 text-rose-800" />
          <span>{ui('ভিডিও সংবাদ ও বিশেষ প্রতিবেদন', 'Video News & Special Reports')}</span>
        </h1>
      </div>

      {featured && (
        <div className="bg-black rounded-xs overflow-hidden border border-stone-800 text-white">
          <div className="aspect-16/9 w-full relative bg-stone-950 flex items-center justify-center">
            <NewsImage
              src={featured.featuredImage}
              alt={featured.title}
              className="w-full h-full object-cover opacity-75"
            />
            <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
              <button
                type="button"
                onClick={() => onNavigate('article', featured.slug)}
                className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-rose-700/90 text-white flex items-center justify-center shadow-2xl hover:scale-110 transition-transform cursor-pointer"
                title={ui('বিস্তারিত প্রতিবেদন দেখুন', 'Read full report')}
              >
                <Play className="w-8 h-8 fill-current ml-1" />
              </button>
            </div>
          </div>
          <div className="p-4 sm:p-6 bg-stone-900">
            <span className="text-xs font-bold text-rose-400">{featured.categoryName}</span>
            <h2 className="text-xl sm:text-2xl font-bold font-serif mt-1 mb-2">
              {featured.title}
            </h2>
            <p className="text-xs sm:text-sm text-stone-400 leading-relaxed max-w-4xl">
              {featured.excerpt}
            </p>
          </div>
        </div>
      )}

      <div className="space-y-3">
        <h3 className="text-lg font-bold font-serif text-stone-900 dark:text-stone-100">
          {ui('আরও ভিডিও প্রতিবেদন', 'More Video Reports')}
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {videoItems.map((art) => (
            <div
              key={art.id}
              onClick={() => setFeatured(art)}
              className={`group cursor-pointer bg-white dark:bg-stone-900 border rounded-xs overflow-hidden transition-all ${
                featured?.id === art.id
                  ? 'border-rose-800 ring-1 ring-rose-800'
                  : 'border-stone-200 dark:border-stone-800 hover:border-stone-400'
              }`}
            >
              <div className="relative aspect-16/9 w-full bg-black">
                <NewsImage
                  src={art.featuredImage}
                  alt={art.title}
                  className="w-full h-full object-cover opacity-85 group-hover:scale-102 transition-transform duration-300"
                />
                <div className="absolute inset-0 bg-black/20 flex items-center justify-center">
                  <div className="w-9 h-9 rounded-full bg-rose-600/90 text-white flex items-center justify-center">
                    <Play className="w-4 h-4 fill-current ml-0.5" />
                  </div>
                </div>
              </div>
              <div className="p-3">
                <span className="text-[11px] font-bold text-rose-800 dark:text-rose-400">
                  {art.categoryName}
                </span>
                <h4 className="text-xs sm:text-sm font-bold font-serif text-stone-900 dark:text-stone-100 mt-1">
                  {art.title}
                </h4>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function BreakingPage({
  items,
  adSlots = [],
  onNavigate,
}: {
  items: BreakingNewsItem[];
  adSlots?: AdSlot[];
  onNavigate: (route: PageRoute, param?: string) => void;
}) {
  const { ui } = useLanguage();
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-2 pb-8 space-y-6">
      <AdBanner slotId="AD-02" adSlots={adSlots} />
      <div className="border-b border-stone-200 dark:border-stone-800 pb-3 flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-3xl font-bold font-serif text-stone-900 dark:text-stone-100">
          {ui('সকল ব্রেকিং নিউজ', 'All Breaking News')}
        </h1>
        <span className="text-xs font-semibold px-2.5 py-1 rounded bg-rose-50 dark:bg-rose-950/50 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-900">
          {ui('প্রকাশের পরবর্তী ৬ ঘণ্টা স্বয়ংক্রিয়ভাবে প্রদর্শিত হয়', 'Auto-displayed for 6 hours after publishing')}
        </span>
      </div>
      {items.length === 0 ? (
        <div className="p-8 text-center bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xs text-sm text-stone-500">
          {ui(
            'গত ৬ ঘণ্টার মধ্যে কোনো নতুন ব্রেকিং সংবাদ প্রকাশিত হয়নি। নতুন সংবাদ পোস্ট হলেই এখানে স্বয়ংক্রিয়ভাবে দেখাবে।',
            'No new breaking news has been published in the last 6 hours. Newly posted articles will appear here automatically.'
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((item) => (
            <div
              key={item.id}
              onClick={() => item.articleSlug && onNavigate('article', item.articleSlug)}
              className="p-4 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xs cursor-pointer hover:border-rose-800 transition-colors"
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="text-xs font-bold text-rose-800">
                  {ui('ব্রেকিং নিউজ', 'Breaking News')}
                </span>
                {item.startTime && (
                  <span className="text-[11px] text-stone-500 font-mono">
                    {new Date(item.startTime).toLocaleTimeString('bn-BD', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                )}
              </div>
              <h2 className="text-lg font-bold font-serif text-stone-900 dark:text-stone-100">
                {item.title}
              </h2>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function StaticPage({
  type,
}: {
  type: 'about' | 'contact' | 'editorial' | 'corrections' | 'privacy' | 'terms' | 'ad-policy';
}) {
  const { lang, ui, t } = useLanguage();
  const [sent, setSent] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');

  if (type === 'contact') {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-6">
        <div className="border-b border-stone-200 dark:border-stone-800 pb-4">
          <span className="text-xs font-bold text-rose-800 dark:text-rose-400 block mb-1">
            {ui('সংবাদী প্রাতিষ্ঠানিক', 'Sangbadi Corporate')}
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold font-serif text-stone-900 dark:text-stone-100">
            {ui('যোগাযোগ ও বিজ্ঞাপন', 'Contact & Advertising')}
          </h1>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 bg-white dark:bg-stone-900 p-6 sm:p-8 border border-stone-200 dark:border-stone-800 rounded-xs">
          <div className="space-y-4 text-sm text-stone-700 dark:text-stone-300">
            <h3 className="text-lg font-bold font-serif text-stone-900 dark:text-stone-100">
              {ui('বার্তা কক্ষ ও প্রধান কার্যালয়', 'Newsroom & Head Office')}
            </h3>
            <p className="flex items-start gap-2.5">
              <MapPin className="w-4 h-4 text-rose-800 shrink-0 mt-1" />
              <span>
                {ui(
                  'প্লট #১২, বীর উত্তম সিআর দত্ত রোড, কারওয়ান বাজার, ঢাকা-১২১৫, বাংলাদেশ',
                  'Plot #12, Bir Uttam CR Datta Road, Karwan Bazar, Dhaka-1215, Bangladesh'
                )}
              </span>
            </p>
            <p className="flex items-center gap-2.5">
              <Phone className="w-4 h-4 text-rose-800 shrink-0" />
              <span>{ui('+৮৮০ ২ ৯৮৭৬৫৪৩', '+880 2 9876543')}</span>
            </p>
            <p className="flex items-center gap-2.5">
              <Mail className="w-4 h-4 text-rose-800 shrink-0" />
              <span>contact@sangbadi.com</span>
            </p>
          </div>

          <div>
            {sent ? (
              <div className="p-4 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 rounded text-emerald-800 dark:text-emerald-300 text-sm flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 shrink-0" />
                <span>
                  {ui(
                    'ধন্যবাদ! আপনার বার্তাটি আমাদের কাছে পৌঁছেছে।',
                    'Thank you! Your message has been received.'
                  )}
                </span>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setSent(true);
                  setName('');
                  setEmail('');
                  setMessage('');
                }}
                className="space-y-3"
              >
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={ui('আপনার নাম *', 'Your Name *')}
                  className="w-full text-xs px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
                />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={ui('আপনার ইমেইল *', 'Your Email *')}
                  className="w-full text-xs px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
                />
                <textarea
                  required
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder={ui(
                    'আপনার বার্তা বা বিজ্ঞাপন সংক্রান্ত তথ্য লিখুন...',
                    'Write your message or advertising inquiry...'
                  )}
                  className="w-full text-xs p-3 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
                />
                <button
                  type="submit"
                  className="w-full py-2.5 bg-rose-900 hover:bg-rose-800 text-white text-xs font-semibold rounded transition-colors cursor-pointer"
                >
                  {ui('বার্তা পাঠান', 'Send Message')}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    );
  }

  const contentMap =
    lang !== 'bn'
      ? {
          about: {
            title: 'About Us',
            paragraphs: [
              '"Sangbadi" is a progressive, independent, and modern national digital news portal of Bangladesh. Committed to accurate reporting, investigative journalism, and serving the public interest, Sangbadi strives every day to remain the Voice of the People with Truth.',
              'We believe free and responsible journalism is the cornerstone of a democratic society. Without blind allegiance to any group, party, or vested interest, our mission is to empower citizens with objective, verified news.',
            ],
          },
          editorial: {
            title: 'Editorial Policy',
            paragraphs: [
              '1. Accuracy & Objectivity: Sangbadi publishes news only after verifying facts. Rumors or unverified claims are never promoted.',
              '2. Impartiality & Balance: On controversial issues, statements from all relevant parties are presented fairly and neutrally.',
              '3. Anti-Defamation & Privacy: Unjustifiably harming an individual reputation or violating personal privacy goes strictly against our policy.',
              '4. Source Protection: Protecting the confidentiality and safety of investigative journalism sources is a sacred responsibility of Sangbadi.',
            ],
          },
          corrections: {
            title: 'Corrections & Retraction Policy',
            paragraphs: [
              'Sangbadi is committed to accurate journalism. However, if any unintentional factual error occurs, it is corrected promptly with utmost sincerity.',
              'Whenever an article is corrected, a clear Correction Note is appended below the report to inform readers transparently. You may send correction requests directly to our newsroom at corrections@sangbadi.com.',
            ],
          },
          'ad-policy': {
            title: 'Advertising Policy',
            paragraphs: [
              'All advertisements on Sangbadi are clearly labeled as "Advertisement" or "Sponsored Content". A strict boundary is maintained between editorial news and commercial messaging. Harmful, misleading, or fraudulent advertisements have no place on Sangbadi.',
            ],
          },
          privacy: {
            title: 'Privacy Policy',
            paragraphs: [
              "Protecting reader privacy is one of Sangbadi's core commitments. Automatically stored cookies or browsing data collected during visits are used solely to improve user experience. Reader personal data is never sold or transferred to third parties.",
            ],
          },
          terms: {
            title: 'Terms & Conditions',
            paragraphs: [
              'All news reports, features, photographs, audio, and video content published on Sangbadi are protected under the copyright of Sangbadi Media Publications Ltd. Copying, printing, or commercial reproduction of any content without written authorization is strictly prohibited by law.',
            ],
          },
        }
      : {
          about: {
            title: 'আমাদের সম্পর্কে',
            paragraphs: [
              '“সংবাদী” বাংলাদেশের একটি প্রগতিশীল, স্বাধীন ও সর্বাধুনিক জাতীয় বাংলা ডিজিটাল নিউজ পোর্টাল। নির্ভুল তথ্য পরিবেশন, সত্যানুসন্ধান এবং জনস্বার্থকে সর্বোচ্চ অগ্রাধিকার দিয়ে সংবাদী প্রতিনিয়ত কাজ করে চলেছে। সত্যের সাথে মানুষের কথা দেশের কথা।',
              'আমরা বিশ্বাস করি মুক্ত ও দায়িত্বশীল সাংবাদিকতা একটি গণতান্ত্রিক সমাজের ভিত্তিপ্রস্তর। কোনো বিশেষ গোষ্ঠী, দল বা স্বার্থের প্রতি অন্ধ আনুগত্য না রেখে বস্তুনিষ্ঠ সংবাদের মাধ্যমে জনগণকে সচেতন করা আমাদের প্রধান লক্ষ্য।',
            ],
          },
          editorial: {
            title: 'সম্পাদকীয় নীতিমালা (Editorial Policy)',
            paragraphs: [
              '১. সত্যনিষ্ঠতা ও বস্তুনিষ্ঠতা: সংবাদী সর্বদা তথ্যের সত্যতা নিশ্চিত করে সংবাদ প্রকাশ করে। কোনো গুজব বা ভিত্তিহীন দাবি প্রচার করা হয় না।',
              '২. পক্ষপাতহীনতা ও ভারসাম্য: যেকোনো বিতর্কিত ঘটনায় সংশ্লিষ্ট সকল পক্ষের বক্তব্য নিরপেক্ষভাবে তুলে ধরা হয়।',
              '৩. মানহানি ও ব্যক্তিগত গোপনীয়তা: কারও ব্যক্তিগত সুনাম অযাচিতভাবে ক্ষুণ্ণ করা কিংবা গোপনীয়তা লঙ্ঘন করা আমাদের নীতিবিরুদ্ধ।',
              '৪. উৎস সুরক্ষা: অনুসন্ধানী সাংবাদিকতায় সংবাদের উৎসের গোপনীয়তা ও নিরাপত্তা নিশ্চিত করা সংবাদী-র পবিত্র দায়িত্ব।',
            ],
          },
          corrections: {
            title: 'ভুল সংশোধন ও প্রত্যাহার নীতি (Corrections Policy)',
            paragraphs: [
              'সংবাদী নির্ভুল সাংবাদিকতার প্রতি প্রতিশ্রুতিবদ্ধ। তবে অনিচ্ছাকৃত কোনো তথ্যগত ত্রুটি পরিলক্ষিত হলে তা সর্বোচ্চ আন্তরিকতার সাথে দ্রুততম সময়ে সংশোধন করা হয়।',
              'কোনো সংবাদে সংশোধন আনা হলে তা সংশ্লিষ্ট সংবাদের নিচে স্পষ্ট ‘সংশোধনী নোট’ দিয়ে পাঠকদের অবহিত করা হয়। ভুল সংক্রান্ত অভিযোগ সরাসরি আমাদের বার্তা বিভাগে পাঠাতে পারেন: corrections@sangbadi.com',
            ],
          },
          'ad-policy': {
            title: 'বিজ্ঞাপন নীতিমালা (Advertisement Policy)',
            paragraphs: [
              'সংবাদী-র সকল বিজ্ঞাপন সুস্পষ্টভাবে ‘বিজ্ঞাপন’ বা ‘স্পন্সরড কনটেন্ট’ হিসেবে চিহ্নিত থাকে। সম্পাদকীয় সংবাদ ও বিজ্ঞাপন সামগ্রীর মধ্যে স্পষ্ট সীমারেখা বজায় রাখা হয়। ক্ষতিকর, মিথ্যা বা প্রতারণামূলক বিজ্ঞাপনের কোনো স্থান সংবাদী-তে নেই।',
            ],
          },
          privacy: {
            title: 'গোপনীয়তা নীতি (Privacy Policy)',
            paragraphs: [
              'পাঠকদের ব্যক্তিগত তথ্যের সুরক্ষা সংবাদী-র অন্যতম প্রধান অঙ্গীকার। ওয়েবসাইটে ভিজিটের সময় স্বয়ংক্রিয়ভাবে সংরক্ষিত কুকিজ বা ব্রাউজিং ডেটা কেবল ব্যবহারকারীর অভিজ্ঞতা উন্নয়নের কাজেই ব্যবহৃত হয়। কোনো তৃতীয় পক্ষের নিকট পাঠকদের ব্যক্তিগত তথ্য বিক্রয় বা হস্তান্তর করা হয় না।',
            ],
          },
          terms: {
            title: 'ব্যবহারের শর্তাবলী (Terms & Conditions)',
            paragraphs: [
              'সংবাদী-র ওয়েবসাইটে প্রকাশিত সংবাদ, ফিচার, ছবি, অডিও ও ভিডিও কনটেন্ট ‘সংবাদী মিডিয়া পাবলিকেশন্স লিমিটেড’-এর কপিরাইট আইনের আওতাভুক্ত। যথাযথ লিখিত অনুমতি ব্যতিরেকে কোনো কনটেন্ট হুবহু কপি, মুদ্রণ বা বাণিজ্যিক ব্যবহার আইনত দণ্ডনীয়।',
            ],
          },
        };

  const doc = contentMap[type];
  const translateDocLine = (txt: string) => (lang === 'bn' || lang === 'en' ? txt : t(txt));

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-6">
      <div className="border-b border-stone-200 dark:border-stone-800 pb-4">
        <span className="text-xs font-bold text-rose-800 dark:text-rose-400 block mb-1">
          {ui('সংবাদী প্রাতিষ্ঠানিক', 'Sangbadi Corporate')}
        </span>
        <h1 className="text-2xl sm:text-3xl font-bold font-serif text-stone-900 dark:text-stone-100">
          {translateDocLine(doc.title)}
        </h1>
      </div>
      <div className="bg-white dark:bg-stone-900 p-6 sm:p-8 border border-stone-200 dark:border-stone-800 rounded-xs space-y-4 text-sm sm:text-base leading-relaxed text-stone-700 dark:text-stone-300">
        {doc.paragraphs.map((p, idx) => (
          <p key={idx}>{translateDocLine(p)}</p>
        ))}
      </div>
    </div>
  );
}
