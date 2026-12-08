import { useEffect, useState } from 'react';
import {
  Award,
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
  ShieldCheck,
  X,
} from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { AUTHORS_DIRECTORY, resolveAuthorProfile, slugifyAuthorName } from '../data/authors';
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
  const { lang, ui } = useLanguage();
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
                    {new Date(item.startTime).toLocaleTimeString(lang === 'bn' ? 'bn-BD' : 'en-US', {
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
            title: 'About Sangbadi — Leading Digital Newsroom of Bangladesh',
            paragraphs: [
              'Sangbadi is an independent digital news publication based in Dhaka, Bangladesh, committed to verified journalism, public-interest reporting, and accurate coverage across Bangladesh and South Asia.',
              'Our newsroom combines primary wire corroboration with original analytical context—covering national affairs, Bangladesh politics, economy, Dhaka markets, technology, sports, and global developments affecting Bangladeshi readers.',
              'Ownership & Editorial Independence: Sangbadi is published by Sangbadi Media Publications. Editorial decisions are made strictly by journalists and desk editors without influence from advertisers, corporate sponsors, or political organizations.',
              'Leadership & Editorial Contact: General Newsroom Inquiries: editorial@sangbadi.com · Corrections Desk: corrections@sangbadi.com · Reader Support & Advertising: contact@sangbadi.com.',
            ],
          },
          editorial: {
            title: 'Editorial & Fact-Checking Policy',
            paragraphs: [
              '1. Verification Before Publication: Every report published on Sangbadi undergoes multi-source verification. Wire reports, official filings, institutional data, and credible international outlets are cross-checked before publication.',
              '2. Separation of News, Analysis & Opinion: Factual news reports clearly distinguish verified facts from Sangbadi Newsroom Analysis sections and opinion commentary.',
              '3. Named Bylines & Accountability: Articles carry full author attribution, beat credentials, publication timestamps, and last-modified timestamps for complete editorial transparency.',
              '4. Primary Source Attribution: Whenever Sangbadi cites external reporting, regulatory documents, or court filings, the original source website and attribution details are prominently cited alongside the story.',
              '5. Independence & Conflict of Interest: Journalists must disclose any financial, personal, or organizational conflicts of interest and recuse themselves from affected coverage.',
            ],
          },
          corrections: {
            title: 'Corrections & Retraction Policy',
            paragraphs: [
              'Sangbadi is dedicated to strict factual accuracy. Whenever an error of fact, misattribution, or broken citation is identified—either internally or by readers—we investigate promptly and update the report with full transparency.',
              '1. Correction Notices: Any substantive factual change is accompanied by an explicit timestamped Correction Note displayed directly inside the article.',
              '2. Clarifications: When wording is ambiguous without altering core facts, editors issue a clarification note explaining the update.',
              '3. Submit a Correction: Readers may report potential errors 24/7 by emailing corrections@sangbadi.com with the article headline, URL, and supporting documentation. Requests are reviewed within 24 hours.',
            ],
          },
          'ad-policy': {
            title: 'Advertising & Sponsored Content Policy',
            paragraphs: [
              '1. Clear Labeling Mandate: All paid placements, display banners, affiliate product modules, and partner articles on Sangbadi are explicitly labeled as "Advertisement" or "Sponsored Content".',
              '2. Editorial Firewall: Commercial sponsors and ad networks never influence editorial headlines, story selection, fact-checking outcomes, or newsroom analysis.',
              '3. Prohibited Content: Sangbadi strictly prohibits deceptive financial claims, counterfeit goods, malware, unverified medical cures, and misleading clickbait promotions.',
            ],
          },
          privacy: {
            title: 'Privacy Policy',
            paragraphs: [
              'Sangbadi respects reader privacy and handles data transparently in accordance with applicable data-protection principles (including GDPR and CCPA standards for our U.S., UK, and Canadian readers).',
              '1. Information Collected: Essential session preferences (such as dark mode and language choice), newsletter email addresses provided voluntarily, and aggregated analytics metrics (page views, referral sources, device categories).',
              '2. Cookies & Analytics: Strictly necessary storage and first-party analytics are used to measure readership performance and maintain site security. We never sell personal reader data to third-party brokers.',
              '3. Data Rights: Subscribers and registered users may request export or deletion of their newsletter or account data at any time by contacting privacy@sangbadi.com.',
            ],
          },
          terms: {
            title: 'Terms & Conditions of Use',
            paragraphs: [
              'By accessing and reading Sangbadi, you agree to comply with these Terms and Conditions and all applicable copyright and intellectual property laws.',
              '1. Intellectual Property: All original reporting, newsroom analysis, curated photography, graphics, and branding on Sangbadi are protected copyright property of Sangbadi Media Publications. Excerpts may be quoted with clear attribution and a canonical link back to Sangbadi.',
              '2. User Comments & Conduct: Readers participating in comments must refrain from hate speech, defamation, spam, or unlawful content. Editors reserve the right to moderate or remove violating submissions.',
              '3. Disclaimer: Financial, market, and policy reporting is provided strictly for informational and journalistic purposes and does not constitute personalized legal, medical, or investment advice.',
            ],
          },
        }
      : {
          about: {
            title: 'আমাদের সম্পর্কে — সংবাদী স্বাধীন জাতীয় ডিজিটাল নিউজ পোর্টাল',
            paragraphs: [
              '“সংবাদী” বাংলাদেশের একটি স্বাধীন, নিরপেক্ষ ও আধুনিক জাতীয় বাংলা ডিজিটাল নিউজ পোর্টাল। নির্ভুল তথ্য পরিবেশন, গভীর অনুসন্ধান এবং জনস্বার্থকে সর্বোচ্চ অগ্রাধিকার দিয়ে সংবাদী প্রতিনিয়ত কাজ করে চলেছে। আমাদের মূলমন্ত্র— “সত্যের সাথে মানুষের কথা দেশের কথা”।',
              '১. মালিকানা ও সম্পাদকীয় স্বাধীনতা: সংবাদী পরিচালিত হয় “সংবাদী মিডিয়া পাবলিকেশন্স লিমিটেড”-এর অধীনে। বিজ্ঞাপনদাতা, বাণিজ্যিক প্রতিষ্ঠান কিংবা কোনো রাজনৈতিক দলের প্রভাব ছাড়াই কেবল পেশাদার সাংবাদিক ও বার্তা সম্পাদকদের স্বাধীন সিদ্ধান্তে সকল সংবাদ প্রকাশিত হয়।',
              '২. ঢাকাকেন্দ্রিক ও দেশব্যাপী ব্যুরো নেটওয়ার্ক: কারওয়ান বাজার প্রধান কার্যালয় ছাড়াও চট্টগ্রাম, সিলেট, রাজশাহী, খুলনা, বরিশাল, রংপুর ও ময়মনসিংহসহ বাংলাদেশের ৬৪টি জেলায় সংবাদীর নিজস্ব প্রতিনিধি ও সংবাদদাতা কাজ করছেন।',
              '৩. স্বচ্ছতা ও জবাবদিহিতা: প্রতিটি প্রতিবেদনে প্রকৃত প্রতিবেদকের নাম, বিস্তারিত প্রোফাইল, প্রকাশ ও হালনাগাদের সময়, মূল নির্ভরযোগ্য সূত্র এবং সংবাদী বার্তাকক্ষের নিজস্ব বিশ্লেষণ স্পষ্টভাবে উল্লেখ করা হয়।',
            ],
          },
          editorial: {
            title: 'সম্পাদকীয় নীতিমালা',
            paragraphs: [
              'গুগল নিউজ ও আন্তর্জাতিক মানদণ্ড অনুসরণ করে সংবাদীর সকল প্রতিবেদন, বিশ্লেষণ ও ফিচার প্রকাশিত হয়।',
              '১. সত্যনিষ্ঠতা ও দ্বিস্তর যাচাই: প্রতিটি সংবাদ প্রকাশের পূর্বে কমপক্ষে দুটি নির্ভরযোগ্য ও প্রাথমিক সূত্র (সরকারি প্রজ্ঞাপন, দাপ্তরিক নথি, প্রত্যক্ষদর্শী অথবা সংশ্লিষ্ট কর্তৃপক্ষের বক্তব্য) থেকে তথ্য যাচাই করা বাধ্যতামূলক।',
              '২. ভারসাম্য ও নিরপেক্ষতা: যেকোনো নীতিগত, রাজনৈতিক বা জনগুরুত্বপূর্ণ বিষয়ে সংশ্লিষ্ট সকল পক্ষের বক্তব্য সমান গুরুত্বের সাথে তুলে ধরা হয় এবং তথ্য ও মতামতের মধ্যে স্পষ্ট সীমারেখা রাখা হয়।',
              '৩. নিজস্ব অনুসন্ধান ও বিশ্লেষণ: অন্য সংবাদমাধ্যম বা সূত্র থেকে প্রাপ্ত তথ্যের পাশাপাশি সংবাদী বার্তাকক্ষের নিজস্ব পটভূমি, অর্থনৈতিক বা সামাজিক প্রভাব ও জনস্বার্থ বিশ্লেষণ যুক্ত করা হয়।',
              '৪. শিরোনামের স্বচ্ছতা ও সূত্র সুরক্ষা: বিভ্রান্তিকর বা ক্লিকবেইট শিরোনাম পরিহার করা হয় এবং অনুসন্ধানী সাংবাদিকতায় সংবাদের উৎসের গোপনীয়তা ও নিরাপত্তা রক্ষা করা সংবাদী-র পবিত্র দায়িত্ব।',
            ],
          },
          corrections: {
            title: 'ভুল সংশোধন ও প্রত্যাহার নীতি',
            paragraphs: [
              'সংবাদী সর্বোচ্চ নির্ভুল সাংবাদিকতার প্রতি প্রতিশ্রুতিবদ্ধ। তবে কোনো প্রতিবেদনে অনিচ্ছাকৃত তথ্যগত, পরিসংখ্যানগত বা বানানজনিত ত্রুটি ধরা পড়লে তা সর্বোচ্চ আন্তরিকতার সাথে দ্রুততম সময়ে সংশোধন করা হয়।',
              '১. স্বচ্ছ সংশোধনী নোট: কোনো সংবাদে গুরুত্বপূর্ণ সংশোধন আনা হলে প্রতিবেদনটির ভেতরে স্পষ্ট “সংশোধনী নোট” এবং হালনাগাদের তারিখ ও সময় যুক্ত করে পাঠকদের অবহিত করা হয়।',
              '২. অভিযোগ ও সংশোধন আবেদন: কোনো পাঠক বা সংশ্লিষ্ট ব্যক্তি তথ্যগত ভুল দেখতে পেলে corrections@sangbadi.com ঠিকানায় সংবাদের লিংক ও প্রমাণাদিসহ ইমেইল করতে পারেন। আমাদের ফ্যাক্ট-চেক ও মাননিয়ন্ত্রণ ডেস্ক ২৪ ঘণ্টার মধ্যে বিষয়টি যাচাই করে ব্যবস্থা গ্রহণ করে।',
            ],
          },
          'ad-policy': {
            title: 'বিজ্ঞাপন ও স্পনসরড কনটেন্ট নীতিমালা',
            paragraphs: [
              'সংবাদী-র সম্পাদকীয় সিদ্ধান্ত সম্পূর্ণভাবে বাণিজ্যিক ও বিজ্ঞাপন বিভাগ থেকে পৃথক ও স্বাধীন।',
              '১. স্পষ্ট লেবেলিং: ওয়েবসাইটে প্রদর্শিত প্রতিটি বাণিজ্যিক ব্যানার ও প্রচারণামূলক লেখা সুস্পষ্টভাবে “বিজ্ঞাপন” বা “স্পনসরড কনটেন্ট” হিসেবে চিহ্নিত থাকে যাতে পাঠকেরা সম্পাদকীয় সংবাদ ও বাণিজ্যিক প্রচারণার পার্থক্য সহজেই বুঝতে পারেন।',
              '২. অ্যাফিলিয়েট ও নিষিদ্ধ বিজ্ঞাপন নীতি: দারাজ, রকমারি বা অনুমোদিত অংশীদার পণ্যের তথ্য থাকলে তা স্পষ্টভাবে উল্লেখ করা হয়। জুয়া, প্রতারণামূলক স্কিম, ভুয়া ওষুধ, ঘৃণাত্মক বা বিভ্রান্তিকর কোনো বিজ্ঞাপন সংবাদী-তে গ্রহণ করা হয় না।',
            ],
          },
          privacy: {
            title: 'গোপনীয়তা নীতি',
            paragraphs: [
              'পাঠকদের ব্যক্তিগত তথ্যের সুরক্ষা ও গোপনীয়তা রক্ষা করা সংবাদী-র অন্যতম প্রধান অঙ্গীকার।',
              '১. সংগৃহীত তথ্য: কেবল ব্যবহারকারীর পছন্দসমূহ (যেমন ডার্ক মোড ও বুকমার্ক), স্বেচ্ছায় প্রদত্ত নিউজলেটার ইমেইল এবং সামগ্রিক পাঠক পরিসংখ্যান (পেজ ভিউ, রেফারাল মাধ্যম ও ডিভাইসের ধরন) বিশ্লেষণের জন্য প্রয়োজনীয় প্রথম-পক্ষের তথ্য সংরক্ষিত হয়।',
              '২. তথ্যের নিরাপত্তা ও ব্যবহার: কুকিজ ও অ্যানালিটিক্স ডেটা কেবল ওয়েবসাইটের মান উন্নয়ন ও নিরাপত্তা নিশ্চিত করতে ব্যবহৃত হয়। কোনো তৃতীয় পক্ষের ব্রোকারের কাছে পাঠকের ব্যক্তিগত তথ্য কখনোই বিক্রয় বা হস্তান্তর করা হয় না।',
              '৩. তথ্য মুছে ফেলার অধিকার: যেকোনো নিবন্ধিত পাঠক বা সাবস্ক্রাইবার চাইলে privacy@sangbadi.com ঠিকানায় ইমেইল করে নিজের অ্যাকাউন্ট বা নিউজলেটারের তথ্য অপসারণের অনুরোধ করতে পারেন।',
            ],
          },
          terms: {
            title: 'ব্যবহারের শর্তাবলী',
            paragraphs: [
              'সংবাদী ওয়েবসাইট ও ডিজিটাল সেবা ব্যবহারের মাধ্যমে আপনি নিচের শর্তাবলী ও বাংলাদেশের প্রচলিত কপিরাইট আইন মেনে চলতে সম্মত হচ্ছেন।',
              '১. মেধাস্বত্ব ও কপিরাইট: সংবাদী-তে প্রকাশিত সকল নিজস্ব প্রতিবেদন, বিশ্লেষণ, আলোকচিত্র, ভিডিও, গ্রাফিক্স এবং লোগো “সংবাদী মিডিয়া পাবলিকেশন্স লিমিটেড”-এর কপিরাইট আইন দ্বারা সংরক্ষিত। লিখিত অনুমতি বা মূল প্রতিবেদনের স্পষ্ট লিংক ও কৃতজ্ঞতা স্বীকার ব্যতিরেকে কোনো কনটেন্ট হুবহু কপি, পুনঃপ্রকাশ বা বাণিজ্যিক ব্যবহার আইনত দণ্ডনীয়।',
              '২. পাঠকের মন্তব্য ও আচরণবিধি: সংবাদে মন্তব্য করার সময় মানহানিকর, ঘৃণাত্মক, অশ্লীল, সাম্প্রদায়িক বা আইনবিরোধী বক্তব্য প্রদান সম্পূর্ণ নিষিদ্ধ। সম্পাদকমণ্ডলী নীতিমালা লঙ্ঘনকারী যেকোনো মন্তব্য মুছে ফেলার অধিকার সংরক্ষণ করে।',
              '৩. দায়মুক্তি: অর্থনীতি, শেয়ারবাজার, স্বাস্থ্য বা আইন সংক্রান্ত প্রতিবেদনসমূহ কেবল তথ্য ও জনসচেতনতার উদ্দেশ্যে প্রকাশিত হয়; এগুলো ব্যক্তিগত বিনিয়োগ বা চিকিৎসা পরামর্শ হিসেবে গণ্য হবে না।',
            ],
          },
        };

  const doc = contentMap[type];
  const translateDocLine = (txt: string) => (lang === 'bn' || lang === 'en' ? txt : t(txt));

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-6">
      <div className="border-b border-stone-200 dark:border-stone-800 pb-4">
        <span className="text-xs font-bold text-rose-800 dark:text-rose-400 block mb-1">
          {ui('সংবাদী প্রাতিষ্ঠানিক', 'Sangbadi Corporate & Standards')}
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

export function AuthorProfilePage({
  authorParam,
  articles,
  adSlots = [],
  onNavigate,
}: {
  authorParam: string;
  articles: Article[];
  adSlots?: AdSlot[];
  onNavigate: (route: PageRoute, param?: string) => void;
}) {
  const { ui } = useLanguage();
  const matchedArticle = articles.find(
    (a) =>
      a.authorId === authorParam ||
      slugifyAuthorName(a.authorName) === authorParam.toLowerCase()
  );
  const profile = resolveAuthorProfile(
    authorParam,
    matchedArticle?.authorName,
    matchedArticle?.authorDesignation,
    matchedArticle?.authorBio
  );

  const authoredArticles = articles.filter(
    (a) =>
      a.authorId === profile.id ||
      slugifyAuthorName(a.authorName) === profile.slug ||
      a.authorName.trim().toLowerCase() === profile.name.trim().toLowerCase()
  );

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-2 pb-10 space-y-6">
      <AdBanner slotId="AD-02" adSlots={adSlots} />

      <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xs p-6 sm:p-8 flex flex-col sm:flex-row gap-6 items-start">
        <img
          src={profile.avatar}
          alt={profile.name}
          className="w-24 h-24 sm:w-28 sm:h-28 rounded-full object-cover border-2 border-rose-800/30 shrink-0 bg-stone-100"
        />
        <div className="flex-1 space-y-2.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-rose-800 dark:text-rose-400 font-semibold">
            <ShieldCheck className="w-4 h-4" />
            <span>{ui('যাচাইকৃত সাংবাদিক প্রোফাইল', 'Verified Journalist Profile')}</span>
            <span>·</span>
            <span>{profile.beat}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold font-serif text-stone-950 dark:text-stone-50">
            {profile.name}
          </h1>
          <p className="text-sm font-semibold text-stone-700 dark:text-stone-300">
            {profile.designation}
          </p>
          <p className="text-sm text-stone-600 dark:text-stone-300 leading-relaxed max-w-3xl">
            {profile.bio}
          </p>
          <div className="pt-2 flex flex-wrap items-center gap-4 text-xs text-stone-500 dark:text-stone-400">
            <span className="inline-flex items-center gap-1">
              <Award className="w-3.5 h-3.5 text-rose-800 dark:text-rose-400" />
              {profile.credentials}
            </span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-rose-800 dark:text-rose-400" />
              {profile.location}
            </span>
            <a
              href={`mailto:${profile.email}`}
              className="inline-flex items-center gap-1 text-rose-800 dark:text-rose-400 hover:underline"
            >
              <Mail className="w-3.5 h-3.5" />
              {profile.email}
            </a>
          </div>
        </div>
      </div>

      {/* Newsroom Directory Switcher */}
      <div className="bg-stone-50 dark:bg-stone-900/50 border border-stone-200 dark:border-stone-800 rounded-xs p-4 space-y-2.5">
        <h2 className="text-xs font-bold uppercase tracking-wider text-stone-500">
          {ui('সংবাদী নিউজরুম টিম', 'Sangbadi Editorial Directory')}
        </h2>
        <div className="flex flex-wrap gap-2">
          {AUTHORS_DIRECTORY.map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => onNavigate('author', a.slug)}
              className={`px-3 py-1.5 rounded text-xs font-semibold border transition-colors cursor-pointer ${
                a.slug === profile.slug
                  ? 'bg-rose-900 text-white border-rose-900'
                  : 'bg-white dark:bg-stone-800 text-stone-700 dark:text-stone-200 border-stone-200 dark:border-stone-700 hover:border-rose-700'
              }`}
            >
              {a.name}
            </button>
          ))}
        </div>
      </div>

      {/* Authored Articles */}
      <div className="space-y-4">
        <div className="border-b border-stone-200 dark:border-stone-800 pb-2 flex items-center justify-between">
          <h2 className="text-xl font-bold font-serif text-stone-900 dark:text-stone-100">
            {ui('প্রকাশিত প্রতিবেদন', 'Published Reporting')}
          </h2>
          <span className="text-xs text-stone-500 tabular-nums">
            {toBn(authoredArticles.length)} {ui('টি প্রতিবেদন', 'articles')}
          </span>
        </div>

        {authoredArticles.length === 0 ? (
          <p className="text-sm text-stone-500 py-8 text-center bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xs">
            {ui('এই প্রতিবেদকের কোনো সংবাদ এখনো পাওয়া যায়নি।', 'No articles found for this journalist yet.')}
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {authoredArticles.map((art) => (
              <GridCard
                key={art.id}
                article={art}
                showExcerpt
                onClick={() => onNavigate('article', art.slug)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
