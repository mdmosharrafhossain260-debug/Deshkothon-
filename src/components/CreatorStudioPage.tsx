import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  Edit3,
  Eye,
  FileText,
  LogIn,
  Newspaper,
  PlusCircle,
  Send,
  Trash2,
  Wallet,
} from 'lucide-react';
import {
  calculateContributorEarnings,
  useFirebase,
} from '../contexts/FirebaseContext';
import { useLanguage } from '../contexts/LanguageContext';
import { getArticleViewBonus } from '../data/newsStore';
import type { Article, Category, PageRoute, PayoutMethod } from '../types/news';
import { formatBnDate, toBn } from '../utils/bengali';
import { WebsiteRecentPostsSearch } from './admin/WebsiteRecentPostsSearch';

interface CreatorStudioPageProps {
  categories: Category[];
  onNavigate: (route: PageRoute, param?: string) => void;
}

type StudioTab = 'my-articles' | 'write' | 'payouts';

const PAYOUT_METHODS: { id: PayoutMethod; labelBn: string; labelEn: string }[] = [
  { id: 'bkash', labelBn: 'বিকাশ (bKash)', labelEn: 'bKash' },
  { id: 'nagad', labelBn: 'নগদ (Nagad)', labelEn: 'Nagad' },
  { id: 'rocket', labelBn: 'রকেট (Rocket)', labelEn: 'Rocket' },
  { id: 'bank', labelBn: 'ব্যাংক ট্রান্সফার (Bank)', labelEn: 'Bank Transfer' },
];

export function CreatorStudioPage({ categories, onNavigate }: CreatorStudioPageProps) {
  const {
    user,
    userAccount,
    authReady,
    authLoading,
    signInWithGoogle,
    myArticles,
    withdrawals,
    saveUserArticle,
    deleteUserArticle,
    updateUserProfile,
    submitWithdrawalRequest,
  } = useFirebase();
  const { ui, t } = useLanguage();

  const [activeTab, setActiveTab] = useState<StudioTab>('my-articles');
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Article editor state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [subTitle, setSubTitle] = useState('');
  const [categoryId, setCategoryId] = useState(categories[0]?.id || 'bangladesh');
  const [featuredImage, setFeaturedImage] = useState('/default-article.png');
  const [imageCaption, setImageCaption] = useState('');
  const [excerpt, setExcerpt] = useState('');
  const [content, setContent] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [status, setStatus] = useState<'published' | 'draft'>('published');
  const [savingArticle, setSavingArticle] = useState(false);

  // Payment settings & withdrawal form state
  const [payoutMethod, setPayoutMethod] = useState<PayoutMethod>(
    userAccount?.payoutMethod || 'bkash'
  );
  const [payoutAccount, setPayoutAccount] = useState(userAccount?.payoutAccount || '');
  const [savingPayout, setSavingPayout] = useState(false);

  const [wdMethod, setWdMethod] = useState<PayoutMethod>(
    userAccount?.payoutMethod || 'bkash'
  );
  const [wdAccount, setWdAccount] = useState(userAccount?.payoutAccount || '');
  const [wdAmount, setWdAmount] = useState('100');
  const [wdNote, setWdNote] = useState('');
  const [submittingWd, setSubmittingWd] = useState(false);

  useEffect(() => {
    if (userAccount?.payoutMethod) {
      setPayoutMethod(userAccount.payoutMethod);
      setWdMethod(userAccount.payoutMethod);
    }
    if (userAccount?.payoutAccount) {
      setPayoutAccount(userAccount.payoutAccount);
      setWdAccount((prev) => prev || userAccount.payoutAccount || '');
    }
  }, [userAccount?.payoutMethod, userAccount?.payoutAccount]);

  const showNotice = (type: 'ok' | 'err', text: string) => {
    setNotice({ type, text });
    setTimeout(() => setNotice(null), 5000);
  };

  const articleStats = useMemo(() => {
    let totalViews = 0;
    const rows = myArticles.map((art) => {
      const views = (art.viewCount || 0) + getArticleViewBonus(art.id);
      totalViews += views;
      const earned = calculateContributorEarnings(views);
      return { article: art, views, earned };
    });
    const totalEarned = Math.round(
      rows.reduce((sum, r) => sum + r.earned, 0) * 100
    ) / 100;
    return { rows, totalViews, totalEarned };
  }, [myArticles]);

  const payoutStats = useMemo(() => {
    let pending = 0;
    let approved = 0;
    withdrawals.forEach((w) => {
      if (w.status === 'pending') pending += Number(w.amount || 0);
      else if (w.status === 'approved') approved += Number(w.amount || 0);
    });
    const available = Math.max(
      0,
      Math.round((articleStats.totalEarned - pending - approved) * 100) / 100
    );
    return { pending, approved, available };
  }, [withdrawals, articleStats.totalEarned]);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setSubTitle('');
    setCategoryId(categories[0]?.id || 'bangladesh');
    setFeaturedImage('/default-article.png');
    setImageCaption('');
    setExcerpt('');
    setContent('');
    setTagsInput('');
    setStatus('published');
  };

  const handleEditArticle = (art: Article) => {
    setEditingId(art.id);
    setTitle(art.title || '');
    setSubTitle(art.subTitle || '');
    setCategoryId(art.categoryId || categories[0]?.id || 'bangladesh');
    setFeaturedImage(art.featuredImage || '/default-article.png');
    setImageCaption(art.imageCaption || '');
    setExcerpt(art.excerpt || '');
    setContent(art.content || '');
    setTagsInput((art.tags || []).join(', '));
    setStatus(art.status === 'draft' ? 'draft' : 'published');
    setActiveTab('write');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleArticleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) {
      showNotice('err', ui('শিরোনাম এবং বিস্তারিত সংবাদ অবশ্যই লিখুন।', 'Title and article body are required.'));
      return;
    }
    const cleanImg = featuredImage.trim() || '/default-article.png';
    if (cleanImg.length > 500) {
      showNotice(
        'err',
        ui(
          'ছবির লিংকটি ৫০০ অক্ষরের মধ্যে হতে হবে (সরাসরি ইমেজ URL ব্যবহার করুন)।',
          'Image URL must be under 500 characters. Please use a direct image URL.'
        )
      );
      return;
    }

    setSavingArticle(true);
    try {
      const tags = tagsInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 15);

      await saveUserArticle({
        id: editingId || undefined,
        title: title.trim(),
        subTitle: subTitle.trim(),
        categoryId,
        featuredImage: cleanImg,
        imageCaption: imageCaption.trim(),
        excerpt: excerpt.trim(),
        content: content.trim(),
        tags,
        status,
      });

      showNotice(
        'ok',
        editingId
          ? ui('আপনার সংবাদটি সফলভাবে হালনাগাদ হয়েছে।', 'Your article has been updated.')
          : ui('আপনার সংবাদটি সফলভাবে প্রকাশিত হয়েছে!', 'Your article has been published!')
      );
      resetForm();
      setActiveTab('my-articles');
    } catch (err) {
      showNotice(
        'err',
        err instanceof Error
          ? err.message
          : ui('সংবাদ সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।', 'Failed to save article. Please try again.')
      );
    } finally {
      setSavingArticle(false);
    }
  };

  const handleDelete = async (articleId: string) => {
    try {
      await deleteUserArticle(articleId);
      showNotice('ok', ui('সংবাদটি মুছে ফেলা হয়েছে।', 'Article deleted.'));
    } catch (err) {
      showNotice(
        'err',
        err instanceof Error
          ? err.message
          : ui('সংবাদ মুছে ফেলা যায়নি।', 'Unable to delete article.')
      );
    }
  };

  const handleSavePayoutSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payoutAccount.trim()) {
      showNotice('err', ui('পেমেন্ট একাউন্ট নম্বর লিখুন।', 'Enter your payout account number.'));
      return;
    }
    setSavingPayout(true);
    try {
      await updateUserProfile({
        payoutMethod,
        payoutAccount: payoutAccount.trim(),
      });
      setWdMethod(payoutMethod);
      setWdAccount(payoutAccount.trim());
      showNotice('ok', ui('পেমেন্ট তথ্য সংরক্ষিত হয়েছে।', 'Payout account saved.'));
    } catch (err) {
      showNotice(
        'err',
        err instanceof Error ? err.message : ui('সংরক্ষণ করা যায়নি।', 'Failed to save payout details.')
      );
    } finally {
      setSavingPayout(false);
    }
  };

  const handleWithdrawSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Math.round(Number(wdAmount || 0));
    if (numericAmount < 100) {
      showNotice('err', ui('সর্বনিম্ন ১০০ টাকা উত্তোলন করা যাবে।', 'Minimum withdrawal amount is ৳100.'));
      return;
    }
    if (numericAmount > payoutStats.available) {
      showNotice(
        'err',
        ui(
          'উত্তোলনযোগ্য ব্যালেন্সের চেয়ে বেশি পরিমাণ দেওয়া যাবে না।',
          'Requested amount exceeds your available balance.'
        )
      );
      return;
    }
    if (!wdAccount.trim()) {
      showNotice('err', ui('সঠিক পেমেন্ট নম্বর বা একাউন্ট দিন।', 'Provide a valid payout account.'));
      return;
    }

    setSubmittingWd(true);
    try {
      await submitWithdrawalRequest({
        amount: numericAmount,
        method: wdMethod,
        accountNumber: wdAccount.trim(),
        accountNote: wdNote.trim(),
      });
      setWdNote('');
      setWdAmount(String(Math.min(100, Math.floor(payoutStats.available - numericAmount)) || 100));
      showNotice(
        'ok',
        ui(
          'টাকা উত্তোলনের অনুরোধ সফলভাবে জমা হয়েছে। যাচাই শেষে পেমেন্ট পাঠানো হবে।',
          'Withdrawal request submitted. Payout will be processed after review.'
        )
      );
    } catch (err) {
      showNotice(
        'err',
        err instanceof Error ? err.message : ui('অনুরোধ পাঠানো যায়নি।', 'Failed to submit withdrawal.')
      );
    } finally {
      setSubmittingWd(false);
    }
  };

  if (!authReady) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-16 text-center text-sm text-stone-500">
        {ui('লোড হচ্ছে...', 'Loading...')}
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-14">
        <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-md p-6 sm:p-8 text-center space-y-4 shadow-sm">
          <div className="w-12 h-12 rounded-full bg-rose-50 dark:bg-rose-950/50 text-rose-800 dark:text-rose-400 flex items-center justify-center mx-auto">
            <Newspaper className="w-6 h-6" />
          </div>
          <h1 className="text-xl sm:text-2xl font-bold font-serif text-stone-900 dark:text-stone-100">
            {ui('রিপোর্টার ও কনট্রিবিউটর নিউজ প্যানেল', 'Contributor News & Earnings Panel')}
          </h1>
          <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-400 leading-relaxed">
            {ui(
              'নিজের লেখা সংবাদ প্রকাশ করুন, প্রতিটি সংবাদের পাঠক ভিউ ও অর্জিত আয় দেখুন এবং আপনার বিকাশ, নগদ, রকেট বা ব্যাংক একাউন্টে টাকা উত্তোলন করুন।',
              'Publish your own news reports, track article views and earnings, and withdraw funds directly to bKash, Nagad, Rocket, or Bank.'
            )}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              disabled={authLoading}
              className="px-5 py-2.5 bg-rose-900 hover:bg-rose-800 text-white text-xs font-bold rounded flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
            >
              <LogIn className="w-4 h-4" />
              <span>{ui('Google দিয়ে লগইন করুন', 'Sign in with Google')}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="px-4 py-2.5 bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 text-stone-800 dark:text-stone-200 text-xs font-semibold rounded cursor-pointer"
            >
              {ui('মূল পাতায় ফিরুন', 'Back to Home')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5">
      {/* Header Banner */}
      <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-md p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 shadow-2xs">
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="text-xs font-semibold text-rose-800 dark:text-rose-400 hover:underline flex items-center gap-1 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{ui('মূল পোর্টালে ফিরুন', 'Back to News Portal')}</span>
          </button>
          <h1 className="text-xl sm:text-2xl font-bold font-serif text-stone-900 dark:text-stone-100">
            {ui('আমার নিউজ ও আয় প্যানেল', 'My News & Earnings Panel')}
          </h1>
          <p className="text-xs text-stone-500 dark:text-stone-400">
            {userAccount?.displayName || user.displayName || user.email} · {user.email}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('my-articles')}
            className={`px-3.5 py-2 rounded text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
              activeTab === 'my-articles'
                ? 'bg-rose-900 text-white'
                : 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-200 hover:bg-stone-200'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>{ui('আমার সংবাদসমূহ', 'My Articles')}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              resetForm();
              setActiveTab('write');
            }}
            className={`px-3.5 py-2 rounded text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
              activeTab === 'write'
                ? 'bg-rose-900 text-white'
                : 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-200 hover:bg-stone-200'
            }`}
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>{ui('নতুন সংবাদ পোস্ট', 'Post News')}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('payouts')}
            className={`px-3.5 py-2 rounded text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
              activeTab === 'payouts'
                ? 'bg-rose-900 text-white'
                : 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-200 hover:bg-stone-200'
            }`}
          >
            <Wallet className="w-3.5 h-3.5" />
            <span>{ui('আয় ও টাকা উত্তোলন', 'Earnings & Withdraw')}</span>
          </button>
        </div>
      </div>

      {notice && (
        <div
          className={`p-3 rounded border text-xs font-semibold flex items-center gap-2 ${
            notice.type === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
              : 'bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-800'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice.text}</span>
        </div>
      )}

      {/* 4 Summary Cards — Strictly only user's own metrics (no % or platform split exposed) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-md p-3.5 space-y-1">
          <div className="text-[11px] font-semibold text-stone-500 flex items-center justify-between">
            <span>{ui('মোট প্রকাশিত সংবাদ', 'Total Posted News')}</span>
            <Newspaper className="w-3.5 h-3.5 text-rose-700" />
          </div>
          <div className="text-xl font-bold text-stone-900 dark:text-stone-100 tabular-nums">
            {toBn(myArticles.length)}
          </div>
        </div>

        <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-md p-3.5 space-y-1">
          <div className="text-[11px] font-semibold text-stone-500 flex items-center justify-between">
            <span>{ui('মোট সংবাদ ভিউ', 'Total Article Views')}</span>
            <Eye className="w-3.5 h-3.5 text-sky-600" />
          </div>
          <div className="text-xl font-bold text-stone-900 dark:text-stone-100 tabular-nums">
            {toBn(articleStats.totalViews)}
          </div>
        </div>

        <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-md p-3.5 space-y-1">
          <div className="text-[11px] font-semibold text-stone-500 flex items-center justify-between">
            <span>{ui('মোট অর্জিত আয়', 'Total Net Earnings')}</span>
            <Wallet className="w-3.5 h-3.5 text-emerald-600" />
          </div>
          <div className="text-xl font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
            ৳{toBn(articleStats.totalEarned.toFixed(2))}
          </div>
        </div>

        <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-md p-3.5 space-y-1">
          <div className="text-[11px] font-semibold text-stone-500 flex items-center justify-between">
            <span>{ui('উত্তোলনযোগ্য ব্যালেন্স', 'Available Balance')}</span>
            <CreditCard className="w-3.5 h-3.5 text-amber-600" />
          </div>
          <div className="text-xl font-bold text-stone-900 dark:text-stone-100 tabular-nums">
            ৳{toBn(payoutStats.available.toFixed(2))}
          </div>
        </div>
      </div>

      {/* Tab 1: My Articles & Views / Income Per News */}
      {activeTab === 'my-articles' && (
        <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-md overflow-hidden">
          <div className="px-4 py-3 border-b border-stone-200 dark:border-stone-800 flex items-center justify-between">
            <h2 className="text-sm font-bold font-serif text-stone-900 dark:text-stone-100">
              {ui('আপনার পোস্ট করা সংবাদ ও প্রতিবেদনভিত্তিক আয়', 'Your Posted News & Article Earnings')}
            </h2>
            <button
              type="button"
              onClick={() => {
                resetForm();
                setActiveTab('write');
              }}
              className="px-3 py-1.5 bg-rose-900 hover:bg-rose-800 text-white text-xs font-bold rounded flex items-center gap-1 cursor-pointer"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>{ui('নতুন পোস্ট', 'New Post')}</span>
            </button>
          </div>

          {articleStats.rows.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <p className="text-xs sm:text-sm text-stone-500">
                {ui(
                  'আপনি এখনো কোনো সংবাদ পোস্ট করেননি। আপনার প্রথম সংবাদ লিখে আয় শুরু করুন!',
                  'You have not posted any news yet. Publish your first report to start earning!'
                )}
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('write')}
                className="px-4 py-2 bg-rose-900 hover:bg-rose-800 text-white text-xs font-bold rounded cursor-pointer"
              >
                {ui('প্রথম সংবাদ লিখুন', 'Write First Article')}
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-stone-50 dark:bg-stone-800/60 border-b border-stone-200 dark:border-stone-800 text-stone-600 dark:text-stone-300">
                  <tr>
                    <th className="px-4 py-2.5 font-bold">{ui('শিরোনাম ও বিভাগ', 'Headline & Category')}</th>
                    <th className="px-4 py-2.5 font-bold">{ui('অবস্থা', 'Status')}</th>
                    <th className="px-4 py-2.5 font-bold text-right">{ui('মোট ভিউ', 'Views')}</th>
                    <th className="px-4 py-2.5 font-bold text-right">{ui('অর্জিত আয় (৳)', 'Earned (৳)')}</th>
                    <th className="px-4 py-2.5 font-bold text-right">{ui('কার্যক্রম', 'Actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                  {articleStats.rows.map(({ article, views, earned }) => (
                    <tr key={article.id} className="hover:bg-stone-50/70 dark:hover:bg-stone-800/30">
                      <td className="px-4 py-3 max-w-md">
                        <button
                          type="button"
                          onClick={() => onNavigate('article', article.slug)}
                          className="font-bold font-serif text-stone-900 dark:text-stone-100 hover:text-rose-800 dark:hover:text-rose-400 text-left line-clamp-1 cursor-pointer"
                        >
                          {t(article.title)}
                        </button>
                        <div className="text-[11px] text-stone-500 mt-0.5">
                          {t(article.categoryName)} · {formatBnDate(article.publishedAt)}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-[11px] font-bold ${
                            article.status === 'published'
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                          }`}
                        >
                          {article.status === 'published'
                            ? ui('প্রকাশিত', 'Published')
                            : ui('খসড়া', 'Draft')}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-bold tabular-nums text-stone-800 dark:text-stone-200">
                        {toBn(views)}
                      </td>
                      <td className="px-4 py-3 text-right font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                        ৳{toBn(earned.toFixed(2))}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleEditArticle(article)}
                            className="p-1.5 rounded bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 text-stone-700 dark:text-stone-300 cursor-pointer"
                            title={ui('সম্পাদনা করুন', 'Edit')}
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDelete(article.id)}
                            className="p-1.5 rounded bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 text-rose-700 dark:text-rose-400 cursor-pointer"
                            title={ui('মুছে ফেলুন', 'Delete')}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Write / Edit Article */}
      {activeTab === 'write' && (
        <div className="space-y-4">
          <WebsiteRecentPostsSearch
            onUseAsDraft={(post) => {
              setTitle(post.title);
              if (post.excerpt) setExcerpt(post.excerpt);
            }}
          />
          <form
            onSubmit={handleArticleSubmit}
            className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-md p-4 sm:p-6 space-y-4"
          >
          <div className="flex items-center justify-between border-b border-stone-200 dark:border-stone-800 pb-3">
            <h2 className="text-base font-bold font-serif text-stone-900 dark:text-stone-100">
              {editingId
                ? ui('সংবাদ সম্পাদনা করুন', 'Edit Your News Report')
                : ui('নতুন সংবাদ পোস্ট করুন', 'Write & Publish New Report')}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs font-semibold text-rose-800 hover:underline cursor-pointer"
              >
                {ui('নতুন ফর্ম খুলুন', 'Clear Form')}
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-bold text-stone-700 dark:text-stone-300 block">
                {ui('সংবাদের শিরোনাম *', 'Headline *')}
              </label>
              <input
                type="text"
                required
                maxLength={280}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={ui('আকর্ষণীয় ও নির্ভুল শিরোনাম লিখুন...', 'Enter a clear, accurate headline...')}
                className="w-full px-3 py-2 text-xs bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded text-stone-900 dark:text-stone-100"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-stone-700 dark:text-stone-300 block">
                {ui('উপ-শিরোনাম (ঐচ্ছিক)', 'Sub-headline (Optional)')}
              </label>
              <input
                type="text"
                maxLength={280}
                value={subTitle}
                onChange={(e) => setSubTitle(e.target.value)}
                placeholder={ui('সংক্ষিপ্ত উপ-শিরোনাম...', 'Short sub-headline...')}
                className="w-full px-3 py-2 text-xs bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded text-stone-900 dark:text-stone-100"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-stone-700 dark:text-stone-300 block">
                {ui('বিভাগ নির্বাচন করুন *', 'Category *')}
              </label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded text-stone-900 dark:text-stone-100"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {t(cat.name)}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-stone-700 dark:text-stone-300 block">
                {ui('প্রকাশের অবস্থা', 'Publication Status')}
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value === 'draft' ? 'draft' : 'published')}
                className="w-full px-3 py-2 text-xs bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded text-stone-900 dark:text-stone-100"
              >
                <option value="published">{ui('সরাসরি প্রকাশ করুন', 'Publish Immediately')}</option>
                <option value="draft">{ui('খসড়া হিসেবে সংরক্ষণ', 'Save as Draft')}</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-stone-700 dark:text-stone-300 block">
                {ui('সংবাদের ছবির URL', 'Featured Image URL')}
              </label>
              <input
                type="text"
                maxLength={500}
                value={featuredImage}
                onChange={(e) => setFeaturedImage(e.target.value)}
                placeholder="/default-article.png"
                className="w-full px-3 py-2 text-xs bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded text-stone-900 dark:text-stone-100"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-stone-700 dark:text-stone-300 block">
                {ui('ছবির ক্যাপশন', 'Image Caption')}
              </label>
              <input
                type="text"
                maxLength={380}
                value={imageCaption}
                onChange={(e) => setImageCaption(e.target.value)}
                placeholder={ui('ছবির বিবরণ লিখুন...', 'Describe the photo...')}
                className="w-full px-3 py-2 text-xs bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded text-stone-900 dark:text-stone-100"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-stone-700 dark:text-stone-300 block">
              {ui('সংক্ষিপ্ত সূচনা (Excerpt)', 'Short Summary (Excerpt)')}
            </label>
            <textarea
              rows={2}
              maxLength={900}
              value={excerpt}
              onChange={(e) => setExcerpt(e.target.value)}
              placeholder={ui('সংবাদের মূল সারসংক্ষেপ লিখুন...', 'Write a brief summary...')}
              className="w-full px-3 py-2 text-xs bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded text-stone-900 dark:text-stone-100"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-stone-700 dark:text-stone-300 block">
              {ui('বিস্তারিত সংবাদ *', 'Full Article Content *')}
            </label>
            <textarea
              required
              rows={8}
              maxLength={29000}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder={ui('সম্পূর্ণ সংবাদটি বিস্তারিতভাবে লিখুন...', 'Write the full report here...')}
              className="w-full px-3 py-2 text-xs bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded text-stone-900 dark:text-stone-100 leading-relaxed"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-stone-700 dark:text-stone-300 block">
              {ui('ট্যাগসমূহ (কমা দিয়ে লিখুন)', 'Tags (Comma separated)')}
            </label>
            <input
              type="text"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              placeholder={ui('বাংলাদেশ, ঢাকা, অর্থনীতি', 'Bangladesh, Dhaka, Economy')}
              className="w-full px-3 py-2 text-xs bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded text-stone-900 dark:text-stone-100"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setActiveTab('my-articles')}
              className="px-4 py-2 bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-200 text-xs font-semibold rounded cursor-pointer"
            >
              {ui('বাতিল', 'Cancel')}
            </button>
            <button
              type="submit"
              disabled={savingArticle}
              className="px-5 py-2 bg-rose-900 hover:bg-rose-800 text-white text-xs font-bold rounded flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Send className="w-3.5 h-3.5" />
              <span>
                {savingArticle
                  ? ui('সংরক্ষণ হচ্ছে...', 'Saving...')
                  : editingId
                  ? ui('হালনাগাদ করুন', 'Update News')
                  : ui('সংবাদ প্রকাশ করুন', 'Publish News')}
              </span>
            </button>
          </div>
        </form>
        </div>
      )}

      {/* Tab 3: Payment System Setup & Withdrawals */}
      {activeTab === 'payouts' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Saved Payout Account */}
          <form
            onSubmit={handleSavePayoutSetup}
            className="lg:col-span-5 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-md p-4 space-y-3"
          >
            <h3 className="text-sm font-bold font-serif text-stone-900 dark:text-stone-100 border-b border-stone-200 dark:border-stone-800 pb-2">
              {ui('পেমেন্ট মেথড সেটআপ', 'Payment Method Setup')}
            </h3>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-stone-700 dark:text-stone-300 block">
                {ui('পেমেন্ট মাধ্যম', 'Payout Channel')}
              </label>
              <select
                value={payoutMethod}
                onChange={(e) => setPayoutMethod(e.target.value as PayoutMethod)}
                className="w-full px-3 py-2 text-xs bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
              >
                {PAYOUT_METHODS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {ui(m.labelBn, m.labelEn)}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-stone-700 dark:text-stone-300 block">
                {ui('একাউন্ট / মোবাইল নম্বর', 'Account / Wallet Number')}
              </label>
              <input
                type="text"
                required
                maxLength={120}
                value={payoutAccount}
                onChange={(e) => setPayoutAccount(e.target.value)}
                placeholder={ui('যেমন: 017XXXXXXXX বা ব্যাংক একাউন্ট', 'e.g. 017XXXXXXXX or Bank Account')}
                className="w-full px-3 py-2 text-xs bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
              />
            </div>
            <button
              type="submit"
              disabled={savingPayout}
              className="w-full py-2 bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 text-xs font-bold rounded hover:opacity-90 cursor-pointer disabled:opacity-60"
            >
              {savingPayout
                ? ui('সংরক্ষণ হচ্ছে...', 'Saving...')
                : ui('পেমেন্ট তথ্য সংরক্ষণ করুন', 'Save Payment Details')}
            </button>
          </form>

          {/* Submit Withdrawal Request */}
          <form
            onSubmit={handleWithdrawSubmit}
            className="lg:col-span-7 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-md p-4 space-y-3"
          >
            <div className="flex items-center justify-between border-b border-stone-200 dark:border-stone-800 pb-2">
              <h3 className="text-sm font-bold font-serif text-stone-900 dark:text-stone-100">
                {ui('টাকা উত্তোলনের অনুরোধ পাঠান', 'Request Withdrawal')}
              </h3>
              <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                {ui('উত্তোলনযোগ্য:', 'Available:')} ৳{toBn(payoutStats.available.toFixed(2))}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-stone-700 dark:text-stone-300 block">
                  {ui('পরিমাণ (৳)', 'Amount (৳)')}
                </label>
                <input
                  type="number"
                  min={100}
                  max={Math.max(100, Math.floor(payoutStats.available))}
                  required
                  value={wdAmount}
                  onChange={(e) => setWdAmount(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded tabular-nums"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-stone-700 dark:text-stone-300 block">
                  {ui('মাধ্যম', 'Method')}
                </label>
                <select
                  value={wdMethod}
                  onChange={(e) => setWdMethod(e.target.value as PayoutMethod)}
                  className="w-full px-3 py-2 text-xs bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
                >
                  {PAYOUT_METHODS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {ui(m.labelBn, m.labelEn)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-stone-700 dark:text-stone-300 block">
                  {ui('একাউন্ট নম্বর', 'Account Number')}
                </label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={wdAccount}
                  onChange={(e) => setWdAccount(e.target.value)}
                  placeholder="017XXXXXXXX"
                  className="w-full px-3 py-2 text-xs bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-stone-700 dark:text-stone-300 block">
                {ui('অতিরিক্ত নোট (ঐচ্ছিক)', 'Additional Note (Optional)')}
              </label>
              <input
                type="text"
                maxLength={280}
                value={wdNote}
                onChange={(e) => setWdNote(e.target.value)}
                placeholder={ui('ব্যাংক শাখা বা পার্সোনাল/এজেন্ট তথ্য...', 'Branch name or personal/agent note...')}
                className="w-full px-3 py-2 text-xs bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
              />
            </div>

            <div className="flex items-center justify-between gap-3 pt-1">
              <span className="text-[11px] text-stone-500">
                {ui('সর্বনিম্ন উত্তোলনযোগ্য পরিমাণ ৳১০০', 'Minimum withdrawal amount is ৳100')}
              </span>
              <button
                type="submit"
                disabled={submittingWd || payoutStats.available < 100}
                className="px-4 py-2 bg-rose-900 hover:bg-rose-800 disabled:opacity-50 text-white text-xs font-bold rounded cursor-pointer"
              >
                {submittingWd
                  ? ui('পাঠানো হচ্ছে...', 'Submitting...')
                  : ui('উত্তোলনের অনুরোধ পাঠান', 'Submit Request')}
              </button>
            </div>
          </form>

          {/* Withdrawal History Table */}
          <div className="lg:col-span-12 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-md overflow-hidden">
            <div className="px-4 py-3 border-b border-stone-200 dark:border-stone-800 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold font-serif text-stone-900 dark:text-stone-100">
                {ui('টাকা উত্তোলনের ইতিহাস', 'Withdrawal History')}
              </h3>
              <div className="flex items-center gap-4 text-xs text-stone-600 dark:text-stone-300 tabular-nums">
                <span>
                  {ui('অপেক্ষমাণ:', 'Pending:')} <strong>৳{toBn(payoutStats.pending)}</strong>
                </span>
                <span>
                  {ui('পরিশোধিত:', 'Paid:')} <strong className="text-emerald-700 dark:text-emerald-400">৳{toBn(payoutStats.approved)}</strong>
                </span>
              </div>
            </div>

            {withdrawals.length === 0 ? (
              <div className="p-6 text-center text-xs text-stone-500">
                {ui('এখনো কোনো উত্তোলনের অনুরোধ নেই।', 'No withdrawal requests yet.')}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-stone-50 dark:bg-stone-800/60 border-b border-stone-200 dark:border-stone-800 text-stone-600 dark:text-stone-300">
                    <tr>
                      <th className="px-4 py-2.5 font-bold">{ui('তারিখ', 'Date')}</th>
                      <th className="px-4 py-2.5 font-bold">{ui('মাধ্যম ও একাউন্ট', 'Method & Account')}</th>
                      <th className="px-4 py-2.5 font-bold text-right">{ui('পরিমাণ', 'Amount')}</th>
                      <th className="px-4 py-2.5 font-bold">{ui('অবস্থা', 'Status')}</th>
                      <th className="px-4 py-2.5 font-bold">{ui('নোট', 'Note')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                    {withdrawals.map((w) => (
                      <tr key={w.id}>
                        <td className="px-4 py-2.5 text-stone-500 whitespace-nowrap">
                          {w.createdAtIso ? formatBnDate(w.createdAtIso) : ui('এখনই', 'Just now')}
                        </td>
                        <td className="px-4 py-2.5 font-semibold text-stone-800 dark:text-stone-200">
                          {w.method.toUpperCase()} · {w.accountNumber}
                        </td>
                        <td className="px-4 py-2.5 text-right font-bold tabular-nums text-stone-900 dark:text-stone-100">
                          ৳{toBn(w.amount)}
                        </td>
                        <td className="px-4 py-2.5">
                          <span
                            className={`inline-block px-2 py-0.5 rounded text-[11px] font-bold ${
                              w.status === 'approved'
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                : w.status === 'rejected'
                                ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                                : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                            }`}
                          >
                            {w.status === 'approved'
                              ? ui('পরিশোধিত', 'Approved')
                              : w.status === 'rejected'
                              ? ui('বাতিল', 'Rejected')
                              : ui('অপেক্ষমাণ', 'Pending')}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-stone-500">
                          {w.adminNote || w.accountNote || '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
