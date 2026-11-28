import { useEffect, useState } from 'react';
import { ExternalLink, X } from 'lucide-react';
import { useFirebase } from '../contexts/FirebaseContext';
import { useLanguage } from '../contexts/LanguageContext';
import type { AdSlot } from '../types/news';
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
    alt: 'দেশকথন বাণিজ্যিক প্রচারণা',
    targetUrl: '#contact',
  },
  'AD-SINGLE-TOP': {
    imageUrl: imgMetro,
    alt: 'বিশেষ স্পনসরড ব্যানার · দেশকথন',
    targetUrl: '#contact',
  },
  'AD-SINGLE-TITLE': {
    imageUrl: imgTech,
    alt: 'ডিজিটাল বাংলাদেশ ও প্রযুক্তি সেবা',
    targetUrl: '#contact',
  },
  'AD-10': {
    imageUrl: imgBusiness,
    alt: 'ইন-আর্টিকেল বিজ্ঞাপন · দেশকথন',
    targetUrl: '#contact',
  },
  'AD-15': {
    imageUrl: imgParliament,
    alt: 'দেশকথন কর্পোরেট বিজ্ঞাপন',
    targetUrl: '#contact',
  },
  'AD-CAT-TOP': {
    imageUrl: imgBusiness,
    alt: 'বিভাগীয় শীর্ষ বিজ্ঞাপন · দেশকথন',
    targetUrl: '#contact',
  },
  'AD-CAT-ROW': {
    imageUrl: imgTech,
    alt: 'দেশকথন বাণিজ্যিক প্রদর্শনী',
    targetUrl: '#contact',
  },
  'AD-LATEST-TOP': {
    imageUrl: imgMetro,
    alt: 'সর্বশেষ সংবাদ স্পন্সর · দেশকথন',
    targetUrl: '#contact',
  },
  'AD-LATEST-ROW': {
    imageUrl: imgCricket,
    alt: 'দেশকথন ব্র্যান্ড পার্টনার',
    targetUrl: '#contact',
  },
  'AD-FOOTER-MID': {
    imageUrl: imgSummit,
    alt: 'দেশকথন-এ বিজ্ঞাপন দিয়ে আপনার ব্র্যান্ড পৌঁছে দিন লক্ষ পাঠকের কাছে',
    targetUrl: '#contact',
  },
  'AD-11': {
    imageUrl: imgTech,
    alt: 'স্মার্ট টেক ও ক্যারিয়ার সেবা',
    targetUrl: '#contact',
  },
  'AD-21': {
    imageUrl: imgCricket,
    alt: 'স্টিকি সাইডবার বিজ্ঞাপন ২ · দেশকথন',
    targetUrl: '#contact',
  },
  'AD-23': {
    imageUrl: imgBusiness,
    alt: 'স্টিকি সাইডবার বিজ্ঞাপন ১ · দেশকথন',
    targetUrl: '#contact',
  },
  'AD-STICKY': {
    imageUrl: imgMetro,
    alt: 'দেশকথন-এর সাথে আপনার ব্র্যান্ডের ডিজিটাল প্রসার নিশ্চিত করুন',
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
  const { trackAnalyticsEvent } = useFirebase();
  const { ui, t } = useLanguage();
  const slot = adSlots.find((s) => s.id === slotId);
  const [imgFailed, setImgFailed] = useState(false);

  const isVisible = !(slot && slot.isEnabled === false);

  useEffect(() => {
    if (!isVisible) return;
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
  }, [isVisible, slotId, trackAnalyticsEvent]);

  if (!isVisible) return null;

  const isSidebar =
    slot?.position?.includes('sidebar') ||
    slotId.includes('SIDEBAR') ||
    ['AD-11', 'AD-21', 'AD-22', 'AD-23'].includes(slotId);

  const maxWidthClass = isSidebar ? 'max-w-[340px]' : 'max-w-[970px]';
  const hasNetworkCode = Boolean(
    slot &&
      slot.adNetwork &&
      slot.adNetwork !== 'custom' &&
      (slot.desktopCode?.trim() || slot.mobileCode?.trim())
  );

  if (hasNetworkCode && slot) {
    return (
      <div className={`mt-0 mb-2 ad-banner w-full flex flex-col items-center ${className}`}>
        <div className={`w-full ${maxWidthClass}`}>
          <AdNetworkEmbed slot={slot} />
        </div>
      </div>
    );
  }

  const fallback = FALLBACK_AD_IMAGES[slotId] || {
    imageUrl: isSidebar ? imgTech : imgBusiness,
    alt: 'বিজ্ঞাপন স্থান',
    targetUrl: '#contact',
  };

  const imageSrc = !imgFailed && slot?.imageUrl ? slot.imageUrl : fallback.imageUrl;
  const label = slot?.adText ? t(slot.adText) : t(fallback.alt);
  const href = sanitizeAdHref(slot?.targetUrl || fallback.targetUrl);
  const isExternal = href.startsWith('http');

  return (
    <div className={`mt-0 mb-2 ad-banner w-full flex flex-col items-center ${className}`}>
      <div className={`w-full ${maxWidthClass} flex flex-col items-center`}>
        <a
          href={isExternal ? href : '#'}
          target={isExternal ? '_blank' : undefined}
          rel={isExternal ? 'noopener noreferrer' : undefined}
          onClick={(e) => {
            trackAnalyticsEvent({
              eventType: 'ad_click',
              path: typeof window !== 'undefined' ? window.location.pathname : '/',
              slotId,
            });
            if (!isExternal) e.preventDefault();
          }}
          className="group relative w-full overflow-hidden rounded-xs border border-stone-200 dark:border-stone-800 bg-stone-100 dark:bg-stone-900 shadow-2xs block"
        >
          <div className={`relative w-full ${isSidebar ? 'aspect-[4/3]' : 'h-[76px] sm:h-[96px]'}`}>
            <img
              src={imageSrc}
              alt={label}
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover opacity-85 group-hover:opacity-95 transition-opacity"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-stone-950/80 via-stone-950/45 to-stone-950/20 flex items-center justify-between px-4 sm:px-6">
              <div className="space-y-0.5 max-w-xl">
                <span className="text-[10px] font-semibold tracking-wider text-amber-300 block">
                  {ui('বিজ্ঞাপন', 'Advertisement')} · {slotId}
                </span>
                <p className="text-xs sm:text-sm font-serif font-bold text-white line-clamp-1">
                  {label}
                </p>
              </div>
              <span className="hidden sm:inline-flex items-center gap-1 px-3 py-1.5 bg-rose-800 group-hover:bg-rose-700 text-white text-xs font-semibold rounded-xs transition-colors shrink-0">
                <span>{ui('বিস্তারিত', 'Details')}</span>
                <ExternalLink className="w-3 h-3" />
              </span>
            </div>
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
  const { trackAnalyticsEvent } = useFirebase();
  const { ui, t } = useLanguage();
  const [dismissed, setDismissed] = useState(false);
  const slot =
    adSlots.find((s) => s.id === 'AD-STICKY' || s.position === 'sticky_bottom') ||
    adSlots.find((s) => s.id === 'AD-08' || s.position === 'home_bottom');

  const isVisible = !dismissed && Boolean(slot && slot.isEnabled);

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
      <div className="fixed bottom-0 left-0 right-0 z-40 bg-stone-900/95 text-white border-t border-stone-700 shadow-2xl backdrop-blur-md px-3 py-1.5 transition-all print:hidden">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-2">
          <div className="flex-1 min-w-0">
            <AdNetworkEmbed slot={slot} compact className="my-0! bg-stone-950/60! border-stone-700!" />
          </div>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            className="p-1.5 text-stone-400 hover:text-white rounded hover:bg-stone-800 transition-colors cursor-pointer shrink-0"
            title={ui('বন্ধ করুন', 'Close')}
            aria-label={ui('বিজ্ঞাপন বন্ধ করুন', 'Close advertisement')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed bottom-0 left-0 right-0 z-40 bg-stone-900/95 text-white border-t border-stone-700 shadow-2xl backdrop-blur-md px-3 py-1.5 transition-all print:hidden">
      <div className="max-w-5xl mx-auto flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 overflow-hidden flex-1">
          <span className="text-[9px] bg-rose-800 text-white font-bold px-1.5 py-0.5 rounded shrink-0 uppercase tracking-widest">
            {ui('বিজ্ঞাপন', 'AD')}
          </span>
          {isExternal ? (
            <a
              href={safeHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={handleStickyClick}
              className="flex items-center gap-3 overflow-hidden group text-left cursor-pointer"
            >
              {slot.imageUrl && (
                <img
                  src={slot.imageUrl}
                  alt={ui('বিজ্ঞাপন ব্যানার', 'Advertisement banner')}
                  className="h-8 sm:h-10 w-16 object-cover rounded shrink-0"
                />
              )}
              <span className="text-xs sm:text-sm text-stone-200 group-hover:text-amber-300 font-medium truncate">
                {slot.adText
                  ? t(slot.adText)
                  : ui(
                      'দেশকথন-এর সাথে আপনার ব্র্যান্ডের ডিজিটাল প্রসার নিশ্চিত করুন',
                      'Grow your brand digitally with DeshKothon'
                    )}
              </span>
            </a>
          ) : (
            <button
              type="button"
              onClick={handleStickyClick}
              className="flex items-center gap-3 overflow-hidden group text-left cursor-pointer"
            >
              {slot.imageUrl && (
                <img
                  src={slot.imageUrl}
                  alt={ui('বিজ্ঞাপন ব্যানার', 'Advertisement banner')}
                  className="h-8 sm:h-10 w-16 object-cover rounded shrink-0"
                />
              )}
              <span className="text-xs sm:text-sm text-stone-200 group-hover:text-amber-300 font-medium truncate">
                {slot.adText
                  ? t(slot.adText)
                  : ui(
                      'দেশকথন-এর সাথে আপনার ব্র্যান্ডের ডিজিটাল প্রসার নিশ্চিত করুন',
                      'Grow your brand digitally with DeshKothon'
                    )}
              </span>
            </button>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {isExternal ? (
            <a
              href={safeHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={handleStickyClick}
              className="hidden sm:inline-flex items-center gap-1 text-[11px] font-bold text-amber-400 hover:underline px-2 py-1 bg-stone-800 rounded cursor-pointer"
            >
              <span>{ui('বিস্তারিত', 'Details')}</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          ) : (
            <button
              type="button"
              onClick={handleStickyClick}
              className="hidden sm:inline-flex items-center gap-1 text-[11px] font-bold text-amber-400 hover:underline px-2 py-1 bg-stone-800 rounded cursor-pointer"
            >
              <span>{ui('বিস্তারিত', 'Details')}</span>
              <ExternalLink className="w-3 h-3" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setDismissed(true)}
            className="p-1 text-stone-400 hover:text-white rounded hover:bg-stone-800 transition-colors cursor-pointer"
            title={ui('বন্ধ করুন', 'Close')}
            aria-label={ui('বিজ্ঞাপন বন্ধ করুন', 'Close advertisement')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
