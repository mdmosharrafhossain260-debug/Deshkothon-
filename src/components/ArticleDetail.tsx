import { Fragment, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Copy,
  ExternalLink,
  Eye,
  Image as ImageIcon,
  Link2,
  Mail,
  MessageSquare,
  Printer,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { resolveAuthorProfile } from '../data/authors';
import { getArticleViewBonus } from '../data/newsStore';
import { useFirebase } from '../contexts/FirebaseContext';
import { useLanguage } from '../contexts/LanguageContext';
import type { AdSlot, AffiliateProduct, Article, CommentItem, PageRoute } from '../types/news';
import { formatBnDate, formatRelativeBnTime, getLangLocale, toBn } from '../utils/bengali';
import { buildArticleSharePayload } from '../utils/socialShare';
import { AdBanner } from './AdBanner';
import { HorizontalCard } from './ArticleCards';
import { NewsImage } from './NewsImage';
import {
  FacebookBrandIcon,
  InstagramBrandIcon,
  LinkedInBrandIcon,
  TelegramBrandIcon,
  ThreadsBrandIcon,
  WhatsAppBrandIcon,
  XTwitterBrandIcon,
  YouTubeBrandIcon,
} from './SocialBrandIcons';

interface ArticleDetailProps {
  article: Article;
  relatedArticles: Article[];
  adSlots: AdSlot[];
  onNavigate: (route: PageRoute, param?: string) => void;
  onOpenNewsCardGenerator: (article: Article) => void;
  onOpenAuth: () => void;
}

export function ArticleDetail({
  article,
  relatedArticles,
  adSlots,
  onNavigate,
  onOpenNewsCardGenerator,
  onOpenAuth,
}: ArticleDetailProps) {
  const {
    user,
    userAccount,
    affiliateLinks,
    settings,
    bookmarks,
    toggleUserBookmark,
    fetchArticleComments,
    submitArticleComment,
    updateUserProfile,
    trackArticleView,
    trackAffiliateClick,
  } = useFirebase();
  const { lang, ui, translateAffiliate } = useLanguage();

  const [scrollProgress, setScrollProgress] = useState(0);
  const [fontSize, setFontSize] = useState<'normal' | 'large'>(
    userAccount?.preferredFontSize || 'normal'
  );
  const [copied, setCopied] = useState(false);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [commentName, setCommentName] = useState(
    userAccount?.displayName || user?.displayName || ''
  );
  const [commentBody, setCommentBody] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [commentSuccess, setCommentSuccess] = useState(false);
  const [commentError, setCommentError] = useState<string | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [viewBonus, setViewBonus] = useState(0);
  const trackedArticleRef = useRef<string>('');

  const bookmarked = bookmarks.includes(article.id);

  useEffect(() => {
    if (userAccount?.preferredFontSize) {
      setFontSize(userAccount.preferredFontSize);
    }
  }, [userAccount?.preferredFontSize]);

  useEffect(() => {
    if (userAccount?.displayName || user?.displayName) {
      setCommentName((prev) => prev || userAccount?.displayName || user?.displayName || '');
    }
  }, [userAccount?.displayName, user?.displayName]);

  useEffect(() => {
    let active = true;
    if (trackedArticleRef.current !== article.id) {
      trackedArticleRef.current = article.id;
      void trackArticleView(article.id).then(() => {
        if (active) setViewBonus(getArticleViewBonus(article.id));
      });
    } else {
      setViewBonus(getArticleViewBonus(article.id));
    }
    setCommentSuccess(false);
    setCommentError(null);

    fetchArticleComments(article.id)
      .then((list) => {
        if (active) setComments(list);
      })
      .catch(() => {});

    return () => {
      active = false;
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      setIsSpeaking(false);
    };
  }, [article.id, fetchArticleComments, trackArticleView]);

  useEffect(() => {
    const handleScroll = () => {
      const total = document.documentElement.scrollHeight - window.innerHeight;
      if (total > 0) {
        setScrollProgress(Math.min(100, Math.round((window.scrollY / total) * 100)));
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const rawAffiliateProduct: AffiliateProduct | null = (() => {
    if (settings.affiliatesEnabled === false) return null;
    if (article.affiliateProduct && article.affiliateProduct.isActive !== false) {
      return article.affiliateProduct;
    }
    const active = affiliateLinks.filter((p) => p.isActive);
    if (active.length === 0) return null;
    const text = `${article.title} ${article.content} ${article.categoryName}`.toLowerCase();

    // 1. Exact category match assigned by admin
    const exactCategoryMatch = active.find(
      (p) => Array.isArray(p.targetCategories) && p.targetCategories.includes(article.categoryId)
    );
    if (exactCategoryMatch) return exactCategoryMatch;

    // 2. Keyword match
    const keywordMatch = active.find(
      (p) =>
        Array.isArray(p.keywords) &&
        p.keywords.some((kw) => kw.trim() && text.includes(kw.trim().toLowerCase()))
    );
    if (keywordMatch) return keywordMatch;

    // 3. Global ('all' categories or empty targetCategories fallback)
    const allCategoryMatch = active.find(
      (p) =>
        !Array.isArray(p.targetCategories) ||
        p.targetCategories.length === 0 ||
        p.targetCategories.includes('all')
    );
    return allCategoryMatch || null;
  })();

  const affiliateProduct: AffiliateProduct | null = rawAffiliateProduct
    ? translateAffiliate(rawAffiliateProduct)
    : null;

  const safeAffiliateHref = (() => {
    const raw = (affiliateProduct?.productUrl || '').trim();
    if (/^https?:\/\//i.test(raw)) return raw;
    return '';
  })();

  const sharePayload = buildArticleSharePayload(article, undefined, lang);

  const handleCopy = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(sharePayload.fullText).catch(() => {});
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2400);
  };

  const handleAutoCopyShareCaption = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(sharePayload.fullText).catch(() => {});
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2400);
  };

  const handleNativeRichShare = async () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: article.title,
          text: sharePayload.postBody,
          url: sharePayload.rawUrl,
        });
        return;
      } catch {
        // user cancelled or unsupported payload; fall back to copy + card modal
      }
    }
    handleCopy();
    onOpenNewsCardGenerator(article);
  };

  const handleBookmark = () => {
    void toggleUserBookmark(article.id);
  };

  const handleFontSizeChange = (nextSize: 'normal' | 'large') => {
    setFontSize(nextSize);
    if (user) {
      void updateUserProfile({ preferredFontSize: nextSize });
    }
  };

  const handleSpeechToggle = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const sep = lang === 'bn' ? '। ' : '. ';
    const utterance = new SpeechSynthesisUtterance(
      `${article.title}${sep}${article.excerpt}${sep}${article.content}`
    );
    utterance.lang = getLangLocale(lang);
    utterance.rate = 0.95;
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    setIsSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onOpenAuth();
      return;
    }
    if (!commentBody.trim()) return;
    setSubmitting(true);
    setCommentError(null);
    setCommentSuccess(false);
    try {
      const saved = await submitArticleComment(
        article,
        commentBody.trim(),
        commentName.trim() ||
          userAccount?.displayName ||
          user.displayName ||
          ui('পাঠক', 'Reader')
      );
      setComments((prev) => [saved, ...prev]);
      setCommentBody('');
      setCommentSuccess(true);
    } catch (err) {
      setCommentError(
        err instanceof Error
          ? err.message
          : ui(
              'মন্তব্য সংরক্ষণ করা যায়নি। পুনরায় চেষ্টা করুন।',
              'Failed to save comment. Please try again.'
            )
      );
    } finally {
      setSubmitting(false);
    }
  };

  const paragraphs = article.content
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  const authorProfile = resolveAuthorProfile(
    article.authorId,
    article.authorName,
    article.authorDesignation,
    article.authorBio
  );

  const totalViews = Math.max(
    article.viewCount || 0,
    viewBonus || getArticleViewBonus(article.id)
  );

  return (
    <div className="relative">
      {/* Reading Progress Bar */}
      <div className="fixed top-0 left-0 right-0 h-0.5 bg-stone-200 dark:bg-stone-800 z-50 print:hidden">
        <div
          className="h-full bg-rose-800 transition-all duration-150"
          style={{ width: `${scrollProgress}%` }}
        />
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-1.5 pb-6 sm:pt-2 sm:pb-8 space-y-4">
        {/* Ad directly below Breaking News */}
        <AdBanner slotId="AD-SINGLE-TOP" adSlots={adSlots} />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Main Article Column */}
          <div className="lg:col-span-8 space-y-6">
            {/* Category & Sponsored label */}
            <nav className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500 dark:text-stone-400">
              <button
                type="button"
                onClick={() => onNavigate('category', article.categoryId)}
                className="hover:text-rose-800 dark:hover:text-rose-400 font-semibold text-rose-800 dark:text-rose-400 cursor-pointer"
              >
                {article.categoryName}
              </button>
              {article.isSponsored && (
                <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 border border-amber-400 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/50 text-amber-900 dark:text-amber-300 rounded-xs">
                  {ui('স্পনসরড কনটেন্ট', 'Sponsored Content')}
                </span>
              )}
            </nav>

            {/* Headline & Metadata */}
            <header className="space-y-2.5">
              {(article.subTitle || article.subtitle) && (
                <p className="text-sm sm:text-base font-serif font-semibold text-rose-800 dark:text-rose-400">
                  {article.subTitle || article.subtitle}
                </p>
              )}
              <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold font-serif text-stone-950 dark:text-stone-50 leading-tight">
                {article.title}
              </h1>

              {/* Ad directly below Title */}
              <AdBanner slotId="AD-SINGLE-TITLE" adSlots={adSlots} />

              <div className="flex flex-wrap items-center justify-between gap-3 py-3 border-y border-stone-200 dark:border-stone-800 text-xs text-stone-500 dark:text-stone-400">
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-stone-500">{ui('প্রতিবেদক:', 'By')}</span>
                    <button
                      type="button"
                      onClick={() => onNavigate('author', authorProfile.slug)}
                      className="font-bold text-stone-900 dark:text-stone-100 hover:text-rose-800 dark:hover:text-rose-400 hover:underline cursor-pointer"
                    >
                      {authorProfile.name}
                    </button>
                    <span className="text-stone-400 hidden sm:inline">
                      — {authorProfile.designation}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 tabular-nums">
                    <span>
                      {ui('প্রকাশ:', 'Published:')} {formatBnDate(article.publishedAt, true)}
                    </span>
                    {article.updatedAt && article.updatedAt !== article.publishedAt && (
                      <span>
                        {ui('আপডেট:', 'Updated:')} {formatBnDate(article.updatedAt, true)}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-3 tabular-nums">
                  <span className="flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    {toBn(article.readingTimeMinutes)} {ui('মিনিট পাঠ', 'min read')}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="flex items-center gap-1">
                    <Eye className="w-3.5 h-3.5" />
                    {toBn(totalViews)} {ui('বার পঠিত', 'views')}
                  </span>
                </div>
              </div>

              {/* Action Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-stone-100 dark:border-stone-800 print:hidden">
                <div className="flex flex-wrap items-center gap-1.5">
                  <a
                    href={`https://www.facebook.com/sharer/sharer.php?u=${sharePayload.encodedUrl}&quote=${sharePayload.encodedPostBody}&hashtag=${sharePayload.encodedPrimaryHashtag}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={handleAutoCopyShareCaption}
                    className="w-8 h-8 flex items-center justify-center bg-[#1877F2] text-white rounded hover:opacity-90 transition-opacity shadow-2xs"
                    title={ui('ফেসবুকে আকর্ষণীয় পোস্ট, হ্যাশট্যাগ ও নিউজ কার্ডসহ শেয়ার করুন', 'Share on Facebook with Ready Post, Hashtags & Card')}
                    aria-label={ui('ফেসবুকে শেয়ার করুন', 'Share on Facebook')}
                  >
                    <FacebookBrandIcon className="w-3.5 h-3.5" />
                  </a>
                  <a
                    href={settings.youtubeUrl?.trim() || 'https://www.youtube.com/'}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={handleAutoCopyShareCaption}
                    className="w-8 h-8 flex items-center justify-center bg-[#FF0000] text-white rounded hover:opacity-90 transition-opacity shadow-2xs"
                    title={ui('ইউটিউবে শেয়ার করুন (শিরোনাম, হ্যাশট্যাগ ও লিংক কপি হবে)', 'Share on YouTube (copies ready post, hashtags & link)')}
                    aria-label={ui('ইউটিউবে শেয়ার করুন', 'Share on YouTube')}
                  >
                    <YouTubeBrandIcon className="w-3.5 h-3.5" />
                  </a>
                  <a
                    href={settings.instagramUrl?.trim() || 'https://www.instagram.com/'}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={handleAutoCopyShareCaption}
                    className="w-8 h-8 flex items-center justify-center bg-gradient-to-tr from-[#f58529] via-[#dd2a7b] to-[#8134af] text-white rounded hover:opacity-90 transition-opacity shadow-2xs"
                    title={ui('ইনস্টাগ্রামে শেয়ার করুন (শিরোনাম, হ্যাশট্যাগ ও লিংক কপি হবে)', 'Share on Instagram (copies ready post, hashtags & link)')}
                    aria-label={ui('ইনস্টাগ্রামে শেয়ার করুন', 'Share on Instagram')}
                  >
                    <InstagramBrandIcon className="w-3.5 h-3.5" />
                  </a>
                  <a
                    href={`https://twitter.com/intent/tweet?text=${sharePayload.encodedXTweetText}&hashtags=${sharePayload.encodedTweetHashtags}&url=${sharePayload.encodedUrl}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={handleAutoCopyShareCaption}
                    className="w-8 h-8 flex items-center justify-center bg-stone-950 text-white rounded hover:opacity-90 transition-opacity shadow-2xs"
                    title={ui('টুইটার / এক্সে র‍্যাংকিং হ্যাশট্যাগসহ শেয়ার করুন', 'Share on X (Twitter) with Ranking Hashtags')}
                    aria-label={ui('টুইটার / এক্সে শেয়ার করুন', 'Share on X (Twitter)')}
                  >
                    <XTwitterBrandIcon className="w-3.5 h-3.5" />
                  </a>
                  <a
                    href={`https://www.linkedin.com/sharing/share-offsite/?url=${sharePayload.encodedUrl}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={handleAutoCopyShareCaption}
                    className="w-8 h-8 flex items-center justify-center bg-[#0A66C2] text-white rounded hover:opacity-90 transition-opacity shadow-2xs"
                    title={ui('লিংকডইনে প্রস্তুত পোস্ট ও হ্যাশট্যাগসহ শেয়ার করুন', 'Share on LinkedIn with Ready Post & Hashtags')}
                    aria-label={ui('লিংকডইনে শেয়ার করুন', 'Share on LinkedIn')}
                  >
                    <LinkedInBrandIcon className="w-3.5 h-3.5" />
                  </a>
                  <a
                    href={`https://www.threads.net/intent/post?text=${sharePayload.encodedFullText}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={handleAutoCopyShareCaption}
                    className="w-8 h-8 flex items-center justify-center bg-neutral-900 text-white rounded hover:opacity-90 transition-opacity shadow-2xs"
                    title={ui('থ্রেডসে প্রস্তুত পোস্ট ও হ্যাশট্যাগসহ শেয়ার করুন', 'Share on Threads with Ready Post & Hashtags')}
                    aria-label={ui('থ্রেডসে শেয়ার করুন', 'Share on Threads')}
                  >
                    <ThreadsBrandIcon className="w-3.5 h-3.5" />
                  </a>
                  <a
                    href={`https://api.whatsapp.com/send?text=${sharePayload.encodedWhatsappText}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-8 h-8 flex items-center justify-center bg-[#25D366] text-white rounded hover:opacity-90 transition-opacity shadow-2xs"
                    title={ui('হোয়াটসঅ্যাপে কার্ড, শিরোনাম ও হ্যাশট্যাগসহ পাঠান', 'Share on WhatsApp with Card, Title & Hashtags')}
                    aria-label={ui('হোয়াটসঅ্যাপে শেয়ার করুন', 'Share on WhatsApp')}
                  >
                    <WhatsAppBrandIcon className="w-3.5 h-3.5" />
                  </a>
                  <a
                    href={`https://t.me/share/url?url=${sharePayload.encodedUrl}&text=${sharePayload.encodedPostBody}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-8 h-8 flex items-center justify-center bg-[#229ED9] text-white rounded hover:opacity-90 transition-opacity shadow-2xs"
                    title={ui('টেলিগ্রামে শিরোনাম ও হ্যাশট্যাগসহ শেয়ার করুন', 'Share on Telegram with Title & Hashtags')}
                    aria-label={ui('টেলিগ্রামে শেয়ার করুন', 'Share on Telegram')}
                  >
                    <TelegramBrandIcon className="w-3.5 h-3.5" />
                  </a>
                  <a
                    href={`mailto:?subject=${sharePayload.encodedTitle}&body=${sharePayload.encodedFullText}`}
                    className="w-8 h-8 flex items-center justify-center bg-rose-700 text-white rounded hover:bg-rose-800 transition-colors shadow-2xs"
                    title={ui('ইমেইলে শেয়ার করুন', 'Share via Email')}
                    aria-label={ui('ইমেইলে শেয়ার করুন', 'Share via Email')}
                  >
                    <Mail className="w-3.5 h-3.5" />
                  </a>
                  <button
                    type="button"
                    onClick={() => void handleNativeRichShare()}
                    className="h-8 px-2.5 flex items-center gap-1 rounded text-xs font-semibold bg-rose-900 hover:bg-rose-800 text-white transition-colors cursor-pointer"
                    title={ui('শিরোনাম, ট্যাগ হ্যাশট্যাগ ও নিউজ কার্ডসহ শেয়ার করুন', 'Share with Title, Hashtags & Card')}
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>{ui('শেয়ার', 'Share')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className={`h-8 px-2.5 flex items-center gap-1 rounded text-xs font-semibold border transition-colors cursor-pointer ${
                      copied
                        ? 'bg-emerald-600 text-white border-emerald-700'
                        : 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-200 border-stone-200 dark:border-stone-700 hover:bg-stone-200 dark:hover:bg-stone-700'
                    }`}
                    title={ui('প্রস্তুত পোস্ট, হ্যাশট্যাগ ও লিংক কপি করুন', 'Copy ready post, hashtags & link')}
                    aria-label={ui('লিংক ও পোস্ট কপি করুন', 'Copy post & link')}
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Link2 className="w-3.5 h-3.5" />}
                    <span>
                      {copied
                        ? ui('পোস্ট ও হ্যাশট্যাগ কপি হয়েছে ✓', 'Post & Hashtags Copied ✓')
                        : ui('পোস্ট ও লিংক কপি', 'Copy Post & Link')}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenNewsCardGenerator(article)}
                    className="h-8 flex items-center gap-1.5 text-xs font-semibold px-3 bg-gradient-to-r from-rose-700 to-amber-600 text-white rounded hover:opacity-95 transition-opacity shadow-xs cursor-pointer"
                    title={ui(
                      'ইনস্টাগ্রাম ও ফেসবুকের জন্য নিউজ কার্ড তৈরি ও ডাউনলোড করুন',
                      'Create and download News Card for Instagram & Facebook'
                    )}
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span>{ui('নিউজ কার্ড', 'News Card')}</span>
                  </button>
                </div>

                <div className="flex items-center gap-1.5 text-stone-600 dark:text-stone-300">
                  <button
                    type="button"
                    onClick={handleSpeechToggle}
                    className={`flex items-center gap-1 px-2.5 py-1.5 rounded text-xs font-medium border transition-colors cursor-pointer ${
                      isSpeaking
                        ? 'bg-rose-800 text-white border-rose-900'
                        : 'border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800'
                    }`}
                    title={ui('সংবাদটি অডিওতে শুনুন', 'Listen to article audio')}
                  >
                    {isSpeaking ? (
                      <VolumeX className="w-3.5 h-3.5" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5" />
                    )}
                    <span className="hidden sm:inline">
                      {isSpeaking ? ui('থামুন', 'Stop') : ui('শুনুন', 'Listen')}
                    </span>
                  </button>

                  <div className="flex items-center border border-stone-200 dark:border-stone-700 rounded overflow-hidden text-xs">
                    <button
                      type="button"
                      onClick={() => handleFontSizeChange('normal')}
                      className={`px-2 py-1.5 cursor-pointer ${
                        fontSize === 'normal' ? 'bg-stone-200 dark:bg-stone-700 font-bold' : ''
                      }`}
                    >
                      {ui('অ', 'A')}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleFontSizeChange('large')}
                      className={`px-2 py-1.5 text-sm cursor-pointer ${
                        fontSize === 'large' ? 'bg-stone-200 dark:bg-stone-700 font-bold' : ''
                      }`}
                    >
                      {ui('অ+', 'A+')}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleCopy}
                    className="p-2 rounded hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
                    title={ui('লিংক কপি করুন', 'Copy link')}
                  >
                    {copied ? (
                      <Check className="w-4 h-4 text-emerald-600" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleBookmark}
                    className="p-2 rounded hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
                    title={ui('সংরক্ষণ করুন', 'Bookmark')}
                  >
                    <Bookmark
                      className={`w-4 h-4 ${bookmarked ? 'fill-rose-700 text-rose-700' : ''}`}
                    />
                  </button>

                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="p-2 rounded hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
                    title={ui('প্রিন্ট করুন', 'Print')}
                  >
                    <Printer className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </header>

            {/* Featured Media */}
            <figure className="space-y-2">
              <div className="w-full aspect-16/9 rounded-xs overflow-hidden bg-stone-100 dark:bg-stone-800">
                <NewsImage
                  src={article.featuredImage}
                  alt={article.imageAlt || article.imageCaption || `${article.title} — ${article.categoryName}`}
                  title={article.title}
                  priority
                  className="w-full h-full object-cover"
                />
              </div>
              <figcaption className="flex items-center justify-between text-xs text-stone-500 italic px-1">
                <span>{article.imageCaption || article.title}</span>
                <span>
                  {ui('ছবি:', 'Photo:')}{' '}
                  {article.imagePhotographer || ui('সংবাদী আর্কাইভ', 'Sangbadi Archive')}
                </span>
              </figcaption>
            </figure>

            {/* Article Prose */}
            <article
              className={`space-y-5 text-stone-800 dark:text-stone-200 font-sans max-w-prose ${
                fontSize === 'large'
                  ? 'text-lg sm:text-xl leading-relaxed'
                  : 'text-base sm:text-lg leading-relaxed'
              }`}
            >
              <p className="first-letter:text-5xl first-letter:font-serif first-letter:font-bold first-letter:float-left first-letter:mr-3 first-letter:mt-1 first-letter:text-rose-900 dark:first-letter:text-rose-400">
                {article.excerpt}
              </p>

              {paragraphs.map((para, idx) => (
                <Fragment key={idx}>
                  <p className="leading-relaxed">{para}</p>
                  <AdBanner slotId="AD-10" adSlots={adSlots} className="-mt-2!" />
                  {idx === 1 && (
                    <blockquote className="my-6 py-4 px-5 bg-stone-50 dark:bg-stone-900/60 border-y border-stone-200 dark:border-stone-800 font-serif text-lg sm:text-xl italic text-stone-900 dark:text-stone-100 text-center">
                      {ui(
                        '“সঠিক তথ্যের উপস্থাপন এবং দায়িত্বশীল নীতি নির্ধারণের মাধ্যমেই যেকোনো সংকট অতিক্রম করা সম্ভব।”',
                        '"Through accurate reporting and responsible policymaking, any crisis can be overcome."'
                      )}
                    </blockquote>
                  )}
                  {idx === 1 && affiliateProduct && (
                    <div className="my-6 p-4 sm:p-5 bg-gradient-to-r from-amber-50/70 via-rose-50/40 to-stone-50 dark:from-amber-950/25 dark:via-rose-950/20 dark:to-stone-900 border border-amber-200 dark:border-amber-900/60 rounded-xs flex flex-col sm:flex-row items-center gap-4 shadow-2xs">
                      {affiliateProduct.imageUrl && (
                        <div className="w-full sm:w-36 h-24 rounded overflow-hidden shrink-0 bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700">
                          <img
                            src={affiliateProduct.imageUrl}
                            alt={affiliateProduct.title}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      )}
                      <div className="flex-1 space-y-1 text-center sm:text-left min-w-0">
                        <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 text-[11px]">
                          <span className="font-bold uppercase tracking-wider px-1.5 py-0.5 bg-amber-200/70 dark:bg-amber-900/50 text-amber-950 dark:text-amber-200 rounded-2xs">
                            {ui('বিজ্ঞাপন · স্পনসরড অফার', 'Advertisement · Affiliate Offer')}
                          </span>
                          <span className="font-bold text-rose-800 dark:text-rose-400">
                            {affiliateProduct.platform} {ui('স্পেশাল অফার', 'Partner Offer')}
                          </span>
                          {affiliateProduct.badgeText && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-semibold text-amber-700 dark:text-amber-400">
                                {affiliateProduct.badgeText}
                              </span>
                            </>
                          )}
                        </div>
                        <h4 className="text-sm sm:text-base font-bold font-serif text-stone-900 dark:text-stone-100 line-clamp-2">
                          {affiliateProduct.title}
                        </h4>
                        {affiliateProduct.priceText && (
                          <p className="text-xs font-semibold text-rose-800 dark:text-rose-400 tabular-nums">
                            {affiliateProduct.priceText}
                          </p>
                        )}
                      </div>
                      {safeAffiliateHref ? (
                        <a
                          href={safeAffiliateHref}
                          target="_blank"
                          rel="noopener noreferrer sponsored"
                          onClick={() => {
                            if (rawAffiliateProduct) {
                              trackAffiliateClick(rawAffiliateProduct, article);
                            }
                          }}
                          className="px-4 py-2.5 bg-rose-900 hover:bg-rose-800 text-white text-xs font-bold rounded flex items-center gap-1.5 shrink-0 transition-colors shadow-xs"
                        >
                          <ShoppingBag className="w-3.5 h-3.5" />
                          <span>{affiliateProduct.ctaText || ui('অফারটি দেখুন', 'View Offer')}</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            if (rawAffiliateProduct) {
                              trackAffiliateClick(rawAffiliateProduct, article);
                            }
                            onNavigate('contact');
                          }}
                          className="px-4 py-2.5 bg-rose-900 hover:bg-rose-800 text-white text-xs font-bold rounded flex items-center gap-1.5 shrink-0 transition-colors shadow-xs cursor-pointer"
                        >
                          <ShoppingBag className="w-3.5 h-3.5" />
                          <span>{affiliateProduct.ctaText || ui('অফারটি দেখুন', 'View Offer')}</span>
                          <ExternalLink className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  )}
                </Fragment>
              ))}
            </article>

            {/* Original Reporting & Newsroom Analysis */}
            {((Array.isArray(article.keyTakeaways) && article.keyTakeaways.length > 0) ||
              article.originalAnalysis) && (
              <section className="article-key-takeaways p-5 bg-stone-50 dark:bg-stone-900/60 border border-stone-200 dark:border-stone-800 border-l-4 border-l-rose-800 rounded-xs space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-rose-800 dark:text-rose-400">
                  <Sparkles className="w-4 h-4" />
                  <span>{ui('মূল তথ্য ও নিজস্ব বিশ্লেষণ', 'Key Takeaways & Sangbadi Analysis')}</span>
                </div>
                {Array.isArray(article.keyTakeaways) && article.keyTakeaways.length > 0 && (
                  <ul className="space-y-1.5 text-sm text-stone-800 dark:text-stone-200 list-disc pl-5">
                    {article.keyTakeaways.map((point, i) => (
                      <li key={i} className="leading-relaxed">
                        {point}
                      </li>
                    ))}
                  </ul>
                )}
                {article.originalAnalysis && (
                  <p className="text-xs sm:text-sm text-stone-700 dark:text-stone-300 leading-relaxed pt-2 border-t border-stone-200 dark:border-stone-800">
                    <strong className="text-stone-900 dark:text-stone-100">
                      {ui('নিজস্ব বিশ্লেষণ:', 'Newsroom Context:')}{' '}
                    </strong>
                    {article.originalAnalysis}
                  </p>
                )}
              </section>
            )}

            {/* Correction Note (if updated/corrected) */}
            {article.correctionNote && (
              <div className="p-4 bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 rounded-xs text-xs text-amber-950 dark:text-amber-200 flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700 dark:text-amber-400" />
                <div className="space-y-1">
                  <p className="font-bold">
                    {ui('সংশোধনী নোট', 'Editorial Correction Note')}
                  </p>
                  <p>{article.correctionNote}</p>
                  <button
                    type="button"
                    onClick={() => onNavigate('corrections-policy')}
                    className="underline font-semibold cursor-pointer"
                  >
                    {ui('আমাদের সংশোধনী নীতি পড়ুন', 'Read our Corrections Policy')}
                  </button>
                </div>
              </div>
            )}

            {/* Reliable Sources & Fact-Checking Verification */}
            <section className="p-4 sm:p-5 bg-white dark:bg-stone-900/50 border border-stone-200 dark:border-stone-800 rounded-xs space-y-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-bold text-emerald-800 dark:text-emerald-400">
                  <ShieldCheck className="w-4 h-4" />
                  <span>{ui('তথ্য যাচাই ও নির্ভরযোগ্য সূত্র', 'Fact-Checking & Source Attribution')}</span>
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate('editorial-policy')}
                  className="text-rose-800 dark:text-rose-400 hover:underline font-semibold cursor-pointer"
                >
                  {ui('সম্পাদকীয় নীতিমালা', 'Editorial Standards')}
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-stone-600 dark:text-stone-300">
                <span>
                  <strong>{ui('যাচাইকারী:', 'Verified by:')}</strong>{' '}
                  {article.factCheckedBy || ui('সংবাদী ফ্যাক্ট-চেক ডেস্ক', 'Sangbadi Fact-Check Desk')}
                </span>
                <span>
                  <strong>{ui('সূত্র:', 'Source Attribution:')}</strong>{' '}
                  {article.sourceUrl ? (
                    <a
                      href={article.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer nofollow"
                      className="text-rose-800 dark:text-rose-400 hover:underline inline-flex items-center gap-1"
                    >
                      <span>{article.sourceName || ui('মূল সংবাদ মাধ্যম', 'Original Wire Source')}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  ) : (
                    <span>{article.sourceName || ui('সংবাদী নিজস্ব প্রতিবেদন', 'Sangbadi Original Reporting')}</span>
                  )}
                </span>
              </div>
              <p className="text-[11px] text-stone-500 dark:text-stone-400 flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                <span>
                  {ui(
                    'সংবাদী-র ফ্যাক্ট-চেক ও সম্পাদকীয় নীতিমালা অনুসরণ করে তথ্য যাচাইকৃত।',
                    'Cross-verified against primary dispatches and Sangbadi editorial accuracy standards.'
                  )}
                </span>
              </p>
            </section>

            {/* Tags */}
            {article.tags && article.tags.length > 0 && (
              <div className="pt-4 border-t border-stone-200 dark:border-stone-800">
                <span className="text-xs font-bold text-stone-500 block mb-2">
                  {ui('সম্পর্কিত বিষয়:', 'Related Topics:')}
                </span>
                <div className="flex flex-wrap gap-2">
                  {article.tags.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => onNavigate('search', tag)}
                      className="px-2.5 py-1 text-xs bg-stone-100 dark:bg-stone-800 hover:bg-rose-50 hover:text-rose-900 dark:hover:bg-rose-950/40 rounded transition-colors text-stone-700 dark:text-stone-300 cursor-pointer"
                    >
                      #{tag}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Author Box */}
            <div className="p-4 sm:p-5 bg-stone-50 dark:bg-stone-900/40 border border-stone-200 dark:border-stone-800 rounded-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3.5 min-w-0">
                <img
                  src={authorProfile.avatar}
                  alt={authorProfile.name}
                  className="w-12 h-12 rounded-full object-cover border border-stone-300 dark:border-stone-700 shrink-0 bg-stone-200"
                />
                <div className="min-w-0 space-y-0.5">
                  <button
                    type="button"
                    onClick={() => onNavigate('author', authorProfile.slug)}
                    className="text-sm font-bold text-stone-900 dark:text-stone-100 hover:text-rose-800 dark:hover:text-rose-400 hover:underline text-left cursor-pointer"
                  >
                    {authorProfile.name}
                  </button>
                  <p className="text-xs text-stone-600 dark:text-stone-400 font-medium">
                    {authorProfile.designation} · {authorProfile.location}
                  </p>
                  <p className="text-xs text-stone-500 dark:text-stone-400 line-clamp-2">
                    {authorProfile.bio}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('author', authorProfile.slug)}
                className="px-3 py-1.5 text-xs font-semibold border border-stone-300 dark:border-stone-700 rounded hover:border-rose-800 hover:text-rose-800 dark:hover:text-rose-400 shrink-0 cursor-pointer transition-colors"
              >
                {ui('প্রোফাইল দেখুন', 'Author Profile')}
              </button>
            </div>

            {/* Ad directly above Related News */}
            <AdBanner slotId="AD-15" adSlots={adSlots} className="-mt-2!" />

            {/* 6 Related Articles */}
            <section className="pt-6 border-t border-stone-200 dark:border-stone-800 space-y-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <h3 className="text-xl sm:text-2xl font-bold font-serif text-stone-900 dark:text-stone-100">
                    {ui('সম্পর্কিত আরও সংবাদ', 'More Related News')}
                  </h3>
                  <span className="text-xs text-stone-500">
                    {ui('· ৬টি সংবাদ', '· 6 Articles')}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('category', article.categoryId)}
                  className="text-xs font-semibold text-rose-800 dark:text-rose-400 hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <span>{ui('বিভাগের সব খবর', 'All Category News')}</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {relatedArticles.slice(0, 6).map((rel) => (
                  <article
                    key={`bottom-rel-${rel.id}`}
                    onClick={() => {
                      onNavigate('article', rel.slug);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="group bg-white dark:bg-stone-900/60 border border-stone-200/90 dark:border-stone-800 rounded-xs overflow-hidden flex flex-col justify-between hover:shadow-md hover:border-rose-400 dark:hover:border-rose-800/80 transition-all duration-300 cursor-pointer"
                  >
                    <div>
                      <div className="relative aspect-16/10 w-full overflow-hidden bg-stone-100 dark:bg-stone-800">
                        <NewsImage
                          src={rel.featuredImage}
                          alt={rel.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ease-out"
                        />
                      </div>
                      <div className="p-3.5 space-y-2">
                        <span className="text-[11px] font-semibold text-rose-800 dark:text-rose-400 block">
                          {rel.categoryName}
                        </span>
                        <h4 className="text-base sm:text-lg font-bold font-serif text-stone-950 dark:text-stone-50 group-hover:text-rose-800 dark:group-hover:text-rose-400 leading-snug transition-colors">
                          {rel.title}
                        </h4>
                        {rel.excerpt && (
                          <p className="text-xs text-stone-600 dark:text-stone-400 line-clamp-2 leading-relaxed">
                            {rel.excerpt}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="px-3.5 pb-3.5 pt-2 border-t border-stone-100 dark:border-stone-800/60 flex items-center justify-between text-[11px] text-stone-500 dark:text-stone-400">
                      <span className="font-medium text-stone-700 dark:text-stone-300 truncate max-w-[120px]">
                        {rel.authorName || ui('সংবাদী ডেস্ক', 'Sangbadi Desk')}
                      </span>
                      <span className="flex items-center gap-1 shrink-0">
                        <Clock className="w-3 h-3 text-rose-700 dark:text-rose-400" />
                        {formatRelativeBnTime(rel.publishedAt)}
                      </span>
                    </div>
                  </article>
                ))}
              </div>
            </section>

            <AdBanner slotId="AD-16" adSlots={adSlots} className="-mt-2!" />

            {/* Comments Section */}
            <section className="pt-6 border-t border-stone-200 dark:border-stone-800 space-y-6 print:hidden">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold font-serif text-stone-900 dark:text-stone-100 flex items-center gap-2">
                  <MessageSquare className="w-5 h-5 text-rose-800" />
                  <span>
                    {ui('পাঠকের মতামত', 'Reader Comments')} ({toBn(comments.length)})
                  </span>
                </h3>
              </div>

              {user ? (
                <form
                  onSubmit={handleCommentSubmit}
                  className="space-y-3 bg-white dark:bg-stone-900/60 p-4 border border-stone-200 dark:border-stone-800 rounded-xs"
                >
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-stone-700 dark:text-stone-300">
                      {ui('আপনার সুচিন্তিত মতামত লিখুন', 'Write your thoughtful comment')}
                    </h4>
                    <span className="text-[11px] text-stone-500">
                      {userAccount?.displayName || user.displayName || user.email}
                    </span>
                  </div>
                  {commentSuccess && (
                    <div className="p-2.5 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 text-xs rounded border border-emerald-200">
                      {ui(
                        'ধন্যবাদ! আপনার মন্তব্যটি সফলভাবে সংরক্ষিত ও প্রকাশিত হয়েছে।',
                        'Thank you! Your comment has been saved and published.'
                      )}
                    </div>
                  )}
                  {commentError && (
                    <div className="p-2.5 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 text-xs rounded border border-rose-200">
                      {commentError}
                    </div>
                  )}
                  <input
                    type="text"
                    required
                    placeholder={ui('আপনার প্রদর্শিত নাম *', 'Your Display Name *')}
                    value={commentName}
                    onChange={(e) => setCommentName(e.target.value)}
                    className="w-full text-xs px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded focus:outline-none focus:ring-1 focus:ring-rose-800"
                  />
                  <textarea
                    required
                    rows={3}
                    placeholder={ui(
                      'শালীন ও গঠনমূলক মতামত লিখুন...',
                      'Write a respectful and constructive comment...'
                    )}
                    value={commentBody}
                    onChange={(e) => setCommentBody(e.target.value)}
                    className="w-full text-xs p-3 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded focus:outline-none focus:ring-1 focus:ring-rose-800"
                  />
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-4 py-2 bg-rose-900 hover:bg-rose-800 disabled:opacity-60 text-white text-xs font-semibold rounded transition-colors cursor-pointer"
                  >
                    {submitting
                      ? ui('পাঠানো হচ্ছে...', 'Submitting...')
                      : ui('মন্তব্য প্রকাশ করুন', 'Post Comment')}
                  </button>
                </form>
              ) : (
                <div className="bg-white dark:bg-stone-900/60 p-4 border border-stone-200 dark:border-stone-800 rounded-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div>
                    <h4 className="text-xs font-bold text-stone-800 dark:text-stone-200">
                      {ui('মতামত দিতে আপনার অ্যাকাউন্টে লগইন করুন', 'Log in to your account to comment')}
                    </h4>
                    <p className="text-[11px] text-stone-500 mt-0.5">
                      {ui(
                        'লগইন করলে আপনার মন্তব্য ও সংরক্ষিত খবর স্থায়ীভাবে আপনার অ্যাকাউন্টে সংরক্ষিত থাকবে।',
                        'Signing in permanently saves your comments and bookmarked articles to your account.'
                      )}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenAuth}
                    className="px-4 py-2 bg-rose-900 hover:bg-rose-800 text-white text-xs font-semibold rounded transition-colors cursor-pointer shrink-0"
                  >
                    {ui('লগইন করুন', 'Log In')}
                  </button>
                </div>
              )}

              <div className="space-y-3">
                {comments.length === 0 ? (
                  <p className="text-xs text-stone-500 italic text-center py-4">
                    {ui(
                      'এই সংবাদের এখনো কোনো মন্তব্য নেই। প্রথম মন্তব্যটি আপনিই করুন।',
                      'No comments on this article yet. Be the first to share your thoughts.'
                    )}
                  </p>
                ) : (
                  comments.map((c) => (
                    <div
                      key={c.id}
                      className="p-3.5 bg-stone-50 dark:bg-stone-900/40 border border-stone-200 dark:border-stone-800 rounded-xs space-y-1"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-stone-800 dark:text-stone-200">{c.name}</span>
                        <span className="text-[11px] text-stone-400">
                          {formatBnDate(c.createdAt)}
                        </span>
                      </div>
                      <p className="text-xs text-stone-700 dark:text-stone-300 leading-relaxed">
                        {c.content}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </section>

            <AdBanner slotId="AD-17" adSlots={adSlots} className="-mt-2!" />
          </div>

          {/* Sticky Sidebar */}
          <aside className="lg:col-span-4 space-y-6">
            <AdBanner slotId="AD-11" adSlots={adSlots} />

            <div className="bg-white dark:bg-stone-900/40 border border-stone-200 dark:border-stone-800 rounded-xs p-4 space-y-3 shadow-2xs">
              <div className="border-b border-stone-200 dark:border-stone-800 pb-2">
                <h3 className="text-base font-bold font-serif text-stone-900 dark:text-stone-100">
                  {ui('আরও পড়ুন:', 'Read More:')} {article.categoryName}
                </h3>
              </div>
              <div className="space-y-3">
                {relatedArticles.slice(0, 3).map((rel) => (
                  <HorizontalCard
                    key={rel.id}
                    article={rel}
                    showExcerpt={false}
                    onClick={() => {
                      onNavigate('article', rel.slug);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                  />
                ))}
              </div>
            </div>

            <AdBanner slotId="AD-22" adSlots={adSlots} />

            {relatedArticles.length > 3 && (
              <div className="bg-white dark:bg-stone-900/40 border border-stone-200 dark:border-stone-800 rounded-xs p-4 space-y-3 shadow-2xs">
                <div className="border-b border-stone-200 dark:border-stone-800 pb-2 flex items-center justify-between">
                  <h3 className="text-base font-bold font-serif text-stone-900 dark:text-stone-100">
                    {ui('সর্বাধিক পঠিত সংবাদ', 'Most Read News')}
                  </h3>
                  <span className="text-[11px] text-stone-400">{ui('জনপ্রিয়', 'Popular')}</span>
                </div>
                <div className="space-y-3">
                  {relatedArticles.slice(3, 6).map((rel) => (
                    <HorizontalCard
                      key={`pop-${rel.id}`}
                      article={rel}
                      showExcerpt={false}
                      onClick={() => {
                        onNavigate('article', rel.slug);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                    />
                  ))}
                </div>
              </div>
            )}

            <div className="sticky top-16 space-y-3">
              <AdBanner slotId="AD-23" adSlots={adSlots} />
              <AdBanner slotId="AD-21" adSlots={adSlots} />
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
