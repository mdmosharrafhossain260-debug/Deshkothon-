import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Banknote,
  BarChart3,
  Calendar,
  Check,
  CheckCircle2,
  ClipboardList,
  Copy,
  Edit3,
  ExternalLink,
  Eye,
  FilePlus2,
  FileText,
  FolderTree,
  Globe,
  Image as ImageIcon,
  LayoutDashboard,
  LayoutGrid,
  LogIn,
  LogOut,
  Megaphone,
  Menu,
  MessageSquare,
  Monitor,
  MousePointerClick,
  Newspaper,
  Save,
  Search,
  Settings,
  Share2,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Tablet,
  Trash2,
  TrendingUp,
  Users,
  X,
  Zap,
} from 'lucide-react';
import {
  calculateArticleGrossRevenue,
  calculateContributorEarnings,
  CONTRIBUTOR_SHARE_RATIO,
  useFirebase,
  WEBSITE_SHARE_RATIO,
} from '../contexts/FirebaseContext';
import {
  getArticleViewBonus,
  INITIAL_HOMEPAGE_SECTIONS,
} from '../data/newsStore';
import type { AdNetworkId, AdSlot, Article, Category, CommentItem, PageRoute, UserAccount } from '../types/news';
import { AD_NETWORKS, getAdNetworkOption } from '../utils/adNetworks';
import {
  getDateKeys,
  getLast7DayKeys,
  getSourceMeta,
  SOURCE_META_MAP,
} from '../utils/analyticsTracker';
import { formatBnDate, toBn } from '../utils/bengali';
import { WebsiteRecentPostsSearch } from './admin/WebsiteRecentPostsSearch';
import { SECTION_TYPE_REGISTRY } from './sections';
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

interface AdminPanelProps {
  categories: Category[];
  onNavigate: (route: PageRoute, param?: string) => void;
  onOpenNewsCardGenerator?: (article: Article) => void;
}

type AdminTab =
  | 'dashboard'
  | 'news-list'
  | 'news-add'
  | 'breaking-news'
  | 'categories'
  | 'news-cards'
  | 'social-media'
  | 'advertisements'
  | 'media'
  | 'homepage-builder'
  | 'comments'
  | 'reporters'
  | 'contributor-payouts'
  | 'analytics'
  | 'seo'
  | 'epaper-mgmt'
  | 'settings'
  | 'audit-logs';

const PRESET_SLOTS: Array<{
  id: string;
  name: string;
  position: string;
  adType?: string;
  defaultText?: string;
  defaultImage?: string;
}> = [
  {
    id: 'AD-VIDEO-ENTRY',
    name: 'ওয়েবসাইট প্রবেশ ভিডিও অ্যাড (Entry Video Ad Overlay)',
    position: 'entry_video_overlay',
    adType: 'video',
    defaultText: 'দেশকথন ডিজিটাল ভিডিও স্পনসরশিপ — আপনার ব্র্যান্ডের ভিডিও বিজ্ঞাপন দেখান সরাসরি প্রথম পাতায়',
    defaultImage: '',
  },
  {
    id: 'AD-NOTIFY',
    name: 'নোটিফিকেশন অ্যাড ১ (Floating Notification Ad 1)',
    position: 'notification_popup',
    adType: 'notification',
    defaultText: 'দেশকথন-এ বিজ্ঞাপন ও স্পনসরশিপের মাধ্যমে আপনার ব্র্যান্ড পৌঁছে দিন লক্ষ পাঠকের কাছে!',
    defaultImage: '',
  },
  {
    id: 'AD-NOTIFY-2',
    name: 'নোটিফিকেশন অ্যাড ২ (Floating Notification Ad 2)',
    position: 'notification_popup_2',
    adType: 'notification',
    defaultText: 'সর্বশেষ ব্রেকিং আপডেট ও বিশেষ কর্পোরেট বিজ্ঞাপনের জন্য দেশকথনের সাথে যুক্ত থাকুন!',
    defaultImage: '',
  },
  { id: 'AD-01', name: 'হেডার টপ লিডারবোর্ড (Header Top)', position: 'header_top' },
  { id: 'AD-SINGLE-TOP', name: 'একক সংবাদ: ব্রেকিং নিউজের নিচে', position: 'single_below_breaking' },
  { id: 'AD-SINGLE-TITLE', name: 'একক সংবাদ: শিরোনামের নিচে', position: 'single_below_title' },
  { id: 'AD-10', name: 'একক সংবাদ: ইন-আর্টিকেল (প্রতি অনুচ্ছেদ/কলাম পর)', position: 'in_article' },
  { id: 'AD-23', name: 'স্টিকি সাইডবার বিজ্ঞাপন ১ (Sticky Sidebar Ad 1)', position: 'article_sidebar_3' },
  { id: 'AD-21', name: 'স্টিকি সাইডবার বিজ্ঞাপন ২ (Sticky Sidebar Ad 2)', position: 'article_sidebar_bottom' },
  { id: 'AD-15', name: 'একক সংবাদ: সম্পর্কিত সংবাদের উপরে', position: 'above_related' },
  { id: 'AD-16', name: 'একক সংবাদ: সম্পর্কিত সংবাদের নিচে', position: 'after_related' },
  { id: 'AD-17', name: 'একক সংবাদ: পাঠকের মন্তব্যের নিচে', position: 'article_after_comments' },
  { id: 'AD-CAT-TOP', name: 'বিভাগীয় পাতা: বিভাগের শিরোনামের নিচে', position: 'category_top' },
  { id: 'AD-CAT-ROW', name: 'বিভাগীয় পাতা: প্রতি ২ সারি পর', position: 'category_every_2_rows' },
  { id: 'AD-LATEST-TOP', name: 'সর্বশেষ পাতা: ব্রেকিং নিউজের নিচে', position: 'latest_below_breaking' },
  { id: 'AD-LATEST-ROW', name: 'সর্বশেষ পাতা: প্রতি ২ সারি পর', position: 'latest_every_2_rows' },
  { id: 'AD-FOOTER-MID', name: 'ফুটার: লোগো বিবরণ ও বটম মেনুর মাঝে', position: 'footer_between' },
  { id: 'AD-02', name: 'হোমপেজ হিরো বটম লিডারবোর্ড', position: 'home_hero_bottom' },
  { id: 'AD-08', name: 'হোমপেজ ফুটার টপ ব্যানার', position: 'home_bottom' },
  { id: 'AD-STICKY', name: 'বটম স্টিকি ফ্লোটিং ব্যানার', position: 'sticky_bottom' },
];

export function AdminPanel({ categories, onNavigate, onOpenNewsCardGenerator }: AdminPanelProps) {
  const {
    user,
    isAdmin,
    authLoading,
    authError,
    articles,
    adSlots,
    settings,
    signInWithGoogle,
    signOutUser,
    saveAdminArticle,
    deleteAdminArticle,
    saveAdminAdSlot,
    saveAdminSettings,
    fetchAllUsers,
    fetchAllComments,
    moderateComment,
    deleteAdminComment,
    analyticsEvents,
    monetizationConfig,
    saveMonetizationConfig,
    withdrawals,
    updateWithdrawalStatus,
  } = useFirebase();

  const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Analytics UI filters & monetization form
  const [trafficPeriod, setTrafficPeriod] = useState<'all' | 'today' | 'week' | 'month' | 'year' | 'lastYear'>('all');
  const [postReachSearch, setPostReachSearch] = useState('');
  const [postReachSort, setPostReachSort] = useState<'reach' | 'today' | 'week' | 'latest'>('reach');
  const [showAllPostsReach, setShowAllPostsReach] = useState(true);
  const [showIncomeEditor, setShowIncomeEditor] = useState(false);
  const [cpmInput, setCpmInput] = useState(String(monetizationConfig.cpmRate));
  const [cpcInput, setCpcInput] = useState(String(monetizationConfig.cpcRate));
  const [sponsorTodayInput, setSponsorTodayInput] = useState(String(monetizationConfig.sponsorToday));
  const [sponsorWeekInput, setSponsorWeekInput] = useState(String(monetizationConfig.sponsorWeek));
  const [sponsorMonthInput, setSponsorMonthInput] = useState(String(monetizationConfig.sponsorMonth));
  const [sponsorYearInput, setSponsorYearInput] = useState(String(monetizationConfig.sponsorYear));
  const [sponsorLastYearInput, setSponsorLastYearInput] = useState(String(monetizationConfig.sponsorLastYear));
  const [lastYearViewsInput, setLastYearViewsInput] = useState(String(monetizationConfig.lastYearViews));
  const [lastYearImprInput, setLastYearImprInput] = useState(String(monetizationConfig.lastYearImpressions));
  const [lastYearClicksInput, setLastYearClicksInput] = useState(String(monetizationConfig.lastYearClicks));

  // Users & Comments
  const [usersList, setUsersList] = useState<UserAccount[]>([]);
  const [commentsList, setCommentsList] = useState<CommentItem[]>([]);
  const [adSearch, setAdSearch] = useState('');
  const [adNetworkFilter, setAdNetworkFilter] = useState<'all' | AdNetworkId>('all');
  const [newAdId, setNewAdId] = useState('');
  const [newAdName, setNewAdName] = useState('');
  const [newAdPosition, setNewAdPosition] = useState('custom_slot');
  const [newAdNetwork, setNewAdNetwork] = useState<AdNetworkId>('custom');

  // News list filters & pagination
  const [newsSearch, setNewsSearch] = useState('');
  const [newsStatusFilter, setNewsStatusFilter] = useState<string>('all');
  const [newsCatFilter, setNewsCatFilter] = useState<string>('all');
  const [newsPage, setNewsPage] = useState(1);

  // Article editor state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [artTitle, setArtTitle] = useState('');
  const [artSubTitle, setArtSubTitle] = useState('');
  const [artCategory, setArtCategory] = useState(categories[0]?.id || 'bangladesh');
  const [artExcerpt, setArtExcerpt] = useState('');
  const [artContent, setArtContent] = useState('');
  const [artImage, setArtImage] = useState('/default-article.png');
  const [artAuthor, setArtAuthor] = useState('দেশকথন ডেস্ক');
  const [artStatus, setArtStatus] = useState<'published' | 'draft'>('published');
  const [artIsBreaking, setArtIsBreaking] = useState(false);
  const [artIsFeatured, setArtIsFeatured] = useState(false);
  const [artIsPinned, setArtIsPinned] = useState(false);

  // Settings editor state
  const [siteName, setSiteName] = useState(settings.siteName);
  const [tagline, setTagline] = useState(settings.tagline);
  const [siteDesc, setSiteDesc] = useState(settings.siteDescription);
  const [editorName, setEditorName] = useState(settings.editorName);
  const [publisherName, setPublisherName] = useState(settings.publisherName);
  const [contactEmail, setContactEmail] = useState(settings.contactEmail);
  const [contactPhone, setContactPhone] = useState(settings.contactPhone);
  const [logoUrl, setLogoUrl] = useState(settings.logoUrl || '/footer-logo.png');
  const [facebookUrl, setFacebookUrl] = useState(settings.facebookUrl || '');
  const [youtubeUrl, setYoutubeUrl] = useState(settings.youtubeUrl || '');
  const [instagramUrl, setInstagramUrl] = useState(settings.instagramUrl || '');
  const [xUrl, setXUrl] = useState(settings.xUrl || '');
  const [linkedinUrl, setLinkedinUrl] = useState(settings.linkedinUrl || '');
  const [threadsUrl, setThreadsUrl] = useState(settings.threadsUrl || '');
  const [whatsappChannelUrl, setWhatsappChannelUrl] = useState(settings.whatsappChannelUrl || '');
  const [telegramUrl, setTelegramUrl] = useState(settings.telegramUrl || '');

  // Copy toast for media/social
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Contributor payouts admin controls
  const [wdNoteMap, setWdNoteMap] = useState<Record<string, string>>({});
  const [wdBusyId, setWdBusyId] = useState<string | null>(null);

  useEffect(() => {
    setCpmInput(String(monetizationConfig.cpmRate));
    setCpcInput(String(monetizationConfig.cpcRate));
    setSponsorTodayInput(String(monetizationConfig.sponsorToday));
    setSponsorWeekInput(String(monetizationConfig.sponsorWeek));
    setSponsorMonthInput(String(monetizationConfig.sponsorMonth));
    setSponsorYearInput(String(monetizationConfig.sponsorYear));
    setSponsorLastYearInput(String(monetizationConfig.sponsorLastYear));
    setLastYearViewsInput(String(monetizationConfig.lastYearViews));
    setLastYearImprInput(String(monetizationConfig.lastYearImpressions));
    setLastYearClicksInput(String(monetizationConfig.lastYearClicks));
  }, [monetizationConfig]);

  useEffect(() => {
    setSiteName(settings.siteName);
    setTagline(settings.tagline);
    setSiteDesc(settings.siteDescription);
    setEditorName(settings.editorName);
    setPublisherName(settings.publisherName);
    setContactEmail(settings.contactEmail);
    setContactPhone(settings.contactPhone);
    setLogoUrl(settings.logoUrl || '/footer-logo.png');
    setFacebookUrl(settings.facebookUrl || '');
    setYoutubeUrl(settings.youtubeUrl || '');
    setInstagramUrl(settings.instagramUrl || '');
    setXUrl(settings.xUrl || '');
    setLinkedinUrl(settings.linkedinUrl || '');
    setThreadsUrl(settings.threadsUrl || '');
    setWhatsappChannelUrl(settings.whatsappChannelUrl || '');
    setTelegramUrl(settings.telegramUrl || '');
  }, [settings]);

  useEffect(() => {
    if (!isAdmin) return;
    if (
      activeTab === 'reporters' ||
      activeTab === 'dashboard' ||
      activeTab === 'analytics' ||
      activeTab === 'contributor-payouts'
    ) {
      void fetchAllUsers().then(setUsersList).catch(() => {});
    }
    if (activeTab === 'comments' || activeTab === 'dashboard') {
      void fetchAllComments().then(setCommentsList).catch(() => {});
    }
  }, [isAdmin, activeTab, fetchAllUsers, fetchAllComments]);

  const menuItems = useMemo<
    Array<{
      id: AdminTab;
      label: string;
      icon: typeof LayoutDashboard;
      highlight?: boolean;
      badge?: string;
    }>
  >(
    () => [
      { id: 'dashboard', label: 'ড্যাশবোর্ড', icon: LayoutDashboard },
      { id: 'news-list', label: 'সকল সংবাদ', icon: FileText },
      { id: 'news-add', label: 'নতুন সংবাদ তৈরি', icon: FilePlus2 },
      { id: 'breaking-news', label: 'ব্রেকিং নিউজ', icon: Zap },
      { id: 'categories', label: 'বিভাগ ও উপ-বিভাগ', icon: FolderTree },
      { id: 'news-cards', label: 'নিউজ কার্ড জেনারেটর', icon: ImageIcon, highlight: true },
      {
        id: 'social-media',
        label: 'সোশ্যাল মিডিয়া ও অটো-শেয়ার',
        icon: Share2,
        badge: 'অটো ব্র্যান্ড',
        highlight: true,
      },
      { id: 'advertisements', label: 'বিজ্ঞাপন ব্যবস্থাপনা', icon: Megaphone, badge: 'সব বিজ্ঞাপন' },
      { id: 'media', label: 'মিডিয়া লাইব্রেরি', icon: ImageIcon },
      { id: 'homepage-builder', label: 'হোমপেজ লেআউট', icon: LayoutGrid },
      { id: 'comments', label: 'পাঠকের মন্তব্য', icon: MessageSquare },
      { id: 'reporters', label: 'প্রতিবেদক ও ব্যবহারকারী', icon: Users },
      {
        id: 'contributor-payouts',
        label: 'রেভিনিউ শেয়ার ও উত্তোলন',
        icon: Banknote,
        badge: '৭০/৩০',
        highlight: true,
      },
      { id: 'analytics', label: 'অ্যানালিটিক্স (পাঠক ও বিজ্ঞাপন)', icon: BarChart3 },
      { id: 'seo', label: 'গুগল সার্চ কনসোল ও এসইও', icon: Globe, badge: 'গুগল নিউজ' },
      { id: 'epaper-mgmt', label: 'ই-পেপার ব্যবস্থাপনা', icon: Newspaper, highlight: true },
      { id: 'settings', label: 'সাইট সেটিংস', icon: Settings },
      { id: 'audit-logs', label: 'অডিট লগ', icon: ClipboardList },
    ],
    []
  );

  const mergedAds = useMemo<AdSlot[]>(() => {
    const byId = new Map<string, AdSlot>();
    PRESET_SLOTS.forEach((p, idx) => {
      const existing = adSlots.find((s) => s.id === p.id);
      byId.set(
        p.id,
        existing || {
          id: p.id,
          name: p.name,
          position: p.position,
          isEnabled: true,
          adType: p.adType || 'banner',
          adNetwork: 'custom',
          priority: idx + 1,
          adText: p.defaultText || `${p.name} · দেশকথন ডিজিটাল বিজ্ঞাপন`,
          imageUrl:
            p.defaultImage || '/src/assets/images/business_chattogram_port_1795069583082.jpg',
          targetUrl: '#contact',
        }
      );
    });
    adSlots.forEach((s) => {
      if (!byId.has(s.id)) {
        byId.set(s.id, { adNetwork: 'custom', ...s });
      }
    });
    return Array.from(byId.values());
  }, [adSlots]);

  // Real-time Analytics Aggregation across Today, This Week, This Month, This Year, Last Year
  const analyticsSummary = useMemo(() => {
    const now = new Date();
    const { dayKey: todayKey, monthKey: currentMonthKey, year: currentYear } = getDateKeys(now);
    const lastYear = currentYear - 1;
    const last7Days = getLast7DayKeys(now);

    const pageViews = analyticsEvents.filter((e) => e.eventType === 'page_view');
    const adImpressions = analyticsEvents.filter((e) => e.eventType === 'ad_impression');
    const adClicks = analyticsEvents.filter((e) => e.eventType === 'ad_click');

    // Article view baselines grouped by publishedAt
    let artViewsToday = 0;
    let artViewsWeek = 0;
    let artViewsMonth = 0;
    let artViewsYear = 0;
    let artViewsLastYear = 0;
    let artViewsAll = 0;

    articles.forEach((art) => {
      const base = (art.viewCount || 0) + getArticleViewBonus(art.id);
      artViewsAll += base;
      const pubDate = art.publishedAt ? new Date(art.publishedAt) : null;
      if (pubDate && !Number.isNaN(pubDate.getTime())) {
        const k = getDateKeys(pubDate);
        if (k.dayKey === todayKey) artViewsToday += base;
        if (last7Days.has(k.dayKey)) artViewsWeek += base;
        if (k.monthKey === currentMonthKey) artViewsMonth += base;
        if (k.year === currentYear) artViewsYear += base;
        if (k.year === lastYear) artViewsLastYear += base;
      }
    });

    const evtViewsToday = pageViews.filter((e) => e.dayKey === todayKey).length;
    const evtViewsWeek = pageViews.filter((e) => last7Days.has(e.dayKey)).length;
    const evtViewsMonth = pageViews.filter((e) => e.monthKey === currentMonthKey).length;
    const evtViewsYear = pageViews.filter((e) => e.year === currentYear).length;
    const evtViewsLastYear = pageViews.filter((e) => e.year === lastYear).length;

    const views = {
      today: evtViewsToday + artViewsToday,
      week: evtViewsWeek + artViewsWeek,
      month: evtViewsMonth + artViewsMonth,
      year: evtViewsYear + artViewsYear,
      lastYear: evtViewsLastYear + artViewsLastYear + (monetizationConfig.lastYearViews || 0),
      all: artViewsAll + pageViews.length + (monetizationConfig.lastYearViews || 0),
    };

    const impressions = {
      all: adImpressions.length + (monetizationConfig.lastYearImpressions || 0),
      today: adImpressions.filter((e) => e.dayKey === todayKey).length,
      week: adImpressions.filter((e) => last7Days.has(e.dayKey)).length,
      month: adImpressions.filter((e) => e.monthKey === currentMonthKey).length,
      year: adImpressions.filter((e) => e.year === currentYear).length,
      lastYear:
        adImpressions.filter((e) => e.year === lastYear).length +
        (monetizationConfig.lastYearImpressions || 0),
    };

    const clicks = {
      all: adClicks.length + (monetizationConfig.lastYearClicks || 0),
      today: adClicks.filter((e) => e.dayKey === todayKey).length,
      week: adClicks.filter((e) => last7Days.has(e.dayKey)).length,
      month: adClicks.filter((e) => e.monthKey === currentMonthKey).length,
      year: adClicks.filter((e) => e.year === currentYear).length,
      lastYear:
        adClicks.filter((e) => e.year === lastYear).length +
        (monetizationConfig.lastYearClicks || 0),
    };

    const calcIncome = (impr: number, clk: number, sponsor: number) =>
      Math.round((impr / 1000) * (monetizationConfig.cpmRate || 0) + clk * (monetizationConfig.cpcRate || 0) + (sponsor || 0));

    const income = {
      all: calcIncome(
        impressions.all,
        clicks.all,
        (monetizationConfig.sponsorYear || 0) + (monetizationConfig.sponsorLastYear || 0)
      ),
      today: calcIncome(impressions.today, clicks.today, monetizationConfig.sponsorToday),
      week: calcIncome(impressions.week, clicks.week, monetizationConfig.sponsorWeek),
      month: calcIncome(impressions.month, clicks.month, monetizationConfig.sponsorMonth),
      year: calcIncome(impressions.year, clicks.year, monetizationConfig.sponsorYear),
      lastYear: calcIncome(impressions.lastYear, clicks.lastYear, monetizationConfig.sponsorLastYear),
    };

    // Traffic sources filtered by selected trafficPeriod
    const periodPageViews = pageViews.filter((e) => {
      if (trafficPeriod === 'today') return e.dayKey === todayKey;
      if (trafficPeriod === 'week') return last7Days.has(e.dayKey);
      if (trafficPeriod === 'month') return e.monthKey === currentMonthKey;
      if (trafficPeriod === 'year') return e.year === currentYear;
      if (trafficPeriod === 'lastYear') return e.year === lastYear;
      return true;
    });

    const sourceCounts = new Map<string, { total: number; today: number; domains: Set<string> }>();
    Object.keys(SOURCE_META_MAP).forEach((k) => {
      sourceCounts.set(k, { total: 0, today: 0, domains: new Set() });
    });

    periodPageViews.forEach((e) => {
      const key = e.source || 'direct';
      const entry = sourceCounts.get(key) || { total: 0, today: 0, domains: new Set<string>() };
      entry.total += 1;
      if (e.dayKey === todayKey) entry.today += 1;
      if (e.referrerDomain && e.referrerDomain !== 'direct') entry.domains.add(e.referrerDomain);
      sourceCounts.set(key, entry);
    });

    const totalTrafficEvents = periodPageViews.length;
    const trafficSources = Array.from(sourceCounts.entries())
      .map(([key, info]) => ({
        key,
        meta: getSourceMeta(key),
        count: info.total,
        todayCount: info.today,
        pct: totalTrafficEvents > 0 ? Math.round((info.total / totalTrafficEvents) * 100) : 0,
        domains: Array.from(info.domains),
      }))
      .sort((a, b) => b.count - a.count);

    // Exact referrer domains & UTM details
    const domainMap = new Map<
      string,
      { domain: string; source: string; count: number; utmCampaign: string; lastDevice: string }
    >();
    periodPageViews.forEach((e) => {
      const dom = e.referrerDomain || e.source || 'direct';
      const prev = domainMap.get(dom) || {
        domain: dom,
        source: e.source || 'direct',
        count: 0,
        utmCampaign: e.utmCampaign || '',
        lastDevice: e.device,
      };
      prev.count += 1;
      if (e.utmCampaign) prev.utmCampaign = e.utmCampaign;
      prev.lastDevice = e.device;
      domainMap.set(dom, prev);
    });
    const domainBreakdown = Array.from(domainMap.values()).sort((a, b) => b.count - a.count);

    // Device breakdown
    const devMobile = periodPageViews.filter((e) => e.device === 'mobile').length;
    const devDesktop = periodPageViews.filter((e) => e.device === 'desktop').length;
    const devTablet = periodPageViews.filter((e) => e.device === 'tablet').length;
    const devTotal = Math.max(1, devMobile + devDesktop + devTablet);

    // Per ad slot metrics
    const slotStats = mergedAds.map((slot) => {
      const sImpr = adImpressions.filter((e) => e.slotId === slot.id).length;
      const sClk = adClicks.filter((e) => e.slotId === slot.id).length;
      const ctr = sImpr > 0 ? ((sClk / sImpr) * 100).toFixed(1) : '0.0';
      return { slot, impressions: sImpr, clicks: sClk, ctr };
    });

    // Post-by-post reach
    const postReach = articles.map((art) => {
      const artEvents = pageViews.filter((e) => e.articleId === art.id);
      const liveToday = artEvents.filter((e) => e.dayKey === todayKey).length;
      const liveWeek = artEvents.filter((e) => last7Days.has(e.dayKey)).length;
      const liveMonth = artEvents.filter((e) => e.monthKey === currentMonthKey).length;
      const totalReach = (art.viewCount || 0) + getArticleViewBonus(art.id) + artEvents.length;
      const srcFreq = new Map<string, number>();
      artEvents.forEach((e) => srcFreq.set(e.source || 'direct', (srcFreq.get(e.source || 'direct') || 0) + 1));
      let topSource = 'direct';
      let maxSrc = 0;
      srcFreq.forEach((val, k) => {
        if (val > maxSrc) {
          maxSrc = val;
          topSource = k;
        }
      });
      const artComments = commentsList.filter((c) => c.articleId === art.id).length;
      return {
        article: art,
        totalReach,
        liveToday,
        liveWeek,
        liveMonth,
        topSource: artEvents.length > 0 ? getSourceMeta(topSource).label : 'অর্গানিক / সার্চ',
        commentsCount: artComments,
      };
    });

    const maxPostReach = Math.max(1, ...postReach.map((p) => p.totalReach));

    return {
      views,
      impressions,
      clicks,
      income,
      trafficSources,
      totalTrafficEvents,
      domainBreakdown,
      recentTrafficEvents: periodPageViews.slice(0, 12),
      devices: {
        mobile: devMobile,
        desktop: devDesktop,
        tablet: devTablet,
        mobilePct: periodPageViews.length > 0 ? Math.round((devMobile / devTotal) * 100) : 0,
        desktopPct: periodPageViews.length > 0 ? Math.round((devDesktop / devTotal) * 100) : 0,
        tabletPct: periodPageViews.length > 0 ? Math.round((devTablet / devTotal) * 100) : 0,
      },
      slotStats,
      postReach,
      maxPostReach,
    };
  }, [analyticsEvents, articles, mergedAds, monetizationConfig, trafficPeriod, commentsList]);

  const showNotice = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(null), 3500);
  };

  // Standalone restricted login/guard view — zero main website elements visible
  if (!user || !isAdmin) {
    return (
      <div className="min-h-screen bg-stone-100 dark:bg-stone-950 flex flex-col justify-center py-12 sm:px-6 lg:px-8 px-4">
        <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
          <div className="inline-flex items-center justify-center bg-white/95 px-4 py-2 rounded shadow-xs border border-stone-200 mb-3">
            <img
              src={settings.logoUrl || '/footer-logo.png'}
              alt={settings.siteName || 'দেশকথন'}
              className="h-12 w-auto object-contain"
              onError={(e) => {
                e.currentTarget.src = '/footer-logo.png';
              }}
            />
          </div>
          <h2 className="text-xl font-bold font-serif text-stone-900 dark:text-stone-100">
            সম্পাদকীয় নিয়ন্ত্রণ ও প্রকাশনা ব্যবস্থাপনা কনসোল
          </h2>
          <p className="text-xs text-stone-500 mt-1">
            {!user
              ? 'অ্যাডমিন প্যানেলে প্রবেশ করতে অনুমোদিত গুগল অ্যাকাউন্ট দিয়ে লগইন করুন'
              : 'শুধুমাত্র অনুমোদিত অ্যাডমিন ইমেইল দিয়ে এই প্যানেলে প্রবেশ করা যাবে'}
          </p>
        </div>

        <div className="mt-6 sm:mx-auto sm:w-full sm:max-w-md">
          <div className="bg-white dark:bg-stone-900 py-8 px-6 sm:px-10 border border-stone-200 dark:border-stone-800 rounded-xs shadow-lg space-y-5 text-center">
            <div className="w-14 h-14 rounded-full bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-400 flex items-center justify-center mx-auto">
              <ShieldAlert className="w-7 h-7" />
            </div>

            {!user ? (
              <>
                <div className="space-y-1">
                  <h3 className="text-base font-bold font-serif text-stone-900 dark:text-stone-100">
                    অ্যাডমিন লগইন প্রয়োজন
                  </h3>
                  <p className="text-xs text-stone-500">
                    অনুমোদিত অ্যাডমিন ইমেইল দিয়ে Google লগইন করুন।
                  </p>
                </div>
                {authError && (
                  <div className="text-left text-xs text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 p-3 rounded border border-rose-200 dark:border-rose-900 space-y-2">
                    <p>{authError}</p>
                    {typeof window !== 'undefined' && authError.toLowerCase().includes('unauthorized-domain') && (
                      <div className="pt-1.5 border-t border-rose-200/70 dark:border-rose-800/60 flex items-center justify-between gap-2 text-[11px]">
                        <code className="px-1.5 py-0.5 rounded bg-white/80 dark:bg-stone-900 font-mono truncate">
                          {window.location.hostname}
                        </code>
                        <button
                          type="button"
                          onClick={() => copyText('auth-host', window.location.hostname)}
                          className="px-2 py-1 rounded bg-rose-900 text-white font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                        >
                          {copiedId === 'auth-host' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                          <span>{copiedId === 'auth-host' ? 'কপি হয়েছে' : 'ডোমেইন কপি'}</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}
                <button
                  type="button"
                  disabled={authLoading}
                  onClick={() => void signInWithGoogle()}
                  className="w-full py-2.5 bg-rose-900 hover:bg-rose-800 disabled:opacity-60 text-white text-xs font-bold rounded flex items-center justify-center gap-2 cursor-pointer"
                >
                  <LogIn className="w-4 h-4" />
                  <span>{authLoading ? 'লগইন হচ্ছে...' : 'Google দিয়ে অ্যাডমিন লগইন'}</span>
                </button>
              </>
            ) : (
              <div className="space-y-2">
                <h3 className="text-base font-bold font-serif text-stone-900 dark:text-stone-100">
                  প্রবেশাধিকার সংরক্ষিত
                </h3>
                <p className="text-xs text-stone-500">
                  বর্তমান অ্যাকাউন্ট ({user.email}) অ্যাডমিন অনুমোদিত নয়।
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-stone-600 dark:text-stone-400 hover:text-rose-800 dark:hover:text-rose-400 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>মূল ওয়েবসাইটে ফিরে যান</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const resetArticleForm = () => {
    setEditingId(null);
    setArtTitle('');
    setArtSubTitle('');
    setArtCategory(categories[0]?.id || 'bangladesh');
    setArtExcerpt('');
    setArtContent('');
    setArtImage('/default-article.png');
    setArtAuthor('দেশকথন ডেস্ক');
    setArtStatus('published');
    setArtIsBreaking(false);
    setArtIsFeatured(false);
    setArtIsPinned(false);
  };

  const loadArticleIntoForm = (art: Article) => {
    setEditingId(art.id);
    setArtTitle(art.title);
    setArtSubTitle(art.subTitle || art.subtitle || '');
    setArtCategory(art.categoryId);
    setArtExcerpt(art.excerpt || '');
    setArtContent(art.content);
    setArtImage(art.featuredImage || '/default-article.png');
    setArtAuthor(art.authorName || 'দেশকথন ডেস্ক');
    setArtStatus(art.status === 'draft' ? 'draft' : 'published');
    setArtIsBreaking(Boolean(art.isBreaking));
    setArtIsFeatured(Boolean(art.isFeatured));
    setArtIsPinned(Boolean(art.isPinned));
    setActiveTab('news-add');
  };

  const handleSaveArticle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!artTitle.trim() || !artContent.trim()) return;
    setBusy(true);
    try {
      await saveAdminArticle({
        id: editingId || undefined,
        title: artTitle.trim(),
        subTitle: artSubTitle.trim() || undefined,
        categoryId: artCategory,
        excerpt: artExcerpt.trim() || artContent.trim().slice(0, 200),
        content: artContent.trim(),
        featuredImage: artImage.trim() || '/default-article.png',
        authorName: artAuthor.trim() || 'দেশকথন ডেস্ক',
        isBreaking: artIsBreaking,
        isFeatured: artIsFeatured,
        isPinned: artIsPinned,
        status: artStatus,
      });
      resetArticleForm();
      showNotice('সংবাদটি সফলভাবে Firebase-এ সংরক্ষিত হয়েছে।');
      setActiveTab('news-list');
    } finally {
      setBusy(false);
    }
  };

  const handleQuickToggleFlag = async (
    art: Article,
    field: 'isBreaking' | 'isFeatured' | 'isPinned'
  ) => {
    setBusy(true);
    try {
      await saveAdminArticle({
        ...art,
        [field]: !art[field],
      });
      showNotice('সংবাদের হাইলাইট স্ট্যাটাস হালনাগাদ হয়েছে।');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteArticle = async (id: string, title: string) => {
    if (!window.confirm(`আপনি কি নিশ্চিত যে "${title}" সংবাদটি মুছে ফেলতে চান?`)) return;
    setBusy(true);
    try {
      await deleteAdminArticle(id);
      showNotice('সংবাদটি মুছে ফেলা হয়েছে।');
    } catch {
      showNotice('বিল্ট-ইন ডিফল্ট সংবাদ মোছা যায় না; তবে নতুন প্রকাশিত সংবাদ মোছা যাবে।');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleAd = async (slot: AdSlot) => {
    setBusy(true);
    try {
      await saveAdminAdSlot({ ...slot, isEnabled: !slot.isEnabled });
      showNotice(`${slot.id} বিজ্ঞাপন স্ট্যাটাস আপডেট হয়েছে।`);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveAdSlot = async (
    slot: AdSlot,
    patch: {
      adNetwork: AdNetworkId;
      desktopCode: string;
      mobileCode: string;
      adText: string;
      imageUrl: string;
      targetUrl: string;
    }
  ) => {
    setBusy(true);
    try {
      await saveAdminAdSlot({
        ...slot,
        adNetwork: patch.adNetwork,
        desktopCode: patch.desktopCode,
        mobileCode: patch.mobileCode,
        adText: patch.adText,
        imageUrl: patch.imageUrl,
        targetUrl: patch.targetUrl,
      });
      showNotice(`${slot.id} (${getAdNetworkOption(patch.adNetwork).shortLabel}) Firebase-এ সংরক্ষিত হয়েছে।`);
    } finally {
      setBusy(false);
    }
  };

  const handleCreateNewAdSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanId = newAdId.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '-');
    if (!cleanId || !newAdName.trim()) return;
    setBusy(true);
    try {
      await saveAdminAdSlot({
        id: cleanId,
        name: newAdName.trim(),
        position: newAdPosition.trim() || 'custom',
        isEnabled: true,
        adType: 'banner',
        adNetwork: newAdNetwork,
        desktopCode: '',
        mobileCode: '',
        priority: mergedAds.length + 1,
        adText: `${newAdName.trim()} · দেশকথন বিজ্ঞাপন`,
        imageUrl: '/src/assets/images/business_chattogram_port_1795069583082.jpg',
        targetUrl: '#contact',
      });
      setNewAdId('');
      setNewAdName('');
      showNotice(`${cleanId} নতুন বিজ্ঞাপন স্লট তৈরি ও সংরক্ষিত হয়েছে।`);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await saveAdminSettings({
        siteName,
        tagline,
        siteDescription: siteDesc,
        editorName,
        publisherName,
        contactEmail,
        contactPhone,
        logoUrl,
        facebookUrl,
        youtubeUrl,
        instagramUrl,
        xUrl,
        linkedinUrl,
        threadsUrl,
        whatsappChannelUrl,
        telegramUrl,
      });
      showNotice('সাইট সেটিংস ও সোশ্যাল প্রোফাইল লিংক সফলভাবে Firebase-এ সংরক্ষিত হয়েছে।');
    } finally {
      setBusy(false);
    }
  };

  const copyText = (id: string, value: string) => {
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const publishedCount = articles.filter((a) => a.status === 'published').length;
  const draftCount = articles.filter((a) => a.status === 'draft').length;

  const handleSaveMonetization = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await saveMonetizationConfig({
        cpmRate: Math.max(0, Number(cpmInput) || 0),
        cpcRate: Math.max(0, Number(cpcInput) || 0),
        sponsorToday: Math.max(0, Number(sponsorTodayInput) || 0),
        sponsorWeek: Math.max(0, Number(sponsorWeekInput) || 0),
        sponsorMonth: Math.max(0, Number(sponsorMonthInput) || 0),
        sponsorYear: Math.max(0, Number(sponsorYearInput) || 0),
        sponsorLastYear: Math.max(0, Number(sponsorLastYearInput) || 0),
        lastYearViews: Math.max(0, Number(lastYearViewsInput) || 0),
        lastYearImpressions: Math.max(0, Number(lastYearImprInput) || 0),
        lastYearClicks: Math.max(0, Number(lastYearClicksInput) || 0),
      });
      setShowIncomeEditor(false);
      showNotice('আয় ও মনিটাইজেশন সেটিংস Firebase-এ সংরক্ষিত হয়েছে।');
    } finally {
      setBusy(false);
    }
  };

  const filteredNews = articles.filter((art) => {
    const q = newsSearch.toLowerCase().trim();
    const matchQ =
      !q ||
      art.title.toLowerCase().includes(q) ||
      art.authorName.toLowerCase().includes(q) ||
      art.categoryName.toLowerCase().includes(q);
    const matchStatus = newsStatusFilter === 'all' || art.status === newsStatusFilter;
    const matchCat = newsCatFilter === 'all' || art.categoryId === newsCatFilter;
    return matchQ && matchStatus && matchCat;
  });
  const totalNewsPages = Math.max(1, Math.ceil(filteredNews.length / 12));
  const paginatedNews = filteredNews.slice((newsPage - 1) * 12, newsPage * 12);

  const uniqueMedia = Array.from(
    new Set(['/default-article.png', '/footer-logo.png', ...articles.map((a) => a.featuredImage).filter(Boolean)])
  );

  const dashboardTitle = 'সম্পাদকীয় ড্যাশবোর্ড';
  const dashboardSubtitle = 'দেশকথন-এর সার্বিক কার্যসম্পাদন, প্রকাশনা সূচক ও রিয়েলটাইম পরিসংখ্যান';

  return (
    <div className="min-h-screen bg-stone-100 dark:bg-stone-950 flex flex-col md:flex-row text-stone-800 dark:text-stone-200">
      {/* Mobile Top Header (inside Admin Panel only) */}
      <div className="md:hidden bg-stone-900 text-white px-2 py-2.5 flex items-center justify-between gap-1.5 shrink-0">
        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          <button
            type="button"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="p-1 rounded hover:bg-stone-800 cursor-pointer shrink-0"
            aria-label="মেনু"
          >
            {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <div className="bg-white p-0.5 rounded-xs inline-flex items-center overflow-hidden max-w-[235px]">
            <img
              src={logoUrl}
              alt={settings.siteName || 'দেশকথন'}
              className="h-11 w-auto max-w-full object-contain block"
            />
          </div>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="text-[11px] bg-stone-800 px-2 py-1.5 rounded flex items-center gap-1 text-stone-300 hover:text-white cursor-pointer shrink-0"
        >
          <span>ওয়েবসাইট</span>
          <ExternalLink className="w-3 h-3" />
        </button>
      </div>

      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/60 z-30 md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Dark Admin Sidebar */}
      <aside
        className={`fixed md:sticky top-0 h-screen w-72 bg-stone-900 text-stone-300 flex flex-col justify-between z-40 transition-transform duration-200 shrink-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        }`}
      >
        <div className="flex-1 flex flex-col min-h-0">
          <div className="p-2 border-b border-stone-800 flex items-center justify-between gap-1.5 shrink-0">
            <div className="flex-1 min-w-0 bg-white px-1 py-0.5 rounded-xs overflow-hidden flex items-center justify-center shadow-xs">
              <img
                src={logoUrl}
                alt={settings.siteName || 'দেশকথন'}
                className="w-full h-auto max-h-[72px] object-contain block"
              />
            </div>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="md:hidden text-stone-400 hover:text-white cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Sidebar Nav Menu */}
          <nav className="p-2 space-y-0.5 overflow-y-auto flex-1 no-scrollbar text-xs">
            {menuItems.map((item) => {
              const Icon = item.icon;
              const isSelected = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (item.id === 'news-add' && activeTab !== 'news-add') {
                      resetArticleForm();
                    }
                    setActiveTab(item.id);
                    setSidebarOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xs font-medium transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-rose-900 text-white font-semibold shadow-xs'
                      : 'text-stone-300 hover:bg-stone-800 hover:text-white'
                  } ${item.highlight && !isSelected ? 'text-amber-300' : ''}`}
                >
                  <div className="flex items-center gap-2.5 truncate">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        item.highlight && !isSelected ? 'text-amber-400' : ''
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </div>
                  {item.badge && (
                    <span className="text-[9px] bg-emerald-900/80 text-emerald-300 px-1.5 py-0.5 rounded font-mono shrink-0">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Bottom Buttons */}
        <div className="p-3 border-t border-stone-800 space-y-1 text-xs shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="w-full flex items-center gap-2 px-3 py-2 rounded text-stone-400 hover:text-white hover:bg-stone-800 transition-colors cursor-pointer"
          >
            <ExternalLink className="w-4 h-4" />
            <span>মূল ওয়েবসাইট দেখুন</span>
          </button>
          <button
            type="button"
            onClick={() => {
              void signOutUser().then(() => onNavigate('home'));
            }}
            className="w-full flex items-center gap-2 px-3 py-2 rounded text-rose-400 hover:text-rose-200 hover:bg-rose-950/40 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>লগআউট</span>
          </button>
        </div>
      </aside>

      {/* Main Admin Workspace */}
      <div className="flex-1 min-w-0 flex flex-col md:max-h-screen overflow-hidden">

        <main className="flex-1 overflow-y-auto p-2 sm:p-2.5 lg:p-3 space-y-2">
          {statusMsg && (
            <div className="p-2 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300 text-xs font-semibold rounded flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{statusMsg}</span>
            </div>
          )}

          {/* 1. Dashboard Overview */}
          {activeTab === 'dashboard' && (
            <div className="space-y-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 border-b border-stone-200 dark:border-stone-800 pb-1.5">
                <div>
                  <h1 className="text-lg font-bold font-serif text-stone-900 dark:text-stone-100 leading-tight">
                    {dashboardTitle}
                  </h1>
                  <p className="text-[11px] text-stone-500 leading-tight">{dashboardSubtitle}</p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      resetArticleForm();
                      setActiveTab('news-add');
                    }}
                    className="px-2.5 py-1 bg-rose-900 hover:bg-rose-800 text-white text-[11px] font-semibold rounded flex items-center gap-1 transition-colors shadow-xs cursor-pointer"
                  >
                    <FilePlus2 className="w-3.5 h-3.5" />
                    <span>নতুন সংবাদ লিখুন</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('news-cards')}
                    className="px-2.5 py-1 bg-stone-800 hover:bg-stone-700 text-amber-300 text-[11px] font-semibold rounded flex items-center gap-1 cursor-pointer"
                  >
                    <ImageIcon className="w-3.5 h-3.5 text-amber-400" />
                    <span>নিউজ কার্ড জেনারেটর</span>
                  </button>
                </div>
              </div>

              {/* 1. ডিভাইস ভিত্তিক পাঠক ও মোট সংবাদ (সবগুলো ১ লাইনে) */}
              <div className="bg-white dark:bg-stone-900 px-2.5 py-1.5 border border-stone-200 dark:border-stone-800 rounded-xs flex items-center justify-between gap-2 overflow-x-auto no-scrollbar whitespace-nowrap text-xs">
                <h2 className="text-xs sm:text-sm font-bold font-serif text-stone-900 dark:text-stone-100 flex items-center gap-1.5 shrink-0">
                  <Smartphone className="w-3.5 h-3.5 text-rose-700 shrink-0" />
                  <span>ডিভাইস ভিত্তিক পাঠক ({toBn(analyticsSummary.totalTrafficEvents)} সেশন)</span>
                </h2>
                <div className="flex items-center gap-1.5 shrink-0">
                  <div className="px-2 py-0.5 bg-stone-50 dark:bg-stone-950/60 border border-stone-200 dark:border-stone-800 rounded-xs flex items-center gap-1">
                    <FileText className="w-3.5 h-3.5 text-rose-800 shrink-0" />
                    <span className="font-semibold text-stone-600 dark:text-stone-300">মোট সংবাদ:</span>
                    <strong className="tabular-nums text-stone-900 dark:text-stone-100">{toBn(articles.length)}</strong>
                    <span className="text-[11px] text-stone-500">
                      (প্রকাশিত: {toBn(publishedCount)} · খসড়া: {toBn(draftCount)})
                    </span>
                  </div>
                  <div className="px-2 py-0.5 bg-stone-50 dark:bg-stone-950/60 border border-stone-200 dark:border-stone-800 rounded-xs flex items-center gap-1">
                    <Smartphone className="w-3.5 h-3.5 text-rose-700 shrink-0" />
                    <span className="font-semibold text-stone-600 dark:text-stone-300">মোবাইল:</span>
                    <strong className="tabular-nums text-stone-900 dark:text-stone-100">
                      {toBn(analyticsSummary.devices.mobile)} ({toBn(analyticsSummary.devices.mobilePct)}%)
                    </strong>
                  </div>
                  <div className="px-2 py-0.5 bg-stone-50 dark:bg-stone-950/60 border border-stone-200 dark:border-stone-800 rounded-xs flex items-center gap-1">
                    <Monitor className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                    <span className="font-semibold text-stone-600 dark:text-stone-300">ডেস্কটপ/ল্যাপটপ:</span>
                    <strong className="tabular-nums text-stone-900 dark:text-stone-100">
                      {toBn(analyticsSummary.devices.desktop)} ({toBn(analyticsSummary.devices.desktopPct)}%)
                    </strong>
                  </div>
                  <div className="px-2 py-0.5 bg-stone-50 dark:bg-stone-950/60 border border-stone-200 dark:border-stone-800 rounded-xs flex items-center gap-1">
                    <Tablet className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span className="font-semibold text-stone-600 dark:text-stone-300">ট্যাবলেট:</span>
                    <strong className="tabular-nums text-stone-900 dark:text-stone-100">
                      {toBn(analyticsSummary.devices.tablet)} ({toBn(analyticsSummary.devices.tabletPct)}%)
                    </strong>
                  </div>
                </div>
              </div>

              {/* ২. একত্রিত প্রতিবেদন: মোট ভিউ + বিজ্ঞাপন ইম্প্রেশন ও ক্লিক + আয়ের প্রতিবেদন */}
              <div className="bg-white dark:bg-stone-900 p-2.5 border border-stone-200 dark:border-stone-800 rounded-xs space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-stone-200 dark:border-stone-800 pb-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h2 className="text-sm sm:text-base font-bold font-serif text-stone-900 dark:text-stone-100 flex items-center gap-1.5">
                      <Eye className="w-4 h-4 text-blue-600" />
                      <span>মোট ভিউ · বিজ্ঞাপন ইম্প্রেশন ও ক্লিক · আয়ের প্রতিবেদন</span>
                    </h2>
                    <span className="text-[11px] text-stone-500">
                      (হাজার ইম্প্রেশন রেট ৳{toBn(monetizationConfig.cpmRate)} · প্রতি ক্লিক রেট ৳{toBn(monetizationConfig.cpcRate)})
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveTab('advertisements')}
                      className="text-[11px] text-rose-800 dark:text-rose-400 font-semibold hover:underline cursor-pointer"
                    >
                      বিজ্ঞাপন স্লট পরিচালনা
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowIncomeEditor((v) => !v)}
                      className="px-2 py-0.5 rounded bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <SlidersHorizontal className="w-3 h-3" />
                      <span>রেট ও স্পনসর আয় কনফিগার</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-1.5">
                  {(
                    [
                      [
                        'মোট',
                        analyticsSummary.views.all,
                        analyticsSummary.impressions.all,
                        analyticsSummary.clicks.all,
                        analyticsSummary.income.all,
                        'border-l-amber-600',
                      ],
                      [
                        'আজ',
                        analyticsSummary.views.today,
                        analyticsSummary.impressions.today,
                        analyticsSummary.clicks.today,
                        analyticsSummary.income.today,
                        'border-l-blue-600',
                      ],
                      [
                        'এই সপ্তাহ',
                        analyticsSummary.views.week,
                        analyticsSummary.impressions.week,
                        analyticsSummary.clicks.week,
                        analyticsSummary.income.week,
                        'border-l-indigo-600',
                      ],
                      [
                        'এই মাস',
                        analyticsSummary.views.month,
                        analyticsSummary.impressions.month,
                        analyticsSummary.clicks.month,
                        analyticsSummary.income.month,
                        'border-l-rose-700',
                      ],
                      [
                        'এই বছর',
                        analyticsSummary.views.year,
                        analyticsSummary.impressions.year,
                        analyticsSummary.clicks.year,
                        analyticsSummary.income.year,
                        'border-l-emerald-600',
                      ],
                      [
                        'গত বছর',
                        analyticsSummary.views.lastYear,
                        analyticsSummary.impressions.lastYear,
                        analyticsSummary.clicks.lastYear,
                        analyticsSummary.income.lastYear,
                        'border-l-stone-500',
                      ],
                    ] as [string, number, number, number, number, string][]
                  ).map(([label, views, impr, clk, inc, accent]) => {
                    const ctr = impr > 0 ? ((clk / impr) * 100).toFixed(1) : '0.0';
                    return (
                      <div
                        key={label}
                        className={`px-2 py-1.5 bg-stone-50 dark:bg-stone-950/60 border border-stone-200 dark:border-stone-800 border-l-4 ${accent} rounded-xs space-y-1`}
                      >
                        <span className="inline-block px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-900/50 text-amber-950 dark:text-amber-200 text-base sm:text-lg font-extrabold tracking-tight leading-none">
                          {label}
                        </span>
                        <div className="flex items-baseline justify-between text-xs pt-0.5">
                          <span className="text-stone-500">ভিউ:</span>
                          <span className="font-bold font-serif text-stone-900 dark:text-stone-100 tabular-nums text-sm">
                            {toBn(views)}
                          </span>
                        </div>
                        <div className="flex items-baseline justify-between text-xs">
                          <span className="text-stone-500">ইম্প্রেশন:</span>
                          <span className="font-semibold text-stone-800 dark:text-stone-200 tabular-nums">
                            {toBn(impr)}
                          </span>
                        </div>
                        <div className="flex items-baseline justify-between text-xs">
                          <span className="text-stone-500">ক্লিক ({toBn(ctr)}%):</span>
                          <span className="font-semibold text-teal-700 dark:text-teal-400 tabular-nums">
                            {toBn(clk)}
                          </span>
                        </div>
                        <div className="flex items-baseline justify-between text-xs pt-0.5 border-t border-stone-200/70 dark:border-stone-800">
                          <span className="text-stone-500">আয়:</span>
                          <span className="font-bold font-serif text-emerald-700 dark:text-emerald-300 tabular-nums text-sm">
                            ৳ {toBn(inc)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {showIncomeEditor && (
                  <form
                    onSubmit={handleSaveMonetization}
                    className="p-3 bg-stone-50 dark:bg-stone-950 border border-stone-200 dark:border-stone-800 rounded-xs space-y-2.5 text-xs"
                  >
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                      <div className="space-y-1">
                        <label className="font-bold block text-[11px]">প্রতি হাজার ইম্প্রেশন রেট (৳)</label>
                        <input
                          type="number"
                          min={0}
                          value={cpmInput}
                          onChange={(e) => setCpmInput(e.target.value)}
                          className="w-full px-2 py-1 bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 rounded"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="font-bold block text-[11px]">প্রতি ক্লিক রেট (৳)</label>
                        <input
                          type="number"
                          min={0}
                          value={cpcInput}
                          onChange={(e) => setCpcInput(e.target.value)}
                          className="w-full px-2 py-1 bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 rounded"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="font-bold block text-[11px]">স্পনসর আয় (আজ ৳)</label>
                        <input
                          type="number"
                          min={0}
                          value={sponsorTodayInput}
                          onChange={(e) => setSponsorTodayInput(e.target.value)}
                          className="w-full px-2 py-1 bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 rounded"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="font-bold block text-[11px]">স্পনসর আয় (সপ্তাহ ৳)</label>
                        <input
                          type="number"
                          min={0}
                          value={sponsorWeekInput}
                          onChange={(e) => setSponsorWeekInput(e.target.value)}
                          className="w-full px-2 py-1 bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 rounded"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="font-bold block text-[11px]">স্পনসর আয় (মাস ৳)</label>
                        <input
                          type="number"
                          min={0}
                          value={sponsorMonthInput}
                          onChange={(e) => setSponsorMonthInput(e.target.value)}
                          className="w-full px-2 py-1 bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 rounded"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="font-bold block text-[11px]">স্পনসর আয় (এই বছর ৳)</label>
                        <input
                          type="number"
                          min={0}
                          value={sponsorYearInput}
                          onChange={(e) => setSponsorYearInput(e.target.value)}
                          className="w-full px-2 py-1 bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 rounded"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="font-bold block text-[11px]">স্পনসর আয় (গত বছর ৳)</label>
                        <input
                          type="number"
                          min={0}
                          value={sponsorLastYearInput}
                          onChange={(e) => setSponsorLastYearInput(e.target.value)}
                          className="w-full px-2 py-1 bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 rounded"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="font-bold block text-[11px]">গত বছরের ভিউ</label>
                        <input
                          type="number"
                          min={0}
                          value={lastYearViewsInput}
                          onChange={(e) => setLastYearViewsInput(e.target.value)}
                          className="w-full px-2 py-1 bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 rounded"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="font-bold block text-[11px]">গত বছরের অ্যাড ইম্প্রেশন</label>
                        <input
                          type="number"
                          min={0}
                          value={lastYearImprInput}
                          onChange={(e) => setLastYearImprInput(e.target.value)}
                          className="w-full px-2 py-1 bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 rounded"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="font-bold block text-[11px]">গত বছরের অ্যাড ক্লিক</label>
                        <input
                          type="number"
                          min={0}
                          value={lastYearClicksInput}
                          onChange={(e) => setLastYearClicksInput(e.target.value)}
                          className="w-full px-2 py-1 bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 rounded"
                        />
                      </div>
                    </div>
                    <button
                      type="submit"
                      disabled={busy}
                      className="px-3.5 py-1.5 bg-emerald-800 hover:bg-emerald-700 text-white font-bold rounded inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>Firebase-এ সংরক্ষণ করুন</span>
                    </button>
                  </form>
                )}

                <details className="pt-1 border-t border-stone-200 dark:border-stone-800">
                  <summary className="text-[11px] font-bold text-stone-600 dark:text-stone-400 cursor-pointer hover:text-rose-800 dark:hover:text-rose-400">
                    স্লট অনুযায়ী বিজ্ঞাপন ইম্প্রেশন ও ক্লিক বিবরণ ({toBn(analyticsSummary.slotStats.length)}টি স্লট)
                  </summary>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5 text-[10px] mt-2">
                    {analyticsSummary.slotStats.map(({ slot, impressions: sImpr, clicks: sClk, ctr }) => (
                      <div
                        key={slot.id}
                        className="px-2.5 py-1.5 border border-stone-200 dark:border-stone-800 rounded flex items-center justify-between gap-2 bg-stone-50/40 dark:bg-stone-950/30"
                      >
                        <div className="min-w-0">
                          <span className="font-mono font-bold text-rose-800 dark:text-rose-400 block">
                            {slot.id}
                          </span>
                          <span className="text-stone-500 truncate block">{slot.name}</span>
                        </div>
                        <div className="text-right shrink-0 tabular-nums">
                          <span className="block font-bold text-stone-900 dark:text-stone-100">
                            {toBn(sImpr)} ইম্প্রেশন
                          </span>
                          <span className="text-teal-700 dark:text-teal-400 font-semibold">
                            {toBn(sClk)} ক্লিক ({toBn(ctr)}%)
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </details>
              </div>

              {/* ৩. ট্রাফিক উৎস (সম্পূর্ণ বাংলা) */}
              <div className="bg-white dark:bg-stone-900 p-2.5 border border-stone-200 dark:border-stone-800 rounded-xs space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 border-b border-stone-200 dark:border-stone-800 pb-1.5">
                  <div>
                    <h2 className="text-sm sm:text-base font-bold font-serif text-stone-900 dark:text-stone-100 flex items-center gap-1.5">
                      <Globe className="w-4 h-4 text-rose-800" />
                      <span>ভিজিটর কোথা থেকে আসছে — সম্পূর্ণ বিবরণ</span>
                    </h2>
                  </div>
                  <div className="flex flex-wrap items-center gap-1">
                    {(
                      [
                        ['all', 'মোট'],
                        ['today', 'আজ'],
                        ['week', 'এই সপ্তাহ'],
                        ['month', 'এই মাস'],
                        ['year', 'এই বছর'],
                        ['lastYear', 'গত বছর'],
                      ] as [typeof trafficPeriod, string][]
                    ).map(([k, lbl]) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setTrafficPeriod(k)}
                        className={`px-2.5 py-0.5 rounded text-sm sm:text-base font-extrabold cursor-pointer border transition-colors ${
                          trafficPeriod === k
                            ? 'bg-rose-900 text-white border-rose-900 shadow-2xs'
                            : 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/70 text-amber-950 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/50'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5 text-xs">
                  {analyticsSummary.trafficSources.map((src) => (
                    <div
                      key={src.key}
                      className="p-2 border border-stone-200 dark:border-stone-800 rounded-xs bg-stone-50/50 dark:bg-stone-950/40 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${src.meta.badgeColor}`}>
                          {src.meta.label}
                        </span>
                        <span className="font-bold text-stone-900 dark:text-stone-100 tabular-nums text-[11px]">
                          {toBn(src.count)} ভিজিট ({toBn(src.pct)}%)
                        </span>
                      </div>
                      <div className="w-full bg-stone-200 dark:bg-stone-800 h-1.5 rounded-full overflow-hidden">
                        <div
                          className={`${src.meta.barColor} h-full transition-all`}
                          style={{ width: `${Math.max(src.count > 0 ? 4 : 0, src.pct)}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-stone-500">
                        <span>আজকের ভিজিট: {toBn(src.todayCount)}</span>
                        {src.domains.length > 0 && (
                          <span className="truncate max-w-[160px] font-mono">
                            {src.domains.join(', ')}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* 5. Post-by-Post Reach Report (কোন পোস্ট কেমন রিচ করছে) */}
              <div className="bg-white dark:bg-stone-900 p-2.5 border border-stone-200 dark:border-stone-800 rounded-xs space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-stone-200 dark:border-stone-800 pb-1.5">
                  <div>
                    <h2 className="text-sm sm:text-base font-bold font-serif text-stone-900 dark:text-stone-100 flex items-center gap-1.5">
                      <TrendingUp className="w-4 h-4 text-rose-800" />
                      <span>কোন পোস্ট কেমন রিচ করছে — সব সংবাদের রিচ বিবরণ ({toBn(analyticsSummary.postReach.length)}টি)</span>
                    </h2>
                    <p className="text-[11px] text-stone-500">
                      প্রতিটি সংবাদের মোট রিচ, আজ/সপ্তাহ/মাসের পাঠক, শীর্ষ ট্রাফিক উৎস ও মন্তব্যের পরিসংখ্যান
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-2" />
                      <input
                        type="text"
                        value={postReachSearch}
                        onChange={(e) => setPostReachSearch(e.target.value)}
                        placeholder="সংবাদ খুঁজুন..."
                        className="pl-7 pr-2.5 py-1 text-xs bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
                      />
                    </div>
                    <select
                      value={postReachSort}
                      onChange={(e) => setPostReachSort(e.target.value as typeof postReachSort)}
                      className="text-xs px-2.5 py-1 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
                    >
                      <option value="reach">সর্বোচ্চ রিচ</option>
                      <option value="today">আজকের রিচ</option>
                      <option value="week">এই সপ্তাহের রিচ</option>
                      <option value="latest">সর্বশেষ প্রকাশিত</option>
                    </select>
                  </div>
                </div>

                {(() => {
                  const q = postReachSearch.toLowerCase().trim();
                  const filtered = analyticsSummary.postReach
                    .filter(
                      (item) =>
                        !q ||
                        item.article.title.toLowerCase().includes(q) ||
                        item.article.categoryName.toLowerCase().includes(q)
                    )
                    .sort((a, b) => {
                      if (postReachSort === 'today') return b.liveToday - a.liveToday || b.totalReach - a.totalReach;
                      if (postReachSort === 'week') return b.liveWeek - a.liveWeek || b.totalReach - a.totalReach;
                      if (postReachSort === 'latest') {
                        return (
                          new Date(b.article.publishedAt || 0).getTime() -
                          new Date(a.article.publishedAt || 0).getTime()
                        );
                      }
                      return b.totalReach - a.totalReach;
                    });
                  const visibleRows = showAllPostsReach ? filtered : filtered.slice(0, 15);
                  return (
                    <>
                      <div className="overflow-x-auto max-h-[520px] overflow-y-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="sticky top-0 bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 z-10">
                            <tr>
                              <th className="py-1.5 px-2">#</th>
                              <th className="py-1.5 px-2">সংবাদ শিরোনাম ও বিভাগ</th>
                              <th className="py-1.5 px-2">রিচ স্ট্যাটাস</th>
                              <th className="py-1.5 px-2">আজ</th>
                              <th className="py-1.5 px-2">সপ্তাহ</th>
                              <th className="py-1.5 px-2">মাস</th>
                              <th className="py-1.5 px-2">মোট রিচ / ভিউ</th>
                              <th className="py-1.5 px-2">শীর্ষ উৎস</th>
                              <th className="py-1.5 px-2 text-right">কাজ</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                            {visibleRows.map((item, idx) => {
                              const pct = Math.min(
                                100,
                                Math.max(2, Math.round((item.totalReach / analyticsSummary.maxPostReach) * 100))
                              );
                              const tier =
                                item.totalReach >= 5000
                                  ? { label: 'ভাইরাল রিচ', cls: 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300' }
                                  : item.totalReach >= 1500
                                  ? { label: 'উচ্চ রিচ', cls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' }
                                  : item.totalReach >= 300
                                  ? { label: 'মধ্যম রিচ', cls: 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300' }
                                  : { label: 'সাধারণ', cls: 'bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300' };
                              return (
                                <tr key={item.article.id} className="hover:bg-stone-50 dark:hover:bg-stone-800/40">
                                  <td className="py-1.5 px-2 font-serif font-bold text-stone-400">
                                    {toBn(idx + 1)}
                                  </td>
                                  <td className="py-1.5 px-2 max-w-[300px]">
                                    <p className="font-semibold text-stone-900 dark:text-stone-100 truncate">
                                      {item.article.title}
                                    </p>
                                    <div className="flex items-center gap-2 text-[10px] text-stone-500 mt-0.5">
                                      <span>{item.article.categoryName}</span>
                                      <span>·</span>
                                      <span className="flex items-center gap-0.5">
                                        <Calendar className="w-2.5 h-2.5" />
                                        {formatBnDate(item.article.publishedAt)}
                                      </span>
                                    </div>
                                    <div className="w-full h-1 bg-stone-100 dark:bg-stone-800 rounded-full overflow-hidden mt-1">
                                      <div className="h-full bg-rose-800" style={{ width: `${pct}%` }} />
                                    </div>
                                  </td>
                                  <td className="py-1.5 px-2 whitespace-nowrap">
                                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${tier.cls}`}>
                                      {tier.label}
                                    </span>
                                  </td>
                                  <td className="py-1.5 px-2 font-semibold tabular-nums">{toBn(item.liveToday)}</td>
                                  <td className="py-1.5 px-2 font-semibold tabular-nums">{toBn(item.liveWeek)}</td>
                                  <td className="py-1.5 px-2 font-semibold tabular-nums">{toBn(item.liveMonth)}</td>
                                  <td className="py-1.5 px-2 font-bold text-stone-900 dark:text-stone-100 tabular-nums whitespace-nowrap">
                                    {toBn(item.totalReach)}
                                  </td>
                                  <td className="py-1.5 px-2 text-[11px] text-stone-600 dark:text-stone-400 whitespace-nowrap">
                                    {item.topSource}
                                  </td>
                                  <td className="py-1.5 px-2 text-right whitespace-nowrap">
                                    <button
                                      type="button"
                                      onClick={() => loadArticleIntoForm(item.article)}
                                      className="text-[11px] text-rose-800 dark:text-rose-400 hover:underline font-semibold cursor-pointer"
                                    >
                                      সম্পাদনা
                                    </button>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                      {filtered.length > 15 && (
                        <div className="flex justify-center pt-2">
                          <button
                            type="button"
                            onClick={() => setShowAllPostsReach((v) => !v)}
                            className="px-3.5 py-1.5 bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 rounded text-xs font-semibold cursor-pointer"
                          >
                            {showAllPostsReach
                              ? 'সংক্ষিপ্ত তালিকা দেখুন (১৫টি)'
                              : `সবগুলো পোস্ট দেখুন (${toBn(filtered.length)}টি)`}
                          </button>
                        </div>
                      )}
                    </>
                  );
                })()}
              </div>
            </div>
          )}

          {/* 2. News List Table */}
          {activeTab === 'news-list' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-stone-200 dark:border-stone-800 pb-4">
                <div>
                  <h1 className="text-2xl font-bold font-serif text-stone-900 dark:text-stone-100">
                    সংবাদ ব্যবস্থাপনা
                  </h1>
                  <p className="text-xs text-stone-500 mt-0.5">
                    মোট সংবাদ: {toBn(filteredNews.length)}টি
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    resetArticleForm();
                    setActiveTab('news-add');
                  }}
                  className="px-4 py-2 bg-rose-900 hover:bg-rose-800 text-white text-xs font-semibold rounded flex items-center gap-1.5 shadow-xs cursor-pointer"
                >
                  <FilePlus2 className="w-4 h-4" />
                  <span>নতুন সংবাদ যুক্ত করুন</span>
                </button>
              </div>

              <div className="bg-white dark:bg-stone-900 p-4 border border-stone-200 dark:border-stone-800 rounded-xs flex flex-wrap items-center gap-3">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="absolute left-3 top-2.5 w-4 h-4 text-stone-400" />
                  <input
                    type="text"
                    value={newsSearch}
                    onChange={(e) => {
                      setNewsSearch(e.target.value);
                      setNewsPage(1);
                    }}
                    placeholder="শিরোনাম বা প্রতিবেদক দিয়ে খুঁজুন..."
                    className="w-full pl-9 pr-3 py-1.5 text-xs bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded focus:outline-none focus:ring-1 focus:ring-rose-800"
                  />
                </div>
                <select
                  value={newsStatusFilter}
                  onChange={(e) => {
                    setNewsStatusFilter(e.target.value);
                    setNewsPage(1);
                  }}
                  className="text-xs px-3 py-1.5 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
                >
                  <option value="all">সব স্ট্যাটাস</option>
                  <option value="published">প্রকাশিত</option>
                  <option value="draft">খসড়া</option>
                </select>
                <select
                  value={newsCatFilter}
                  onChange={(e) => {
                    setNewsCatFilter(e.target.value);
                    setNewsPage(1);
                  }}
                  className="text-xs px-3 py-1.5 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
                >
                  <option value="all">সব বিভাগ</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xs overflow-x-auto shadow-xs">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-stone-50 dark:bg-stone-950/60 border-b border-stone-200 dark:border-stone-800 text-stone-600 dark:text-stone-400">
                      <th className="py-3 px-4 font-semibold">শিরোনাম ও বিভাগ</th>
                      <th className="py-3 px-4 font-semibold">প্রতিবেদক</th>
                      <th className="py-3 px-4 font-semibold">পাঠ সংখ্যা</th>
                      <th className="py-3 px-4 font-semibold">স্ট্যাটাস</th>
                      <th className="py-3 px-4 font-semibold text-center">হাইলাইটস</th>
                      <th className="py-3 px-4 font-semibold text-right">কার্যক্রম</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                    {paginatedNews.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="text-center py-10 text-stone-500">
                          কোনো সংবাদ খুঁজে পাওয়া যায়নি।
                        </td>
                      </tr>
                    ) : (
                      paginatedNews.map((art) => (
                        <tr key={art.id} className="hover:bg-stone-50 dark:hover:bg-stone-800/40">
                          <td className="py-3 px-4 max-w-xs sm:max-w-md">
                            <div className="flex items-center gap-2 mb-1">
                              <span className="text-[10px] font-bold text-rose-800 dark:text-rose-400">
                                {art.categoryName}
                              </span>
                              <span className="text-stone-400">·</span>
                              <span className="text-[10px] text-stone-500">
                                {formatBnDate(art.publishedAt)}
                              </span>
                            </div>
                            <span className="font-bold text-stone-900 dark:text-stone-100 line-clamp-1">
                              {art.title}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-stone-600 dark:text-stone-300 whitespace-nowrap">
                            {art.authorName}
                          </td>
                          <td className="py-3 px-4 font-medium text-stone-700 dark:text-stone-300 whitespace-nowrap tabular-nums">
                            {toBn(art.viewCount || 0)} বার
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <span
                              className={`text-[10px] font-semibold px-2 py-0.5 rounded ${
                                art.status === 'published'
                                  ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300'
                                  : 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300'
                              }`}
                            >
                              {art.status === 'published' ? 'প্রকাশিত' : 'খসড়া'}
                            </span>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleQuickToggleFlag(art, 'isBreaking')}
                                className={`p-1 rounded cursor-pointer ${
                                  art.isBreaking ? 'text-rose-700 bg-rose-50' : 'text-stone-400 hover:text-stone-600'
                                }`}
                                title="ব্রেকিং নিউজ"
                              >
                                <Zap className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleQuickToggleFlag(art, 'isFeatured')}
                                className={`p-1 rounded cursor-pointer ${
                                  art.isFeatured ? 'text-amber-600 bg-amber-50' : 'text-stone-400 hover:text-stone-600'
                                }`}
                                title="ফিচার্ড"
                              >
                                <Sparkles className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              {onOpenNewsCardGenerator && (
                                <button
                                  type="button"
                                  onClick={() => onOpenNewsCardGenerator(art)}
                                  className="p-1.5 text-stone-600 hover:text-amber-600 hover:bg-amber-50 rounded cursor-pointer"
                                  title="নিউজ কার্ড তৈরি করুন"
                                >
                                  <ImageIcon className="w-3.5 h-3.5" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => loadArticleIntoForm(art)}
                                className="p-1.5 text-rose-800 hover:bg-rose-50 rounded cursor-pointer"
                                title="সম্পাদনা করুন"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleDeleteArticle(art.id, art.title)}
                                className="p-1.5 text-stone-400 hover:text-rose-700 rounded cursor-pointer"
                                title="মুছে ফেলুন"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {totalNewsPages > 1 && (
                <div className="flex items-center justify-center gap-1.5 pt-2">
                  {Array.from({ length: totalNewsPages }).map((_, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setNewsPage(idx + 1)}
                      className={`w-7 h-7 text-xs rounded font-medium cursor-pointer ${
                        newsPage === idx + 1
                          ? 'bg-rose-900 text-white'
                          : 'bg-white dark:bg-stone-800 text-stone-700 dark:text-stone-300 hover:bg-stone-100'
                      }`}
                    >
                      {toBn(idx + 1)}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 3. Article Editor (Create / Edit) */}
          {activeTab === 'news-add' && (
            <div className="max-w-4xl space-y-6">
              <div className="flex items-center justify-between border-b border-stone-200 dark:border-stone-800 pb-4">
                <div>
                  <h1 className="text-2xl font-bold font-serif text-stone-900 dark:text-stone-100">
                    {editingId ? 'সংবাদ সম্পাদনা করুন' : 'নতুন সংবাদ তৈরি ও প্রকাশ'}
                  </h1>
                  <p className="text-xs text-stone-500 mt-0.5">
                    সকল প্রকাশিত সংবাদ স্থায়ীভাবে Firebase Firestore-এ সংরক্ষিত থাকবে
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('news-list')}
                  className="px-3 py-1.5 bg-stone-200 dark:bg-stone-800 text-xs font-semibold rounded cursor-pointer"
                >
                  তালিকায় ফিরুন
                </button>
              </div>

              <WebsiteRecentPostsSearch
                existingArticles={articles}
                categories={categories}
                onAutoPublish={async (prepared) => {
                  await saveAdminArticle({
                    title: prepared.title,
                    subTitle: prepared.subTitle || undefined,
                    excerpt: prepared.excerpt,
                    content: prepared.content,
                    categoryId: prepared.categoryId,
                    categoryName: prepared.categoryName,
                    tags: prepared.tags,
                    featuredImage: prepared.featuredImage,
                    imageCaption: prepared.imageCaption,
                    imagePhotographer: prepared.imagePhotographer || 'দেশকথন গ্রাফিক্স ডেস্ক',
                    authorName: 'দেশকথন ডেস্ক',
                    readingTimeMinutes: prepared.readingTimeMinutes,
                    status: 'published',
                  });
                  showNotice(`"${prepared.title}" সফলভাবে রি-রাইট ও ছবিসহ প্রকাশিত হয়েছে।`);
                }}
                onUseAsDraft={(post) => {
                  setArtTitle(post.title);
                  if (post.excerpt) setArtExcerpt(post.excerpt);
                }}
              />

              <form
                onSubmit={handleSaveArticle}
                className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-6 rounded-xs space-y-4 text-xs"
              >
                <div className="space-y-1">
                  <label className="font-bold block">শিরোনাম *</label>
                  <input
                    type="text"
                    required
                    maxLength={300}
                    value={artTitle}
                    onChange={(e) => setArtTitle(e.target.value)}
                    placeholder="সংবাদের মূল শিরোনাম লিখুন..."
                    className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold block">উপ-শিরোনাম (ঐচ্ছিক)</label>
                  <input
                    type="text"
                    maxLength={300}
                    value={artSubTitle}
                    onChange={(e) => setArtSubTitle(e.target.value)}
                    placeholder="বিশেষ ফ্ল্যাশ বা উপ-শিরোনাম..."
                    className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <label className="font-bold block">বিভাগ</label>
                    <select
                      value={artCategory}
                      onChange={(e) => setArtCategory(e.target.value)}
                      className="w-full px-2.5 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
                    >
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold block">প্রতিবেদক</label>
                    <input
                      type="text"
                      maxLength={120}
                      value={artAuthor}
                      onChange={(e) => setArtAuthor(e.target.value)}
                      className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold block">প্রকাশনা স্ট্যাটাস</label>
                    <select
                      value={artStatus}
                      onChange={(e) => setArtStatus(e.target.value as 'published' | 'draft')}
                      className="w-full px-2.5 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
                    >
                      <option value="published">সরাসরি প্রকাশ (Published)</option>
                      <option value="draft">খসড়া (Draft)</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="font-bold block">ফিচার্ড ছবির পাথ / URL</label>
                  <input
                    type="text"
                    maxLength={500}
                    value={artImage}
                    onChange={(e) => setArtImage(e.target.value)}
                    className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold block">সংক্ষিপ্ত সারমর্ম</label>
                  <textarea
                    rows={2}
                    maxLength={1000}
                    value={artExcerpt}
                    onChange={(e) => setArtExcerpt(e.target.value)}
                    className="w-full p-2.5 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold block">বিস্তারিত সংবাদ * (প্রতিটি কলাম/অনুচ্ছেদ নতুন লাইনে লিখুন)</label>
                  <textarea
                    rows={8}
                    required
                    maxLength={30000}
                    value={artContent}
                    onChange={(e) => setArtContent(e.target.value)}
                    placeholder="সংবাদের প্রতিটি অনুচ্ছেদ নতুন লাইনে লিখুন..."
                    className="w-full p-3 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-5 pt-1">
                  <label className="flex items-center gap-2 cursor-pointer font-medium">
                    <input
                      type="checkbox"
                      checked={artIsBreaking}
                      onChange={(e) => setArtIsBreaking(e.target.checked)}
                    />
                    <span>ব্রেকিং নিউজ টিকারে দেখান</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer font-medium">
                    <input
                      type="checkbox"
                      checked={artIsFeatured}
                      onChange={(e) => setArtIsFeatured(e.target.checked)}
                    />
                    <span>লিড / ফিচার্ড সংবাদ</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer font-medium">
                    <input
                      type="checkbox"
                      checked={artIsPinned}
                      onChange={(e) => setArtIsPinned(e.target.checked)}
                    />
                    <span>শীর্ষে পিন করুন</span>
                  </label>
                </div>

                <div className="pt-2 flex items-center gap-3">
                  <button
                    type="submit"
                    disabled={busy}
                    className="px-6 py-2.5 bg-rose-900 hover:bg-rose-800 disabled:opacity-60 text-white font-bold rounded flex items-center gap-1.5 cursor-pointer"
                  >
                    <Save className="w-4 h-4" />
                    <span>{busy ? 'সংরক্ষণ হচ্ছে...' : 'সংবাদ প্রকাশ ও সংরক্ষণ করুন'}</span>
                  </button>
                  {editingId && (
                    <button
                      type="button"
                      onClick={resetArticleForm}
                      className="px-4 py-2.5 bg-stone-200 dark:bg-stone-800 text-stone-700 dark:text-stone-300 font-semibold rounded cursor-pointer"
                    >
                      বাতিল করুন
                    </button>
                  )}
                </div>
              </form>
            </div>
          )}

          {/* 4. Breaking News */}
          {activeTab === 'breaking-news' && (
            <div className="space-y-5">
              <div className="border-b border-stone-200 dark:border-stone-800 pb-4">
                <h1 className="text-2xl font-bold font-serif text-stone-900 dark:text-stone-100">
                  ব্রেকিং নিউজ ব্যবস্থাপনা
                </h1>
                <p className="text-xs text-stone-500 mt-0.5">
                  হোমপেজ ও সকল সংবাদের উপরে চলমান ব্রেকিং টিকারের খবরসমূহ নিয়ন্ত্রণ করুন
                </p>
              </div>
              <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 divide-y divide-stone-100 dark:divide-stone-800 rounded-xs">
                {articles.filter((a) => a.isBreaking).slice(0, 20).map((art) => (
                  <div key={art.id} className="p-4 flex items-center justify-between gap-4 text-xs">
                    <div className="min-w-0">
                      <span className="text-[10px] font-bold text-rose-800 dark:text-rose-400 block">
                        {art.categoryName} · {formatBnDate(art.publishedAt)}
                      </span>
                      <p className="font-bold text-stone-900 dark:text-stone-100 truncate">{art.title}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => loadArticleIntoForm(art)}
                      className="px-3 py-1.5 bg-stone-100 dark:bg-stone-800 hover:text-rose-800 rounded font-semibold shrink-0 cursor-pointer"
                    >
                      সম্পাদনা
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 5. Categories */}
          {activeTab === 'categories' && (
            <div className="space-y-5">
              <div className="border-b border-stone-200 dark:border-stone-800 pb-4">
                <h1 className="text-2xl font-bold font-serif text-stone-900 dark:text-stone-100">
                  সংবাদ বিভাগ ও উপ-বিভাগ ({toBn(categories.length)}টি)
                </h1>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {categories.map((cat) => (
                  <div
                    key={cat.id}
                    className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-4 rounded-xs space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="font-bold font-serif text-base text-stone-900 dark:text-stone-100">
                        {cat.name}
                      </h3>
                      <span className="text-[10px] font-mono bg-stone-100 dark:bg-stone-800 px-2 py-0.5 rounded">
                        /{cat.slug}
                      </span>
                    </div>
                    <p className="text-stone-500 text-[11px]">{cat.description}</p>
                    {cat.subCategories && cat.subCategories.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-1">
                        {cat.subCategories.map((sub) => (
                          <span
                            key={sub.id}
                            className="px-2 py-0.5 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 rounded text-[10px] font-medium"
                          >
                            {sub.name}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 6. News Card Generator Launcher */}
          {activeTab === 'news-cards' && (
            <div className="space-y-5">
              <div className="border-b border-stone-200 dark:border-stone-800 pb-4">
                <h1 className="text-2xl font-bold font-serif text-stone-900 dark:text-stone-100">
                  নিউজ কার্ড জেনারেটর
                </h1>
                <p className="text-xs text-stone-500 mt-0.5">
                  যেকোনো সংবাদ নির্বাচন করে ফেসবুক ও ইনস্টাগ্রাম নিউজ কার্ড ডাউনলোড করুন
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {articles.slice(0, 12).map((art) => (
                  <div
                    key={art.id}
                    className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-4 rounded-xs flex flex-col justify-between gap-3 text-xs"
                  >
                    <div>
                      <span className="text-[10px] font-bold text-rose-800 dark:text-rose-400">
                        {art.categoryName}
                      </span>
                      <h3 className="font-bold font-serif text-sm text-stone-900 dark:text-stone-100 line-clamp-2 mt-1">
                        {art.title}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenNewsCardGenerator?.(art)}
                      className="w-full py-2 bg-gradient-to-r from-rose-800 to-amber-600 text-white font-bold rounded flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <ImageIcon className="w-3.5 h-3.5" />
                      <span>কার্ড তৈরি করুন</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 7. Social Media */}
          {activeTab === 'social-media' && (
            <div className="space-y-5">
              <div className="border-b border-stone-200 dark:border-stone-800 pb-4">
                <h1 className="text-2xl font-bold font-serif text-stone-900 dark:text-stone-100">
                  সোশ্যাল প্রোফাইল লিংক ও পোস্ট শেয়ার
                </h1>
              </div>

              <form
                onSubmit={handleSaveSettings}
                className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-5 rounded-xs space-y-4 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 dark:border-stone-800 pb-2.5">
                  <div>
                    <h2 className="text-base font-bold font-serif text-stone-900 dark:text-stone-100">
                      অফিশিয়াল সোশ্যাল প্রোফাইল লিংকসমূহ
                    </h2>
                    <p className="text-[11px] text-stone-500">
                      এখানে যুক্ত করা লিংকগুলো ওয়েবসাইটের ফুটার ও শেয়ার বার্তায় সরাসরি কাজ করবে।
                    </p>
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="px-4 py-2 bg-rose-900 hover:bg-rose-800 text-white font-bold rounded flex items-center gap-1.5 cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>লিংক সেভ করুন</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {[
                    {
                      label: 'Facebook',
                      val: facebookUrl,
                      set: setFacebookUrl,
                      placeholder: 'https://facebook.com/deshkothon',
                      badge: 'bg-[#1877F2]',
                      icon: <FacebookBrandIcon className="w-3.5 h-3.5" />,
                    },
                    {
                      label: 'YouTube',
                      val: youtubeUrl,
                      set: setYoutubeUrl,
                      placeholder: 'https://youtube.com/@deshkothon',
                      badge: 'bg-[#FF0000]',
                      icon: <YouTubeBrandIcon className="w-3.5 h-3.5" />,
                    },
                    {
                      label: 'Instagram',
                      val: instagramUrl,
                      set: setInstagramUrl,
                      placeholder: 'https://instagram.com/deshkothon',
                      badge: 'bg-gradient-to-tr from-[#f58529] via-[#dd2a7b] to-[#8134af]',
                      icon: <InstagramBrandIcon className="w-3.5 h-3.5" />,
                    },
                    {
                      label: 'Twitter / X',
                      val: xUrl,
                      set: setXUrl,
                      placeholder: 'https://x.com/deshkothon',
                      badge: 'bg-stone-950',
                      icon: <XTwitterBrandIcon className="w-3.5 h-3.5" />,
                    },
                    {
                      label: 'LinkedIn',
                      val: linkedinUrl,
                      set: setLinkedinUrl,
                      placeholder: 'https://linkedin.com/company/deshkothon',
                      badge: 'bg-[#0A66C2]',
                      icon: <LinkedInBrandIcon className="w-3.5 h-3.5" />,
                    },
                    {
                      label: 'Threads',
                      val: threadsUrl,
                      set: setThreadsUrl,
                      placeholder: 'https://threads.net/@deshkothon',
                      badge: 'bg-neutral-900',
                      icon: <ThreadsBrandIcon className="w-3.5 h-3.5" />,
                    },
                    {
                      label: 'WhatsApp Channel / Group',
                      val: whatsappChannelUrl,
                      set: setWhatsappChannelUrl,
                      placeholder: 'https://whatsapp.com/channel/...',
                      badge: 'bg-[#25D366]',
                      icon: <WhatsAppBrandIcon className="w-3.5 h-3.5" />,
                    },
                    {
                      label: 'Telegram',
                      val: telegramUrl,
                      set: setTelegramUrl,
                      placeholder: 'https://t.me/deshkothon',
                      badge: 'bg-[#229ED9]',
                      icon: <TelegramBrandIcon className="w-3.5 h-3.5" />,
                    },
                  ].map((field) => (
                    <div key={field.label} className="space-y-1">
                      <label className="font-bold flex items-center gap-1.5 text-stone-800 dark:text-stone-200">
                        <span
                          className={`w-5 h-5 rounded flex items-center justify-center text-white ${field.badge}`}
                        >
                          {field.icon}
                        </span>
                        <span>{field.label} লিংক</span>
                      </label>
                      <input
                        type="url"
                        maxLength={500}
                        value={field.val}
                        onChange={(e) => field.set(e.target.value)}
                        placeholder={field.placeholder}
                        className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
                      />
                    </div>
                  ))}
                </div>
              </form>

              <div className="space-y-3">
                <h2 className="text-base font-bold font-serif text-stone-900 dark:text-stone-100">
                  সংবাদ শেয়ার ক্যাপশন কপি
                </h2>
                {articles.slice(0, 10).map((art) => {
                  const shareCaption = `${art.title}\n\nবিস্তারিত পড়ুন দেশকথন-এ: ${window.location.origin}/article/${art.slug}\n#দেশকথন #${art.categoryName}`;
                  return (
                    <div
                      key={art.id}
                      className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-4 rounded-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="text-[10px] font-bold text-rose-800 dark:text-rose-400">
                          {art.categoryName}
                        </span>
                        <p className="font-bold text-stone-900 dark:text-stone-100 truncate">
                          {art.title}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => copyText(art.id, shareCaption)}
                        className="px-3 py-1.5 bg-stone-900 text-white rounded font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer"
                      >
                        {copiedId === art.id ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                            <span>কপি হয়েছে</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>পোস্ট ক্যাপশন কপি</span>
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 8. Advertisements Manager */}
          {activeTab === 'advertisements' && (() => {
            const filteredSlots = mergedAds.filter((slot) => {
              const slotNetwork: AdNetworkId = slot.adNetwork || 'custom';
              const matchNet = adNetworkFilter === 'all' || slotNetwork === adNetworkFilter;
              const q = adSearch.trim().toLowerCase();
              const matchQuery =
                !q ||
                slot.id.toLowerCase().includes(q) ||
                slot.name.toLowerCase().includes(q) ||
                slot.position.toLowerCase().includes(q);
              return matchNet && matchQuery;
            });

            return (
              <div className="space-y-5">
                <div className="border-b border-stone-200 dark:border-stone-800 pb-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div>
                    <h1 className="text-2xl font-bold font-serif text-stone-900 dark:text-stone-100">
                      বিজ্ঞাপন ব্যবস্থাপনা (মাল্টি-নেটওয়ার্ক ও কাস্টম লোকাল অ্যাড)
                    </h1>
                    <p className="text-xs text-stone-500 mt-0.5">
                      প্রতিটি বিজ্ঞাপন স্লটে Google AdSense, Mediavine, Raptive, Adsterra, Monetag, Media.net, Ezoic, PropellerAds, HilltopAds, Infolinks অথবা নিজস্ব কাস্টম লোকাল বিজ্ঞাপন সেট করুন।
                    </p>
                  </div>
                  <span className="px-3 py-1 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-300 rounded text-xs font-bold shrink-0">
                    মোট স্লট: {toBn(mergedAds.length)}টি · সক্রিয়: {toBn(mergedAds.filter((s) => s.isEnabled !== false).length)}টি
                  </span>
                </div>

                {/* Supported Networks Overview */}
                <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-3.5 rounded-xs space-y-2.5 text-xs">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {AD_NETWORKS.map((net) => (
                      <button
                        key={net.id}
                        type="button"
                        onClick={() =>
                          setAdNetworkFilter((prev) => (prev === net.id ? 'all' : net.id))
                        }
                        className={`px-2 py-1 rounded text-[11px] font-semibold border transition-colors cursor-pointer ${
                          adNetworkFilter === net.id
                            ? 'bg-rose-900 text-white border-rose-900'
                            : 'bg-stone-50 dark:bg-stone-800 text-stone-700 dark:text-stone-300 border-stone-200 dark:border-stone-700 hover:border-rose-700'
                        }`}
                      >
                        {net.label}
                      </button>
                    ))}
                    {adNetworkFilter !== 'all' && (
                      <button
                        type="button"
                        onClick={() => setAdNetworkFilter('all')}
                        className="px-2 py-1 rounded text-[11px] font-bold text-rose-800 dark:text-rose-400 underline cursor-pointer"
                      >
                        সব নেটওয়ার্ক দেখুন
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 pt-2 border-t border-stone-100 dark:border-stone-800">
                    <div className="lg:col-span-4 relative">
                      <Search className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-2.5" />
                      <input
                        type="text"
                        value={adSearch}
                        onChange={(e) => setAdSearch(e.target.value)}
                        placeholder="স্লট আইডি বা নাম দিয়ে খুঁজুন (যেমন AD-01, sidebar)..."
                        className="w-full pl-8 pr-3 py-1.5 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded text-xs"
                      />
                    </div>
                    <form
                      onSubmit={(e) => void handleCreateNewAdSlot(e)}
                      className="lg:col-span-8 flex flex-wrap items-center gap-2"
                    >
                      <input
                        type="text"
                        maxLength={40}
                        value={newAdId}
                        onChange={(e) => setNewAdId(e.target.value)}
                        placeholder="নতুন স্লট ID (যেমন AD-26)"
                        className="w-36 px-2.5 py-1.5 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded text-xs font-mono"
                      />
                      <input
                        type="text"
                        maxLength={120}
                        value={newAdName}
                        onChange={(e) => setNewAdName(e.target.value)}
                        placeholder="নতুন স্লটের নাম..."
                        className="flex-1 min-w-[150px] px-2.5 py-1.5 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded text-xs"
                      />
                      <input
                        type="text"
                        maxLength={60}
                        value={newAdPosition}
                        onChange={(e) => setNewAdPosition(e.target.value)}
                        placeholder="পজিশন (custom_slot)"
                        className="w-32 px-2.5 py-1.5 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded text-xs font-mono"
                      />
                      <select
                        value={newAdNetwork}
                        onChange={(e) => setNewAdNetwork(e.target.value as AdNetworkId)}
                        className="px-2.5 py-1.5 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded text-xs"
                      >
                        {AD_NETWORKS.map((n) => (
                          <option key={n.id} value={n.id}>
                            {n.label}
                          </option>
                        ))}
                      </select>
                      <button
                        type="submit"
                        disabled={busy || !newAdId.trim() || !newAdName.trim()}
                        className="px-3 py-1.5 bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 font-bold rounded text-xs disabled:opacity-50 cursor-pointer"
                      >
                        + নতুন স্লট যোগ
                      </button>
                    </form>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {filteredSlots.map((slot) => (
                    <AdSlotEditorCard
                      key={slot.id}
                      slot={slot}
                      busy={busy}
                      onToggle={() => void handleToggleAd(slot)}
                      onSave={(patch) => void handleSaveAdSlot(slot, patch)}
                    />
                  ))}
                </div>
              </div>
            );
          })()}

          {/* 9. Media Library */}
          {activeTab === 'media' && (
            <div className="space-y-5">
              <div className="border-b border-stone-200 dark:border-stone-800 pb-4">
                <h1 className="text-2xl font-bold font-serif text-stone-900 dark:text-stone-100">
                  মিডিয়া লাইব্রেরি ({toBn(uniqueMedia.length)}টি ছবি)
                </h1>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                {uniqueMedia.slice(0, 24).map((url, idx) => (
                  <div
                    key={url + idx}
                    className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xs overflow-hidden text-xs"
                  >
                    <div className="aspect-16/10 bg-stone-100 dark:bg-stone-800 overflow-hidden">
                      <img src={url} alt="মিডিয়া" className="w-full h-full object-cover" />
                    </div>
                    <div className="p-2 flex items-center justify-between gap-2">
                      <span className="truncate text-[10px] text-stone-500 font-mono">{url}</span>
                      <button
                        type="button"
                        onClick={() => copyText(url, url)}
                        className="p-1 rounded bg-stone-100 dark:bg-stone-800 hover:text-rose-800 shrink-0 cursor-pointer"
                        title="পাথ কপি করুন"
                      >
                        {copiedId === url ? (
                          <Check className="w-3 h-3 text-emerald-600" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 10. Homepage Layout */}
          {activeTab === 'homepage-builder' && (
            <div className="space-y-4">
              <div className="border-b border-stone-200 dark:border-stone-800 pb-3">
                <h1 className="text-2xl font-bold font-serif text-stone-900 dark:text-stone-100">
                  হোমপেজ লেআউট ও ডেভেলপার সেকশন ম্যাপ
                </h1>
                <p className="text-xs text-stone-500 mt-0.5">
                  প্রতিটি সেকশন আলাদা মডিউলার ফাইলে (<code className="font-mono">src/components/sections/</code>) সাজানো আছে যাতে যেকোনো ডেভেলপার সহজেই এডিট ও আপডেট করতে পারেন।
                </p>
              </div>
              <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 divide-y divide-stone-100 dark:divide-stone-800 rounded-xs">
                {INITIAL_HOMEPAGE_SECTIONS.map((sec, idx) => {
                  const meta = SECTION_TYPE_REGISTRY[sec.type];
                  const filePath = meta?.componentFile || 'src/components/sections/CategorySplitSection.tsx';
                  return (
                    <div key={sec.id} className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                      <div className="flex items-start gap-3">
                        <span className="w-6 h-6 rounded-full bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300 font-bold flex items-center justify-center shrink-0 mt-0.5">
                          {toBn(idx + 1)}
                        </span>
                        <div className="space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-bold text-stone-900 dark:text-stone-100">{sec.title}</p>
                            <span className="px-1.5 py-0.5 rounded bg-stone-100 dark:bg-stone-800 text-[10px] font-mono text-stone-600 dark:text-stone-300">
                              {sec.id}
                            </span>
                            {sec.adSlotId && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-[10px] font-mono text-amber-800 dark:text-amber-300">
                                {sec.adSlotId}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-stone-500">
                            ধরন: <strong className="text-stone-700 dark:text-stone-300">{meta?.label || sec.type}</strong> · পোস্ট সংখ্যা: {toBn(sec.postCount)}টি
                          </p>
                          <p className="text-[11px] font-mono text-rose-800 dark:text-rose-400">
                            ফাইল: {filePath}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => copyText(sec.id, filePath)}
                          className="px-2 py-1 rounded bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          {copiedId === sec.id ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-600" />
                              <span>কপি হয়েছে</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              <span>ফাইল পাথ কপি</span>
                            </>
                          )}
                        </button>
                        <span className="px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 font-bold text-[10px]">
                          সক্রিয়
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 11. Comments Moderation */}
          {activeTab === 'comments' && (
            <div className="space-y-5">
              <div className="border-b border-stone-200 dark:border-stone-800 pb-4">
                <h1 className="text-2xl font-bold font-serif text-stone-900 dark:text-stone-100">
                  পাঠকের মন্তব্য মডারেশন ({toBn(commentsList.length)})
                </h1>
              </div>
              <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-5 rounded-xs">
                {commentsList.length === 0 ? (
                  <p className="text-xs text-stone-500 py-6 text-center">কোনো মন্তব্য পাওয়া যায়নি।</p>
                ) : (
                  <div className="divide-y divide-stone-200 dark:divide-stone-800">
                    {commentsList.map((c) => (
                      <div key={c.id} className="py-3 flex items-start justify-between gap-3 text-xs">
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-stone-900 dark:text-stone-100">{c.name}</span>
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-stone-100 dark:bg-stone-800">
                              {c.status}
                            </span>
                          </div>
                          <p className="text-stone-700 dark:text-stone-300">{c.content}</p>
                          {c.articleTitle && (
                            <p className="text-[11px] text-stone-400 truncate">সংবাদ: {c.articleTitle}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              void moderateComment(
                                c.id,
                                c.status === 'approved' ? 'rejected' : 'approved'
                              ).then(() => fetchAllComments().then(setCommentsList))
                            }
                            className="px-2 py-1 rounded bg-stone-100 dark:bg-stone-800 hover:bg-rose-50 hover:text-rose-800 cursor-pointer"
                          >
                            {c.status === 'approved' ? 'বাতিল' : 'অনুমোদন'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void deleteAdminComment(c.id).then(() =>
                                fetchAllComments().then(setCommentsList)
                              )
                            }
                            className="p-1.5 rounded bg-stone-100 dark:bg-stone-800 hover:text-rose-700 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 12. Reporters & Users */}
          {activeTab === 'reporters' && (
            <div className="space-y-5">
              <div className="border-b border-stone-200 dark:border-stone-800 pb-4">
                <h1 className="text-2xl font-bold font-serif text-stone-900 dark:text-stone-100">
                  প্রতিবেদক ও Firebase ব্যবহারকারী ({toBn(usersList.length)})
                </h1>
              </div>
              <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-5 rounded-xs">
                {usersList.length === 0 ? (
                  <p className="text-xs text-stone-500 py-6 text-center">
                    এখনো কোনো নিবন্ধিত অ্যাকাউন্ট পাওয়া যায়নি।
                  </p>
                ) : (
                  <div className="divide-y divide-stone-200 dark:divide-stone-800">
                    {usersList.map((u) => (
                      <div key={u.uid} className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                        <div className="flex items-center gap-3 min-w-0">
                          {u.photoURL ? (
                            <img
                              src={u.photoURL}
                              alt={u.displayName}
                              referrerPolicy="no-referrer"
                              className="w-9 h-9 rounded-full object-cover shrink-0"
                            />
                          ) : (
                            <div className="w-9 h-9 rounded-full bg-rose-900 text-white flex items-center justify-center font-bold shrink-0">
                              {(u.displayName || 'প').slice(0, 1)}
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="font-bold text-stone-900 dark:text-stone-100 truncate">
                              {u.displayName}
                            </p>
                            <p className="text-stone-500 truncate">{u.email}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              u.role === 'admin'
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                                : 'bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300'
                            }`}
                          >
                            {u.role === 'admin' ? 'অ্যাডমিন' : 'পাঠক'}
                          </span>
                          <span className="text-[11px] text-stone-400 tabular-nums">
                            সংরক্ষিত: {toBn((u.bookmarks || []).length)}টি
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 13. Analytics */}
          {activeTab === 'analytics' && (
            <div className="space-y-5">
              <div className="border-b border-stone-200 dark:border-stone-800 pb-4 flex flex-wrap items-center justify-between gap-2">
                <h1 className="text-2xl font-bold font-serif text-stone-900 dark:text-stone-100">
                  পাঠক ও বিজ্ঞাপন অ্যানালিটিক্স
                </h1>
                <button
                  type="button"
                  onClick={() => setActiveTab('dashboard')}
                  className="px-3 py-1.5 bg-rose-900 hover:bg-rose-800 text-white text-xs font-semibold rounded cursor-pointer"
                >
                  ড্যাশবোর্ডে পূর্ণ রিপোর্ট দেখুন
                </button>
              </div>

              <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-5 rounded-xs overflow-x-auto">
                <h3 className="font-bold font-serif text-base mb-3">সময়কাল অনুযায়ী পূর্ণাঙ্গ সারসংক্ষেপ</h3>
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-stone-200 dark:border-stone-800 text-stone-500">
                      <th className="py-2 pr-4">সময়কাল</th>
                      <th className="py-2 pr-4">মোট ভিউ</th>
                      <th className="py-2 pr-4">অ্যাড ইম্প্রেশন</th>
                      <th className="py-2 pr-4">অ্যাড ক্লিক</th>
                      <th className="py-2">আয় (৳)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 dark:divide-stone-800 tabular-nums">
                    {(
                      [
                        ['মোট', analyticsSummary.views.all, analyticsSummary.impressions.all, analyticsSummary.clicks.all, analyticsSummary.income.all],
                        ['আজ', analyticsSummary.views.today, analyticsSummary.impressions.today, analyticsSummary.clicks.today, analyticsSummary.income.today],
                        ['এই সপ্তাহ', analyticsSummary.views.week, analyticsSummary.impressions.week, analyticsSummary.clicks.week, analyticsSummary.income.week],
                        ['এই মাস', analyticsSummary.views.month, analyticsSummary.impressions.month, analyticsSummary.clicks.month, analyticsSummary.income.month],
                        ['এই বছর', analyticsSummary.views.year, analyticsSummary.impressions.year, analyticsSummary.clicks.year, analyticsSummary.income.year],
                        ['গত বছর', analyticsSummary.views.lastYear, analyticsSummary.impressions.lastYear, analyticsSummary.clicks.lastYear, analyticsSummary.income.lastYear],
                      ] as [string, number, number, number, number][]
                    ).map(([lbl, v, imp, clk, inc]) => (
                      <tr key={lbl}>
                        <td className="py-2.5 pr-4 font-semibold">
                          <span className="inline-block px-2.5 py-1 rounded bg-amber-100 dark:bg-amber-900/50 text-amber-950 dark:text-amber-200 font-extrabold text-sm sm:text-base">
                            {lbl}
                          </span>
                        </td>
                        <td className="py-2.5 pr-4">{toBn(v)}</td>
                        <td className="py-2.5 pr-4">{toBn(imp)}</td>
                        <td className="py-2.5 pr-4 text-teal-700 dark:text-teal-400 font-semibold">{toBn(clk)}</td>
                        <td className="py-2.5 font-bold text-emerald-700 dark:text-emerald-400">৳ {toBn(inc)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-5 rounded-xs space-y-3 text-xs">
                  <h3 className="font-bold font-serif text-base">বিভাগভিত্তিক সংবাদ ও রিচ</h3>
                  {categories.slice(0, 8).map((cat) => {
                    const catArts = articles.filter((a) => a.categoryId === cat.id);
                    const catViews = catArts.reduce((s, a) => s + (a.viewCount || 0), 0);
                    const pct = Math.min(100, Math.round((catArts.length / Math.max(1, articles.length)) * 400));
                    return (
                      <div key={cat.id} className="space-y-1">
                        <div className="flex justify-between">
                          <span>{cat.name}</span>
                          <span className="font-bold tabular-nums">
                            {toBn(catArts.length)}টি · {toBn(catViews)} ভিউ
                          </span>
                        </div>
                        <div className="w-full h-2 bg-stone-100 dark:bg-stone-800 rounded-full overflow-hidden">
                          <div className="h-full bg-rose-800" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-5 rounded-xs space-y-3 text-xs">
                  <h3 className="font-bold font-serif text-base">সক্রিয় বিজ্ঞাপন স্লট সারাংশ</h3>
                  <p className="text-stone-500">
                    মোট স্লট: {toBn(mergedAds.length)}টি · সক্রিয়: {toBn(mergedAds.filter((s) => s.isEnabled).length)}টি
                  </p>
                  <div className="space-y-2">
                    {analyticsSummary.slotStats.slice(0, 8).map(({ slot, impressions, clicks, ctr }) => (
                      <div key={slot.id} className="flex items-center justify-between py-1 border-b border-stone-100 dark:border-stone-800">
                        <span className="font-medium truncate pr-2">{slot.name}</span>
                        <span className="text-[11px] font-bold tabular-nums shrink-0">
                          {toBn(impressions)} ইম্প্রেশন · {toBn(clicks)} ক্লিক ({toBn(ctr)}%)
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 14. SEO & Sitemap */}
          {activeTab === 'seo' && (
            <div className="space-y-5 max-w-3xl">
              <div className="border-b border-stone-200 dark:border-stone-800 pb-4">
                <h1 className="text-2xl font-bold font-serif text-stone-900 dark:text-stone-100">
                  গুগল সার্চ কনসোল ও এসইও কনফিগারেশন
                </h1>
              </div>
              <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-5 rounded-xs space-y-3 text-xs">
                <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400 font-bold">
                  <ShieldCheck className="w-4 h-4" />
                  <span>OpenGraph, Meta Description ও News Article SEO সক্রিয় রয়েছে</span>
                </div>
                <p className="text-stone-600 dark:text-stone-400">
                  পোর্টাল টাইটেল: <strong>{settings.siteName}</strong> — {settings.tagline}
                </p>
                <p className="text-stone-600 dark:text-stone-400">
                  ইনডেক্সযোগ্য প্রকাশিত সংবাদ: <strong>{toBn(publishedCount)}টি</strong>
                </p>
              </div>
            </div>
          )}

          {/* 15. E-Paper Management */}
          {activeTab === 'epaper-mgmt' && (
            <div className="space-y-5 max-w-2xl">
              <div className="border-b border-stone-200 dark:border-stone-800 pb-4">
                <h1 className="text-2xl font-bold font-serif text-stone-900 dark:text-stone-100">
                  ই-পেপার ব্যবস্থাপনা
                </h1>
              </div>
              <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-6 rounded-xs space-y-4 text-xs">
                <p className="text-stone-600 dark:text-stone-300 leading-relaxed">
                  আজকের মুদ্রিত ই-পেপার সংস্করণ স্বয়ংক্রিয়ভাবে প্রকাশিত সর্বশেষ সংবাদ ও ফিচার্ড কলাম থেকে তৈরি হয়।
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('epaper')}
                  className="px-4 py-2 bg-rose-900 hover:bg-rose-800 text-white font-bold rounded inline-flex items-center gap-2 cursor-pointer"
                >
                  <Newspaper className="w-4 h-4" />
                  <span>আজকের ই-পেপার দেখুন</span>
                </button>
              </div>
            </div>
          )}

          {/* 16. Settings */}
          {activeTab === 'settings' && (
            <form
              onSubmit={handleSaveSettings}
              className="max-w-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-6 rounded-xs space-y-4 text-xs"
            >
              <h2 className="text-lg font-bold font-serif border-b border-stone-200 dark:border-stone-800 pb-2">
                পোর্টাল সেটিংস (Firebase-এ স্থায়ীভাবে সংরক্ষিত)
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-bold block">পোর্টালের নাম</label>
                  <input
                    type="text"
                    maxLength={120}
                    value={siteName}
                    onChange={(e) => setSiteName(e.target.value)}
                    className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold block">স্লোগান</label>
                  <input
                    type="text"
                    maxLength={200}
                    value={tagline}
                    onChange={(e) => setTagline(e.target.value)}
                    className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold block">ভারপ্রাপ্ত সম্পাদক</label>
                  <input
                    type="text"
                    maxLength={120}
                    value={editorName}
                    onChange={(e) => setEditorName(e.target.value)}
                    className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold block">প্রকাশক</label>
                  <input
                    type="text"
                    maxLength={200}
                    value={publisherName}
                    onChange={(e) => setPublisherName(e.target.value)}
                    className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold block">যোগাযোগ ইমেইল</label>
                  <input
                    type="text"
                    maxLength={200}
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold block">যোগাযোগ ফোন</label>
                  <input
                    type="text"
                    maxLength={60}
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
                  />
                </div>
              </div>
              <div className="space-y-1">
                <label className="font-bold block">লোগো পাথ / URL</label>
                <input
                  type="text"
                  maxLength={500}
                  value={logoUrl}
                  onChange={(e) => setLogoUrl(e.target.value)}
                  className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
                />
              </div>
              <div className="space-y-1">
                <label className="font-bold block">পোর্টাল বিবরণ</label>
                <textarea
                  rows={3}
                  maxLength={600}
                  value={siteDesc}
                  onChange={(e) => setSiteDesc(e.target.value)}
                  className="w-full p-2.5 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
                />
              </div>
              <div className="pt-2 border-t border-stone-200 dark:border-stone-800 space-y-3">
                <h3 className="font-bold text-sm text-stone-900 dark:text-stone-100">
                  সোশ্যাল প্রোফাইল লিংকসমূহ
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="url"
                    maxLength={500}
                    value={facebookUrl}
                    onChange={(e) => setFacebookUrl(e.target.value)}
                    placeholder="Facebook URL"
                    className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
                  />
                  <input
                    type="url"
                    maxLength={500}
                    value={youtubeUrl}
                    onChange={(e) => setYoutubeUrl(e.target.value)}
                    placeholder="YouTube URL"
                    className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
                  />
                  <input
                    type="url"
                    maxLength={500}
                    value={instagramUrl}
                    onChange={(e) => setInstagramUrl(e.target.value)}
                    placeholder="Instagram URL"
                    className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
                  />
                  <input
                    type="url"
                    maxLength={500}
                    value={xUrl}
                    onChange={(e) => setXUrl(e.target.value)}
                    placeholder="Twitter / X URL"
                    className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
                  />
                  <input
                    type="url"
                    maxLength={500}
                    value={linkedinUrl}
                    onChange={(e) => setLinkedinUrl(e.target.value)}
                    placeholder="LinkedIn URL"
                    className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
                  />
                  <input
                    type="url"
                    maxLength={500}
                    value={threadsUrl}
                    onChange={(e) => setThreadsUrl(e.target.value)}
                    placeholder="Threads URL"
                    className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
                  />
                  <input
                    type="url"
                    maxLength={500}
                    value={whatsappChannelUrl}
                    onChange={(e) => setWhatsappChannelUrl(e.target.value)}
                    placeholder="WhatsApp URL"
                    className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
                  />
                  <input
                    type="url"
                    maxLength={500}
                    value={telegramUrl}
                    onChange={(e) => setTelegramUrl(e.target.value)}
                    placeholder="Telegram URL"
                    className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={busy}
                className="px-5 py-2.5 bg-rose-900 hover:bg-rose-800 text-white font-bold rounded flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>সেটিংস সংরক্ষণ করুন</span>
              </button>
            </form>
          )}

          {/* 16b. Super Admin Only: Contributor Revenue Share (70/30) & Withdrawals */}
          {activeTab === 'contributor-payouts' && (() => {
            const userMap = new Map<string, UserAccount>();
            usersList.forEach((u) => {
              if (u.uid) userMap.set(u.uid, u);
            });

            const contribMap = new Map<
              string,
              {
                uid: string;
                name: string;
                email: string;
                payoutMethod?: string;
                payoutAccount?: string;
                articleCount: number;
                totalViews: number;
                approvedPaid: number;
                pendingAmt: number;
              }
            >();

            const ensureContrib = (uid: string, fallbackName?: string, fallbackEmail?: string) => {
              const existing = contribMap.get(uid);
              if (existing) return existing;
              const u = userMap.get(uid);
              const entry = {
                uid,
                name: u?.displayName || fallbackName || 'ব্যবহারকারী',
                email: u?.email || fallbackEmail || '—',
                payoutMethod: u?.payoutMethod,
                payoutAccount: u?.payoutAccount,
                articleCount: 0,
                totalViews: 0,
                approvedPaid: 0,
                pendingAmt: 0,
              };
              contribMap.set(uid, entry);
              return entry;
            };

            articles.forEach((art) => {
              if (!art.createdByUid) return;
              const entry = ensureContrib(art.createdByUid, art.authorName);
              entry.articleCount += 1;
              entry.totalViews += (art.viewCount || 0) + getArticleViewBonus(art.id);
            });

            withdrawals.forEach((w) => {
              const entry = ensureContrib(w.userUid, w.userName, w.userEmail);
              if (w.status === 'approved') entry.approvedPaid += Number(w.amount || 0);
              else if (w.status === 'pending') entry.pendingAmt += Number(w.amount || 0);
            });

            const contributors = Array.from(contribMap.values())
              .map((c) => {
                const gross = calculateArticleGrossRevenue(c.totalViews);
                const userShare = calculateContributorEarnings(c.totalViews);
                const websiteShare = Math.round(gross * WEBSITE_SHARE_RATIO * 100) / 100;
                const available = Math.max(0, Math.round((userShare - c.approvedPaid - c.pendingAmt) * 100) / 100);
                return { ...c, gross, userShare, websiteShare, available };
              })
              .sort((a, b) => b.gross - a.gross || b.articleCount - a.articleCount);

            const totals = contributors.reduce(
              (acc, c) => ({
                views: acc.views + c.totalViews,
                gross: Math.round((acc.gross + c.gross) * 100) / 100,
                userShare: Math.round((acc.userShare + c.userShare) * 100) / 100,
                websiteShare: Math.round((acc.websiteShare + c.websiteShare) * 100) / 100,
              }),
              { views: 0, gross: 0, userShare: 0, websiteShare: 0 }
            );

            const pendingWithdrawalsCount = withdrawals.filter((w) => w.status === 'pending').length;

            const handleWithdrawalDecision = async (wdId: string, status: 'approved' | 'rejected') => {
              setWdBusyId(wdId);
              try {
                await updateWithdrawalStatus(wdId, status, wdNoteMap[wdId] || '');
                showNotice(
                  status === 'approved'
                    ? 'উত্তোলনের অনুরোধ অনুমোদিত হয়েছে।'
                    : 'উত্তোলনের অনুরোধ বাতিল করা হয়েছে।'
                );
              } finally {
                setWdBusyId(null);
              }
            };

            return (
              <div className="space-y-5">
                <div className="border-b border-stone-200 dark:border-stone-800 pb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h1 className="text-xl font-bold font-serif text-stone-900 dark:text-stone-100">
                      সুপার অ্যাডমিন রেভিনিউ শেয়ার ({toBn(Math.round(CONTRIBUTOR_SHARE_RATIO * 100))}% / {toBn(Math.round(WEBSITE_SHARE_RATIO * 100))}%) ও উত্তোলন ব্যবস্থাপনা
                    </h1>
                    <p className="text-xs text-stone-500 mt-0.5">
                      শুধুমাত্র সুপার অ্যাডমিনের জন্য দৃশ্যমান — কে কত শতাংশ আয় পাচ্ছেন ও ওয়েবসাইটের ৩০% অংশের পূর্ণ হিসাব
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 text-xs font-bold">
                    অপেক্ষমাণ উত্তোলন: {toBn(pendingWithdrawalsCount)}টি
                  </span>
                </div>

                {/* 4 KPI Summary Cards */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="bg-white dark:bg-stone-900 p-3.5 border border-stone-200 dark:border-stone-800 rounded-xs">
                    <span className="text-[11px] font-semibold text-stone-500 block mb-1">কন্ট্রিবিউটর মোট ভিউ</span>
                    <span className="text-xl font-bold font-serif text-stone-900 dark:text-stone-100 tabular-nums">
                      {toBn(totals.views)}
                    </span>
                  </div>
                  <div className="bg-white dark:bg-stone-900 p-3.5 border border-stone-200 dark:border-stone-800 rounded-xs">
                    <span className="text-[11px] font-semibold text-stone-500 block mb-1">মোট আয় (১০০% গ্রস)</span>
                    <span className="text-xl font-bold font-serif text-stone-900 dark:text-stone-100 tabular-nums">
                      ৳ {toBn(totals.gross)}
                    </span>
                  </div>
                  <div className="bg-emerald-50/70 dark:bg-emerald-950/20 p-3.5 border border-emerald-200 dark:border-emerald-900/60 rounded-xs">
                    <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 block mb-1">
                      কন্ট্রিবিউটরদের অংশ ({toBn(70)}%)
                    </span>
                    <span className="text-xl font-bold font-serif text-emerald-800 dark:text-emerald-300 tabular-nums">
                      ৳ {toBn(totals.userShare)}
                    </span>
                  </div>
                  <div className="bg-amber-50/70 dark:bg-amber-950/20 p-3.5 border border-amber-200 dark:border-amber-900/60 rounded-xs">
                    <span className="text-[11px] font-semibold text-amber-800 dark:text-amber-300 block mb-1">
                      ওয়েবসাইটের অংশ ({toBn(30)}%)
                    </span>
                    <span className="text-xl font-bold font-serif text-amber-900 dark:text-amber-200 tabular-nums">
                      ৳ {toBn(totals.websiteShare)}
                    </span>
                  </div>
                </div>

                {/* Per-Contributor Revenue Split Table */}
                <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xs p-4 space-y-3">
                  <h2 className="text-sm font-bold font-serif text-stone-900 dark:text-stone-100">
                    কার আয় কত পার্সেন্ট ও মোট হিসাব ({toBn(contributors.length)} জন)
                  </h2>
                  {contributors.length === 0 ? (
                    <p className="text-xs text-stone-500">এখনো কোনো ইউজার কন্ট্রিবিউটর পোস্ট পাওয়া যায়নি।</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300">
                          <tr>
                            <th className="py-2 px-2.5">কন্ট্রিবিউটর / লেখক</th>
                            <th className="py-2 px-2.5">পোস্ট</th>
                            <th className="py-2 px-2.5">মোট ভিউ</th>
                            <th className="py-2 px-2.5">গ্রস (১০০%)</th>
                            <th className="py-2 px-2.5 text-emerald-700 dark:text-emerald-400">ইউজার অংশ (৭০%)</th>
                            <th className="py-2 px-2.5 text-amber-700 dark:text-amber-400">ওয়েবসাইট অংশ (৩০%)</th>
                            <th className="py-2 px-2.5">পরিশোধিত</th>
                            <th className="py-2 px-2.5">বকেয়া (উত্তোলনযোগ্য)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                          {contributors.map((c) => (
                            <tr key={c.uid} className="hover:bg-stone-50 dark:hover:bg-stone-800/40">
                              <td className="py-2 px-2.5">
                                <p className="font-bold text-stone-900 dark:text-stone-100">{c.name}</p>
                                <p className="text-[10px] text-stone-500">{c.email}</p>
                                {c.payoutAccount && (
                                  <p className="text-[10px] text-rose-700 dark:text-rose-400 font-mono">
                                    {c.payoutMethod || 'bkash'}: {c.payoutAccount}
                                  </p>
                                )}
                              </td>
                              <td className="py-2 px-2.5 tabular-nums font-semibold">{toBn(c.articleCount)}টি</td>
                              <td className="py-2 px-2.5 tabular-nums font-semibold">{toBn(c.totalViews)}</td>
                              <td className="py-2 px-2.5 tabular-nums">৳ {toBn(c.gross)}</td>
                              <td className="py-2 px-2.5 tabular-nums font-bold text-emerald-700 dark:text-emerald-400">
                                ৳ {toBn(c.userShare)} (৭০%)
                              </td>
                              <td className="py-2 px-2.5 tabular-nums font-bold text-amber-700 dark:text-amber-400">
                                ৳ {toBn(c.websiteShare)} (৩০%)
                              </td>
                              <td className="py-2 px-2.5 tabular-nums">৳ {toBn(c.approvedPaid)}</td>
                              <td className="py-2 px-2.5 tabular-nums font-bold">৳ {toBn(c.available)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* Withdrawal Requests Queue */}
                <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xs p-4 space-y-3">
                  <h2 className="text-sm font-bold font-serif text-stone-900 dark:text-stone-100">
                    টাকা উত্তোলনের অনুরোধসমূহ ({toBn(withdrawals.length)}টি)
                  </h2>
                  {withdrawals.length === 0 ? (
                    <p className="text-xs text-stone-500">কোনো উত্তোলনের অনুরোধ এখনো জমা পড়েনি।</p>
                  ) : (
                    <div className="divide-y divide-stone-100 dark:divide-stone-800 text-xs">
                      {withdrawals.map((w) => (
                        <div
                          key={w.id}
                          className="py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                        >
                          <div className="space-y-0.5 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-bold text-stone-900 dark:text-stone-100">
                                {w.userName}
                              </span>
                              <span className="text-[11px] text-stone-500">({w.userEmail})</span>
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                  w.status === 'approved'
                                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                                    : w.status === 'rejected'
                                    ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                                    : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                                }`}
                              >
                                {w.status === 'approved'
                                  ? 'অনুমোদিত'
                                  : w.status === 'rejected'
                                  ? 'বাতিল'
                                  : 'অপেক্ষমাণ'}
                              </span>
                            </div>
                            <p className="text-[11px] text-stone-600 dark:text-stone-300">
                              পরিমাণ: <strong className="text-stone-900 dark:text-white">৳ {toBn(w.amount)}</strong> · মাধ্যম:{' '}
                              <strong className="uppercase">{w.method}</strong> · নম্বর:{' '}
                              <span className="font-mono font-semibold">{w.accountNumber}</span>
                              {w.accountNote ? ` · নোট: ${w.accountNote}` : ''}
                            </p>
                            {w.adminNote && (
                              <p className="text-[11px] text-stone-500">অ্যাডমিন মন্তব্য: {w.adminNote}</p>
                            )}
                          </div>

                          {w.status === 'pending' && (
                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              <input
                                type="text"
                                maxLength={200}
                                value={wdNoteMap[w.id] || ''}
                                onChange={(e) =>
                                  setWdNoteMap((prev) => ({ ...prev, [w.id]: e.target.value }))
                                }
                                placeholder="মন্তব্য / ট্রানজেকশন আইডি (ঐচ্ছিক)"
                                className="px-2.5 py-1.5 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded text-[11px] w-48"
                              />
                              <button
                                type="button"
                                disabled={wdBusyId === w.id}
                                onClick={() => void handleWithdrawalDecision(w.id, 'approved')}
                                className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-600 disabled:opacity-50 text-white font-bold rounded text-[11px] cursor-pointer"
                              >
                                অনুমোদন
                              </button>
                              <button
                                type="button"
                                disabled={wdBusyId === w.id}
                                onClick={() => void handleWithdrawalDecision(w.id, 'rejected')}
                                className="px-3 py-1.5 bg-rose-800 hover:bg-rose-700 disabled:opacity-50 text-white font-bold rounded text-[11px] cursor-pointer"
                              >
                                বাতিল
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })()}

          {/* 17. Audit Logs */}
          {activeTab === 'audit-logs' && (
            <div className="space-y-5">
              <div className="border-b border-stone-200 dark:border-stone-800 pb-4">
                <h1 className="text-2xl font-bold font-serif text-stone-900 dark:text-stone-100">
                  সিস্টেম অডিট লগ
                </h1>
              </div>
              <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 divide-y divide-stone-100 dark:divide-stone-800 rounded-xs text-xs">
                <div className="p-4 flex items-center justify-between">
                  <div>
                    <span className="font-bold text-stone-900 dark:text-stone-100">
                      ADMIN_LOGIN_VERIFIED
                    </span>
                    <p className="text-stone-500">অ্যাডমিন সেশন যাচাইকৃত: {user.email}</p>
                  </div>
                  <span className="text-[11px] text-emerald-600 font-semibold">সক্রিয় সেশন</span>
                </div>
                <div className="p-4 flex items-center justify-between">
                  <div>
                    <span className="font-bold text-stone-900 dark:text-stone-100">
                      FIRESTORE_RULES_ENFORCED
                    </span>
                    <p className="text-stone-500">সকল ডাটা Firebase Firestore Security Rules দ্বারা সুরক্ষিত</p>
                  </div>
                  <span className="text-[11px] text-stone-400">সুরক্ষিত</span>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

function AdSlotEditorCard({
  slot,
  busy,
  onToggle,
  onSave,
}: {
  slot: AdSlot;
  busy: boolean;
  onToggle: () => void;
  onSave: (patch: {
    adNetwork: AdNetworkId;
    desktopCode: string;
    mobileCode: string;
    adText: string;
    imageUrl: string;
    targetUrl: string;
  }) => void;
}) {
  const [adNetwork, setAdNetwork] = useState<AdNetworkId>(slot.adNetwork || 'custom');
  const [desktopCode, setDesktopCode] = useState(slot.desktopCode || '');
  const [mobileCode, setMobileCode] = useState(slot.mobileCode || '');
  const [adText, setAdText] = useState(slot.adText || '');
  const [imageUrl, setImageUrl] = useState(slot.imageUrl || '');
  const [targetUrl, setTargetUrl] = useState(slot.targetUrl || '');

  useEffect(() => {
    setAdNetwork(slot.adNetwork || 'custom');
    setDesktopCode(slot.desktopCode || '');
    setMobileCode(slot.mobileCode || '');
    setAdText(slot.adText || '');
    setImageUrl(slot.imageUrl || '');
    setTargetUrl(slot.targetUrl || '');
  }, [slot.adNetwork, slot.desktopCode, slot.mobileCode, slot.adText, slot.imageUrl, slot.targetUrl]);

  const isVideoSlot = slot.id === 'AD-VIDEO-ENTRY' || slot.adType === 'video';
  const isNotifySlot =
    slot.id === 'AD-NOTIFY' || slot.id === 'AD-NOTIFY-2' || slot.adType === 'notification';
  const networkMeta = getAdNetworkOption(adNetwork);

  const LOCAL_BANNER_PRESETS = [
    { label: 'লোকাল ব্যানার নির্বাচন (দ্রুত প্রিসেট)...', value: '' },
    { label: 'ব্যবসা ও বন্দর ব্যানার', value: '/src/assets/images/business_chattogram_port_1795069583082.jpg' },
    { label: 'ঢাকা মেট্রো ব্যানার', value: '/src/assets/images/hero_dhaka_metro_1795069583224.jpg' },
    { label: 'প্রযুক্তি ল্যাব ব্যানার', value: '/src/assets/images/tech_dhaka_lab_1795069582524.jpg' },
    { label: 'জাতীয় সংসদ ব্যানার', value: '/src/assets/images/politics_parliament_1795069582288.jpg' },
    { label: 'ক্রিকেট স্টেডিয়াম ব্যানার', value: '/src/assets/images/sports_cricket_1795069582822.jpg' },
    { label: 'আন্তর্জাতিক সামিট ব্যানার', value: '/src/assets/images/international_summit_1795069582862.jpg' },
  ];

  return (
    <div
      className={`bg-white dark:bg-stone-900 border p-4 rounded-xs space-y-2.5 text-xs ${
        isVideoSlot || isNotifySlot
          ? 'border-rose-300 dark:border-rose-900/70 ring-1 ring-rose-500/15'
          : 'border-stone-200 dark:border-stone-800'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-mono text-[10px] text-rose-800 dark:text-rose-400 font-bold">
              {slot.id}
            </span>
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 font-semibold">
              {networkMeta.shortLabel}
            </span>
            {isVideoSlot && (
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 font-bold">
                ভিডিও অ্যাড
              </span>
            )}
            {isNotifySlot && (
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 font-bold">
                নোটিফিকেশন অ্যাড
              </span>
            )}
          </div>
          <h4 className="font-bold text-stone-900 dark:text-stone-100 mt-0.5 leading-snug">{slot.name}</h4>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={onToggle}
          className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer shrink-0 ${
            slot.isEnabled
              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
              : 'bg-stone-200 text-stone-700 dark:bg-stone-800 dark:text-stone-400'
          }`}
        >
          {slot.isEnabled ? 'সক্রিয়' : 'নিষ্ক্রিয়'}
        </button>
      </div>

      {/* Ad Network Selector */}
      <div className="space-y-1">
        <label className="text-[11px] font-bold text-stone-600 dark:text-stone-300 block">
          বিজ্ঞাপন নেটওয়ার্ক / উৎস নির্বাচন করুন
        </label>
        <select
          value={adNetwork}
          onChange={(e) => setAdNetwork(e.target.value as AdNetworkId)}
          className="w-full px-2.5 py-1.5 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded font-semibold text-stone-900 dark:text-stone-100"
        >
          {AD_NETWORKS.map((net) => (
            <option key={net.id} value={net.id}>
              {net.label}
            </option>
          ))}
        </select>
      </div>

      {adNetwork !== 'custom' ? (
        <div className="space-y-2 p-2.5 bg-stone-50 dark:bg-stone-950/60 border border-stone-200 dark:border-stone-800 rounded">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] text-stone-600 dark:text-stone-400 leading-snug">
              {networkMeta.placeholderHint}
            </p>
            {networkMeta.exampleCode && !desktopCode.trim() && (
              <button
                type="button"
                onClick={() => setDesktopCode(networkMeta.exampleCode)}
                className="px-2 py-0.5 rounded bg-stone-200 dark:bg-stone-800 hover:bg-rose-900 hover:text-white text-[10px] font-bold shrink-0 cursor-pointer"
              >
                নমুনা কোড বসাও
              </button>
            )}
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-bold text-stone-700 dark:text-stone-300 block">
              ডেস্কটপ ও প্রধান অ্যাড কোড ({networkMeta.shortLabel} HTML/Script/Tag)
            </label>
            <textarea
              rows={4}
              maxLength={8000}
              value={desktopCode}
              onChange={(e) => setDesktopCode(e.target.value)}
              placeholder={networkMeta.exampleCode || `<script>...</script> অথবা <div>...</div> কোড দিন`}
              className="w-full p-2 bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 rounded font-mono text-[11px]"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-stone-600 dark:text-stone-400 block">
              মোবাইল অ্যাড কোড (ঐচ্ছিক — খালি রাখলে সব ডিভাইসে উপরের কোডই চলবে)
            </label>
            <textarea
              rows={2}
              maxLength={8000}
              value={mobileCode}
              onChange={(e) => setMobileCode(e.target.value)}
              placeholder="মোবাইলের জন্য আলাদা সাইজ বা জোন কোড থাকলে দিন..."
              className="w-full p-2 bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 rounded font-mono text-[11px]"
            />
          </div>

          <details className="pt-1 text-[11px] text-stone-500">
            <summary className="cursor-pointer font-semibold hover:text-stone-800 dark:hover:text-stone-200">
              কাস্টম লোকাল ব্যাকআপ তথ্য (ঐচ্ছিক)
            </summary>
            <div className="mt-2 space-y-2">
              <input
                type="text"
                maxLength={300}
                value={adText}
                onChange={(e) => setAdText(e.target.value)}
                placeholder="ব্যাকআপ শিরোনাম..."
                className="w-full px-2.5 py-1.5 bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 rounded"
              />
              <input
                type="text"
                maxLength={500}
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="ব্যাকআপ ইমেজ/ভিডিও লিংক..."
                className="w-full px-2.5 py-1.5 bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 rounded"
              />
              <input
                type="text"
                maxLength={500}
                value={targetUrl}
                onChange={(e) => setTargetUrl(e.target.value)}
                placeholder="ব্যাকআপ টার্গেট লিংক..."
                className="w-full px-2.5 py-1.5 bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 rounded"
              />
            </div>
          </details>
        </div>
      ) : (
        <div className="space-y-2">
          <input
            type="text"
            maxLength={300}
            value={adText}
            onChange={(e) => setAdText(e.target.value)}
            placeholder={
              isVideoSlot
                ? 'ভিডিও বিজ্ঞাপনের শিরোনাম / বার্তা...'
                : isNotifySlot
                ? 'নোটিফিকেশন বিজ্ঞাপনের বার্তা...'
                : 'কাস্টম লোকাল বিজ্ঞাপনের শিরোনাম...'
            }
            className="w-full px-2.5 py-1.5 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
          />
          <div className="space-y-1.5">
            <input
              type="text"
              maxLength={500}
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              placeholder={
                isVideoSlot
                  ? 'ভিডিও URL (MP4 / WebM / YouTube লিংক)...'
                  : isNotifySlot
                  ? 'নোটিফিকেশন থাম্বনেইল ইমেজ লিংক...'
                  : 'লোকাল বা এক্সটার্নাল ইমেজ লিংক...'
              }
              className="w-full px-2.5 py-1.5 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
            />
            {!isVideoSlot && (
              <select
                value=""
                onChange={(e) => {
                  if (e.target.value) setImageUrl(e.target.value);
                }}
                className="w-full px-2.5 py-1 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded text-[11px] text-stone-600 dark:text-stone-300"
              >
                {LOCAL_BANNER_PRESETS.map((preset) => (
                  <option key={preset.label} value={preset.value}>
                    {preset.label}
                  </option>
                ))}
              </select>
            )}
          </div>
          {isVideoSlot && (
            <p className="text-[10px] text-stone-500">
              সরাসরি MP4/WebM অথবা YouTube ভিডিও লিংক দিলে ওয়েবসাইটে ঢোকার সাথে সাথে উপরে ভিডিও প্লে হবে।
            </p>
          )}
          <input
            type="text"
            maxLength={500}
            value={targetUrl}
            onChange={(e) => setTargetUrl(e.target.value)}
            placeholder="টার্গেট লিংক (যেমন https://... অথবা #contact)..."
            className="w-full px-2.5 py-1.5 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
          />
        </div>
      )}

      <div className="flex justify-end pt-1">
        <button
          type="button"
          disabled={busy}
          onClick={() =>
            onSave({
              adNetwork,
              desktopCode,
              mobileCode,
              adText,
              imageUrl,
              targetUrl,
            })
          }
          className="px-4 py-1.5 bg-rose-900 hover:bg-rose-800 text-white font-bold rounded cursor-pointer flex items-center gap-1.5"
        >
          <Save className="w-3.5 h-3.5" />
          <span>সেভ করুন</span>
        </button>
      </div>
    </div>
  );
}
