import type { AnalyticsEventItem, MonetizationConfig, TrafficSourceKey } from '../types/news';

const SESSION_TRAFFIC_KEY = 'sangbadi_session_traffic_v1';
const LOCAL_EVENTS_KEY = 'sangbadi_analytics_events_v1';
const MAX_LOCAL_EVENTS = 1500;

if (typeof window !== 'undefined') {
  try {
    const legacyPrefix = ['desh', 'kothon_'].join('');
    const oldSessionKey = `${legacyPrefix}session_traffic_v1`;
    const oldEventsKey = `${legacyPrefix}analytics_events_v1`;
    const oldSessionVal = sessionStorage.getItem(oldSessionKey);
    if (oldSessionVal && !sessionStorage.getItem(SESSION_TRAFFIC_KEY)) {
      sessionStorage.setItem(SESSION_TRAFFIC_KEY, oldSessionVal);
    }
    if (oldSessionVal !== null) sessionStorage.removeItem(oldSessionKey);

    const oldEventsVal = localStorage.getItem(oldEventsKey);
    if (oldEventsVal && !localStorage.getItem(LOCAL_EVENTS_KEY)) {
      localStorage.setItem(LOCAL_EVENTS_KEY, oldEventsVal);
    }
    if (oldEventsVal !== null) localStorage.removeItem(oldEventsKey);
  } catch {
    // ignore storage errors
  }
}

export interface TrafficContext {
  source: TrafficSourceKey | string;
  referrerDomain: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
}

export const DEFAULT_MONETIZATION_CONFIG: MonetizationConfig = {
  id: 'monetization',
  cpmRate: 120,
  cpcRate: 8,
  sponsorToday: 0,
  sponsorWeek: 0,
  sponsorMonth: 0,
  sponsorYear: 0,
  sponsorLastYear: 0,
  lastYearViews: 0,
  lastYearImpressions: 0,
  lastYearClicks: 0,
};

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function getDateKeys(date = new Date()): {
  dayKey: string;
  monthKey: string;
  year: number;
} {
  const y = date.getFullYear();
  const m = pad2(date.getMonth() + 1);
  const d = pad2(date.getDate());
  return {
    dayKey: `${y}-${m}-${d}`,
    monthKey: `${y}-${m}`,
    year: y,
  };
}

export function getLast7DayKeys(now = new Date()): Set<string> {
  const keys = new Set<string>();
  for (let i = 0; i < 7; i++) {
    const dt = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    keys.add(getDateKeys(dt).dayKey);
  }
  return keys;
}

export function detectDeviceType(): 'mobile' | 'desktop' | 'tablet' {
  if (typeof window === 'undefined') return 'desktop';
  const ua = navigator.userAgent.toLowerCase();
  const w = window.innerWidth;
  if (/ipad|tablet|playbook|silk|(android(?!.*mobile))/i.test(ua) || (w >= 768 && w < 1024 && 'ontouchstart' in window)) {
    return 'tablet';
  }
  if (/mobile|iphone|ipod|android.*mobile|windows phone|blackberry/i.test(ua) || w < 768) {
    return 'mobile';
  }
  return 'desktop';
}

function classifySourceFromString(raw: string): TrafficSourceKey | null {
  const s = raw.toLowerCase().trim();
  if (!s) return null;
  if (s.includes('google') || s === 'gclid') return 'google';
  if (s.includes('facebook') || s === 'fb' || s.includes('fb.com') || s.includes('fb.me') || s.includes('messenger')) {
    return 'facebook';
  }
  if (s.includes('instagram') || s === 'ig' || s.includes('instagr.am')) return 'instagram';
  if (s.includes('tiktok')) return 'tiktok';
  if (s.includes('twitter') || s === 'x' || s === 'x.com' || s === 't.co' || s.endsWith('.x.com')) {
    return 'twitter';
  }
  if (s.includes('youtube') || s === 'youtu.be' || s === 'yt') return 'youtube';
  if (s.includes('whatsapp') || s === 'wa.me') return 'whatsapp';
  if (s.includes('telegram') || s === 't.me') return 'telegram';
  if (s.includes('bing') || s.includes('yahoo') || s === 'duckduckgo' || s.includes('duckduckgo')) return 'bing';
  if (s.includes('linkedin') || s === 'lnkd.in') return 'linkedin';
  if (s.includes('threads.net') || s === 'threads') return 'threads';
  if (s.includes('reddit') || s === 'redd.it') return 'reddit';
  if (s.includes('flipboard')) return 'flipboard';
  if (s.includes('substack')) return 'substack';
  if (s.includes('quora')) return 'quora';
  return null;
}

export function detectSessionTrafficContext(): TrafficContext {
  if (typeof window === 'undefined') {
    return { source: 'direct', referrerDomain: 'direct', utmSource: '', utmMedium: '', utmCampaign: '' };
  }

  const params = new URLSearchParams(window.location.search);
  const utmSource = (params.get('utm_source') || params.get('ref') || params.get('source') || '').trim().slice(0, 100);
  const utmMedium = (params.get('utm_medium') || '').trim().slice(0, 100);
  const utmCampaign = (params.get('utm_campaign') || '').trim().slice(0, 120);

  let source: TrafficSourceKey | string = '';
  let referrerDomain = '';

  if (utmSource) {
    source = classifySourceFromString(utmSource) || 'other';
    referrerDomain = utmSource;
  } else if (params.has('fbclid')) {
    source = 'facebook';
    referrerDomain = 'facebook.com';
  } else if (params.has('gclid')) {
    source = 'google';
    referrerDomain = 'google.com';
  } else if (params.has('ttclid')) {
    source = 'tiktok';
    referrerDomain = 'tiktok.com';
  } else if (params.has('twclid')) {
    source = 'twitter';
    referrerDomain = 'x.com';
  } else if (params.has('igshid')) {
    source = 'instagram';
    referrerDomain = 'instagram.com';
  }

  if (!source && document.referrer) {
    try {
      const refUrl = new URL(document.referrer);
      const host = refUrl.hostname.toLowerCase();
      if (host && host !== window.location.hostname.toLowerCase()) {
        referrerDomain = host.slice(0, 200);
        source = classifySourceFromString(host) || 'other';
      }
    } catch {
      // ignore invalid referrer URL
    }
  }

  if (source) {
    const ctx: TrafficContext = {
      source,
      referrerDomain: referrerDomain || source,
      utmSource,
      utmMedium,
      utmCampaign,
    };
    try {
      sessionStorage.setItem(SESSION_TRAFFIC_KEY, JSON.stringify(ctx));
    } catch {
      // ignore
    }
    return ctx;
  }

  try {
    const saved = sessionStorage.getItem(SESSION_TRAFFIC_KEY);
    if (saved) {
      return JSON.parse(saved) as TrafficContext;
    }
  } catch {
    // ignore
  }

  const fallback: TrafficContext = {
    source: 'direct',
    referrerDomain: 'direct',
    utmSource: '',
    utmMedium: '',
    utmCampaign: '',
  };
  try {
    sessionStorage.setItem(SESSION_TRAFFIC_KEY, JSON.stringify(fallback));
  } catch {
    // ignore
  }
  return fallback;
}

export function getLocalAnalyticsEvents(): AnalyticsEventItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(LOCAL_EVENTS_KEY);
    return raw ? (JSON.parse(raw) as AnalyticsEventItem[]) : [];
  } catch {
    return [];
  }
}

export function saveLocalAnalyticsEvent(item: AnalyticsEventItem): void {
  if (typeof window === 'undefined') return;
  try {
    const existing = getLocalAnalyticsEvents();
    const next = [item, ...existing.filter((e) => e.id !== item.id)].slice(0, MAX_LOCAL_EVENTS);
    localStorage.setItem(LOCAL_EVENTS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota
  }
}

export function markLocalEventsSynced(ids: string[]): void {
  if (typeof window === 'undefined' || ids.length === 0) return;
  try {
    const idSet = new Set(ids);
    const existing = getLocalAnalyticsEvents();
    const next = existing.map((e) => (idSet.has(e.id) ? { ...e, synced: true } : e));
    localStorage.setItem(LOCAL_EVENTS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
}

export interface SourceMeta {
  key: string;
  label: string;
  badgeColor: string;
  barColor: string;
}

export const SOURCE_META_MAP: Record<string, SourceMeta> = {
  google: {
    key: 'google',
    label: 'গুগল সার্চ ও গুগল নিউজ',
    badgeColor: 'bg-blue-100 text-blue-800 dark:bg-blue-950/70 dark:text-blue-300',
    barColor: 'bg-blue-600',
  },
  facebook: {
    key: 'facebook',
    label: 'ফেসবুক',
    badgeColor: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300',
    barColor: 'bg-indigo-600',
  },
  instagram: {
    key: 'instagram',
    label: 'ইনস্টাগ্রাম',
    badgeColor: 'bg-pink-100 text-pink-800 dark:bg-pink-950/70 dark:text-pink-300',
    barColor: 'bg-pink-600',
  },
  tiktok: {
    key: 'tiktok',
    label: 'টিকটক',
    badgeColor: 'bg-stone-900 text-white dark:bg-stone-700 dark:text-stone-100',
    barColor: 'bg-stone-800 dark:bg-stone-400',
  },
  twitter: {
    key: 'twitter',
    label: 'এক্স (টুইটার)',
    badgeColor: 'bg-sky-100 text-sky-800 dark:bg-sky-950/70 dark:text-sky-300',
    barColor: 'bg-sky-500',
  },
  youtube: {
    key: 'youtube',
    label: 'ইউটিউব',
    badgeColor: 'bg-red-100 text-red-800 dark:bg-red-950/70 dark:text-red-300',
    barColor: 'bg-red-600',
  },
  whatsapp: {
    key: 'whatsapp',
    label: 'হোয়াটসঅ্যাপ',
    badgeColor: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300',
    barColor: 'bg-emerald-600',
  },
  telegram: {
    key: 'telegram',
    label: 'টেলিগ্রাম',
    badgeColor: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-950/70 dark:text-cyan-300',
    barColor: 'bg-cyan-600',
  },
  bing: {
    key: 'bing',
    label: 'বিং / ইয়াহু / ডাকডাকগো',
    badgeColor: 'bg-teal-100 text-teal-800 dark:bg-teal-950/70 dark:text-teal-300',
    barColor: 'bg-teal-600',
  },
  linkedin: {
    key: 'linkedin',
    label: 'লিংকডইন',
    badgeColor: 'bg-blue-100 text-blue-900 dark:bg-blue-950/70 dark:text-blue-200',
    barColor: 'bg-blue-800',
  },
  threads: {
    key: 'threads',
    label: 'থ্রেডস',
    badgeColor: 'bg-neutral-200 text-neutral-900 dark:bg-neutral-800 dark:text-neutral-200',
    barColor: 'bg-neutral-600',
  },
  reddit: {
    key: 'reddit',
    label: 'রেডিট',
    badgeColor: 'bg-orange-100 text-orange-800 dark:bg-orange-950/70 dark:text-orange-300',
    barColor: 'bg-orange-600',
  },
  flipboard: {
    key: 'flipboard',
    label: 'ফ্লিপবোর্ড',
    badgeColor: 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300',
    barColor: 'bg-rose-600',
  },
  substack: {
    key: 'substack',
    label: 'সাবস্ট্যাক',
    badgeColor: 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300',
    barColor: 'bg-amber-600',
  },
  quora: {
    key: 'quora',
    label: 'কোরা',
    badgeColor: 'bg-red-100 text-red-900 dark:bg-red-950/70 dark:text-red-300',
    barColor: 'bg-red-700',
  },
  direct: {
    key: 'direct',
    label: 'সরাসরি ভিজিট',
    badgeColor: 'bg-amber-100 text-amber-900 dark:bg-amber-950/70 dark:text-amber-300',
    barColor: 'bg-amber-500',
  },
  other: {
    key: 'other',
    label: 'অন্যান্য রেফারাল ডোমেইন',
    badgeColor: 'bg-purple-100 text-purple-800 dark:bg-purple-950/70 dark:text-purple-300',
    barColor: 'bg-purple-600',
  },
};

export function getSourceMeta(sourceKey: string): SourceMeta {
  return (
    SOURCE_META_MAP[sourceKey] || {
      key: sourceKey,
      label: sourceKey,
      badgeColor: 'bg-stone-100 text-stone-800 dark:bg-stone-800 dark:text-stone-200',
      barColor: 'bg-stone-600',
    }
  );
}
