import type { AdNetworkId } from '../types/news';

export interface AdNetworkOption {
  id: AdNetworkId;
  order?: number;
  label: string;
  shortLabel: string;
  placeholderHint: string;
  exampleCode: string;
}

export const AD_NETWORKS: AdNetworkOption[] = [
  {
    id: 'custom',
    label: 'নিজস্ব লোকাল বিজ্ঞাপন (Custom Local Ads)',
    shortLabel: 'Custom Local',
    placeholderHint: 'নিজের ছবি/ভিডিও ব্যানার, শিরোনাম এবং টার্গেট লিংক ব্যবহার করুন।',
    exampleCode: '',
  },
  {
    id: 'adsense',
    order: 1,
    label: '১. Google AdSense',
    shortLabel: 'Google AdSense',
    placeholderHint: 'আপনার Google AdSense <script> ও <ins class="adsbygoogle"> অ্যাড ইউনিট কোড এখানে পেস্ট করুন।',
    exampleCode:
      '<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-XXXXXXXXXXXX" crossorigin="anonymous"></script>\n<ins class="adsbygoogle" style="display:block" data-ad-client="ca-pub-XXXXXXXXXXXX" data-ad-slot="1234567890" data-ad-format="auto" data-full-width-responsive="true"></ins>\n<script>(adsbygoogle = window.adsbygoogle || []).push({});</script>',
  },
  {
    id: 'mediavine',
    order: 2,
    label: '২. Mediavine',
    shortLabel: 'Mediavine',
    placeholderHint: 'Mediavine প্লেসমেন্ট div বা ইউনিভার্সাল <script> কোড পেস্ট করুন।',
    exampleCode: '<div class="mv-ad-box" data-slot="leaderboard"></div>',
  },
  {
    id: 'raptive',
    order: 3,
    label: '৩. Raptive',
    shortLabel: 'Raptive',
    placeholderHint: 'Raptive (AdThrive) স্লট div বা স্ক্রিপ্ট ট্যাগ পেস্ট করুন।',
    exampleCode: '<div class="adthrive-ad" data-ad-slot="raptive-slot"></div>',
  },
  {
    id: 'adsterra',
    order: 4,
    label: '৪. Adsterra',
    shortLabel: 'Adsterra',
    placeholderHint: 'Adsterra ব্যানার বা নেটিভ ব্যানারের atOptions + invoke.js স্ক্রিপ্ট পেস্ট করুন।',
    exampleCode:
      '<script type="text/javascript">\n  atOptions = { \'key\': \'YOUR_KEY\', \'format\': \'iframe\', \'height\': 90, \'width\': 728, \'params\': {} };\n</script>\n<script type="text/javascript" src="https://www.highperformanceformat.com/YOUR_KEY/invoke.js"></script>',
  },
  {
    id: 'monetag',
    order: 5,
    label: '৫. Monetag',
    shortLabel: 'Monetag',
    placeholderHint: 'Monetag জোন ট্যাগ (<script> বা ব্যানার কন্টেইনার) পেস্ট করুন।',
    exampleCode: '<script src="https://alwingulla.com/88/tag.min.js" data-zone="YOUR_ZONE_ID" async></script>',
  },
  {
    id: 'medianet',
    order: 6,
    label: '৬. Media.net',
    shortLabel: 'Media.net',
    placeholderHint: 'Media.net কন্টেইনার <div id="..."> এবং স্ক্রিপ্ট কোড পেস্ট করুন।',
    exampleCode:
      '<div id="medianet-ad-slot"></div>\n<script type="text/javascript">\n  window._mNHandle = window._mNHandle || {};\n</script>',
  },
  {
    id: 'ezoic',
    order: 7,
    label: '৭. Ezoic',
    shortLabel: 'Ezoic',
    placeholderHint: 'Ezoic প্লেসহোল্ডার div ও ezstandalone স্ক্রিপ্ট পেস্ট করুন।',
    exampleCode: '<div id="ezoic-pub-ad-placeholder-101"></div>',
  },
  {
    id: 'propellerads',
    order: 8,
    label: '৮. PropellerAds',
    shortLabel: 'PropellerAds',
    placeholderHint: 'PropellerAds জোন স্ক্রিপ্ট কোড এখানে পেস্ট করুন।',
    exampleCode: '<script async="async" data-cfasync="false" src="https://example-zone.com/invoke.js"></script>',
  },
  {
    id: 'hilltopads',
    order: 9,
    label: '৯. HilltopAds',
    shortLabel: 'HilltopAds',
    placeholderHint: 'HilltopAds ব্যানার বা VAST/ইন-পেজ <script> কোড পেস্ট করুন।',
    exampleCode: '<script>(function(s){s.src=\'https://example-hilltop.com/tag.min.js\'})(document.createElement(\'script\'))</script>',
  },
  {
    id: 'infolinks',
    order: 10,
    label: '১০. Infolinks',
    shortLabel: 'Infolinks',
    placeholderHint: 'Infolinks Publisher ID (infolinks_pid) ও main.js স্ক্রিপ্ট কোড পেস্ট করুন।',
    exampleCode:
      '<script type="text/javascript">\n  var infolinks_pid = 1234567;\n  var infolinks_wsid = 0;\n</script>\n<script type="text/javascript" src="https://resources.infolinks.com/js/infolinks_main.js"></script>',
  },
];

export const AD_NETWORK_MAP: Record<AdNetworkId, AdNetworkOption> = AD_NETWORKS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<AdNetworkId, AdNetworkOption>
);

export function getAdNetworkOption(network?: string): AdNetworkOption {
  if (network && network in AD_NETWORK_MAP) {
    return AD_NETWORK_MAP[network as AdNetworkId];
  }
  return AD_NETWORK_MAP.custom;
}

export function sanitizeAdHref(url?: string): string {
  const raw = (url || '').trim();
  if (!raw) return '#contact';
  if (raw.startsWith('#') || raw.startsWith('/')) return raw;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    // invalid URL
  }
  return '#contact';
}

export function isValidScriptSrc(src: string): boolean {
  const trimmed = src.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('//')) return true;
  try {
    const parsed = new URL(trimmed, 'https://example.com');
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}
