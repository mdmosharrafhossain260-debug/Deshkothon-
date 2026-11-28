import { Camera, ChevronRight, Clock, Eye, Play, Zap } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import type { Article, SubCategory } from '../types/news';
import { formatRelativeBnTime, toBn } from '../utils/bengali';
import { NewsImage } from './NewsImage';

export function SectionHeader({
  title,
  subCategories,
  onSelectSub,
  onViewAll,
  accentColor = '#881337',
}: {
  title: string;
  subCategories?: SubCategory[];
  onSelectSub?: (subId: string) => void;
  onViewAll?: () => void;
  accentColor?: string;
}) {
  const { ui } = useLanguage();
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-stone-200 dark:border-stone-800 pb-2.5">
      <div className="flex flex-wrap items-center gap-4">
        <div className="flex items-center gap-2.5">
          <span
            className="w-1.5 h-5 rounded-xs inline-block shrink-0"
            style={{ backgroundColor: accentColor }}
            aria-hidden="true"
          />
          <h2 className="text-xl sm:text-2xl font-bold font-serif text-stone-950 dark:text-stone-50">
            {title}
          </h2>
        </div>

        {subCategories && subCategories.length > 0 && (
          <div className="hidden sm:flex items-center gap-3 text-xs text-stone-500 dark:text-stone-400">
            {subCategories.map((sub) => (
              <button
                key={sub.id}
                type="button"
                onClick={() => onSelectSub && onSelectSub(sub.id)}
                className="hover:text-rose-800 dark:hover:text-rose-400 transition-colors whitespace-nowrap cursor-pointer"
              >
                {sub.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {onViewAll && (
        <button
          type="button"
          onClick={onViewAll}
          className="text-xs font-serif font-bold text-rose-800 dark:text-rose-400 hover:underline flex items-center gap-0.5 shrink-0 cursor-pointer"
        >
          <span>{ui('আরও দেখুন', 'See More')}</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}

export function LeadCard({ article, onClick }: { article: Article; onClick: () => void }) {
  const { ui } = useLanguage();
  return (
    <article
      onClick={onClick}
      className="group cursor-pointer bg-white dark:bg-stone-900/60 border border-stone-200 dark:border-stone-800 rounded-xs overflow-hidden transition-all duration-200 hover:shadow-md flex flex-col"
    >
      <div className="relative aspect-16/9 w-full overflow-hidden bg-stone-100 dark:bg-stone-800">
        <NewsImage
          src={article.featuredImage}
          alt={article.imageAlt || article.imageCaption || `${article.title} — ${article.categoryName}`}
          title={article.title}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-102"
        />
        {article.isBreaking && (
          <div className="absolute top-3 left-3 bg-rose-700 text-white text-[11px] font-bold px-2 py-0.5 rounded shadow-sm flex items-center gap-1">
            <Zap className="w-3 h-3 text-amber-300" />
            <span>{ui('ব্রেকিং', 'Breaking')}</span>
          </div>
        )}
      </div>
      <div className="p-4 sm:p-6 flex flex-col justify-between flex-1">
        <div>
          <div className="flex items-center gap-2 text-xs text-rose-800 dark:text-rose-400 font-semibold mb-2">
            <span>{article.categoryName}</span>
            <span aria-hidden="true" className="text-stone-300 dark:text-stone-700">
              ·
            </span>
            <span className="text-stone-500 font-normal">
              {formatRelativeBnTime(article.publishedAt)}
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl md:text-3xl font-bold font-serif text-stone-900 dark:text-stone-100 group-hover:text-rose-800 dark:group-hover:text-rose-400 transition-colors leading-tight mb-2 text-balance">
            {article.title}
          </h2>
          <p className="text-sm sm:text-base text-stone-600 dark:text-stone-400 line-clamp-3 leading-relaxed mb-4">
            {article.excerpt}
          </p>
        </div>
        <div className="pt-3 border-t border-stone-100 dark:border-stone-800/80 flex items-center justify-between text-xs text-stone-500 dark:text-stone-400">
          <span className="font-medium text-stone-700 dark:text-stone-300">
            {article.authorName}
          </span>
          <div className="flex items-center gap-3 tabular-nums">
            <span className="flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" />
              {toBn(article.readingTimeMinutes)} {ui('মিনিট পাঠ', 'min read')}
            </span>
            <span className="flex items-center gap-1">
              <Eye className="w-3.5 h-3.5" />
              {toBn(article.viewCount)} {ui('বার পড়া', 'views')}
            </span>
          </div>
        </div>
      </div>
    </article>
  );
}

export function GridCard({
  article,
  onClick,
  showExcerpt = true,
}: {
  article: Article;
  onClick: () => void;
  showExcerpt?: boolean;
}) {
  const { ui } = useLanguage();
  return (
    <article
      onClick={onClick}
      className="group cursor-pointer bg-white dark:bg-stone-900/40 border border-stone-200 dark:border-stone-800 rounded-xs overflow-hidden transition-all duration-200 hover:shadow-sm flex flex-col h-full"
    >
      <div className="relative aspect-16/10 w-full overflow-hidden bg-stone-100 dark:bg-stone-800">
        <NewsImage
          src={article.featuredImage}
          alt={article.imageAlt || article.imageCaption || `${article.title} — ${article.categoryName}`}
          title={article.title}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-102"
        />
      </div>
      <div className="p-3.5 sm:p-4 flex flex-col justify-between flex-1">
        <div>
          <div className="flex items-center gap-1.5 text-[11px] text-stone-500 dark:text-stone-400 mb-1.5">
            <span className="text-rose-800 dark:text-rose-400 font-semibold">
              {article.categoryName}
            </span>
            <span aria-hidden="true">·</span>
            <span>{formatRelativeBnTime(article.publishedAt)}</span>
          </div>
          <h3 className="text-base sm:text-lg font-bold font-serif text-stone-900 dark:text-stone-100 group-hover:text-rose-800 dark:group-hover:text-rose-400 transition-colors leading-snug mb-2 line-clamp-2">
            {article.title}
          </h3>
          {showExcerpt && (
            <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-400 line-clamp-2 leading-relaxed mb-3">
              {article.excerpt}
            </p>
          )}
        </div>
        <div className="pt-2 border-t border-stone-100 dark:border-stone-800 flex items-center justify-between text-[11px] text-stone-500">
          <span>{article.authorName}</span>
          <span className="tabular-nums">
            {toBn(article.readingTimeMinutes)} {ui('মিনিট পাঠ', 'min read')}
          </span>
        </div>
      </div>
    </article>
  );
}

export function HorizontalCard({
  article,
  onClick,
  showExcerpt = true,
}: {
  article: Article;
  onClick: () => void;
  showExcerpt?: boolean;
}) {
  const { ui } = useLanguage();
  return (
    <article
      onClick={onClick}
      className="group cursor-pointer bg-white dark:bg-stone-900/40 border border-stone-200 dark:border-stone-800 rounded-xs p-3 flex gap-3 sm:gap-4 transition-all hover:bg-stone-50/70 dark:hover:bg-stone-800/40"
    >
      <div className="w-28 sm:w-36 md:w-44 shrink-0 aspect-16/10 rounded-xs overflow-hidden bg-stone-100 dark:bg-stone-800">
        <NewsImage
          src={article.featuredImage}
          alt={article.imageAlt || article.imageCaption || `${article.title} — ${article.categoryName}`}
          title={article.title}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-102"
        />
      </div>
      <div className="flex-1 flex flex-col justify-between min-w-0">
        <div>
          <div className="flex items-center gap-1.5 text-[11px] text-stone-500 dark:text-stone-400 mb-1">
            <span className="text-rose-800 dark:text-rose-400 font-semibold">
              {article.categoryName}
            </span>
            <span aria-hidden="true">·</span>
            <span>{formatRelativeBnTime(article.publishedAt)}</span>
          </div>
          <h3 className="text-sm sm:text-base font-bold font-serif text-stone-900 dark:text-stone-100 group-hover:text-rose-800 dark:group-hover:text-rose-400 transition-colors leading-snug line-clamp-2 mb-1">
            {article.title}
          </h3>
          {showExcerpt && (
            <p className="text-xs text-stone-600 dark:text-stone-400 line-clamp-2 hidden sm:block">
              {article.excerpt}
            </p>
          )}
        </div>
        <div className="flex items-center justify-between text-[11px] text-stone-400 mt-1.5">
          <span>{article.authorName}</span>
          <span className="tabular-nums">
            {toBn(article.viewCount)} {ui('বার পড়া', 'views')}
          </span>
        </div>
      </div>
    </article>
  );
}

export function PhotoFeatureCard({ article, onClick }: { article: Article; onClick: () => void }) {
  const { ui } = useLanguage();
  return (
    <article
      onClick={onClick}
      className="group cursor-pointer relative aspect-4/3 rounded-xs overflow-hidden bg-stone-800"
    >
      <NewsImage
        src={article.featuredImage}
        alt={article.imageAlt || article.imageCaption || `${article.title} — ${article.categoryName}`}
        title={article.title}
        className="w-full h-full object-cover opacity-90 group-hover:scale-105 transition-transform duration-500"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent flex flex-col justify-end p-3.5">
        <div className="flex items-center gap-1.5 text-[11px] text-amber-300 font-semibold mb-1">
          <Camera className="w-3.5 h-3.5" />
          <span>
            {ui('ফটো স্টোরি', 'Photo Story')} · {article.categoryName}
          </span>
        </div>
        <h3 className="text-sm font-bold font-serif text-white leading-snug line-clamp-2 group-hover:text-amber-200 transition-colors">
          {article.title}
        </h3>
      </div>
    </article>
  );
}

export function VideoFeatureCard({ article, onClick }: { article: Article; onClick: () => void }) {
  const { ui } = useLanguage();
  return (
    <article
      onClick={onClick}
      className="group cursor-pointer relative aspect-4/3 rounded-xs overflow-hidden bg-stone-800"
    >
      <NewsImage
        src={article.featuredImage}
        alt={article.imageAlt || article.imageCaption || `${article.title} — ${article.categoryName}`}
        title={article.title}
        className="w-full h-full object-cover opacity-85 group-hover:scale-105 transition-transform duration-500"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent flex flex-col justify-between p-3.5">
        <div className="self-end w-8 h-8 rounded-full bg-rose-700/90 text-white flex items-center justify-center shadow">
          <Play className="w-4 h-4 fill-current ml-0.5" />
        </div>
        <div>
          <span className="text-[11px] text-rose-300 font-semibold block mb-1">
            {ui('ভিডিও প্রতিবেদন', 'Video Report')} · {article.categoryName}
          </span>
          <h3 className="text-sm font-bold font-serif text-white leading-snug line-clamp-2 group-hover:text-rose-200 transition-colors">
            {article.title}
          </h3>
        </div>
      </div>
    </article>
  );
}
