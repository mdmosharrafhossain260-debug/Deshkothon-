import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ExternalLink,
  Pause,
  Play,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useFirebase } from '../contexts/FirebaseContext';
import { useLanguage } from '../contexts/LanguageContext';
import type { AdSlot } from '../types/news';
import { cleanAdHeadline, resolveAdImageUrl } from '../utils/adAssets';
import { sanitizeAdHref } from '../utils/adNetworks';
import { AdNetworkEmbed } from './AdNetworkEmbed';
import defaultNotifyThumb1 from '../assets/images/hero_dhaka_metro_1795069583224.jpg';
import defaultNotifyThumb2 from '../assets/images/tech_dhaka_lab_1795069582524.jpg';
import defaultVideoPoster from '../assets/images/business_chattogram_port_1795069583082.jpg';

const trackedSpecialImpressions = new Set<string>();

function extractYouTubeId(url: string): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    if (u.hostname.includes('youtu.be')) {
      return u.pathname.replace(/^\//, '').split('/')[0] || null;
    }
    if (u.hostname.includes('youtube.com')) {
      if (u.pathname.startsWith('/shorts/')) {
        return u.pathname.replace('/shorts/', '').split('/')[0] || null;
      }
      if (u.pathname.startsWith('/embed/')) {
        return u.pathname.replace('/embed/', '').split('/')[0] || null;
      }
      return u.searchParams.get('v');
    }
  } catch {
    return null;
  }
  return null;
}

function isDirectVideoUrl(url: string): boolean {
  if (!url) return false;
  const clean = url.split('?')[0].toLowerCase();
  return (
    clean.endsWith('.mp4') ||
    clean.endsWith('.webm') ||
    clean.endsWith('.ogg') ||
    clean.endsWith('.mov') ||
    clean.endsWith('.m4v') ||
    url.startsWith('data:video/')
  );
}

const NOTIFY_DEFS = [
  {
    id: 'AD-NOTIFY',
    position: 'notification_popup',
    badgeBn: 'নোটিফিকেশন ১',
    badgeEn: 'Notification 1',
    defaultHeadlineBn:
      'সংবাদী-তে বিজ্ঞাপন ও স্পনসরশিপের মাধ্যমে আপনার ব্র্যান্ড পৌঁছে দিন লক্ষ পাঠকের কাছে!',
    defaultHeadlineEn:
      'Reach hundreds of thousands of readers through advertising and sponsorship on Sangbadi!',
    defaultThumb: defaultNotifyThumb1,
  },
  {
    id: 'AD-NOTIFY-2',
    position: 'notification_popup_2',
    badgeBn: 'নোটিফিকেশন ২',
    badgeEn: 'Notification 2',
    defaultHeadlineBn:
      'সর্বশেষ ব্রেকিং আপডেট ও বিশেষ কর্পোরেট বিজ্ঞাপনের জন্য সংবাদীর সাথে যুক্ত থাকুন!',
    defaultHeadlineEn:
      'Stay connected with Sangbadi for breaking updates and exclusive corporate campaigns!',
    defaultThumb: defaultNotifyThumb2,
  },
] as const;

export function NotificationAd({
  adSlots,
  routeKey,
  onNavigateContact,
}: {
  adSlots: AdSlot[];
  routeKey: string;
  onNavigateContact: () => void;
}) {
  const { trackAnalyticsEvent, adSlotsReady } = useFirebase();
  const { ui, t } = useLanguage();
  const [dismissedIds, setDismissedIds] = useState<Record<string, boolean>>({});
  const [ready, setReady] = useState(false);

  // Reset and show both notifications on every page visit/navigation
  useEffect(() => {
    setDismissedIds({});
    setReady(false);
    const timer = setTimeout(() => setReady(true), 800);
    return () => clearTimeout(timer);
  }, [routeKey]);

  const activeItems = useMemo(() => {
    if (!adSlotsReady) return [];
    return NOTIFY_DEFS.map((def) => {
      const slot = adSlots.find((s) => s.id === def.id || s.position === def.position);
      const isEnabled = slot ? slot.isEnabled !== false : true;
      return {
        ...def,
        slot,
        isEnabled,
        isVisible: ready && !dismissedIds[def.id] && isEnabled,
      };
    }).filter((item) => item.isVisible);
  }, [adSlots, adSlotsReady, ready, dismissedIds]);

  useEffect(() => {
    if (activeItems.length === 0) return;
    const currentPath = typeof window !== 'undefined' ? window.location.pathname : '/';
    if (currentPath === '/admin') return;
    activeItems.forEach((item) => {
      const trackKey = `${item.id}:${routeKey}`;
      if (trackedSpecialImpressions.has(trackKey)) return;
      trackedSpecialImpressions.add(trackKey);
      trackAnalyticsEvent({
        eventType: 'ad_impression',
        path: currentPath,
        slotId: item.id,
      });
    });
  }, [activeItems, routeKey, trackAnalyticsEvent]);

  if (activeItems.length === 0) return null;

  const dismissOne = (id: string) => {
    setDismissedIds((prev) => ({ ...prev, [id]: true }));
  };

  return (
    <div
      className="fixed bottom-14 sm:bottom-16 right-3 sm:right-5 z-[45] flex flex-col items-end gap-2.5 max-w-[calc(100vw-24px)] print:hidden"
      role="region"
      aria-label={ui('নোটিফিকেশন বিজ্ঞাপন', 'Notification Advertisement')}
    >
      {activeItems.map((item) => {
        const hasNetworkCode = Boolean(
          item.slot?.adNetwork &&
            item.slot.adNetwork !== 'custom' &&
            (item.slot.desktopCode?.trim() || item.slot.mobileCode?.trim())
        );
        const headline = cleanAdHeadline(
          item.slot?.adText ? t(item.slot.adText) : '',
          ui(item.defaultHeadlineBn, item.defaultHeadlineEn)
        );
        const thumbUrl = resolveAdImageUrl(item.slot?.imageUrl, item.defaultThumb);
        const targetUrl = sanitizeAdHref(item.slot?.targetUrl?.trim() || '#contact');
        const isExternal = targetUrl.startsWith('http');

        const handleClick = () => {
          trackAnalyticsEvent({
            eventType: 'ad_click',
            path: typeof window !== 'undefined' ? window.location.pathname : '/',
            slotId: item.id,
          });
          if (!isExternal) {
            onNavigateContact();
            dismissOne(item.id);
          }
        };

        return (
          <div
            key={`${item.id}-${routeKey}`}
            className="relative bg-white dark:bg-[#171b24] border border-stone-200 dark:border-stone-700 rounded-md shadow-2xl overflow-hidden transition-all duration-300 w-[min(calc(100vw-24px),320px)] aspect-[320/50]"
          >
            <button
              type="button"
              onClick={() => dismissOne(item.id)}
              className="absolute top-1 right-1 z-20 p-1 rounded-full bg-stone-900/75 hover:bg-rose-800 text-white transition-colors cursor-pointer"
              aria-label={ui('বন্ধ করুন', 'Close')}
              title={ui('বন্ধ করুন', 'Close')}
            >
              <X className="w-3 h-3" />
            </button>

            {hasNetworkCode && item.slot ? (
              <div className="w-full h-full">
                <AdNetworkEmbed slot={item.slot} compact scaleToFit skipImpressionTrack />
              </div>
            ) : (
              <div className="w-full h-full px-1.5 pr-6 flex items-center gap-2">
                <div className="w-10 h-9 rounded-sm overflow-hidden bg-stone-100 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 shrink-0">
                  <img
                    src={thumbUrl}
                    alt={headline}
                    onError={(e) => {
                      e.currentTarget.src = item.defaultThumb;
                    }}
                    className="w-full h-full object-cover"
                  />
                </div>

                <p className="flex-1 min-w-0 text-[11px] font-serif font-bold text-stone-900 dark:text-stone-100 leading-tight line-clamp-2">
                  <span className="text-[9px] uppercase tracking-wider font-sans text-stone-400 mr-1.5">
                    {ui('বিজ্ঞাপন', 'Ad')} ·
                  </span>
                  {headline}
                </p>

                {isExternal ? (
                  <a
                    href={targetUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={handleClick}
                    className="inline-flex items-center gap-1 px-2 py-1 bg-rose-900 hover:bg-rose-800 text-white text-[10px] font-bold rounded transition-colors cursor-pointer shrink-0"
                  >
                    <span>{ui('দেখুন', 'View')}</span>
                    <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={handleClick}
                    className="inline-flex items-center gap-1 px-2 py-1 bg-rose-900 hover:bg-rose-800 text-white text-[10px] font-bold rounded transition-colors cursor-pointer shrink-0"
                  >
                    <span>{ui('দেখুন', 'View')}</span>
                    <ExternalLink className="w-2.5 h-2.5" />
                  </button>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function EntryVideoAd({
  adSlots,
  routeKey,
  onNavigateContact,
}: {
  adSlots: AdSlot[];
  routeKey: string;
  onNavigateContact: () => void;
}) {
  const { trackAnalyticsEvent, adSlotsReady } = useFirebase();
  const { ui, t } = useLanguage();
  const [dismissed, setDismissed] = useState(false);
  const [muted, setMuted] = useState(true);
  const [playing, setPlaying] = useState(true);
  const [progress, setProgress] = useState(0);
  const [networkAdLoaded, setNetworkAdLoaded] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    setDismissed(false);
    setProgress(0);
    setPlaying(true);
    setNetworkAdLoaded(false);
  }, [routeKey]);

  const slot = adSlots.find(
    (s) => s.id === 'AD-VIDEO-ENTRY' || s.position === 'entry_video_overlay'
  );
  const isEnabled = Boolean(slot && slot.isEnabled !== false);
  const mediaUrl = slot?.imageUrl?.trim() || '';
  const youtubeId = useMemo(() => extractYouTubeId(mediaUrl), [mediaUrl]);
  const isMp4 = useMemo(() => isDirectVideoUrl(mediaUrl), [mediaUrl]);
  const hasNetworkCode = Boolean(
    slot?.adNetwork &&
      slot.adNetwork !== 'custom' &&
      (slot.desktopCode?.trim() || slot.mobileCode?.trim())
  );
  // Show entry video ad only after Firestore adSlots resolve AND an actual network code or media URL is configured
  const hasConfiguredAd = hasNetworkCode || Boolean(mediaUrl);
  const isVisible = adSlotsReady && !dismissed && isEnabled && hasConfiguredAd;

  const title = slot?.adText?.trim()
    ? t(slot.adText.trim())
    : ui(
        'সংবাদী ডিজিটাল ভিডিও স্পনসরশিপ — আপনার ব্র্যান্ডের ভিডিও বিজ্ঞাপন দেখান সরাসরি প্রথম পাতায়',
        'Sangbadi Digital Video Sponsorship — Showcase your brand video ad directly on the front page'
      );
  const targetUrl = sanitizeAdHref(slot?.targetUrl?.trim() || '#contact');
  const isExternal = targetUrl.startsWith('http');

  // Ensure network video ad container reveals smoothly once iframe loads (or max 1.5s fallback)
  useEffect(() => {
    if (!isVisible || !hasNetworkCode) return;
    setNetworkAdLoaded(false);
    const timer = setTimeout(() => setNetworkAdLoaded(true), 1500);
    return () => clearTimeout(timer);
  }, [isVisible, hasNetworkCode, routeKey, slot?.desktopCode, slot?.mobileCode]);

  useEffect(() => {
    if (!isVisible) return;
    const currentPath = typeof window !== 'undefined' ? window.location.pathname : '/';
    if (currentPath === '/admin') return;
    const key = `AD-VIDEO-ENTRY:${routeKey}`;
    if (trackedSpecialImpressions.has(key)) return;
    trackedSpecialImpressions.add(key);
    trackAnalyticsEvent({
      eventType: 'ad_impression',
      path: currentPath,
      slotId: 'AD-VIDEO-ENTRY',
    });
  }, [isVisible, routeKey, trackAnalyticsEvent]);

  // Smooth simulated video progress for animated promo when admin supplies a custom poster image
  useEffect(() => {
    if (!isVisible || hasNetworkCode || youtubeId || isMp4 || !playing) return;
    const interval = setInterval(() => {
      setProgress((prev) => (prev >= 100 ? 0 : prev + 1.25));
    }, 180);
    return () => clearInterval(interval);
  }, [isVisible, hasNetworkCode, youtubeId, isMp4, playing]);

  const togglePlay = () => {
    if (videoRef.current) {
      if (videoRef.current.paused) {
        void videoRef.current.play();
        setPlaying(true);
      } else {
        videoRef.current.pause();
        setPlaying(false);
      }
      return;
    }
    setPlaying((p) => !p);
  };

  const toggleMute = () => {
    if (videoRef.current) {
      videoRef.current.muted = !videoRef.current.muted;
      setMuted(videoRef.current.muted);
      return;
    }
    setMuted((m) => !m);
  };

  if (!isVisible) return null;

  const handleCtaClick = () => {
    trackAnalyticsEvent({
      eventType: 'ad_click',
      path: typeof window !== 'undefined' ? window.location.pathname : '/',
      slotId: 'AD-VIDEO-ENTRY',
    });
    if (!isExternal) {
      onNavigateContact();
      setDismissed(true);
    }
  };

  const posterImage =
    !isMp4 && !youtubeId && mediaUrl
      ? resolveAdImageUrl(mediaUrl, defaultVideoPoster)
      : defaultVideoPoster;

  const currentSec = Math.round((progress / 100) * 15);
  const stageReady = !hasNetworkCode || networkAdLoaded;

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/75 backdrop-blur-sm print:hidden transition-opacity duration-200 ${
        stageReady ? 'opacity-100' : 'opacity-0 pointer-events-none'
      }`}
      role="dialog"
      aria-modal="true"
      aria-label={ui('ভিডিও বিজ্ঞাপন', 'Video Advertisement')}
    >
      <div className="relative w-[min(92vw,max(50vw,340px),88.8vh)] bg-stone-950 border border-stone-700 rounded-md shadow-2xl overflow-hidden text-white">
        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="absolute top-2 right-2 z-30 w-7 h-7 rounded-full bg-black/75 hover:bg-rose-800 text-white flex items-center justify-center transition-colors cursor-pointer"
          aria-label={ui('বন্ধ করুন', 'Close')}
          title={ui('বন্ধ করুন', 'Close')}
        >
          <X className="w-4 h-4" />
        </button>

        {/* 300x250 Aspect-Ratio Video Stage scaled to Half-Screen */}
        {hasNetworkCode && slot ? (
          <div className="w-full aspect-[300/250] bg-stone-950">
            <AdNetworkEmbed
              slot={slot}
              scaleToFit
              skipImpressionTrack
              onLoad={() => setNetworkAdLoaded(true)}
            />
          </div>
        ) : (
        <div className="relative w-full aspect-[300/250] bg-black overflow-hidden">
          {youtubeId ? (
            <iframe
              src={`https://www.youtube.com/embed/${youtubeId}?autoplay=1&mute=1&playsinline=1&rel=0`}
              title={title}
              className="w-full h-full border-0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          ) : isMp4 ? (
            <video
              ref={videoRef}
              src={mediaUrl}
              autoPlay
              muted={muted}
              loop
              playsInline
              onTimeUpdate={(e) => {
                const v = e.currentTarget;
                if (v.duration > 0) setProgress((v.currentTime / v.duration) * 100);
              }}
              className="w-full h-full object-cover"
            />
          ) : (
            /* Animated Video Promo Player fallback when admin uses image or default spot */
            <div className="relative w-full h-full overflow-hidden">
              <img
                src={posterImage}
                alt={title}
                onError={(e) => {
                  e.currentTarget.src = defaultVideoPoster;
                }}
                className={`w-full h-full object-cover transition-transform duration-[6000ms] ease-out ${
                  playing ? 'scale-110' : 'scale-100'
                }`}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/45 to-black/25 flex flex-col justify-end p-5 sm:p-7">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-amber-300 mb-1.5">
                  <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                  <span>{ui('স্পনসরড ভিডিও বিজ্ঞাপন · সংবাদী', 'SPONSORED ADVERTISEMENT · Sangbadi')}</span>
                </span>
                <h3 className="text-lg sm:text-2xl font-bold font-serif text-white leading-snug max-w-xl">
                  {title}
                </h3>
              </div>
            </div>
          )}

          {/* Custom Controls for Direct Video & Animated Promo */}
          {!youtubeId && (
            <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/90 to-transparent px-3.5 pb-2.5 pt-6 space-y-2">
              <div className="w-full h-1 bg-white/25 rounded-full overflow-hidden">
                <div
                  className="h-full bg-rose-600 transition-all duration-150"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={togglePlay}
                    className="p-1.5 rounded bg-white/15 hover:bg-white/25 text-white cursor-pointer"
                    aria-label={playing ? ui('বিরতি', 'Pause') : ui('চালু করুন', 'Play')}
                  >
                    {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={toggleMute}
                    className="p-1.5 rounded bg-white/15 hover:bg-white/25 text-white cursor-pointer"
                    aria-label={muted ? ui('শব্দ চালু করুন', 'Unmute') : ui('শব্দ বন্ধ করুন', 'Mute')}
                  >
                    {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                  </button>
                  {!isMp4 && (
                    <span className="text-[11px] text-stone-300 font-mono tabular-nums">
                      0:{String(currentSec).padStart(2, '0')} / 0:15
                    </span>
                  )}
                </div>
                <span className="text-[10px] text-amber-300 font-semibold">
                  {muted
                    ? ui('সাউন্ড বন্ধ (ট্যাপ করে চালু করুন)', 'Sound off (tap to unmute)')
                    : ui('সাউন্ড চালু', 'Sound on')}
                </span>
              </div>
            </div>
          )}
        </div>
        )}

        {/* Bottom CTA Footer */}
        {!hasNetworkCode && (
        <div className="px-4 py-3 bg-stone-900 border-t border-stone-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs sm:text-sm font-serif font-semibold text-stone-100 line-clamp-2">
            {title}
          </p>
          <div className="flex items-center gap-2 shrink-0">
            {isExternal ? (
              <a
                href={targetUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={handleCtaClick}
                className="px-4 py-2 bg-rose-800 hover:bg-rose-700 text-white text-xs font-bold rounded flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <span>{ui('বিস্তারিত জানুন', 'Learn More')}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            ) : (
              <button
                type="button"
                onClick={handleCtaClick}
                className="px-4 py-2 bg-rose-800 hover:bg-rose-700 text-white text-xs font-bold rounded flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <span>{ui('বিস্তারিত জানুন', 'Learn More')}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
        )}
      </div>
    </div>
  );
}
