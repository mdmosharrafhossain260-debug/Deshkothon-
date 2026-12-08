import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Globe,
  Link2,
  Megaphone,
  Send,
  Share2,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import type { AnalyticsEventItem, Article, SiteSettings } from '../../types/news';
import { toBn } from '../../utils/bengali';

interface AdminMarketingHubProps {
  articles: Article[];
  analyticsEvents: AnalyticsEventItem[];
  settings: SiteSettings;
  userTokenProvider: () => Promise<string>;
  onNotice: (msg: string) => void;
}

const CHECKLIST_STORAGE_KEY = 'sangbadi_bd_marketing_checklist_v1';

interface ChannelGuideItem {
  id: string;
  name: string;
  cost: string;
  regions: string;
  impact: string;
  actionLabel: string;
  actionUrl: string;
  steps: string;
}

const BANGLADESH_ORGANIC_CHANNELS: ChannelGuideItem[] = [
  {
    id: 'google-news-discover-bd',
    name: 'গুগল নিউজ বাংলাদেশ ও গুগল ডিসকভার',
    cost: 'বিনামূল্যে (০ টাকা)',
    regions: 'ঢাকা, চট্টগ্রাম ও সমগ্র বাংলাদেশ',
    impact: 'সর্বোচ্চ অর্গানিক ট্রাফিক',
    actionLabel: 'পাবলিশার সেন্টারে যান',
    actionUrl: 'https://publishercenter.google.com/',
    steps:
      'গুগল পাবলিশার সেন্টারে /news-sitemap.xml এবং /feed.xml জমা দিন। সংবাদী-র প্রতিটি প্রতিবেদনে বাংলা NewsArticle JSON-LD ও বড় প্রিভিউ ছবি স্বয়ংক্রিয়ভাবে যুক্ত থাকে।',
  },
  {
    id: 'facebook-bd-pages',
    name: 'ফেসবুক বাংলাদেশ পেজ ও জনপ্ৰিয় গ্রুপ',
    cost: 'বিনামূল্যে / স্বল্প বাজেট',
    regions: 'সারা বাংলাদেশ (মোবাইল পাঠক)',
    impact: 'তাৎক্ষণিক ভাইরাল রিচ',
    actionLabel: 'ফেসবুক বিজনেস স্যুট',
    actionUrl: 'https://business.facebook.com/',
    steps:
      'নিচের প্রস্তুত কপি ও ইউটিএম লিংক দিয়ে প্রতিটি ব্রেকিং নিউজ ফটোকার্ডসহ ফেসবুক পেজ ও জেলাভিত্তিক বাংলা সংবাদ গ্রুপে শেয়ার করুন।',
  },
  {
    id: 'whatsapp-telegram-bd',
    name: 'হোয়াটসঅ্যাপ ও টেলিগ্রাম বাংলা নিউজ চ্যানেল',
    cost: 'বিনামূল্যে (০ টাকা)',
    regions: 'বাংলাদেশ ও প্রবাসী বাংলা পাঠক',
    impact: 'উচ্চ রিপিট সরাসরি ভিজিটর',
    actionLabel: 'টেলিগ্রাম চ্যানেল খুলুন',
    actionUrl: 'https://web.telegram.org/',
    steps:
      'সংবাদী-র /feed.xml আরএসএস ফিড টেলিগ্রাম ও হোয়াটসঅ্যাপ চ্যানেলে যুক্ত করে প্রতিদিন সকাল-সন্ধ্যা শীর্ষ ৫টি বাংলা সংবাদের সারসংক্ষেপ পাঠান।',
  },
  {
    id: 'youtube-shorts-tiktok-bd',
    name: 'ইউটিউব শর্টস ও টিকটক বাংলাদেশ রিলস',
    cost: 'বিনামূল্যে (০ টাকা)',
    regions: 'বাংলাদেশের তরুণ ও শহরকেন্দ্রিক পাঠক',
    impact: 'দ্রুত ব্র্যান্ড পরিচিতি ও সার্চ',
    actionLabel: 'ইউটিউব স্টুডিও',
    actionUrl: 'https://studio.youtube.com/',
    steps:
      'আলোচিত প্রতিবেদনের মূল তথ্য নিয়ে ৩০ সেকেন্ডের বাংলা ভিডিও সারসংক্ষেপ তৈরি করে পিনড কমেন্টে সংবাদী-র ইউটিএম লিংক যুক্ত করুন।',
  },
  {
    id: 'bing-indexnow-bd',
    name: 'বিং ওয়েবমাস্টার ও তাৎক্ষণিক ইনডেক্সনাউ',
    cost: 'বিনামূল্যে (০ টাকা)',
    regions: 'বাংলাদেশ ডেস্কটপ ও মোবাইল সার্চ',
    impact: 'দ্রুততম সার্চ ইনডেক্সিং',
    actionLabel: 'বিং ওয়েবমাস্টার',
    actionUrl: 'https://www.bing.com/webmasters/',
    steps:
      '/sangbadi-indexnow-2026.txt দিয়ে মালিকানা যাচাই করুন এবং /sitemap.xml জমা দিন। প্রতিটি পোস্ট প্রকাশের সাথে সাথে ইনডেক্সনাউ স্বয়ংক্রিয়ভাবে সার্চ ইঞ্জিনে সিগন্যাল পাঠায়।',
  },
  {
    id: 'bangla-seo-discover',
    name: 'বাংলা কিওয়ার্ড ও অন-পেজ এসইও অপ্টিমাইজেশন',
    cost: 'স্বয়ংক্রিয় (০ টাকা)',
    regions: 'সার্চ ইঞ্জিনে "আজকের খবর" র‍্যাংকিং',
    impact: 'দীর্ঘমেয়াদি স্থায়ী ট্রাফিক',
    actionLabel: 'সার্চ কনসোলে যান',
    actionUrl: 'https://search.google.com/search-console',
    steps:
      'গুগল সার্চ কনসোলে /sitemap.xml এবং /news-sitemap.xml যুক্ত করুন। বাংলাদেশের ট্রেন্ডিং বাংলা কিওয়ার্ড ও সমৃদ্ধ শিরোনাম প্রতিটি পোস্টে স্বয়ংক্রিয়ভাবে যোগ হয়।',
  },
];

function formatNumBn(value: number): string {
  return toBn(Number(value || 0).toLocaleString('en-US'));
}

export function AdminMarketingHub({
  articles,
  analyticsEvents,
  settings,
  userTokenProvider,
  onNotice,
}: AdminMarketingHubProps) {
  const publishedArticles = useMemo(
    () =>
      articles
        .filter((a) => a.status === 'published')
        .sort(
          (a, b) =>
            new Date(b.publishedAt || 0).getTime() - new Date(a.publishedAt || 0).getTime()
        ),
    [articles]
  );

  const [selectedArticleId, setSelectedArticleId] = useState<string>(
    () => publishedArticles[0]?.id || ''
  );
  const [utmSource, setUtmSource] = useState('facebook');
  const [utmMedium, setUtmMedium] = useState('organic_social');
  const [utmCampaign, setUtmCampaign] = useState('bangladesh_growth');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [indexNowBusy, setIndexNowBusy] = useState(false);
  const [lastIndexNowReport, setLastIndexNowReport] = useState<string | null>(null);

  const [completedChannels, setCompletedChannels] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem(CHECKLIST_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    if (!selectedArticleId && publishedArticles[0]?.id) {
      setSelectedArticleId(publishedArticles[0].id);
    }
  }, [publishedArticles, selectedArticleId]);

  const toggleChannelDone = (id: string) => {
    setCompletedChannels((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const copyText = (id: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const origin =
    typeof window !== 'undefined' && window.location.origin
      ? window.location.origin
      : 'https://sangbadi.com';

  const selectedArticle = useMemo(
    () =>
      publishedArticles.find((a) => a.id === selectedArticleId) ||
      publishedArticles[0] ||
      null,
    [publishedArticles, selectedArticleId]
  );

  const trackedArticleUrl = useMemo(() => {
    const basePath = selectedArticle
      ? `/news/${selectedArticle.slug || selectedArticle.id}`
      : '/';
    const params = new URLSearchParams();
    if (utmSource.trim()) params.set('utm_source', utmSource.trim());
    if (utmMedium.trim()) params.set('utm_medium', utmMedium.trim());
    if (utmCampaign.trim()) params.set('utm_campaign', utmCampaign.trim());
    const qs = params.toString();
    return `${origin}${basePath}${qs ? `?${qs}` : ''}`;
  }, [origin, selectedArticle, utmSource, utmMedium, utmCampaign]);

  const campaignStats = useMemo(() => {
    const pageViews = analyticsEvents.filter((e) => e.eventType === 'page_view');
    const grouped = new Map<
      string,
      {
        key: string;
        utmSource: string;
        utmMedium: string;
        utmCampaign: string;
        views: number;
      }
    >();

    pageViews.forEach((ev) => {
      const src = ev.utmSource || ev.source || 'direct';
      const med = ev.utmMedium || (ev.source === 'direct' ? 'সরাসরি' : 'রেফারাল');
      const camp = ev.utmCampaign || '(ট্যাগবিহীন)';
      const key = `${src}|${med}|${camp}`;
      const existing = grouped.get(key) || {
        key,
        utmSource: src,
        utmMedium: med,
        utmCampaign: camp,
        views: 0,
      };
      existing.views += 1;
      grouped.set(key, existing);
    });

    return Array.from(grouped.values()).sort((a, b) => b.views - a.views);
  }, [analyticsEvents]);

  const seoAuditStats = useMemo(() => {
    const total = publishedArticles.length;
    const withSeoTags = publishedArticles.filter(
      (a) => Boolean(a.seoTitle?.trim()) && Boolean(a.seoDescription?.trim())
    ).length;
    const withAuthor = publishedArticles.filter((a) => Boolean(a.authorName?.trim())).length;
    const withSource = publishedArticles.filter((a) => Boolean(a.sourceName?.trim())).length;
    return { total, withSeoTags, withAuthor, withSource };
  }, [publishedArticles]);

  const handleBatchIndexNow = async () => {
    if (publishedArticles.length === 0) return;
    setIndexNowBusy(true);
    setLastIndexNowReport(null);
    try {
      const token = await userTokenProvider();
      const targetUrls = publishedArticles
        .slice(0, 20)
        .map((a) => `/news/${a.slug || a.id}`);
      const res = await fetch('/api/seo/indexnow', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ urls: targetUrls }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        onNotice(data?.error || 'ইনডেক্সনাউ সিগন্যাল পাঠানো ব্যর্থ হয়েছে।');
        return;
      }
      const msg = `সর্বশেষ ${formatNumBn(
        Number(data.submittedUrls || targetUrls.length)
      )}টি বাংলা সংবাদের লিংক সফলভাবে সার্চ ইঞ্জিনে পাঠানো হয়েছে (স্ট্যাটাস: ${toBn(
        data.status ?? 200
      )})।`;
      setLastIndexNowReport(msg);
      onNotice(msg);
    } catch {
      onNotice('ইনডেক্সনাউ পাঠানোর সময় নেটওয়ার্ক ত্রুটি হয়েছে।');
    } finally {
      setIndexNowBusy(false);
    }
  };

  const socialCopies = useMemo(() => {
    if (!selectedArticle) return null;
    const headline = selectedArticle.title;
    const summary =
      selectedArticle.excerpt || selectedArticle.seoDescription || selectedArticle.title;
    const tagsList = (selectedArticle.tags || [])
      .slice(0, 4)
      .map((t) => `#${t.trim().replace(/\s+/g, '_')}`)
      .filter((t) => t.length > 1);
    const hashtags =
      tagsList.length > 0 ? tagsList.join(' ') : '#সংবাদী #বাংলাদেশ #আজকের_খবর #ব্রেকিং_নিউজ';
    const takeaways = (selectedArticle.keyTakeaways || [])
      .slice(0, 3)
      .map((k) => `- ${k}`)
      .join('\n');

    const withUtm = (src: string, med: string) =>
      `${origin}/news/${selectedArticle.slug || selectedArticle.id}?utm_source=${src}&utm_medium=${med}&utm_campaign=${encodeURIComponent(utmCampaign || 'bangladesh_organic')}`;

    return {
      facebook: `${headline}\n\n${summary.slice(0, 180)}...\n\nবিস্তারিত প্রতিবেদন পড়ুন: ${withUtm('facebook', 'organic_social')}\n\n${hashtags}`,
      whatsapp: `*${headline}*\n\n${summary}\n\n${
        takeaways ? `*মূল তথ্য:*\n${takeaways}\n\n` : ''
      }সংবাদী-তে বিস্তারিত পড়ুন (${selectedArticle.sourceName || 'সংবাদী ডেস্ক'}): ${withUtm(
        'whatsapp',
        'channel'
      )}`,
      telegram: `📰 ${headline}\n\n${summary}\n\n${
        selectedArticle.originalAnalysis
          ? `📌 সংবাদী বিশ্লেষণ: ${selectedArticle.originalAnalysis.slice(0, 220)}...\n\n`
          : ''
      }🔗 সম্পূর্ণ পড়ুন: ${withUtm('telegram', 'channel')}\n\n${hashtags}`,
      youtube: `${headline}\n${summary}\nবিস্তারিত লিংক: ${withUtm('youtube', 'shorts_desc')}\n${hashtags}`,
    };
  }, [selectedArticle, origin, utmCampaign]);

  return (
    <div className="space-y-5 w-full">
      {/* Header */}
      <div className="border-b border-stone-200 dark:border-stone-800 pb-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold font-serif text-stone-900 dark:text-stone-100 flex items-center gap-2">
            <TrendingUp className="w-6 h-6 text-rose-800" />
            <span>মার্কেটিং ও অর্গানিক বাংলাদেশি ট্রাফিক কেন্দ্র</span>
          </h1>
          <p className="text-xs text-stone-500 mt-0.5">
            বিনামূল্যে ও স্বল্প খরচে বাংলাদেশের পাঠকদের কাছে পৌঁছানোর মাধ্যম, তাৎক্ষণিক ইনডেক্সনাউ সিগন্যাল, ইউটিএম ক্যাম্পেইন ও প্রস্তুত বাংলা পোস্ট কপি।
          </p>
        </div>

        <button
          type="button"
          disabled={indexNowBusy || publishedArticles.length === 0}
          onClick={() => void handleBatchIndexNow()}
          className="px-4 py-2 bg-emerald-700 hover:bg-emerald-600 disabled:opacity-60 text-white text-xs font-bold rounded inline-flex items-center gap-1.5 cursor-pointer shrink-0 shadow-xs"
        >
          <Send className="w-3.5 h-3.5" />
          <span>
            {indexNowBusy
              ? 'ইনডেক্সনাউ পাঠানো হচ্ছে...'
              : `ইনডেক্সনাউ পিং (${formatNumBn(Math.min(20, publishedArticles.length))}টি সর্বশেষ খবর)`}
          </span>
        </button>
      </div>

      {lastIndexNowReport && (
        <div className="p-3 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded text-xs font-semibold text-emerald-900 dark:text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{lastIndexNowReport}</span>
        </div>
      )}

      {/* Organic Discovery Readiness Audit */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-3.5 rounded-xs">
          <p className="text-[11px] font-semibold text-stone-500">অন-পেজ এসইও কাভারেজ</p>
          <p className="text-xl font-bold font-serif text-stone-900 dark:text-stone-100 tabular-nums mt-1">
            {formatNumBn(seoAuditStats.withSeoTags)} / {formatNumBn(seoAuditStats.total)}
          </p>
          <p className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-0.5">
            বাংলা এসইও শিরোনাম, মেটা ও ট্যাগ
          </p>
        </div>

        <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-3.5 rounded-xs">
          <p className="text-[11px] font-semibold text-stone-500">প্রতিবেদক প্রোফাইল যুক্ত</p>
          <p className="text-xl font-bold font-serif text-stone-900 dark:text-stone-100 tabular-nums mt-1">
            {formatNumBn(seoAuditStats.withAuthor)} / {formatNumBn(seoAuditStats.total)}
          </p>
          <p className="text-[11px] text-stone-500 mt-0.5">গুগল নিউজ যাচাইকৃত সাংবাদিক স্কিমা</p>
        </div>

        <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-3.5 rounded-xs">
          <p className="text-[11px] font-semibold text-stone-500">নির্ভরযোগ্য সূত্র উল্লেখ</p>
          <p className="text-xl font-bold font-serif text-stone-900 dark:text-stone-100 tabular-nums mt-1">
            {formatNumBn(seoAuditStats.withSource)} / {formatNumBn(seoAuditStats.total)}
          </p>
          <p className="text-[11px] text-stone-500 mt-0.5">স্বচ্ছ তথ্যসূত্র ও ফ্যাক্ট-চেক</p>
        </div>

        <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-3.5 rounded-xs">
          <p className="text-[11px] font-semibold text-stone-500">ভৌগোলিক লক্ষ্য (বাংলাদেশ)</p>
          <p className="text-lg font-bold font-serif text-rose-800 dark:text-rose-400 mt-1">
            ঢাকা · সমগ্র বাংলাদেশ
          </p>
          <p className="text-[11px] text-stone-500 mt-0.5">
            বাংলা (bn-BD) ও গুগল ডিসকভার বড় ছবি
          </p>
        </div>
      </div>

      {/* Indexing & Syndication Feed Endpoints */}
      <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-4 rounded-xs space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 dark:border-stone-800 pb-2">
          <h2 className="text-sm font-bold font-serif text-stone-900 dark:text-stone-100 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-700" />
            <span>গুগল নিউজ ও সার্চ ইঞ্জিন ফিড এবং সাইটম্যাপ লিংক</span>
          </h2>
          <span className="text-[11px] text-stone-500">
            প্রকাশনা: <strong>{settings.siteName || 'সংবাদী'}</strong>
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
          {[
            { label: 'গুগল নিউজ সাইটম্যাপ', path: '/news-sitemap.xml' },
            { label: 'সম্পূর্ণ এক্সএমএল সাইটম্যাপ', path: '/sitemap.xml' },
            { label: 'গুগল ইমেজ সাইটম্যাপ', path: '/image-sitemap.xml' },
            { label: 'আরএসএস ২.০ ফিড (নিউজ এগ্রিগেটর)', path: '/feed.xml' },
            { label: 'জেসন ফিড ১.১ (আধুনিক রিডার)', path: '/feed.json' },
            { label: 'ইনডেক্সনাউ ভেরিফিকেশন ফাইল', path: '/sangbadi-indexnow-2026.txt' },
          ].map((ep) => {
            const fullUrl = `${origin}${ep.path}`;
            return (
              <div
                key={ep.path}
                className="flex items-center justify-between gap-2 p-2.5 rounded border border-stone-200 dark:border-stone-800 bg-stone-50/60 dark:bg-stone-950/40"
              >
                <div className="min-w-0">
                  <p className="font-bold text-stone-800 dark:text-stone-200 truncate">
                    {ep.label}
                  </p>
                  <p className="font-mono text-[10px] text-stone-500 truncate">{ep.path}</p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => copyText(ep.path, fullUrl)}
                    className="px-2 py-1 rounded bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 hover:border-rose-700 text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    {copiedId === ep.path ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-600" />
                        <span>কপি হয়েছে</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>কপি</span>
                      </>
                    )}
                  </button>
                  <a
                    href={ep.path}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-1.5 rounded bg-stone-900 dark:bg-stone-700 text-white hover:bg-rose-800"
                    title="লিংক খুলুন"
                  >
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Low-Cost / Free High-ROI Distribution Directory */}
      <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-4 rounded-xs space-y-3 text-xs">
        <div className="border-b border-stone-200 dark:border-stone-800 pb-2">
          <h2 className="text-sm font-bold font-serif text-stone-900 dark:text-stone-100 flex items-center gap-1.5">
            <Megaphone className="w-4 h-4 text-rose-800" />
            <span>বিনামূল্যে ও কম খরচে অর্গানিক বাংলাদেশি ট্রাফিক বৃদ্ধির মাধ্যম</span>
          </h2>
          <p className="text-[11px] text-stone-500">
            কোনো বিজ্ঞাপন খরচ ছাড়াই গুগল সার্চ, গুগল নিউজ এবং বাংলাদেশের শীর্ষ সামাজিক মাধ্যম থেকে নিয়মিত পাঠক পাওয়ার পরীক্ষিত মাধ্যম।
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {BANGLADESH_ORGANIC_CHANNELS.map((ch) => {
            const done = Boolean(completedChannels[ch.id]);
            return (
              <div
                key={ch.id}
                className={`p-3.5 rounded border flex flex-col justify-between gap-3 ${
                  done
                    ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50/40 dark:bg-emerald-950/20'
                    : 'border-stone-200 dark:border-stone-800 bg-stone-50/50 dark:bg-stone-950/30'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-bold text-stone-900 dark:text-stone-100 leading-snug">
                      {ch.name}
                    </h3>
                    <button
                      type="button"
                      onClick={() => toggleChannelDone(ch.id)}
                      className={`px-2 py-0.5 rounded text-[10px] font-bold shrink-0 cursor-pointer ${
                        done
                          ? 'bg-emerald-700 text-white'
                          : 'bg-stone-200 dark:bg-stone-800 text-stone-700 dark:text-stone-300'
                      }`}
                    >
                      {done ? 'সক্রিয় ✓' : 'সম্পন্ন চিহ্ন দিন'}
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5 text-[10px]">
                    <span className="px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-bold">
                      {ch.cost}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 font-semibold">
                      {ch.regions}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 font-semibold">
                      {ch.impact}
                    </span>
                  </div>
                  <p className="text-[11px] text-stone-600 dark:text-stone-400 leading-relaxed">
                    {ch.steps}
                  </p>
                </div>
                <a
                  href={ch.actionUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded bg-stone-900 hover:bg-rose-900 text-white font-bold text-[11px] transition-colors"
                >
                  <span>{ch.actionLabel}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            );
          })}
        </div>
      </div>

      {/* Interactive UTM Link Builder & Per-Article Share Copy Generator */}
      <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-4 rounded-xs space-y-4 text-xs">
        <div className="border-b border-stone-200 dark:border-stone-800 pb-2">
          <h2 className="text-sm font-bold font-serif text-stone-900 dark:text-stone-100 flex items-center gap-1.5">
            <Share2 className="w-4 h-4 text-rose-800" />
            <span>ইউটিএম ক্যাম্পেইন লিংক ও প্রস্তুত বাংলা পোস্ট জেনারেটর</span>
          </h2>
          <p className="text-[11px] text-stone-500">
            যেকোনো প্রকাশিত সংবাদ নির্বাচন করে ট্র্যাকিংসহ ইউটিএম লিংক তৈরি করুন এবং ফেসবুক, হোয়াটসঅ্যাপ, টেলিগ্রাম ও ইউটিউবের জন্য প্রস্তুত বাংলা কপি কপি করুন।
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div className="md:col-span-2 space-y-1">
            <label className="font-bold block">প্রকাশিত সংবাদ নির্বাচন করুন</label>
            <select
              value={selectedArticleId}
              onChange={(e) => setSelectedArticleId(e.target.value)}
              className="w-full px-2.5 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
            >
              {publishedArticles.length === 0 && <option value="">এখনো কোনো সংবাদ প্রকাশিত হয়নি</option>}
              {publishedArticles.slice(0, 60).map((art) => (
                <option key={art.id} value={art.id}>
                  [{art.categoryName}] {art.title.slice(0, 80)}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className="font-bold block">ট্রাফিক উৎস (utm_source)</label>
            <select
              value={utmSource}
              onChange={(e) => setUtmSource(e.target.value)}
              className="w-full px-2.5 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
            >
              <option value="facebook">ফেসবুক (facebook)</option>
              <option value="whatsapp">হোয়াটসঅ্যাপ (whatsapp)</option>
              <option value="telegram">টেলিগ্রাম (telegram)</option>
              <option value="youtube">ইউটিউব (youtube)</option>
              <option value="tiktok">টিকটক (tiktok)</option>
              <option value="instagram">ইনস্টাগ্রাম (instagram)</option>
              <option value="x">এক্স / টুইটার (x)</option>
              <option value="google_discover">গুগল ডিসকভার (google_discover)</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className="font-bold block">মাধ্যম ও ক্যাম্পেইন নাম</label>
            <div className="flex gap-1.5">
              <input
                type="text"
                value={utmMedium}
                onChange={(e) => setUtmMedium(e.target.value)}
                placeholder="organic_social"
                className="w-1/2 px-2 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
              />
              <input
                type="text"
                value={utmCampaign}
                onChange={(e) => setUtmCampaign(e.target.value)}
                placeholder="bangladesh_growth"
                className="w-1/2 px-2 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
              />
            </div>
          </div>
        </div>

        <div className="p-2.5 bg-stone-50 dark:bg-stone-950/60 border border-stone-200 dark:border-stone-800 rounded flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <Link2 className="w-4 h-4 text-rose-800 shrink-0" />
            <code className="font-mono text-[11px] text-stone-800 dark:text-stone-200 truncate">
              {trackedArticleUrl}
            </code>
          </div>
          <button
            type="button"
            onClick={() => copyText('utm-link', trackedArticleUrl)}
            className="px-3 py-1.5 rounded bg-rose-900 hover:bg-rose-800 text-white font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer shrink-0"
          >
            {copiedId === 'utm-link' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedId === 'utm-link' ? 'ইউটিএম লিংক কপি হয়েছে' : 'ইউটিএম লিংক কপি করুন'}</span>
          </button>
        </div>

        {socialCopies && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
            {(
              [
                ['facebook', 'ফেসবুক পেজ ও গ্রুপ পোস্ট কপি', socialCopies.facebook],
                ['whatsapp', 'হোয়াটসঅ্যাপ চ্যানেল ও গ্রুপ বার্তা', socialCopies.whatsapp],
                ['telegram', 'টেলিগ্রাম চ্যানেল পোস্ট ও বিশ্লেষণ', socialCopies.telegram],
                ['youtube', 'ইউটিউব শর্টস ও রিলস বিবরণ', socialCopies.youtube],
              ] as const
            ).map(([key, title, body]) => (
              <div
                key={key}
                className="p-3 border border-stone-200 dark:border-stone-800 rounded bg-stone-50/40 dark:bg-stone-950/30 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-stone-900 dark:text-stone-100 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                    <span>{title}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => copyText(`copy-${key}`, body)}
                    className="px-2.5 py-1 rounded bg-stone-900 hover:bg-rose-800 text-white text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    {copiedId === `copy-${key}` ? (
                      <>
                        <Check className="w-3 h-3" />
                        <span>কপি হয়েছে</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>পোস্ট কপি</span>
                      </>
                    )}
                  </button>
                </div>
                <pre className="whitespace-pre-wrap font-sans text-[11px] text-stone-700 dark:text-stone-300 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-2.5 rounded max-h-40 overflow-y-auto">
                  {body}
                </pre>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Live UTM & Referral Campaign Performance Table */}
      <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-4 rounded-xs space-y-3 text-xs">
        <div className="border-b border-stone-200 dark:border-stone-800 pb-2">
          <h2 className="text-sm font-bold font-serif text-stone-900 dark:text-stone-100 flex items-center gap-1.5">
            <Globe className="w-4 h-4 text-rose-800" />
            <span>সরাসরি ক্যাম্পেইন ও রেফারাল ট্রাফিক পরিসংখ্যান</span>
          </h2>
        </div>
        {campaignStats.length === 0 ? (
          <p className="text-center text-stone-500 py-6">
            এখনো কোনো ট্রাফিক ইভেন্ট রেকর্ড হয়নি। উপরের ইউটিএম লিংক শেয়ার করলে এখানে প্রকৃত পাঠকের সংখ্যা দেখা যাবে।
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300">
                <tr>
                  <th className="py-2 px-3">উৎস (Source)</th>
                  <th className="py-2 px-3">মাধ্যম (Medium)</th>
                  <th className="py-2 px-3">ক্যাম্পেইন</th>
                  <th className="py-2 px-3 text-right">পেজ ভিউ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                {campaignStats.slice(0, 20).map((row) => (
                  <tr key={row.key}>
                    <td className="py-2 px-3 font-semibold text-stone-900 dark:text-stone-100">
                      {row.utmSource}
                    </td>
                    <td className="py-2 px-3 text-stone-600 dark:text-stone-400">
                      {row.utmMedium}
                    </td>
                    <td className="py-2 px-3 font-mono text-[11px] text-rose-800 dark:text-rose-400">
                      {row.utmCampaign}
                    </td>
                    <td className="py-2 px-3 text-right font-bold tabular-nums">
                      {formatNumBn(row.views)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
