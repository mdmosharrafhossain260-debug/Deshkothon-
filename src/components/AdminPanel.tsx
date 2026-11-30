import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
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
  Link2,
  Loader2,
  LogIn,
  LogOut,
  Megaphone,
  Menu,
  MessageSquare,
  Monitor,
  MousePointerClick,
  Newspaper,
  Plus,
  Save,
  Search,
  Send,
  Settings,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Square,
  Tablet,
  Trash2,
  TrendingUp,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { useAutoPublisher } from '../contexts/AutoPublisherContext';
import { useFirebase } from '../contexts/FirebaseContext';
import { INITIAL_HOMEPAGE_SECTIONS } from '../data/newsStore';
import type {
  AdNetworkId,
  AdSlot,
  AffiliateProduct,
  Article,
  Category,
  CommentItem,
  PageRoute,
  UserAccount,
} from '../types/news';
import { AD_NETWORKS, getAdNetworkOption } from '../utils/adNetworks';
import {
  getDateKeys,
  getLast7DayKeys,
  getSourceMeta,
  SOURCE_META_MAP,
} from '../utils/analyticsTracker';
import { formatBnDate, toBn } from '../utils/bengali';
import { WebsiteRecentPostsSearch } from './admin/WebsiteRecentPostsSearch';
import { buildOrderedSections, SECTION_TYPE_REGISTRY } from './sections';

interface AdminPanelProps {
  categories: Category[];
  onNavigate: (route: PageRoute, param?: string) => void;
  onOpenNewsCardGenerator?: (article: Article) => void;
}

type AdminTab =
  | 'dashboard'
  | 'news-list'
  | 'news-add'
  | 'categories'
  | 'news-cards'
  | 'advertisements'
  | 'affiliate-links'
  | 'media'
  | 'homepage-builder'
  | 'comments'
  | 'reporters'
  | 'seo'
  | 'epaper-mgmt'
  | 'settings'
  | 'audit-logs';

type AdSectionGroup =
  | 'header_special'
  | 'homepage_section'
  | 'article_page'
  | 'sidebar'
  | 'category_latest'
  | 'footer_sticky';

interface PresetAdSlotDef {
  id: string;
  name: string;
  position: string;
  sectionGroup: AdSectionGroup;
  sectionBadge: string;
  keywords?: string;
  adType?: string;
  defaultText?: string;
  defaultImage?: string;
}

const PRESET_SLOTS: PresetAdSlotDef[] = [
  {
    id: 'AD-VIDEO-ENTRY',
    name: 'ওয়েবসাইট প্রবেশ ভিডিও অ্যাড (৩০০×২৫০ অনুপাত · হাফ স্ক্রিন)',
    position: 'entry_video_overlay',
    sectionGroup: 'header_special',
    sectionBadge: 'প্রবেশ ভিডিও পপআপ',
    keywords: 'video entry overlay popup প্রবেশ ভিডিও অ্যাড',
    adType: 'video',
    defaultText: 'সংবাদী ডিজিটাল ভিডিও স্পনসরশিপ — আপনার ব্র্যান্ডের ভিডিও বিজ্ঞাপন দেখান সরাসরি প্রথম পাতায়',
    defaultImage: '',
  },
  {
    id: 'AD-NOTIFY',
    name: 'নোটিফিকেশন অ্যাড ১ (৩২০×৫০ অনুপাত · ভাসমান)',
    position: 'notification_popup',
    sectionGroup: 'header_special',
    sectionBadge: 'নোটিফিকেশন ১',
    keywords: 'notification 1 notify পপআপ নোটিফিকেশন',
    adType: 'notification',
    defaultText: 'সংবাদী-তে বিজ্ঞাপন ও স্পনসরশিপের মাধ্যমে আপনার ব্র্যান্ড পৌঁছে দিন লক্ষ পাঠকের কাছে!',
    defaultImage: '',
  },
  {
    id: 'AD-NOTIFY-2',
    name: 'নোটিফিকেশন অ্যাড ২ (৩২০×৫০ অনুপাত · ভাসমান)',
    position: 'notification_popup_2',
    sectionGroup: 'header_special',
    sectionBadge: 'নোটিফিকেশন ২',
    keywords: 'notification 2 notify পপআপ নোটিফিকেশন',
    adType: 'notification',
    defaultText: 'সর্বশেষ ব্রেকিং আপডেট ও বিশেষ কর্পোরেট বিজ্ঞাপনের জন্য সংবাদীর সাথে যুক্ত থাকুন!',
    defaultImage: '',
  },
  {
    id: 'AD-01',
    name: 'হেডার: লোগোর পাশের ব্যানার (Next to Logo · ৭২৮×৯০)',
    position: 'header_top',
    sectionGroup: 'header_special',
    sectionBadge: 'হেডার · লোগোর পাশে',
    keywords: 'header logo masthead লোগো হেডার শীর্ষ',
  },
  {
    id: 'AD-02',
    name: 'ব্রেকিং নিউজের নিচের ব্যানার (সব পাতা · Below Breaking News)',
    position: 'nav_bottom',
    sectionGroup: 'header_special',
    sectionBadge: 'ব্রেকিং নিউজের নিচে',
    keywords: 'breaking news ticker ব্রেকিং নিউজের নিচে',
  },
  {
    id: 'AD-18',
    name: 'হোমপেজ: বাংলাদেশ ও জাতীয় সেকশনের আগের ব্যানার (Bangladesh & National)',
    position: 'home_bangladesh',
    sectionGroup: 'homepage_section',
    sectionBadge: 'হোমপেজ · বাংলাদেশ ও জাতীয়',
    keywords: 'bangladesh বাংলাদেশ ও জাতীয় দেশ',
  },
  {
    id: 'AD-03',
    name: 'হোমপেজ: রাজনীতি সেকশনের আগের ব্যানার (Politics)',
    position: 'home_politics',
    sectionGroup: 'homepage_section',
    sectionBadge: 'হোমপেজ · রাজনীতি',
    keywords: 'politics রাজনীতি সংসদ নির্বাচন',
  },
  {
    id: 'AD-04',
    name: 'হোমপেজ: অর্থনীতি ও ব্যবসা সেকশনের আগের ব্যানার (Economy & Business)',
    position: 'home_economy',
    sectionGroup: 'homepage_section',
    sectionBadge: 'হোমপেজ · অর্থনীতি ও ব্যবসা',
    keywords: 'economy অর্থনীতি ও ব্যবসা ব্যাংকিং',
  },
  {
    id: 'AD-24',
    name: 'হোমপেজ: জাতীয় সেকশনের আগের ব্যানার (National)',
    position: 'home_national',
    sectionGroup: 'homepage_section',
    sectionBadge: 'হোমপেজ · জাতীয়',
    keywords: 'national জাতীয় প্রশাসন',
  },
  {
    id: 'AD-05',
    name: 'হোমপেজ: আন্তর্জাতিক সংবাদ সেকশনের আগের ব্যানার (International)',
    position: 'home_international',
    sectionGroup: 'homepage_section',
    sectionBadge: 'হোমপেজ · আন্তর্জাতিক',
    keywords: 'international বিশ্ব আন্তর্জাতিক সংবাদ',
  },
  {
    id: 'AD-06',
    name: 'হোমপেজ: খেলাধুলা সেকশনের আগের ব্যানার (Sports)',
    position: 'home_sports',
    sectionGroup: 'homepage_section',
    sectionBadge: 'হোমপেজ · খেলাধুলা',
    keywords: 'sports cricket football খেলাধুলা ক্রিকেট',
  },
  {
    id: 'AD-25',
    name: 'হোমপেজ: ব্যবসা-বাণিজ্য সেকশনের আগের ব্যানার (Business)',
    position: 'home_business',
    sectionGroup: 'homepage_section',
    sectionBadge: 'হোমপেজ · ব্যবসা-বাণিজ্য',
    keywords: 'business trade ব্যবসা-বাণিজ্য শেয়ারবাজার',
  },
  {
    id: 'AD-07',
    name: 'হোমপেজ: ফটো গ্যালারি সেকশনের আগের ব্যানার (Photo Gallery)',
    position: 'home_photo_gallery',
    sectionGroup: 'homepage_section',
    sectionBadge: 'হোমপেজ · ফটো গ্যালারি',
    keywords: 'photo gallery ছবি ফটো গ্যালারি',
  },
  {
    id: 'AD-14',
    name: 'হোমপেজ: ভিডিও সংবাদ সেকশনের আগের ব্যানার (Video Section)',
    position: 'home_video',
    sectionGroup: 'homepage_section',
    sectionBadge: 'হোমপেজ · ভিডিও সংবাদ',
    keywords: 'video news ভিডিও সংবাদ',
  },
  {
    id: 'AD-15',
    name: 'হোমপেজ: তথ্যপ্রযুক্তি ও জীবনযাপন সেকশন + একক সংবাদ সম্পর্কিত খবরের উপরে',
    position: 'above_related',
    sectionGroup: 'homepage_section',
    sectionBadge: 'হোমপেজ · তথ্যপ্রযুক্তি ও সম্পর্কিত',
    keywords: 'technology science তথ্যপ্রযুক্তি বিজ্ঞান সম্পর্কিত',
  },
  {
    id: 'AD-26',
    name: 'হোমপেজ: বিনোদন সেকশনের আগের ব্যানার (Entertainment)',
    position: 'home_entertainment',
    sectionGroup: 'homepage_section',
    sectionBadge: 'হোমপেজ · বিনোদন',
    keywords: 'entertainment cinema বিনোদন সিনেমা নাটক',
  },
  {
    id: 'AD-08',
    name: 'হোমপেজ: মতামত ও সম্পাদকীয় সেকশন ও হোমপেজ বটম ব্যানার (Opinion & Bottom)',
    position: 'home_bottom',
    sectionGroup: 'homepage_section',
    sectionBadge: 'হোমপেজ · মতামত ও তলদেশ',
    keywords: 'opinion editorial মতামত ও সম্পাদকীয় কলাম bottom',
  },
  {
    id: 'AD-27',
    name: 'হোমপেজ: শিক্ষা ও ক্যাম্পাস সেকশনের আগের ব্যানার (Education)',
    position: 'home_education',
    sectionGroup: 'homepage_section',
    sectionBadge: 'হোমপেজ · শিক্ষা ও ক্যাম্পাস',
    keywords: 'education campus শিক্ষা ও ক্যাম্পাস বৃত্তি',
  },
  {
    id: 'AD-28',
    name: 'হোমপেজ: জীবনযাপন ও ফ্যাশন সেকশনের আগের ব্যানার (Lifestyle)',
    position: 'home_lifestyle',
    sectionGroup: 'homepage_section',
    sectionBadge: 'হোমপেজ · জীবনযাপন ও ফ্যাশন',
    keywords: 'lifestyle travel fashion জীবনযাপন ভ্রমণ ফ্যাশন',
  },
  {
    id: 'AD-29',
    name: 'হোমপেজ: স্বাস্থ্য ও চিকিৎসা সেকশনের আগের ব্যানার (Health)',
    position: 'home_health',
    sectionGroup: 'homepage_section',
    sectionBadge: 'হোমপেজ · স্বাস্থ্য ও চিকিৎসা',
    keywords: 'health medical স্বাস্থ্য ও চিকিৎসা পুষ্টি',
  },
  {
    id: 'AD-30',
    name: 'হোমপেজ: অপরাধ ও অনুসন্ধান সেকশনের আগের ব্যানার (Crime)',
    position: 'home_crime_sec',
    sectionGroup: 'homepage_section',
    sectionBadge: 'হোমপেজ · অপরাধ ও অনুসন্ধান',
    keywords: 'crime investigation অপরাধ ও অনুসন্ধান',
  },
  {
    id: 'AD-CAT-religion',
    name: 'হোমপেজ: ধর্ম ও জীবন সেকশনের আগের ব্যানার (Religion & Life)',
    position: 'home_religion',
    sectionGroup: 'homepage_section',
    sectionBadge: 'হোমপেজ · ধর্ম ও জীবন',
    keywords: 'religion life islam ধর্ম ও জীবন ইসলাম সম্প্রীতি',
  },
  {
    id: 'AD-CAT-jobs',
    name: 'হোমপেজ: চাকরি ও ক্যারিয়ার সেকশনের আগের ব্যানার (Jobs & Career)',
    position: 'home_jobs',
    sectionGroup: 'homepage_section',
    sectionBadge: 'হোমপেজ · চাকরি ও ক্যারিয়ার',
    keywords: 'jobs career চাকরি ও ক্যারিয়ার নিয়োগ',
  },
  {
    id: 'AD-CAT-special',
    name: 'হোমপেজ: বিশেষ প্রতিবেদন সেকশনের আগের ব্যানার (Special Report)',
    position: 'home_special',
    sectionGroup: 'homepage_section',
    sectionBadge: 'হোমপেজ · বিশেষ প্রতিবেদন',
    keywords: 'special report spotlight বিশেষ প্রতিবেদন স্পটলাইট',
  },
  {
    id: 'AD-20',
    name: 'হোমপেজ: সম্পর্কিত আরও সংবাদ সেকশনের আগের ব্যানার (Closing Broadsheet)',
    position: 'home_more_news',
    sectionGroup: 'homepage_section',
    sectionBadge: 'হোমপেজ · সম্পর্কিত আরও সংবাদ',
    keywords: 'more related news most read সম্পর্কিত আরও সংবাদ সর্বাধিক পঠিত',
  },
  {
    id: 'AD-19',
    name: 'হোমপেজ: ফটো ও ভিডিও শোকেস বিকল্প ব্যানার (Media Fallback)',
    position: 'home_media',
    sectionGroup: 'homepage_section',
    sectionBadge: 'হোমপেজ · ফটো ও ভিডিও বিকল্প',
    keywords: 'photo video media gallery শোকেস',
  },
  {
    id: 'AD-SINGLE-TOP',
    name: 'একক সংবাদ পাতা: ব্রেকিং নিউজের নিচে (Article Top)',
    position: 'single_below_breaking',
    sectionGroup: 'article_page',
    sectionBadge: 'একক সংবাদ · শীর্ষ',
    keywords: 'article single top একক সংবাদ শুরু',
  },
  {
    id: 'AD-SINGLE-TITLE',
    name: 'একক সংবাদ পাতা: সংবাদের শিরোনামের নিচে (Below Article Title)',
    position: 'single_below_title',
    sectionGroup: 'article_page',
    sectionBadge: 'একক সংবাদ · শিরোনামের নিচে',
    keywords: 'article single title শিরোনামের নিচে',
  },
  {
    id: 'AD-10',
    name: 'একক সংবাদ পাতা: সংবাদের ভেতরে ইন-আর্টিকেল (প্রতি অনুচ্ছেদ/কলাম পর)',
    position: 'in_article',
    sectionGroup: 'article_page',
    sectionBadge: 'একক সংবাদ · ইন-আর্টিকেল',
    keywords: 'in article mid paragraph অনুচ্ছেদ সংবাদের ভেতরে',
  },
  {
    id: 'AD-16',
    name: 'একক সংবাদ পাতা: সম্পর্কিত সংবাদের নিচে (After Related Stories)',
    position: 'after_related',
    sectionGroup: 'article_page',
    sectionBadge: 'একক সংবাদ · সম্পর্কিত খবরের নিচে',
    keywords: 'after related article সম্পর্কিত সংবাদের নিচে',
  },
  {
    id: 'AD-17',
    name: 'একক সংবাদ পাতা: পাঠকের মন্তব্যের নিচে (Below Reader Comments)',
    position: 'article_after_comments',
    sectionGroup: 'article_page',
    sectionBadge: 'একক সংবাদ · মন্তব্যের নিচে',
    keywords: 'comments article মন্তব্য কমেন্ট',
  },
  {
    id: 'AD-11',
    name: 'একক সংবাদ পাতা: সাইডবার ১ শীর্ষ ব্যানার (Sidebar 1 · ৩০০×২৫০)',
    position: 'article_sidebar',
    sectionGroup: 'sidebar',
    sectionBadge: 'সাইডবার ১ (৩০০×২৫০)',
    keywords: 'sidebar 1 article সাইডবার ১',
  },
  {
    id: 'AD-22',
    name: 'একক সংবাদ পাতা: সাইডবার ২ মধ্যবর্তী ব্যানার (Sidebar 2 · ৩০০×২৫০)',
    position: 'article_sidebar_mid',
    sectionGroup: 'sidebar',
    sectionBadge: 'সাইডবার ২ (৩০০×২৫০)',
    keywords: 'sidebar 2 mid সাইডবার ২',
  },
  {
    id: 'AD-23',
    name: 'একক সংবাদ পাতা: স্টিকি সাইডবার ৩ ব্যানার (Sticky Sidebar 3 · ৩০০×২৫০)',
    position: 'article_sidebar_3',
    sectionGroup: 'sidebar',
    sectionBadge: 'স্টিকি সাইডবার ৩ (৩০০×২৫০)',
    keywords: 'sticky sidebar 3 স্টিকি সাইডবার ৩',
  },
  {
    id: 'AD-21',
    name: 'একক সংবাদ পাতা: স্টিকি সাইডবার ৪ নিচের ব্যানার (Sticky Sidebar 4 · ৩০০×২৫০)',
    position: 'article_sidebar_bottom',
    sectionGroup: 'sidebar',
    sectionBadge: 'স্টিকি সাইডবার ৪ (৩০০×২৫০)',
    keywords: 'sticky sidebar 4 bottom স্টিকি সাইডবার ৪',
  },
  {
    id: 'AD-CAT-TOP',
    name: 'বিভাগীয় পাতা: বিভাগের শিরোনামের নিচে (Category Page Top)',
    position: 'category_top',
    sectionGroup: 'category_latest',
    sectionBadge: 'বিভাগীয় পাতা · শীর্ষ',
    keywords: 'category page top বিভাগীয় পাতা',
  },
  {
    id: 'AD-CAT-ROW',
    name: 'বিভাগীয় পাতা: প্রতি ২ সারি পর (Category Every 2 Rows)',
    position: 'category_every_2_rows',
    sectionGroup: 'category_latest',
    sectionBadge: 'বিভাগীয় পাতা · প্রতি ২ সারি পর',
    keywords: 'category row বিভাগীয় সারি',
  },
  {
    id: 'AD-LATEST-TOP',
    name: 'সর্বশেষ পাতা: শিরোনামের নিচে (Latest Page Top)',
    position: 'latest_below_breaking',
    sectionGroup: 'category_latest',
    sectionBadge: 'সর্বশেষ পাতা · শীর্ষ',
    keywords: 'latest page top সর্বশেষ পাতা',
  },
  {
    id: 'AD-LATEST-ROW',
    name: 'সর্বশেষ পাতা: প্রতি ২ সারি পর (Latest Every 2 Rows)',
    position: 'latest_every_2_rows',
    sectionGroup: 'category_latest',
    sectionBadge: 'সর্বশেষ পাতা · প্রতি ২ সারি পর',
    keywords: 'latest row সর্বশেষ সারি',
  },
  {
    id: 'AD-FOOTER-MID',
    name: 'ফুটার: লোগো বিবরণ ও বটম মেনুর মাঝে (Footer Middle)',
    position: 'footer_between',
    sectionGroup: 'footer_sticky',
    sectionBadge: 'ফুটার · মাঝামাঝি',
    keywords: 'footer middle ফুটার লোগো',
  },
  {
    id: 'AD-STICKY',
    name: 'বটম স্টিকি ফ্লোটিং ব্যানার (সকল পাতার নিচে · Sticky Bottom)',
    position: 'sticky_bottom',
    sectionGroup: 'footer_sticky',
    sectionBadge: 'সকল পাতার নিচে · স্টিকি',
    keywords: 'sticky bottom floating স্টিকি ফ্লোটিং তলদেশ',
  },
];

const LEGACY_UNUSED_AD_IDS = new Set(['AD-09', 'AD-12', 'AD-13']);

const PRESET_SLOT_MAP = new Map<string, PresetAdSlotDef>(PRESET_SLOTS.map((p) => [p.id, p]));

export function AdminPanel({ categories, onNavigate, onOpenNewsCardGenerator }: AdminPanelProps) {
  const {
    user,
    isAdmin,
    authLoading,
    authError,
    articles,
    adSlots,
    affiliateLinks,
    settings,
    signInWithGoogle,
    signOutUser,
    saveAdminArticle,
    deleteAdminArticle,
    saveAdminAdSlot,
    saveAdminAffiliateLink,
    deleteAdminAffiliateLink,
    saveAdminSettings,
    fetchAllUsers,
    fetchAllComments,
    moderateComment,
    deleteAdminComment,
    analyticsEvents,
    monetizationConfig,
    saveMonetizationConfig,
  } = useFirebase();

  const {
    batchPosting,
    batchProgress,
    batchSummary,
    clearBatchSummary,
    stopBatchPublish,
  } = useAutoPublisher();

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
  const [adSectionFilter, setAdSectionFilter] = useState<string>('all');
  const [adNetworkFilter, setAdNetworkFilter] = useState<'all' | AdNetworkId>('all');
  const [newAdId, setNewAdId] = useState('');
  const [newAdName, setNewAdName] = useState('');
  const [newAdPosition, setNewAdPosition] = useState('custom_slot');
  const [newAdNetwork, setNewAdNetwork] = useState<AdNetworkId>('custom');

  // Affiliate Links state
  const [editingAffId, setEditingAffId] = useState<string | null>(null);
  const [affTitle, setAffTitle] = useState('');
  const [affPlatform, setAffPlatform] = useState('');
  const [affUrl, setAffUrl] = useState('');
  const [affImageUrl, setAffImageUrl] = useState('');
  const [affBadgeText, setAffBadgeText] = useState('');
  const [affPriceText, setAffPriceText] = useState('');
  const [affCtaText, setAffCtaText] = useState('অফারটি দেখুন');
  const [affCategories, setAffCategories] = useState<string[]>(['all']);
  const [affKeywordsInput, setAffKeywordsInput] = useState('');
  const [affPriority, setAffPriority] = useState(1);
  const [affIsActive, setAffIsActive] = useState(true);
  const [affFilterCategory, setAffFilterCategory] = useState<string>('all');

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
  const [artImage, setArtImage] = useState(
    '/assets/aistudio/Bangladesh_News_Banner_with_River_Sunrise_aa821fe4.png'
  );
  const [artAuthor, setArtAuthor] = useState('সংবাদী ডেস্ক');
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
  const [logoUrl, setLogoUrl] = useState(
    settings.logoUrl ||
      '/assets/aistudio/_______News_Logo_with_Globe_and_Pen_799b5d6c.png'
  );
  const [facebookUrl, setFacebookUrl] = useState(settings.facebookUrl || '');
  const [youtubeUrl, setYoutubeUrl] = useState(settings.youtubeUrl || '');
  const [instagramUrl, setInstagramUrl] = useState(settings.instagramUrl || '');
  const [xUrl, setXUrl] = useState(settings.xUrl || '');
  const [linkedinUrl, setLinkedinUrl] = useState(settings.linkedinUrl || '');
  const [threadsUrl, setThreadsUrl] = useState(settings.threadsUrl || '');
  const [whatsappChannelUrl, setWhatsappChannelUrl] = useState(settings.whatsappChannelUrl || '');
  const [telegramUrl, setTelegramUrl] = useState(settings.telegramUrl || '');

  // Copy toast for media
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Google Search Console & Google News automatic submission logs
  const [googleSubmissions, setGoogleSubmissions] = useState<
    Array<{
      articleId: string;
      title: string;
      slug: string;
      url: string;
      submittedAt: string;
      websubNotified: boolean;
      websubStatus: number | null;
      indexingApiNotified: boolean;
      indexingApiStatus: number | null;
    }>
  >([]);
  const [seoIndexingConfigured, setSeoIndexingConfigured] = useState(false);
  const [seoSubmittingKey, setSeoSubmittingKey] = useState<string | null>(null);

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
    setLogoUrl(
      settings.logoUrl ||
        '/assets/aistudio/_______News_Logo_with_Globe_and_Pen_799b5d6c.png'
    );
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
    if (activeTab === 'reporters' || activeTab === 'dashboard') {
      void fetchAllUsers().then(setUsersList).catch(() => {});
    }
    if (activeTab === 'comments' || activeTab === 'dashboard') {
      void fetchAllComments().then(setCommentsList).catch(() => {});
    }
  }, [isAdmin, activeTab, fetchAllUsers, fetchAllComments]);

  useEffect(() => {
    if (!isAdmin || !user) return;
    let cancelled = false;
    void user
      .getIdToken()
      .then(async (token) => {
        const publishedPayload = articles
          .filter((a) => a.status === 'published')
          .slice(0, 60)
          .map((a) => ({
            id: a.id,
            title: a.title,
            slug: a.slug || a.id,
            categoryName: a.categoryName,
            publishedAt: a.publishedAt,
            excerpt: a.excerpt,
            featuredImage: a.featuredImage,
            imageCaption: a.imageCaption,
            imageAlt: a.imageAlt || a.imageCaption || a.title,
            seoTitle: a.seoTitle,
            seoDescription: a.seoDescription,
            tags: a.tags,
          }));

        if (publishedPayload.length > 0) {
          await fetch('/api/seo/sync', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ articles: publishedPayload }),
          }).catch(() => null);
        }

        const res = await fetch('/api/seo/submissions', {
          headers: { Authorization: `Bearer ${token}` },
        });
        return res.ok ? res.json() : null;
      })
      .then((data) => {
        if (cancelled || !data) return;
        if (Array.isArray(data.submissions)) {
          setGoogleSubmissions(data.submissions);
        }
        setSeoIndexingConfigured(Boolean(data.indexingApiConfigured));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isAdmin, user, activeTab, articles.length]);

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
      { id: 'categories', label: 'বিভাগ ও উপ-বিভাগ', icon: FolderTree },
      { id: 'news-cards', label: 'নিউজ কার্ড জেনারেটর', icon: ImageIcon, highlight: true },
      { id: 'advertisements', label: 'বিজ্ঞাপন ব্যবস্থাপনা', icon: Megaphone, badge: 'সব বিজ্ঞাপন' },
      { id: 'affiliate-links', label: 'অ্যাফিলিয়েট লিংক', icon: ShoppingBag, badge: 'অফার ও আয়' },
      { id: 'media', label: 'মিডিয়া লাইব্রেরি', icon: ImageIcon },
      { id: 'homepage-builder', label: 'হোমপেজ লেআউট', icon: LayoutGrid },
      { id: 'comments', label: 'পাঠকের মন্তব্য', icon: MessageSquare },
      { id: 'reporters', label: 'প্রতিবেদক ও ব্যবহারকারী', icon: Users },
      { id: 'seo', label: 'গুগল সার্চ কনসোল ও এসইও', icon: Globe, badge: 'গুগল নিউজ' },
      { id: 'epaper-mgmt', label: 'ই-পেপার ব্যবস্থাপনা', icon: Newspaper, highlight: true },
      { id: 'settings', label: 'সাইট সেটিংস', icon: Settings },
      { id: 'audit-logs', label: 'অডিট লগ', icon: ClipboardList },
    ],
    []
  );

  const orderedHomepageSections = useMemo(
    () => buildOrderedSections(INITIAL_HOMEPAGE_SECTIONS, categories),
    [categories]
  );

  const mergedAds = useMemo<AdSlot[]>(() => {
    const byId = new Map<string, AdSlot>();
    PRESET_SLOTS.forEach((p, idx) => {
      const existing = adSlots.find((s) => s.id === p.id);
      byId.set(
        p.id,
        existing
          ? {
              adNetwork: 'custom',
              ...existing,
              name: p.name,
              position: p.position,
            }
          : {
              id: p.id,
              name: p.name,
              position: p.position,
              isEnabled: true,
              adType: p.adType || 'banner',
              adNetwork: 'custom',
              priority: idx + 1,
              adText: p.defaultText || `${p.name} · সংবাদী ডিজিটাল বিজ্ঞাপন`,
              imageUrl:
                p.defaultImage || '/src/assets/images/business_chattogram_port_1795069583082.jpg',
              targetUrl: '#contact',
            }
      );
    });

    // Ensure every active category/homepage section's adSlotId is always manageable in Admin Panel
    orderedHomepageSections.forEach((sec) => {
      if (!sec.adSlotId || sec.adEnabled === false || byId.has(sec.adSlotId)) return;
      const existing = adSlots.find((s) => s.id === sec.adSlotId);
      const canonicalName = `হোমপেজ: ${sec.title} সেকশনের আগের ব্যানার`;
      byId.set(
        sec.adSlotId,
        existing
          ? {
              adNetwork: 'custom',
              ...existing,
              name: canonicalName,
            }
          : {
              id: sec.adSlotId,
              name: canonicalName,
              position: `home_${sec.categoryId || sec.id}`,
              isEnabled: true,
              adType: 'banner',
              adNetwork: 'custom',
              priority: byId.size + 1,
              adText: `${sec.title} · সংবাদী বিজ্ঞাপন`,
              imageUrl: '/src/assets/images/business_chattogram_port_1795069583082.jpg',
              targetUrl: '#contact',
            }
      );
    });

    adSlots.forEach((s) => {
      if (byId.has(s.id)) return;
      if (
        LEGACY_UNUSED_AD_IDS.has(s.id) &&
        (!s.adNetwork || s.adNetwork === 'custom') &&
        !s.desktopCode?.trim()
      ) {
        return;
      }
      byId.set(s.id, { adNetwork: 'custom', ...s });
    });
    return Array.from(byId.values());
  }, [adSlots, orderedHomepageSections]);

  // Real-time Analytics Aggregation across Today, This Week, This Month, This Year, Last Year
  const analyticsSummary = useMemo(() => {
    const now = new Date();
    const { dayKey: todayKey, monthKey: currentMonthKey, year: currentYear } = getDateKeys(now);
    const lastYear = currentYear - 1;
    const last7Days = getLast7DayKeys(now);

    const pageViews = analyticsEvents.filter((e) => e.eventType === 'page_view');
    const adImpressions = analyticsEvents.filter((e) => e.eventType === 'ad_impression');
    const adClicks = analyticsEvents.filter((e) => e.eventType === 'ad_click');

    const evtViewsToday = pageViews.filter((e) => e.dayKey === todayKey).length;
    const evtViewsWeek = pageViews.filter((e) => last7Days.has(e.dayKey)).length;
    const evtViewsMonth = pageViews.filter((e) => e.monthKey === currentMonthKey).length;
    const evtViewsYear = pageViews.filter((e) => e.year === currentYear).length;
    const evtViewsLastYear = pageViews.filter((e) => e.year === lastYear).length;

    const views = {
      today: evtViewsToday,
      week: evtViewsWeek,
      month: evtViewsMonth,
      year: evtViewsYear,
      lastYear: evtViewsLastYear + (monetizationConfig.lastYearViews || 0),
      all: pageViews.length + (monetizationConfig.lastYearViews || 0),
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
      const totalReach = Math.max(artEvents.length, art.viewCount || 0);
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
    setTimeout(() => setStatusMsg(null), 4000);
  };

  const recentAutoSeoPosts = useMemo(() => {
    const submissionById = new Map(googleSubmissions.map((s) => [s.articleId, s]));

    return articles
      .filter((art) => art.status === 'published' && Boolean(art.publishedAt))
      .map((art) => {
        const pubMs = Date.parse(art.publishedAt || '');
        if (!Number.isFinite(pubMs)) return null;
        return {
          article: art,
          pubMs,
          submission: submissionById.get(art.id) || null,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null)
      .sort((a, b) => b.pubMs - a.pubMs)
      .slice(0, 12);
  }, [articles, googleSubmissions]);

  const handleSubmitToGoogle = async (targetArticles: Article[], submitKey: string) => {
    if (!user || targetArticles.length === 0) return;
    setSeoSubmittingKey(submitKey);
    try {
      const idToken = await user.getIdToken();
      const res = await fetch('/api/seo/submit-news', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          articles: targetArticles.map((a) => ({
            id: a.id,
            title: a.title,
            slug: a.slug || a.id,
            categoryName: a.categoryName,
            publishedAt: a.publishedAt,
            excerpt: a.excerpt,
            featuredImage: a.featuredImage,
            imageCaption: a.imageCaption,
            imageAlt: a.imageAlt || a.imageCaption || a.title,
            seoTitle: a.seoTitle,
            seoDescription: a.seoDescription,
            tags: a.tags,
          })),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showNotice(data?.error || 'Google Search Console ও Google News-এ সাবমিট করা যায়নি।');
        return;
      }
      if (Array.isArray(data.allSubmissions)) {
        setGoogleSubmissions(data.allSubmissions);
      }
      setSeoIndexingConfigured(Boolean(data.indexingApiConfigured));
      const latestTitle = targetArticles[0]?.title || '';
      showNotice(
        `Google Search Console ও Google News-এ "${latestTitle.slice(0, 45)}${
          latestTitle.length > 45 ? '...' : ''
        }" সাবমিট সম্পন্ন হয়েছে (${toBn(targetArticles.length)}টি সংবাদ)।`
      );
    } catch {
      showNotice('নেটওয়ার্ক ত্রুটি — Google সাবমিশন সম্পন্ন করা যায়নি।');
    } finally {
      setSeoSubmittingKey(null);
    }
  };

  // Standalone restricted login/guard view — zero main website elements visible
  if (!user || !isAdmin) {
    return (
      <div className="min-h-screen bg-stone-100 dark:bg-stone-950 flex flex-col justify-center py-12 sm:px-6 lg:px-8 px-4">
        <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
          <div className="inline-flex items-center justify-center bg-white/95 px-4 py-2 rounded shadow-xs border border-stone-200 mb-3">
            <img
              src={
                settings.logoUrl ||
                '/assets/aistudio/_______News_Logo_with_Globe_and_Pen_799b5d6c.png'
              }
              alt={settings.siteName || 'সংবাদী'}
              className="h-16 w-auto object-contain"
              onError={(e) => {
                e.currentTarget.src =
                  '/assets/aistudio/_______News_Logo_with_Globe_and_Pen_799b5d6c.png';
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
                      <div className="pt-1.5 border-t border-rose-200/70 dark:border-rose-800/60 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <code className="px-1.5 py-0.5 rounded bg-white/80 dark:bg-stone-900 font-mono truncate max-w-[160px]">
                          {window.location.hostname}
                        </code>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => copyText('auth-host', window.location.hostname)}
                            className="px-2 py-1 rounded bg-rose-900 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            {copiedId === 'auth-host' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                            <span>{copiedId === 'auth-host' ? 'কপি হয়েছে' : 'ডোমেইন কপি'}</span>
                          </button>
                          <a
                            href="https://console.firebase.google.com/project/atlantean-isotope-991ww/authentication/settings"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2 py-1 rounded bg-stone-900 text-white font-bold inline-flex items-center gap-1"
                          >
                            <ExternalLink className="w-3 h-3" />
                            <span>Firebase Console</span>
                          </a>
                        </div>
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
    setArtImage('/assets/aistudio/Bangladesh_News_Banner_with_River_Sunrise_aa821fe4.png');
    setArtAuthor('সংবাদী ডেস্ক');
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
    setArtImage(
      art.featuredImage || '/assets/aistudio/Bangladesh_News_Banner_with_River_Sunrise_aa821fe4.png'
    );
    setArtAuthor(art.authorName || 'সংবাদী ডেস্ক');
    setArtStatus(art.status === 'draft' ? 'draft' : 'published');
    setArtIsBreaking(Boolean(art.isBreaking));
    setArtIsFeatured(Boolean(art.isFeatured));
    setArtIsPinned(Boolean(art.isPinned));
    setActiveTab('news-add');
  };

  const notifySubscribersApi = async (
    published: Article
  ): Promise<{
    sentCount?: number;
    activeSubscribers?: number;
    smtpConfigured?: boolean;
    seoAutoSubmitted?: boolean;
  } | null> => {
    if (!user || published.status !== 'published') return null;
    try {
      const idToken = await user.getIdToken();
      const res = await fetch('/api/notify-subscribers', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          article: {
            id: published.id,
            title: published.title,
            excerpt: published.excerpt,
            categoryName: published.categoryName,
            featuredImage: published.featuredImage,
            imageCaption: published.imageCaption,
            imageAlt: published.imageAlt || published.imageCaption || published.title,
            seoTitle: published.seoTitle,
            seoDescription: published.seoDescription,
            tags: published.tags,
            slug: published.slug,
            publishedAt: published.publishedAt,
          },
        }),
      });
      if (!res.ok) return null;
      const data = (await res.json()) as {
        sentCount?: number;
        activeSubscribers?: number;
        smtpConfigured?: boolean;
        seoAutoSubmitted?: boolean;
        allSubmissions?: typeof googleSubmissions;
      };
      if (Array.isArray(data.allSubmissions)) {
        setGoogleSubmissions(data.allSubmissions);
      }
      return data;
    } catch {
      return null;
    }
  };

  const handleSaveArticle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!artTitle.trim() || !artContent.trim()) return;
    setBusy(true);
    try {
      const isNewPublish = !editingId && artStatus === 'published';
      const saved = await saveAdminArticle({
        id: editingId || undefined,
        title: artTitle.trim(),
        subTitle: artSubTitle.trim() || undefined,
        categoryId: artCategory,
        excerpt: artExcerpt.trim() || artContent.trim().slice(0, 200),
        content: artContent.trim(),
        featuredImage:
          artImage.trim() ||
          '/assets/aistudio/Bangladesh_News_Banner_with_River_Sunrise_aa821fe4.png',
        authorName: artAuthor.trim() || 'সংবাদী ডেস্ক',
        isBreaking: isNewPublish ? true : artIsBreaking,
        isFeatured: artIsFeatured,
        isPinned: artIsPinned,
        status: artStatus,
        publishedAt: isNewPublish ? new Date().toISOString() : undefined,
      });
      let extraMsg = '';
      if (saved.status === 'published') {
        const notifyRes = await notifySubscribersApi(saved);
        if (notifyRes?.seoAutoSubmitted) {
          extraMsg += ' · Google Search Console ও News-এ স্বয়ংক্রিয় সাবমিট সম্পন্ন';
        }
        if (notifyRes?.sentCount && notifyRes.sentCount > 0) {
          extraMsg += ` · ${toBn(notifyRes.sentCount)} জন সাবস্ক্রাইবারকে ইমেইল পাঠানো হয়েছে`;
        }
      }
      resetArticleForm();
      showNotice(
        `সংবাদ ও ছবির পূর্ণাঙ্গ SEO সহ সংরক্ষিত হয়েছে ও ৬ ঘণ্টার ব্রেকিং নিউজে যুক্ত হয়েছে${extraMsg}।`
      );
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
        adText: `${newAdName.trim()} · সংবাদী বিজ্ঞাপন`,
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

  const resetAffiliateForm = () => {
    setEditingAffId(null);
    setAffTitle('');
    setAffPlatform('');
    setAffUrl('');
    setAffImageUrl('');
    setAffBadgeText('');
    setAffPriceText('');
    setAffCtaText('অফারটি দেখুন');
    setAffCategories(['all']);
    setAffKeywordsInput('');
    setAffPriority(Math.max(1, affiliateLinks.length + 1));
    setAffIsActive(true);
  };

  const loadAffiliateIntoForm = (item: AffiliateProduct) => {
    setEditingAffId(item.id);
    setAffTitle(item.title || '');
    setAffPlatform(item.platform || '');
    setAffUrl(item.productUrl || '');
    setAffImageUrl(item.imageUrl || '');
    setAffBadgeText(item.badgeText || '');
    setAffPriceText(item.priceText || '');
    setAffCtaText(item.ctaText || 'অফারটি দেখুন');
    setAffCategories(
      Array.isArray(item.targetCategories) && item.targetCategories.length > 0
        ? item.targetCategories
        : ['all']
    );
    setAffKeywordsInput(Array.isArray(item.keywords) ? item.keywords.join(', ') : '');
    setAffPriority(Number(item.priority ?? 1));
    setAffIsActive(item.isActive !== false);
  };

  const toggleAffFormCategory = (catId: string) => {
    setAffCategories((prev) => {
      if (catId === 'all') {
        return prev.includes('all') ? [] : ['all'];
      }
      const withoutAll = prev.filter((id) => id !== 'all');
      if (withoutAll.includes(catId)) {
        return withoutAll.filter((id) => id !== catId);
      }
      return [...withoutAll, catId];
    });
  };

  const handleSaveAffiliate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!affTitle.trim() || !affPlatform.trim() || !affUrl.trim()) {
      showNotice('শিরোনাম, ওয়েবসাইটের নাম ও অ্যাফিলিয়েট লিংক দিন।');
      return;
    }
    setBusy(true);
    try {
      const existingClicks = editingAffId
        ? Number(affiliateLinks.find((a) => a.id === editingAffId)?.clicksCount || 0)
        : 0;
      const parsedKeywords = affKeywordsInput
        .split(',')
        .map((k) => k.trim())
        .filter(Boolean)
        .slice(0, 25);
      const saved = await saveAdminAffiliateLink({
        id: editingAffId || undefined,
        title: affTitle.trim(),
        platform: affPlatform.trim(),
        productUrl: affUrl.trim(),
        imageUrl: affImageUrl.trim() || undefined,
        badgeText: affBadgeText.trim() || undefined,
        priceText: affPriceText.trim() || undefined,
        ctaText: affCtaText.trim() || 'অফারটি দেখুন',
        targetCategories: affCategories.length > 0 ? affCategories : ['all'],
        keywords: parsedKeywords,
        isActive: affIsActive,
        priority: Math.max(1, Number(affPriority) || 1),
        clicksCount: existingClicks,
      });
      resetAffiliateForm();
      showNotice(`"${saved.title}" অ্যাফিলিয়েট লিংক Firebase-এ সংরক্ষিত হয়েছে।`);
    } finally {
      setBusy(false);
    }
  };

  const handleToggleGlobalAffiliates = async () => {
    setBusy(true);
    try {
      const nextState = settings.affiliatesEnabled === false;
      await saveAdminSettings({ affiliatesEnabled: nextState });
      showNotice(
        nextState
          ? 'সব সংবাদের ভেতরে অ্যাফিলিয়েট অফার প্রদর্শন চালু করা হয়েছে।'
          : 'সব সংবাদের ভেতরে অ্যাফিলিয়েট অফার প্রদর্শন বন্ধ করা হয়েছে।'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleToggleAffiliateItem = async (item: AffiliateProduct) => {
    setBusy(true);
    try {
      await saveAdminAffiliateLink({
        ...item,
        isActive: !item.isActive,
      });
      showNotice(
        !item.isActive
          ? `"${item.platform}" অফারটি সক্রিয় করা হয়েছে।`
          : `"${item.platform}" অফারটি সাময়িক বন্ধ করা হয়েছে।`
      );
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteAffiliateItem = async (item: AffiliateProduct) => {
    if (!window.confirm(`আপনি কি নিশ্চিত "${item.title}" অ্যাফিলিয়েট লিংকটি মুছে ফেলতে চান?`)) {
      return;
    }
    setBusy(true);
    try {
      await deleteAdminAffiliateLink(item.id);
      if (editingAffId === item.id) {
        resetAffiliateForm();
      }
      showNotice('অ্যাফিলিয়েট লিংকটি স্থায়ীভাবে মুছে ফেলা হয়েছে।');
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
    new Set([
      '/assets/aistudio/Bangladesh_News_Banner_with_River_Sunrise_aa821fe4.png',
      '/assets/aistudio/_______News_Logo_with_Globe_and_Pen_799b5d6c.png',
      ...articles.map((a) => a.featuredImage).filter(Boolean),
    ])
  );

  const dashboardTitle = 'সম্পাদকীয় ড্যাশবোর্ড';
  const dashboardSubtitle = 'সংবাদী-র সার্বিক কার্যসম্পাদন, প্রকাশনা সূচক ও রিয়েলটাইম পরিসংখ্যান';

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
              alt={settings.siteName || 'সংবাদী'}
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
                alt={settings.siteName || 'সংবাদী'}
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

          {(batchPosting || batchSummary) && activeTab !== 'news-add' && (
            <div className="p-2.5 bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-amber-950 dark:text-amber-200 text-xs font-semibold rounded flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                {batchPosting ? (
                  <Loader2 className="w-4 h-4 animate-spin text-rose-700 shrink-0" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                )}
                <span className="truncate">
                  {batchPosting
                    ? batchProgress
                      ? `স্বয়ংক্রিয় পোস্ট ব্যাকগ্রাউন্ডে চলছে (${toBn(batchProgress.current)}/${toBn(batchProgress.total)}): ${batchProgress.currentTitle || ''}`
                      : 'স্বয়ংক্রিয় পোস্ট ব্যাকগ্রাউন্ডে চলছে...'
                    : batchSummary}
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveTab('news-add')}
                  className="px-2 py-1 rounded bg-stone-900 text-white text-[11px] font-bold cursor-pointer"
                >
                  বিস্তারিত দেখুন
                </button>
                {batchPosting ? (
                  <button
                    type="button"
                    onClick={stopBatchPublish}
                    className="px-2 py-1 rounded bg-rose-800 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Square className="w-2.5 h-2.5 fill-current" />
                    <span>থামান</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={clearBatchSummary}
                    className="p-1 text-stone-500 hover:text-stone-900 cursor-pointer"
                    aria-label="বন্ধ করুন"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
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

              {recentAutoSeoPosts.length > 0 && (() => {
                const latestEntry = recentAutoSeoPosts[0];
                return (
                  <div className="bg-emerald-50/80 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-800/70 rounded-xs p-2.5 flex flex-col lg:flex-row lg:items-center justify-between gap-2 text-xs">
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5 font-bold text-emerald-950 dark:text-emerald-200">
                        <Globe className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                        <span>
                          স্বয়ংক্রিয় Google Search Console, Google News ও ইমেজ SEO সক্রিয় ✓
                        </span>
                      </div>
                      <p className="text-[11px] text-stone-700 dark:text-stone-300 truncate">
                        সর্বশেষ প্রকাশিত: <strong>{latestEntry.article.title}</strong>{' '}
                        {latestEntry.submission ? (
                          <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                            · স্বয়ংক্রিয় সাবমিট সম্পন্ন ({formatBnDate(latestEntry.submission.submittedAt)})
                          </span>
                        ) : (
                          <span className="text-blue-700 dark:text-blue-400 font-semibold">
                            · সাইটম্যাপ ও নিউজ ফিডে স্বয়ংক্রিয়ভাবে যুক্ত
                          </span>
                        )}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={seoSubmittingKey !== null}
                        onClick={() =>
                          void handleSubmitToGoogle([latestEntry.article], 'latest-dash')
                        }
                        className="px-3 py-1.5 rounded bg-emerald-700 hover:bg-emerald-600 disabled:opacity-60 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>
                          {seoSubmittingKey === 'latest-dash'
                            ? 'পাঠানো হচ্ছে...'
                            : latestEntry.submission
                              ? 'আবার পিং করুন'
                              : 'তাৎক্ষণিক Google-এ পাঠান'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab('seo')}
                        className="px-2.5 py-1.5 rounded bg-white dark:bg-stone-900 border border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 font-semibold cursor-pointer hover:bg-emerald-100/60"
                      >
                        SEO ও সাইটম্যাপ
                      </button>
                    </div>
                  </div>
                );
              })()}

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

              {/* ৩. ট্রাফিক উৎস (এক লাইনে সংক্ষিপ্ত বিন্যাস) */}
              <div className="bg-white dark:bg-stone-900 p-2 border border-stone-200 dark:border-stone-800 rounded-xs space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-stone-200 dark:border-stone-800 pb-1">
                  <h2 className="text-xs sm:text-sm font-bold font-serif text-stone-900 dark:text-stone-100 flex items-center gap-1.5 whitespace-nowrap">
                    <Globe className="w-3.5 h-3.5 text-rose-800 shrink-0" />
                    <span>ভিজিটর কোথা থেকে আসছে — সম্পূর্ণ বিবরণ</span>
                  </h2>
                  <div className="flex items-center gap-1 overflow-x-auto no-scrollbar whitespace-nowrap">
                    {(
                      [
                        ['all', 'মোট'],
                        ['today', 'আজ'],
                        ['week', 'সপ্তাহ'],
                        ['month', 'মাস'],
                        ['year', 'বছর'],
                        ['lastYear', 'গত বছর'],
                      ] as [typeof trafficPeriod, string][]
                    ).map(([k, lbl]) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setTrafficPeriod(k)}
                        className={`px-2 py-0.5 rounded text-[11px] font-bold cursor-pointer border transition-colors shrink-0 ${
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

                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar whitespace-nowrap py-0.5 text-[11px]">
                  {analyticsSummary.trafficSources.map((src) => (
                    <div
                      key={src.key}
                      title={
                        src.domains.length > 0
                          ? `${src.meta.label}: ${src.domains.join(', ')}`
                          : src.meta.label
                      }
                      className="inline-flex flex-col items-center justify-center gap-0.5 px-2.5 py-1 border border-stone-200 dark:border-stone-800 rounded-xs bg-stone-50/70 dark:bg-stone-950/50 shrink-0 text-center"
                    >
                      <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold leading-tight ${src.meta.badgeColor}`}>
                        {src.meta.label}
                      </span>
                      <span className="font-bold text-stone-900 dark:text-stone-100 tabular-nums leading-tight">
                        {toBn(src.count)} ({toBn(src.pct)}%) ·{' '}
                        <span className="text-[10px] font-normal text-stone-500">আজ {toBn(src.todayCount)}</span>
                      </span>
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

              {recentAutoSeoPosts.length > 0 && (
                <div className="bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-800/70 rounded-xs p-3 space-y-2 text-xs">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-bold text-emerald-950 dark:text-emerald-200">
                      <Globe className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                      <span>
                        স্বয়ংক্রিয় Google Search Console, Google News ও ইমেজ SEO স্ট্যাটাস (সাম্প্রতিক {toBn(Math.min(5, recentAutoSeoPosts.length))}টি পোস্ট)
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={seoSubmittingKey !== null}
                      onClick={() =>
                        void handleSubmitToGoogle(
                          recentAutoSeoPosts.slice(0, 5).map((e) => e.article),
                          'latest-newslist'
                        )
                      }
                      className="px-3 py-1.5 rounded bg-emerald-700 hover:bg-emerald-600 disabled:opacity-60 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>
                        {seoSubmittingKey === 'latest-newslist'
                          ? 'সিঙ্ক হচ্ছে...'
                          : 'সব সাম্প্রতিক পোস্ট পুনরায় পিং'}
                      </span>
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    {recentAutoSeoPosts.slice(0, 5).map((entry) => (
                      <div
                        key={entry.article.id}
                        className="bg-white dark:bg-stone-900 border border-emerald-100 dark:border-stone-800 rounded px-2.5 py-1.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-stone-900 dark:text-stone-100 truncate">
                            {entry.article.title}
                          </p>
                          <p className="text-[11px] text-stone-500">
                            স্লাগ: <span className="font-mono">{entry.article.slug || entry.article.id}</span> · প্রকাশিত: {formatBnDate(entry.article.publishedAt)}
                          </p>
                        </div>
                        <div className="shrink-0 flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 text-[10px] font-bold">
                            {entry.submission ? 'Google সাবমিট সম্পন্ন ✓' : 'অটো-SEO ও সাইটম্যাপ সক্রিয় ✓'}
                          </span>
                          <button
                            type="button"
                            disabled={seoSubmittingKey !== null}
                            onClick={() =>
                              void handleSubmitToGoogle([entry.article], `row-${entry.article.id}`)
                            }
                            className="px-2.5 py-1 rounded bg-stone-800 hover:bg-stone-700 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Send className="w-3 h-3" />
                            <span>
                              {seoSubmittingKey === `row-${entry.article.id}`
                                ? 'পাঠানো হচ্ছে...'
                                : 'পিং করুন'}
                            </span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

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
            <div className="w-full space-y-6">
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

          {/* 8. Advertisements Manager */}
          {activeTab === 'advertisements' && (() => {
            const getSlotGroup = (slot: AdSlot): AdSectionGroup => {
              const preset = PRESET_SLOT_MAP.get(slot.id);
              if (preset) return preset.sectionGroup;
              if (slot.position.startsWith('home_') || slot.id.startsWith('AD-CAT-')) {
                return 'homepage_section';
              }
              if (slot.position.includes('sidebar')) return 'sidebar';
              if (slot.position.includes('article') || slot.position.includes('single')) {
                return 'article_page';
              }
              if (slot.position.includes('category') || slot.position.includes('latest')) {
                return 'category_latest';
              }
              if (slot.position.includes('footer') || slot.position.includes('sticky')) {
                return 'footer_sticky';
              }
              return 'homepage_section';
            };

            const filteredSlots = mergedAds.filter((slot) => {
              const slotNetwork: AdNetworkId = slot.adNetwork || 'custom';
              const matchNet = adNetworkFilter === 'all' || slotNetwork === adNetworkFilter;

              let matchSection = true;
              if (adSectionFilter.startsWith('slot:')) {
                matchSection = slot.id === adSectionFilter.slice(5);
              } else if (adSectionFilter.startsWith('group:')) {
                matchSection = getSlotGroup(slot) === adSectionFilter.slice(6);
              }

              const preset = PRESET_SLOT_MAP.get(slot.id);
              const q = adSearch.trim().toLowerCase();
              const matchQuery =
                !q ||
                slot.id.toLowerCase().includes(q) ||
                slot.name.toLowerCase().includes(q) ||
                slot.position.toLowerCase().includes(q) ||
                (slot.adText || '').toLowerCase().includes(q) ||
                (preset?.sectionBadge || '').toLowerCase().includes(q) ||
                (preset?.keywords || '').toLowerCase().includes(q);
              return matchNet && matchSection && matchQuery;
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

                  {/* Section Selector & Search Row */}
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 pt-2 border-t border-stone-100 dark:border-stone-800">
                    <div className="md:col-span-6">
                      <select
                        value={adSectionFilter}
                        onChange={(e) => setAdSectionFilter(e.target.value)}
                        aria-label="সেকশন অনুযায়ী বিজ্ঞাপন নির্বাচন করুন"
                        className="w-full px-2.5 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded text-xs font-semibold text-stone-900 dark:text-stone-100"
                      >
                        <option value="all">
                          সব ওয়েবসাইট সেকশন ও বিজ্ঞাপন ({toBn(mergedAds.length)}টি)
                        </option>
                        <optgroup label="সেকশন গ্রুপ অনুযায়ী ফিল্টার">
                          <option value="group:homepage_section">হোমপেজের সব সেকশনের বিজ্ঞাপন</option>
                          <option value="group:header_special">হেডার, ব্রেকিং, ভিডিও ও নোটিফিকেশন</option>
                          <option value="group:article_page">একক সংবাদ (বিস্তারিত পাতা)</option>
                          <option value="group:sidebar">সাইডবার বিজ্ঞাপন (৩০০×২৫০)</option>
                          <option value="group:category_latest">বিভাগীয় ও সর্বশেষ পাতা</option>
                          <option value="group:footer_sticky">ফুটার ও স্টিকি ব্যানার</option>
                        </optgroup>
                        <optgroup label="নির্দিষ্ট সেকশন / বিজ্ঞাপন নির্বাচন করুন">
                          {mergedAds.map((slot) => (
                            <option key={`opt-${slot.id}`} value={`slot:${slot.id}`}>
                              {slot.name} [{slot.id}]
                            </option>
                          ))}
                        </optgroup>
                      </select>
                    </div>
                    <div className="md:col-span-6 relative flex items-center gap-2">
                      <div className="relative flex-1">
                        <Search className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-2.5" />
                        <input
                          type="text"
                          value={adSearch}
                          onChange={(e) => setAdSearch(e.target.value)}
                          placeholder="সেকশন লিখে খুঁজুন (যেমন: ধর্ম ও জীবন, চাকরি, বিশেষ প্রতিবেদন, সাইডবার)..."
                          className="w-full pl-8 pr-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded text-xs"
                        />
                      </div>
                      {(adSectionFilter !== 'all' || adSearch.trim() || adNetworkFilter !== 'all') && (
                        <button
                          type="button"
                          onClick={() => {
                            setAdSectionFilter('all');
                            setAdSearch('');
                            setAdNetworkFilter('all');
                          }}
                          className="px-2.5 py-2 rounded bg-stone-200 dark:bg-stone-800 hover:bg-rose-800 hover:text-white text-[11px] font-bold shrink-0 cursor-pointer"
                        >
                          রিসেট
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Create Custom Ad Slot Row */}
                  <div className="pt-2 border-t border-stone-100 dark:border-stone-800">
                    <form
                      onSubmit={(e) => void handleCreateNewAdSlot(e)}
                      className="flex flex-wrap items-center gap-2"
                    >
                      <input
                        type="text"
                        maxLength={40}
                        value={newAdId}
                        onChange={(e) => setNewAdId(e.target.value)}
                        placeholder="নতুন স্লট ID (যেমন AD-31)"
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

                {filteredSlots.length === 0 ? (
                  <div className="p-8 text-center bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xs text-xs text-stone-500">
                    কোনো মিল পাওয়া যায়নি। অন্য সেকশন বা কীওয়ার্ড দিয়ে খুঁজুন।
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {filteredSlots.map((slot) => (
                      <AdSlotEditorCard
                        key={slot.id}
                        slot={slot}
                        sectionBadge={PRESET_SLOT_MAP.get(slot.id)?.sectionBadge}
                        busy={busy}
                        onToggle={() => void handleToggleAd(slot)}
                        onSave={(patch) => void handleSaveAdSlot(slot, patch)}
                      />
                    ))}
                  </div>
                )}
              </div>
            );
          })()}

          {/* 8B. Affiliate Links & Category Offers Management */}
          {activeTab === 'affiliate-links' && (() => {
            const globalAffEnabled = settings.affiliatesEnabled !== false;
            const visibleAffiliateLinks = affiliateLinks.filter((item) => {
              if (affFilterCategory === 'all') return true;
              return (
                item.targetCategories?.includes(affFilterCategory) ||
                item.targetCategories?.includes('all') ||
                !item.targetCategories?.length
              );
            });

            return (
              <div className="space-y-5 w-full">
                {/* Header & Master On/Off Toggle */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-stone-200 dark:border-stone-800 pb-4">
                  <div>
                    <h1 className="text-2xl font-bold font-serif text-stone-900 dark:text-stone-100">
                      সংবাদের ভেতরের অ্যাফিলিয়েট লিংক ও অফার ব্যবস্থাপনা
                    </h1>
                    <p className="text-xs text-stone-500 mt-0.5">
                      যেকোনো ওয়েবসাইটের অ্যাফিলিয়েট লিংক যুক্ত করুন, বিভাগ অনুযায়ী সেট করুন এবং চাইলে এক ক্লিকেই দেখানো চালু বা বন্ধ রাখুন।
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleToggleGlobalAffiliates()}
                    className={`px-4 py-2.5 rounded font-bold text-xs flex items-center gap-2 shrink-0 cursor-pointer shadow-xs transition-colors ${
                      globalAffEnabled
                        ? 'bg-emerald-700 hover:bg-emerald-600 text-white'
                        : 'bg-rose-800 hover:bg-rose-700 text-white'
                    }`}
                  >
                    <ShoppingBag className="w-4 h-4" />
                    <span>
                      {globalAffEnabled
                        ? 'সাইটে অ্যাফিলিয়েট চালু আছে (বন্ধ করতে ক্লিক করুন)'
                        : 'সাইটে অ্যাফিলিয়েট বন্ধ আছে (চালু করতে ক্লিক করুন)'}
                    </span>
                  </button>
                </div>

                {!globalAffEnabled && (
                  <div className="p-3.5 bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 rounded-xs text-xs text-amber-900 dark:text-amber-200 font-semibold">
                    বর্তমানে পুরো ওয়েবসাইটে সংবাদের ভেতরের অ্যাফিলিয়েট বক্সটি বন্ধ (Hide) অবস্থায় আছে। উপরে ক্লিক করলে আবার সব সক্রিয় বিভাগের সংবাদে দেখাবে।
                  </div>
                )}

                {/* Add / Edit Affiliate Link Form */}
                <form
                  onSubmit={(e) => void handleSaveAffiliate(e)}
                  className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-5 rounded-xs space-y-4 text-xs"
                >
                  <div className="flex items-center justify-between border-b border-stone-200 dark:border-stone-800 pb-2.5">
                    <h2 className="text-base font-bold font-serif text-stone-900 dark:text-stone-100 flex items-center gap-2">
                      <Plus className="w-4 h-4 text-rose-800" />
                      <span>
                        {editingAffId
                          ? 'অ্যাফিলিয়েট লিংক সম্পাদনা করুন'
                          : 'নতুন অ্যাফিলিয়েট লিংক ও অফার যোগ করুন'}
                      </span>
                    </h2>
                    {editingAffId && (
                      <button
                        type="button"
                        onClick={resetAffiliateForm}
                        className="px-2.5 py-1 rounded bg-stone-200 dark:bg-stone-800 hover:bg-rose-800 hover:text-white font-semibold cursor-pointer"
                      >
                        নতুন ফর্ম খুলুন
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    <div className="space-y-1 lg:col-span-2">
                      <label className="font-bold block">অফার / প্রোডাক্ট শিরোনাম *</label>
                      <input
                        type="text"
                        required
                        maxLength={240}
                        value={affTitle}
                        onChange={(e) => setAffTitle(e.target.value)}
                        placeholder="যেমন: দারাজ মেগা অফার — পছন্দের পণ্যে ৫০% পর্যন্ত ছাড়!"
                        className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="font-bold block">ওয়েবসাইট / ব্র্যান্ডের নাম *</label>
                      <input
                        type="text"
                        required
                        maxLength={100}
                        value={affPlatform}
                        onChange={(e) => setAffPlatform(e.target.value)}
                        placeholder="যেমন: Daraz / Amazon / Rokomari / MyShop"
                        className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
                      />
                    </div>
                    <div className="space-y-1 lg:col-span-2">
                      <label className="font-bold block">যেকোনো ওয়েবসাইটের অ্যাফিলিয়েট লিংক URL *</label>
                      <input
                        type="url"
                        required
                        maxLength={800}
                        value={affUrl}
                        onChange={(e) => setAffUrl(e.target.value)}
                        placeholder="https://..."
                        className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded font-mono"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="font-bold block">বাটনের লেখা (CTA)</label>
                      <input
                        type="text"
                        maxLength={80}
                        value={affCtaText}
                        onChange={(e) => setAffCtaText(e.target.value)}
                        placeholder="যেমন: অফারটি দেখুন / এখনই কিনুন"
                        className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="font-bold block">ছাড় / ব্যাজ লেখা</label>
                      <input
                        type="text"
                        maxLength={80}
                        value={affBadgeText}
                        onChange={(e) => setAffBadgeText(e.target.value)}
                        placeholder="যেমন: ৫০% ছাড় / স্পেশাল ডিল"
                        className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="font-bold block">মূল্য বা অফার নোট</label>
                      <input
                        type="text"
                        maxLength={120}
                        value={affPriceText}
                        onChange={(e) => setAffPriceText(e.target.value)}
                        placeholder="যেমন: সেরা মূল্য গ্যারান্টি / ৳ ১,২০০"
                        className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="font-bold block">ছবির URL (ঐচ্ছিক)</label>
                      <input
                        type="text"
                        maxLength={800}
                        value={affImageUrl}
                        onChange={(e) => setAffImageUrl(e.target.value)}
                        placeholder="https://... অথবা খালি রাখুন"
                        className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
                      />
                    </div>
                    <div className="space-y-1 lg:col-span-2">
                      <label className="font-bold block">
                        কীওয়ার্ড (কমা দিয়ে আলাদা করুন — ঐচ্ছিক, সংবাদের শিরোনামে মিললে দেখাবে)
                      </label>
                      <input
                        type="text"
                        value={affKeywordsInput}
                        onChange={(e) => setAffKeywordsInput(e.target.value)}
                        placeholder="স্মার্টফোন, ল্যাপটপ, বই, চাকরি, অফার"
                        className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="font-bold block">প্রাধান্য নম্বর (কম সংখ্যা আগে দেখাবে)</label>
                      <input
                        type="number"
                        min={1}
                        max={999}
                        value={affPriority}
                        onChange={(e) => setAffPriority(Number(e.target.value) || 1)}
                        className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
                      />
                    </div>
                  </div>

                  {/* Category Assignment Checkboxes */}
                  <div className="space-y-2 pt-2 border-t border-stone-200 dark:border-stone-800">
                    <label className="font-bold block text-stone-800 dark:text-stone-200">
                      কোন কোন বিভাগের (Category) পোস্টে এই অ্যাফিলিয়েট লিংক দেখাবে?
                    </label>
                    <div className="flex flex-wrap gap-2">
                      <label
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded border cursor-pointer font-semibold ${
                          affCategories.includes('all')
                            ? 'bg-rose-900 text-white border-rose-900'
                            : 'bg-stone-50 dark:bg-stone-800 border-stone-300 dark:border-stone-700'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={affCategories.includes('all')}
                          onChange={() => toggleAffFormCategory('all')}
                          className="accent-rose-800"
                        />
                        <span>সব বিভাগ (All Categories)</span>
                      </label>
                      {categories.map((cat) => {
                        const checked = affCategories.includes(cat.id);
                        return (
                          <label
                            key={cat.id}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded border cursor-pointer font-medium ${
                              checked
                                ? 'bg-emerald-800 text-white border-emerald-800'
                                : 'bg-stone-50 dark:bg-stone-800 border-stone-300 dark:border-stone-700'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleAffFormCategory(cat.id)}
                              className="accent-emerald-700"
                            />
                            <span>{cat.name}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    <label className="inline-flex items-center gap-2 font-bold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={affIsActive}
                        onChange={(e) => setAffIsActive(e.target.checked)}
                        className="w-4 h-4 accent-rose-800"
                      />
                      <span>এই অ্যাফিলিয়েট অফারটি সংবাদের ভেতরে দেখানো হবে (সক্রিয়)</span>
                    </label>
                    <div className="flex items-center gap-2">
                      {editingAffId && (
                        <button
                          type="button"
                          onClick={resetAffiliateForm}
                          className="px-4 py-2 rounded bg-stone-200 dark:bg-stone-800 text-stone-700 dark:text-stone-300 font-bold cursor-pointer"
                        >
                          বাতিল
                        </button>
                      )}
                      <button
                        type="submit"
                        disabled={busy}
                        className="px-5 py-2.5 bg-rose-900 hover:bg-rose-800 text-white font-bold rounded flex items-center gap-1.5 cursor-pointer"
                      >
                        <Save className="w-4 h-4" />
                        <span>{editingAffId ? 'আপডেট সংরক্ষণ করুন' : 'নতুন অ্যাফিলিয়েট সেভ করুন'}</span>
                      </button>
                    </div>
                  </div>
                </form>

                {/* Category Filter & Saved Affiliate Offers List */}
                <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-5 rounded-xs space-y-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 dark:border-stone-800 pb-3">
                    <h2 className="text-base font-bold font-serif text-stone-900 dark:text-stone-100">
                      সংরক্ষিত অ্যাফিলিয়েট লিংকসমূহ ({toBn(visibleAffiliateLinks.length)}টি)
                    </h2>
                    <select
                      value={affFilterCategory}
                      onChange={(e) => setAffFilterCategory(e.target.value)}
                      className="px-3 py-1.5 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded font-semibold"
                    >
                      <option value="all">সব বিভাগ অনুযায়ী দেখুন</option>
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {visibleAffiliateLinks.length === 0 ? (
                    <p className="text-center text-stone-500 py-8">
                      এই বিভাগে কোনো অ্যাফিলিয়েট লিংক পাওয়া যায়নি। উপরের ফর্ম থেকে নতুন লিংক যোগ করুন।
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                      {visibleAffiliateLinks.map((item) => {
                        const targetLabels =
                          !item.targetCategories ||
                          item.targetCategories.length === 0 ||
                          item.targetCategories.includes('all')
                            ? ['সব বিভাগ']
                            : item.targetCategories.map(
                                (id) => categories.find((c) => c.id === id)?.name || id
                              );

                        return (
                          <div
                            key={item.id}
                            className={`p-4 border rounded-xs flex flex-col justify-between gap-3 ${
                              item.isActive
                                ? 'border-stone-200 dark:border-stone-800 bg-stone-50/50 dark:bg-stone-950/40'
                                : 'border-stone-200 dark:border-stone-800 bg-stone-100/80 dark:bg-stone-900/30 opacity-75'
                            }`}
                          >
                            <div className="space-y-2">
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="px-2 py-0.5 rounded bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 font-bold text-[11px]">
                                    {item.platform}
                                  </span>
                                  {item.badgeText && (
                                    <span className="px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 font-bold text-[11px]">
                                      {item.badgeText}
                                    </span>
                                  )}
                                  <span className="px-2 py-0.5 rounded bg-stone-200 dark:bg-stone-800 text-stone-700 dark:text-stone-300 font-mono text-[10px]">
                                    ক্রম #{toBn(item.priority ?? 1)} · ক্লিক: {toBn(item.clicksCount || 0)}
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void handleToggleAffiliateItem(item)}
                                  className={`px-2.5 py-1 rounded text-[11px] font-bold shrink-0 cursor-pointer ${
                                    item.isActive
                                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                                      : 'bg-stone-300 text-stone-700 dark:bg-stone-800 dark:text-stone-400'
                                  }`}
                                >
                                  {item.isActive ? 'সক্রিয়' : 'বন্ধ'}
                                </button>
                              </div>

                              <h3 className="font-bold text-sm text-stone-900 dark:text-stone-100 leading-snug">
                                {item.title}
                              </h3>

                              <a
                                href={item.productUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[11px] text-blue-700 dark:text-blue-400 hover:underline break-all font-mono"
                              >
                                <Link2 className="w-3 h-3 shrink-0" />
                                <span>{item.productUrl}</span>
                              </a>

                              <div className="flex flex-wrap gap-1 pt-1">
                                {targetLabels.map((lbl) => (
                                  <span
                                    key={lbl}
                                    className="px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900 text-[10px] font-semibold"
                                  >
                                    {lbl}
                                  </span>
                                ))}
                              </div>
                            </div>

                            <div className="flex items-center justify-between gap-2 pt-2 border-t border-stone-200 dark:border-stone-800">
                              <span className="text-[11px] text-stone-500">
                                বাটন: <strong>{item.ctaText || 'অফারটি দেখুন'}</strong>
                                {item.priceText ? ` · ${item.priceText}` : ''}
                              </span>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => loadAffiliateIntoForm(item)}
                                  className="px-2.5 py-1 rounded bg-stone-900 dark:bg-stone-800 text-white hover:bg-rose-800 font-bold inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Edit3 className="w-3 h-3" />
                                  <span>সম্পাদনা</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void handleDeleteAffiliateItem(item)}
                                  className="p-1.5 rounded bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 hover:bg-rose-700 hover:text-white cursor-pointer"
                                  title="মুছে ফেলুন"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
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
                {orderedHomepageSections.map((sec, idx) => {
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

          {/* 14. Automatic SEO, Sitemap, Image SEO & Google Search Console / News */}
          {activeTab === 'seo' && (() => {
            const latestEntry = recentAutoSeoPosts[0] || null;
            return (
              <div className="space-y-5 w-full">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-stone-200 dark:border-stone-800 pb-4">
                  <div>
                    <h1 className="text-2xl font-bold font-serif text-stone-900 dark:text-stone-100">
                      স্বয়ংক্রিয় Google Search Console, Google News ও ইমেজ SEO
                    </h1>
                    <p className="text-xs text-stone-500 mt-0.5">
                      প্রতিটি সংবাদ ও ছবি প্রকাশের সাথে সাথেই SEO স্লাগ, মেটা ট্যাগ, Alt টেক্সট, Schema.org (NewsArticle + ImageObject) এবং Google Search Console ও Google News-এ স্বয়ংক্রিয়ভাবে সাবমিট হয়।
                    </p>
                  </div>
                  {latestEntry && (
                    <button
                      type="button"
                      disabled={seoSubmittingKey !== null}
                      onClick={() =>
                        void handleSubmitToGoogle([latestEntry.article], 'latest-seo-top')
                      }
                      className="px-4 py-2 rounded bg-emerald-700 hover:bg-emerald-600 disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
                    >
                      <Send className="w-4 h-4" />
                      <span>
                        {seoSubmittingKey === 'latest-seo-top'
                          ? 'পাঠানো হচ্ছে...'
                          : 'সর্বশেষ পোস্ট পুনরায় পিং করুন'}
                      </span>
                    </button>
                  )}
                </div>

                {/* Automatic Submission Overview & Recent Articles */}
                <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-5 rounded-xs space-y-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 dark:border-stone-800 pb-2.5">
                    <h2 className="text-base font-bold font-serif text-stone-900 dark:text-stone-100 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                      <span>সাম্প্রতিক স্বয়ংক্রিয় SEO ও Google সাবমিশন ({toBn(recentAutoSeoPosts.length)}টি)</span>
                    </h2>
                    {recentAutoSeoPosts.length > 1 && (
                      <button
                        type="button"
                        disabled={seoSubmittingKey !== null}
                        onClick={() =>
                          void handleSubmitToGoogle(
                            recentAutoSeoPosts.map((e) => e.article),
                            'all-auto-seo'
                          )
                        }
                        className="px-3 py-1.5 rounded bg-blue-700 hover:bg-blue-600 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>
                          {seoSubmittingKey === 'all-auto-seo'
                            ? 'সাবমিট হচ্ছে...'
                            : `সব সাম্প্রতিক পোস্ট পিং করুন (${toBn(recentAutoSeoPosts.length)}টি)`}
                        </span>
                      </button>
                    )}
                  </div>

                  {recentAutoSeoPosts.length === 0 ? (
                    <div className="py-6 text-center text-stone-500 space-y-1.5 bg-stone-50 dark:bg-stone-950/40 rounded border border-dashed border-stone-300 dark:border-stone-800">
                      <p className="font-semibold text-stone-700 dark:text-stone-300">
                        এখনও কোনো প্রকাশিত সংবাদ পাওয়া যায়নি।
                      </p>
                      <p className="text-[11px]">
                        যেকোনো সংবাদ প্রকাশ হওয়ার সাথে সাথেই এখানে স্বয়ংক্রিয় SEO ও Google সাবমিশন লগ দেখা যাবে।
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {recentAutoSeoPosts.map((entry, idx) => (
                        <div
                          key={entry.article.id}
                          className="p-3 border border-stone-200 dark:border-stone-800 rounded bg-stone-50/70 dark:bg-stone-950/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {idx === 0 && (
                                <span className="px-1.5 py-0.5 rounded bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 text-[10px] font-bold">
                                  সর্বশেষ পোস্ট
                                </span>
                              )}
                              <span className="px-1.5 py-0.5 rounded bg-stone-200 dark:bg-stone-800 text-stone-700 dark:text-stone-300 text-[10px] font-semibold">
                                {entry.article.categoryName}
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 text-[10px] font-bold">
                                {entry.submission ? 'Google অটো-সাবমিট ✓' : 'অটো-SEO ও সাইটম্যাপ ✓'}
                              </span>
                            </div>
                            <p className="font-bold text-sm text-stone-900 dark:text-stone-100">
                              {entry.article.title}
                            </p>
                            <p className="text-[11px] text-stone-500 truncate">
                              স্লাগ: <span className="font-mono">{entry.article.slug || entry.article.id}</span> · ইমেজ Alt: {entry.article.imageAlt || entry.article.imageCaption || entry.article.title}
                            </p>
                          </div>

                          <div className="shrink-0">
                            <button
                              type="button"
                              disabled={seoSubmittingKey !== null}
                              onClick={() =>
                                void handleSubmitToGoogle([entry.article], `seo-row-${entry.article.id}`)
                              }
                              className="px-3.5 py-2 rounded bg-stone-900 hover:bg-stone-800 dark:bg-stone-800 dark:hover:bg-stone-700 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                            >
                              <Send className="w-3.5 h-3.5" />
                              <span>
                                {seoSubmittingKey === `seo-row-${entry.article.id}`
                                  ? 'পাঠানো হচ্ছে...'
                                  : entry.submission
                                    ? 'পুনরায় Google-এ পিং'
                                    : 'Google-এ পিং করুন'}
                              </span>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Sitemap & Search Console Status */}
                <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-5 rounded-xs space-y-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400 font-bold">
                      <ShieldCheck className="w-4 h-4" />
                      <span>OpenGraph, News Sitemap, Image Sitemap, Schema.org JSON-LD, WebSub ও Media RSS সক্রিয় রয়েছে</span>
                    </div>
                    <span className="text-[11px] px-2 py-0.5 rounded bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 font-semibold">
                      Indexing API: {seoIndexingConfigured ? 'সক্রিয় ✓' : 'WebSub + News & Image Sitemap মোড'}
                    </span>
                  </div>
                  <p className="text-stone-600 dark:text-stone-400">
                    পোর্টাল টাইটেল: <strong>{settings.siteName}</strong> — {settings.tagline} · ইনডেক্সযোগ্য প্রকাশিত সংবাদ:{' '}
                    <strong>{toBn(publishedCount)}টি</strong>
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <a
                      href="/news-sitemap.xml"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1 rounded border border-stone-300 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 font-mono text-[11px] inline-flex items-center gap-1"
                    >
                      <span>/news-sitemap.xml</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                    <a
                      href="/image-sitemap.xml"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1 rounded border border-stone-300 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 font-mono text-[11px] inline-flex items-center gap-1"
                    >
                      <span>/image-sitemap.xml</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                    <a
                      href="/sitemap.xml"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1 rounded border border-stone-300 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 font-mono text-[11px] inline-flex items-center gap-1"
                    >
                      <span>/sitemap.xml</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                    <a
                      href="/feed.xml"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1 rounded border border-stone-300 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 font-mono text-[11px] inline-flex items-center gap-1"
                    >
                      <span>/feed.xml</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                    <a
                      href="https://search.google.com/search-console"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1 rounded bg-stone-900 dark:bg-stone-800 text-white text-[11px] font-bold inline-flex items-center gap-1"
                    >
                      <span>Google Search Console</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                    <a
                      href="https://publishercenter.google.com/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1 rounded bg-blue-800 text-white text-[11px] font-bold inline-flex items-center gap-1"
                    >
                      <span>Google News Publisher</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>

                  {googleSubmissions.length > 0 && (
                    <div className="pt-3 border-t border-stone-200 dark:border-stone-800 space-y-1.5">
                      <h3 className="font-bold text-stone-800 dark:text-stone-200">
                        সাম্প্রতিক Google অটো-সাবমিশন লগ ({toBn(Math.min(10, googleSubmissions.length))}টি)
                      </h3>
                      <div className="space-y-1">
                        {googleSubmissions.slice(0, 10).map((log) => (
                          <div
                            key={`${log.articleId}-${log.submittedAt}`}
                            className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 rounded bg-stone-50 dark:bg-stone-950/50 border border-stone-200 dark:border-stone-800 text-[11px]"
                          >
                            <span className="font-medium truncate flex-1 min-w-0">{log.title}</span>
                            <span className="text-stone-500 shrink-0 tabular-nums">
                              WebSub: {log.websubNotified ? `✓ (${log.websubStatus ?? 204})` : 'পেন্ডিং'} · Indexing API:{' '}
                              {log.indexingApiNotified ? `✓ (${log.indexingApiStatus ?? 200})` : 'সাইটম্যাপ'} ·{' '}
                              {formatBnDate(log.submittedAt)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })()}

          {/* 15. E-Paper Management */}
          {activeTab === 'epaper-mgmt' && (
            <div className="space-y-5 w-full">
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
              className="w-full bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-6 rounded-xs space-y-4 text-xs"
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
  sectionBadge,
  busy,
  onToggle,
  onSave,
}: {
  slot: AdSlot;
  sectionBadge?: string;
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
  const isSidebarSlot =
    slot.id === 'AD-11' ||
    slot.id === 'AD-21' ||
    slot.id === 'AD-22' ||
    slot.id === 'AD-23' ||
    slot.position.includes('sidebar');
  const sizeBadge = isVideoSlot || isSidebarSlot ? '300×250' : slot.adType === 'notification' ? '320×50' : '728×90';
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
            {sectionBadge && (
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-bold border border-emerald-200 dark:border-emerald-900">
                {sectionBadge}
              </span>
            )}
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 font-semibold">
              {networkMeta.shortLabel}
            </span>
            <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 font-bold">
              {sizeBadge}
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
          <h4 className="font-bold text-stone-900 dark:text-stone-100 mt-1 leading-snug">{slot.name}</h4>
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
