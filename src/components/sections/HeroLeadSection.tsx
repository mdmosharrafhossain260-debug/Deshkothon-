import type { SectionRenderProps } from './sectionConfig';
import { formatRelativeBnTime } from '../../utils/bengali';
import { NewsImage } from '../NewsImage';

/**
 * সেকশন: হিরো লিড ও ৪টি শীর্ষ সংবাদ (`type: "hero" | "hero_lead"`)
 * এডিট করতে: এই ফাইলের লেআউট, ফন্ট সাইজ বা কার্ড সংখ্যা পরিবর্তন করুন।
 */
export function HeroLeadSection({ allArticles, onNavigate }: SectionRenderProps) {
  const leadArticle =
    allArticles.find((a) => a.isFeatured && a.isPinned) ||
    allArticles.find((a) => a.isLead) ||
    allArticles.find((a) => a.isFeatured) ||
    allArticles[0];

  if (!leadArticle) return null;

  const sideHeroArticles = allArticles
    .filter((a) => a.id !== leadArticle.id && (a.status === 'published' || !a.status))
    .slice(0, 4);

  return (
    <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 pb-4 items-start border-b border-stone-200 dark:border-stone-800">
      <div className="lg:col-span-7">
        <article
          onClick={() => onNavigate('article', leadArticle.slug)}
          className="group cursor-pointer space-y-3"
        >
          <div className="relative aspect-16/10 w-full overflow-hidden bg-stone-100 dark:bg-stone-800 rounded-xs">
            <NewsImage
              src={leadArticle.featuredImage}
              alt={leadArticle.title}
              priority
              className="w-full h-full object-cover group-hover:scale-101 transition-transform duration-300"
            />
          </div>
          <div className="space-y-2">
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold font-serif text-stone-950 dark:text-stone-50 group-hover:text-rose-800 dark:group-hover:text-rose-400 leading-tight tracking-tight">
              {leadArticle.title}
            </h1>
            <p className="text-sm sm:text-base text-stone-600 dark:text-stone-300 leading-relaxed line-clamp-3">
              {leadArticle.excerpt}
            </p>
            <div className="flex items-center gap-2 text-xs text-stone-500 dark:text-stone-400 pt-1">
              <span className="text-rose-800 dark:text-rose-400 font-semibold">
                {leadArticle.categoryName}
              </span>
              <span aria-hidden="true">·</span>
              <span>{leadArticle.authorName}</span>
              <span aria-hidden="true">·</span>
              <span>{formatRelativeBnTime(leadArticle.publishedAt)}</span>
            </div>
          </div>
        </article>
      </div>

      <div className="lg:col-span-5 divide-y divide-stone-200 dark:divide-stone-800">
        {sideHeroArticles.map((art) => (
          <article
            key={art.id}
            onClick={() => onNavigate('article', art.slug)}
            className="py-3.5 first:pt-0 last:pb-0 group cursor-pointer flex gap-4 items-start"
          >
            <div className="flex-1 min-w-0 space-y-1">
              <h3 className="text-base sm:text-lg font-bold font-serif text-stone-950 dark:text-stone-50 group-hover:text-rose-800 dark:group-hover:text-rose-400 leading-snug">
                {art.title}
              </h3>
              <p className="text-xs text-stone-500 dark:text-stone-400 line-clamp-2 leading-relaxed">
                {art.excerpt}
              </p>
              <div className="flex items-center gap-2 text-[11px] text-stone-400 pt-0.5">
                <span className="text-rose-800 dark:text-rose-400 font-medium">
                  {art.categoryName}
                </span>
                <span aria-hidden="true">·</span>
                <span>{formatRelativeBnTime(art.publishedAt)}</span>
              </div>
            </div>
            <div className="w-24 sm:w-28 shrink-0 aspect-16/10 overflow-hidden bg-stone-100 dark:bg-stone-800 rounded-xs">
              <NewsImage
                src={art.featuredImage}
                alt={art.title}
                priority
                className="w-full h-full object-cover group-hover:scale-103 transition-transform duration-300"
              />
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
