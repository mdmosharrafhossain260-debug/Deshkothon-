export interface SubCategory {
  id: string;
  name: string;
  slug: string;
  showInMenu?: boolean;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string;
  isActive?: boolean;
  subCategories?: SubCategory[];
}

export interface Article {
  id: string;
  title: string;
  subTitle?: string;
  subtitle?: string;
  slug: string;
  excerpt: string;
  content: string;
  featuredImage: string;
  imageCaption?: string;
  imageAlt?: string;
  imagePhotographer?: string;
  categoryId: string;
  categoryName: string;
  authorId?: string;
  authorName: string;
  authorDesignation?: string;
  authorAvatar?: string;
  authorBio?: string;
  sourceName?: string;
  sourceUrl?: string;
  keyTakeaways?: string[];
  originalAnalysis?: string;
  factCheckedBy?: string;
  correctionNote?: string;
  isSponsored?: boolean;
  isAutoPublished?: boolean;
  publishedAt: string;
  updatedAt?: string;
  status?: string;
  isLead?: boolean;
  isFeatured?: boolean;
  isPinned?: boolean;
  isBreaking?: boolean;
  isTrending?: boolean;
  viewCount: number;
  readingTimeMinutes: number;
  tags: string[];
  seoTitle?: string;
  seoDescription?: string;
  sponsorImage728x90?: string;
  sponsorBrandName?: string;
  sponsorLink?: string;
  affiliateProduct?: AffiliateProduct;
  createdByUid?: string;
}

export interface BreakingNewsItem {
  id: string;
  title: string;
  articleId?: string;
  articleSlug?: string;
  priority: number;
  isActive: boolean;
  isPinned?: boolean;
  startTime?: string;
  createdAt?: string;
}

export type AdNetworkId =
  | 'custom'
  | 'adsense'
  | 'mediavine'
  | 'raptive'
  | 'adsterra'
  | 'monetag'
  | 'medianet'
  | 'ezoic'
  | 'propellerads'
  | 'hilltopads'
  | 'infolinks';

export interface AdSlot {
  id: string;
  name: string;
  position: string;
  isEnabled: boolean;
  adType: string;
  adNetwork?: AdNetworkId;
  priority: number;
  adText?: string;
  imageUrl?: string;
  targetUrl?: string;
  desktopCode?: string;
  mobileCode?: string;
}

export interface HomepageSection {
  id: string;
  title: string;
  type: string;
  categoryId?: string;
  postCount: number;
  order: number;
  isEnabled: boolean;
  adEnabled?: boolean;
  adSlotId?: string;
  adTitle?: string;
  adBannerType?: string;
}

export interface SiteSettings {
  siteName: string;
  siteNameEn: string;
  tagline: string;
  siteDescription: string;
  logoUrl: string;
  faviconUrl: string;
  primaryColor: string;
  epaperPrice: string;
  epaperEdition: string;
  epaperVolume: string;
  epaperIssue: string;
  headerNoticeText?: string;
  contactEmail: string;
  contactPhone: string;
  officeAddress: string;
  editorName: string;
  publisherName: string;
  facebookUrl?: string;
  xUrl?: string;
  youtubeUrl?: string;
  instagramUrl?: string;
  linkedinUrl?: string;
  threadsUrl?: string;
  telegramUrl?: string;
  whatsappChannelUrl?: string;
  affiliatesEnabled?: boolean;
  affiliatesSeeded?: boolean;
  autoSearchEnabled?: boolean;
  autoSearchIntervalMinutes?: number;
  indexNowKey?: string;
}

export interface CommentItem {
  id: string;
  articleId: string;
  articleTitle?: string;
  authorUid?: string;
  name: string;
  email?: string;
  content: string;
  status?: string;
  createdAt: string;
}

export interface AffiliateProduct {
  id: string;
  title: string;
  platform: string;
  productUrl: string;
  imageUrl?: string;
  badgeText?: string;
  priceText?: string;
  ctaText?: string;
  targetCategories?: string[];
  keywords?: string[];
  isActive: boolean;
  clicksCount?: number;
  priority?: number;
  updatedAt?: unknown;
}

export type PayoutMethod = 'bkash' | 'nagad' | 'rocket' | 'bank';

export interface WithdrawalRequest {
  id: string;
  userUid: string;
  userName: string;
  userEmail: string;
  amount: number;
  method: PayoutMethod;
  accountNumber: string;
  accountNote?: string;
  status: 'pending' | 'approved' | 'rejected';
  adminNote?: string;
  createdAt?: unknown;
  createdAtIso?: string;
  updatedAt?: unknown;
}

export interface UserAccount {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  bio?: string;
  phone?: string;
  location?: string;
  payoutMethod?: PayoutMethod;
  payoutAccount?: string;
  role: 'user' | 'admin';
  bookmarks: string[];
  preferredFontSize?: 'normal' | 'large';
  darkMode?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type TrafficSourceKey =
  | 'google'
  | 'facebook'
  | 'instagram'
  | 'tiktok'
  | 'twitter'
  | 'youtube'
  | 'whatsapp'
  | 'telegram'
  | 'bing'
  | 'linkedin'
  | 'threads'
  | 'reddit'
  | 'flipboard'
  | 'substack'
  | 'quora'
  | 'direct'
  | 'other';

export interface AnalyticsEventItem {
  id: string;
  actorUid?: string;
  eventType: 'page_view' | 'ad_impression' | 'ad_click';
  dayKey: string;
  monthKey: string;
  year: number;
  source: TrafficSourceKey | string;
  referrerDomain?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  device: 'mobile' | 'desktop' | 'tablet';
  path?: string;
  articleId?: string;
  articleTitle?: string;
  slotId?: string;
  createdAtIso?: string;
  synced?: boolean;
}

export interface MonetizationConfig {
  id: string;
  cpmRate: number;
  cpcRate: number;
  sponsorToday: number;
  sponsorWeek: number;
  sponsorMonth: number;
  sponsorYear: number;
  sponsorLastYear: number;
  lastYearViews: number;
  lastYearImpressions: number;
  lastYearClicks: number;
}

export type PageRoute =
  | 'home'
  | 'latest'
  | 'category'
  | 'article'
  | 'author'
  | 'search'
  | 'epaper'
  | 'photo-gallery'
  | 'video'
  | 'breaking'
  | 'about'
  | 'contact'
  | 'editorial-policy'
  | 'corrections-policy'
  | 'privacy-policy'
  | 'terms'
  | 'ad-policy'
  | 'opinion'
  | 'jobs'
  | 'special'
  | 'admin';
