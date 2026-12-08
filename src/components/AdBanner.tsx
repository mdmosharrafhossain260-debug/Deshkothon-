import { useEffect, useState } from 'react';
import { ExternalLink, X } from 'lucide-react';
import { useFirebase } from '../contexts/FirebaseContext';
import { useLanguage } from '../contexts/LanguageContext';
import type { AdSlot } from '../types/news';
import { cleanAdHeadline, resolveAdImageUrl } from '../utils/adAssets';
import { sanitizeAdHref } from '../utils/adNetworks';
import { AdNetworkEmbed } from './AdNetworkEmbed';
import imgBusiness from '../assets/images/business_chattogram_port_1795069583082.jpg';
import imgMetro from '../assets/images/hero_dhaka_metro_1795069583224.jpg';
import imgSummit from '../assets/images/international_summit_1795069582862.jpg';
import imgParliament from '../assets/images/politics_parliament_1795069582288.jpg';
import imgCricket from '../assets/images/sports_cricket_1795069582822.jpg';
import imgTech from '../assets/images/tech_dhaka_lab_1795069582524.jpg';

const trackedSlotImpressions = new Set<string>();

const FALLBACK_AD_IMAGES: Record<string, { imageUrl: string; alt: string; targetUrl: string }> = {
  'AD-01': {
    imageUrl: imgBusiness,
    alt: 'সংবাদী বাণিজ্যিক প্রচারণা',
    targetUrl: '#contact',
  },
  'AD-SINGLE-TOP': {
    imageUrl: imgMetro,
    alt: 'বিশেষ স্পনসরড ব্যানার · সংবাদী',
    targetUrl: '#contact',
  },
  'AD-SINGLE-TITLE': {
    imageUrl: imgTech,
    alt: 'ডিজিটাল বাংলাদেশ ও প্রযুক্তি সেবা',
    targetUrl: '#contact',
  },
  'AD-10': {
    imageUrl: imgBusiness,
    alt: 'ইন-আর্টিকেল বিজ্ঞাপন · সংবাদী',
    targetUrl: '#contact',
  },
  'AD-15': {
    imageUrl: imgParliament,
    alt: 'সংবাদী কর্পোরেট বিজ্ঞাপন',
    targetUrl: '#contact',
  },
  'AD-CAT-TOP': {
    imageUrl: imgBusiness,
    alt: 'বিভাগীয় শীর্ষ বিজ্ঞাপন · সংবাদী',
    targetUrl: '#contact',
  },
  'AD-CAT-ROW': {
    imageUrl: imgTech,
    alt: 'সংবাদী বাণিজ্যিক প্রদর্শনী',
    targetUrl: '#contact',
  },
  'AD-LATEST-TOP': {
    imageUrl: imgMetro,
    alt: 'সর্বশেষ সংবাদ স্পন্সর · সংবাদী',
    targetUrl: '#contact',
  },
  'AD-LATEST-ROW': {
    imageUrl: imgCricket,
    alt: 'সংবাদী ব্র্যান্ড পার্টনার',
    targetUrl: '#contact',
  },
  'AD-FOOTER-MID': {
    imageUrl: imgSummit,
    alt: 'সংবাদী-তে বিজ্ঞাপন দিয়ে আপনার ব্র্যান্ড পৌঁছে দিন লক্ষ পাঠকের কাছে',
    targetUrl: '#contact',
  },
  'AD-11': {
    imageUrl: imgTech,
    alt: 'স্মার্ট টেক ও ক্যারিয়ার সেবা',
    targetUrl: '#contact',
  },
  'AD-21': {
    imageUrl: imgCricket,
    alt: 'স্টিকি সাইডবার বিজ্ঞাপন ২ · সংবাদী',
    targetUrl: '#contact',
  },
  'AD-23': {
    imageUrl: imgBusiness,
    alt: 'স্টিকি সাইডবার বিজ্ঞাপন ১ · সংবাদী',
    targetUrl: '#contact',
  },
  'AD-STICKY': {
    imageUrl: imgMetro,
    alt: 'সংবাদী-র সাথে আপনার ব্র্যান্ডের ডিজিটাল প্রসার নিশ্চিত করুন',
    targetUrl: '#contact',
  },
};

export function AdBanner({
  slotId,
  adSlots,
  className = '',
}: {
  slotId: string;
  adSlots: AdSlot[];
  className?: string;
}) {
  const { trackAnalyticsEvent, adSlotsReady } = useFirebase();
  const { ui, t } = useLanguage();
  const slot = adSlots.find((s) => s.id === slotId);
  const [imgFailed, setImgFailed] = useState(false);

  const isVisible = !(slot && slot.isEnabled === false);

  useEffect(() => {
    if (!adSlotsReady || !isVisible) return;
    const currentPath = typeof window !== 'undefined' ? window.location.pathname : '/';
    if (currentPath === '/admin') return;
    const key = `${slotId}:${currentPath}`;
    if (trackedSlotImpressions.has(key)) return;
    trackedSlotImpressions.add(key);
    trackAnalyticsEvent({
      eventType: 'ad_impression',
      path: currentPath,
      slotId,
    });
  }, [adSlotsReady, isVisible, slotId, trackAnalyticsEvent]);

  if (!isVisible) return null;

  const isSidebar =
    slot?.position?.includes('sidebar') ||
    slotId.includes('SIDEBAR') ||
    ['AD-11', 'AD-21', 'AD-22', 'AD-23'].includes(slotId);

  const ratioContainerClass = isSidebar
    ? 'max-w-[300px] w-full aspect-[300/250]'
    : 'max-w-[728px] w-full aspect-[728/90]';

  if (!adSlotsReady) {
    return (
      <div className={`mt-0 mb-2 ad-banner w-full flex flex-col items-center ${className}`}>
        <div
          className={`${ratioContainerClass} rounded-xs bg-stone-100/70 dark:bg-stone-900/50`}
          aria-hidden="true"
        />
      </div>
    );
  }

  const hasNetworkCode = Boolean(
    slot &&
      slot.adNetwork &&
      slot.adNetwork !== 'custom' &&
      (slot.desktopCode?.trim() || slot.mobileCode?.trim())
  );

  if (hasNetworkCode && slot) {
    return (
      <div className={`mt-0 mb-2 ad-banner w-full flex flex-col items-center ${className}`}>
        <span className="text-[9px] uppercase tracking-widest text-stone-400 dark:text-stone-500 mb-0.5 select-none">
          {ui('বিজ্ঞাপন', 'Advertisement')}
        </span>
        <div className={`${ratioContainerClass} overflow-hidden`}>
          <AdNetworkEmbed slot={slot} skipImpressionTrack />
        </div>
      </div>
    );
  }

  const fallback = FALLBACK_AD_IMAGES[slotId] || {
    imageUrl: isSidebar ? imgTech : imgBusiness,
    alt: 'সংবাদী প্রচারণা',
    targetUrl: '#contact',
  };

  const resolvedUrl = !imgFailed
    ? resolveAdImageUrl(slot?.imageUrl, fallback.imageUrl)
    : fallback.imageUrl;
  const fallbackClean = cleanAdHeadline(fallback.alt, 'সংবাদী-তে আপনার ব্র্যান্ডের বিজ্ঞাপন দিন');
  const label = cleanAdHeadline(slot?.adText ? t(slot.adText) : '', t(fallbackClean));
  const href = sanitizeAdHref(slot?.targetUrl || fallback.targetUrl);
  const isExternal = href.startsWith('http');

  return (
    <div className={`mt-0 mb-2 ad-banner w-full flex flex-col items-center ${className}`}>
      <span className="text-[9px] uppercase tracking-widest text-stone-400 dark:text-stone-500 mb-0.5 select-none">
        {ui('বিজ্ঞাপন', 'Advertisement')}
      </span>
      <div className={`${ratioContainerClass} overflow-hidden rounded-xs`}>
        <a
          href={isExternal ? href : '#'}
          target={isExternal ? '_blank' : undefined}
          rel={isExternal ? 'noopener noreferrer sponsored' : undefined}
          onClick={(e) => {
            trackAnalyticsEvent({
              eventType: 'ad_click',
              path: typeof window !== 'undefined' ? window.location.pathname : '/',
              slotId,
            });
            if (!isExternal) e.preventDefault();
          }}
          className="group relative w-full h-full overflow-hidden rounded-xs border border-stone-200/90 dark:border-stone-800 bg-stone-900 shadow-sm hover:shadow-md transition-all block"
        >
          <img
            src={resolvedUrl}
            alt={label}
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover opacity-90 group-hover:scale-[1.02] group-hover:opacity-100 transition-all duration-300"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-stone-950/85 via-stone-950/45 to-stone-950/20 flex items-center justify-between gap-3 px-3.5 sm:px-5">
            <p className="text-[11px] sm:text-sm font-serif font-bold text-white line-clamp-2 max-w-xl drop-shadow-xs">
              {label}
            </p>
            <span className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1 bg-rose-700 group-hover:bg-rose-600 text-white text-[10px] sm:text-xs font-bold rounded-xs transition-colors shrink-0 shadow-xs">
              <span>{ui('বিস্তারিত', 'Details')}</span>
              <ExternalLink className="w-3 h-3" />
            </span>
          </div>
        </a>
      </div>
    </div>
  );
}

export function StickyBottomAd({
  adSlots,
  onNavigateContact,
}: {
  adSlots: AdSlot[];
  onNavigateContact: () => void;
}) {
  const { trackAnalyticsEvent, adSlotsReady } = useFirebase();
  const { ui, t } = useLanguage();
  const [dismissed, setDismissed] = useState(false);
  const slot =
    adSlots.find((s) => s.id === 'AD-STICKY' || s.position === 'sticky_bottom') ||
    adSlots.find((s) => s.id === 'AD-08' || s.position === 'home_bottom');

  const isVisible = adSlotsReady && !dismissed && Boolean(slot && slot.isEnabled);

  useEffect(() => {
    if (!isVisible || !slot) return;
    const currentPath = typeof window !== 'undefined' ? window.location.pathname : '/';
    if (currentPath === '/admin') return;
    const key = `${slot.id}:${currentPath}`;
    if (trackedSlotImpressions.has(key)) return;
    trackedSlotImpressions.add(key);
    trackAnalyticsEvent({
      eventType: 'ad_impression',
      path: currentPath,
      slotId: slot.id,
    });
  }, [isVisible, slot, trackAnalyticsEvent]);

  if (!isVisible || !slot) return null;

  const hasNetworkCode = Boolean(
    slot.adNetwork &&
      slot.adNetwork !== 'custom' &&
      (slot.desktopCode?.trim() || slot.mobileCode?.trim())
  );

  const safeHref = sanitizeAdHref(slot.targetUrl);
  const isExternal = safeHref.startsWith('http');

  const handleStickyClick = () => {
    trackAnalyticsEvent({
      eventType: 'ad_click',
      path: typeof window !== 'undefined' ? window.location.pathname : '/',
      slotId: slot.id,
    });
    if (!isExternal) {
      onNavigateContact();
    }
  };

  if (hasNetworkCode) {
    return (
      <div className="fixed bottom-0 left-0 right-0 z-40 bg-transparent px-2 py-1 print:hidden pointer-events-none">
        <div className="max-w-[728px] w-full aspect-[728/90] mx-auto relative pointer-events-auto shadow-2xl">
          <AdNetworkEmbed slot={slot} compact skipImpressionTrack />
          <button
            type="button"
            onClick={() => setDismissed(true)}
            className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-stone-900/90 text-white hover:bg-rose-800 flex items-center justify-center shadow cursor-pointer"
            title={ui('বন্ধ করুন', 'Close')}
            aria-label={ui('বন্ধ করুন', 'Close')}
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      </div>
    );
  }

  const stickyThumbUrl = slot.imageUrl ? resolveAdImageUrl(slot.imageUrl, imgMetro) : '';
  const stickyLabel = cleanAdHeadline(
    slot.adText ? t(slot.adText) : '',
    ui(
      'সংবাদী-র সাথে আপনার ব্র্যান্ডের ডিজিটাল প্রসার নিশ্চিত করুন',
      'Grow your brand digitally with Sangbadi'
    )
  );

  return (
    <div className="fixed bottom-0 left-0 right-0 z-40 px-2 py-1 print:hidden pointer-events-none">
      <div className="max-w-[728px] w-full aspect-[728/90] mx-auto relative pointer-events-auto bg-stone-900/95 text-white border border-stone-700 shadow-2xl rounded-xs overflow-hidden flex items-center justify-between gap-2 px-3">
        <span className="text-[9px] uppercase tracking-wider text-stone-400 shrink-0 hidden sm:inline">
          {ui('বিজ্ঞাপন', 'Ad')}
        </span>
        {isExternal ? (
          <a
            href={safeHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={handleStickyClick}
            className="flex items-center gap-3 overflow-hidden flex-1 h-full group text-left cursor-pointer"
          >
            {stickyThumbUrl && (
              <img
                src={stickyThumbUrl}
                alt={stickyLabel}
                onError={(e) => {
                  e.currentTarget.src = imgMetro;
                }}
                className="h-[75%] aspect-[16/10] object-cover rounded shrink-0"
              />
            )}
            <span className="text-xs sm:text-sm text-stone-100 group-hover:text-amber-300 font-semibold truncate">
              {stickyLabel}
            </span>
          </a>
        ) : (
          <button
            type="button"
            onClick={handleStickyClick}
            className="flex items-center gap-3 overflow-hidden flex-1 h-full group text-left cursor-pointer"
          >
            {stickyThumbUrl && (
              <img
                src={stickyThumbUrl}
                alt={stickyLabel}
                onError={(e) => {
                  e.currentTarget.src = imgMetro;
                }}
                className="h-[75%] aspect-[16/10] object-cover rounded shrink-0"
              />
            )}
            <span className="text-xs sm:text-sm text-stone-100 group-hover:text-amber-300 font-semibold truncate">
              {stickyLabel}
            </span>
          </button>
        )}
        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="p-1 text-stone-300 hover:text-white rounded hover:bg-stone-800 transition-colors cursor-pointer shrink-0"
          title={ui('বন্ধ করুন', 'Close')}
          aria-label={ui('বন্ধ করুন', 'Close')}
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
