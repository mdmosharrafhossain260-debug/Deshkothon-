import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  ExternalLink,
  Pause,
  Play,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useFirebase } from '../contexts/FirebaseContext';
import { useLanguage } from '../contexts/LanguageContext';
import type { AdSlot } from '../types/news';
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
      'দেশকথন-এ বিজ্ঞাপন ও স্পনসরশিপের মাধ্যমে আপনার ব্র্যান্ড পৌঁছে দিন লক্ষ পাঠকের কাছে!',
    defaultHeadlineEn:
      'Reach hundreds of thousands of readers through advertising and sponsorship on DeshKothon!',
    defaultThumb: defaultNotifyThumb1,
  },
  {
    id: 'AD-NOTIFY-2',
    position: 'notification_popup_2',
    badgeBn: 'নোটিফিকেশন ২',
    badgeEn: 'Notification 2',
    defaultHeadlineBn:
      'সর্বশেষ ব্রেকিং আপডেট ও বিশেষ কর্পোরেট বিজ্ঞাপনের জন্য দেশকথনের সাথে যুক্ত থাকুন!',
    defaultHeadlineEn:
      'Stay connected with DeshKothon for breaking updates and exclusive corporate campaigns!',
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
  const { trackAnalyticsEvent } = useFirebase();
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
  }, [adSlots, ready, dismissedIds]);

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
      className="fixed bottom-14 sm:bottom-16 right-3 sm:right-5 z-[45] flex flex-col gap-2.5 w-[calc(100vw-24px)] max-w-[350px] print:hidden"
      role="region"
      aria-label={ui('নোটিফিকেশন বিজ্ঞাপন', 'Notification Advertisement')}
    >
      {activeItems.map((item) => {
        const hasNetworkCode = Boolean(
          item.slot?.adNetwork &&
            item.slot.adNetwork !== 'custom' &&
            (item.slot.desktopCode?.trim() || item.slot.mobileCode?.trim())
        );
        const headline = item.slot?.adText?.trim()
          ? t(item.slot.adText.trim())
          : ui(item.defaultHeadlineBn, item.defaultHeadlineEn);
        const thumbUrl = item.slot?.imageUrl?.trim() || item.defaultThumb;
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
            className="bg-white dark:bg-[#171b24] border border-stone-200 dark:border-stone-700 rounded-md shadow-2xl overflow-hidden transition-all duration-300"
          >
            <div className="bg-gradient-to-r from-rose-900 to-rose-800 px-3 py-1 flex items-center justify-between text-white">
              <div className="flex items-center gap-1.5 text-[11px] font-bold">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-300 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-400" />
                </span>
                <Bell className="w-3 h-3 text-amber-300" />
                <span>{ui(item.badgeBn, item.badgeEn)}</span>
              </div>
              <button
                type="button"
                onClick={() => dismissOne(item.id)}
                className="p-0.5 rounded hover:bg-white/15 text-stone-200 hover:text-white transition-colors cursor-pointer"
                aria-label={ui('নোটিফিকেশন বন্ধ করুন', 'Close notification')}
                title={ui('বন্ধ করুন', 'Close')}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {hasNetworkCode && item.slot ? (
              <div className="p-2">
                <AdNetworkEmbed slot={item.slot} compact className="my-0!" />
              </div>
            ) : (
              <div className="p-2.5 flex items-start gap-2.5">
                <div className="w-14 h-14 rounded overflow-hidden bg-stone-100 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 shrink-0">
                  <img
                    src={thumbUrl}
                    alt={headline}
                    onError={(e) => {
                      e.currentTarget.src = item.defaultThumb;
                    }}
                    className="w-full h-full object-cover"
                  />
                </div>

                <div className="flex-1 min-w-0 space-y-1.5">
                  <p className="text-xs font-serif font-bold text-stone-900 dark:text-stone-100 leading-snug line-clamp-2">
                    {headline}
                  </p>
                  <div className="flex items-center justify-between gap-2">
                    {isExternal ? (
                      <a
                        href={targetUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={handleClick}
                        className="inline-flex items-center gap-1 px-2.5 py-1 bg-rose-900 hover:bg-rose-800 text-white text-[11px] font-bold rounded transition-colors cursor-pointer"
                      >
                        <span>{ui('বিস্তারিত দেখুন', 'View Details')}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={handleClick}
                        className="inline-flex items-center gap-1 px-2.5 py-1 bg-rose-900 hover:bg-rose-800 text-white text-[11px] font-bold rounded transition-colors cursor-pointer"
                      >
                        <span>{ui('বিস্তারিত দেখুন', 'View Details')}</span>
                        <ExternalLink className="w-3 h-3" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => dismissOne(item.id)}
                      className="text-[11px] text-stone-500 hover:text-stone-800 dark:hover:text-stone-200 cursor-pointer"
                    >
                      {ui('বাদ দিন', 'Dismiss')}
                    </button>
                  </div>
                </div>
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
  const { trackAnalyticsEvent } = useFirebase();
  const { ui, t } = useLanguage();
  const [dismissed, setDismissed] = useState(false);
  const [muted, setMuted] = useState(true);
  const [playing, setPlaying] = useState(true);
  const [progress, setProgress] = useState(0);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    setDismissed(false);
    setProgress(0);
    setPlaying(true);
  }, [routeKey]);

  const slot = adSlots.find(
    (s) => s.id === 'AD-VIDEO-ENTRY' || s.position === 'entry_video_overlay'
  );
  const isEnabled = slot ? slot.isEnabled !== false : true;
  const isVisible = !dismissed && isEnabled;

  const mediaUrl = slot?.imageUrl?.trim() || '';
  const youtubeId = useMemo(() => extractYouTubeId(mediaUrl), [mediaUrl]);
  const isMp4 = useMemo(() => isDirectVideoUrl(mediaUrl), [mediaUrl]);

  const title = slot?.adText?.trim()
    ? t(slot.adText.trim())
    : ui(
        'দেশকথন ডিজিটাল ভিডিও স্পনসরশিপ — আপনার ব্র্যান্ডের ভিডিও বিজ্ঞাপন দেখান সরাসরি প্রথম পাতায়',
        'DeshKothon Digital Video Sponsorship — Showcase your brand video ad directly on the front page'
      );
  const targetUrl = sanitizeAdHref(slot?.targetUrl?.trim() || '#contact');
  const isExternal = targetUrl.startsWith('http');
  const hasNetworkCode = Boolean(
    slot?.adNetwork &&
      slot.adNetwork !== 'custom' &&
      (slot.desktopCode?.trim() || slot.mobileCode?.trim())
  );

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

  // Smooth simulated video progress for animated fallback video spot (when no MP4/YouTube URL is set)
  useEffect(() => {
    if (!isVisible || youtubeId || isMp4 || !playing) return;
    const interval = setInterval(() => {
      setProgress((prev) => (prev >= 100 ? 0 : prev + 1.25));
    }, 180);
    return () => clearInterval(interval);
  }, [isVisible, youtubeId, isMp4, playing]);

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
    !isMp4 && !youtubeId && mediaUrl ? mediaUrl : defaultVideoPoster;

  const currentSec = Math.round((progress / 100) * 15);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/75 backdrop-blur-sm print:hidden transition-opacity duration-200"
      role="dialog"
      aria-modal="true"
      aria-label={ui('প্রবেশ ভিডিও বিজ্ঞাপন', 'Intro Video Advertisement')}
    >
      <div className="relative w-full max-w-2xl bg-stone-950 border border-stone-700 rounded-md shadow-2xl overflow-hidden text-white">
        {/* Top Ad Header Bar */}
        <div className="px-3.5 py-2 bg-stone-900 border-b border-stone-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs">
            <span className="px-2 py-0.5 rounded bg-rose-800 text-amber-300 font-bold text-[10px] tracking-wide uppercase flex items-center gap-1">
              <Sparkles className="w-3 h-3" />
              {ui('ভিডিও বিজ্ঞাপন', 'Video Ad')}
            </span>
            <span className="text-stone-300 font-medium truncate">
              {ui('দেশকথন স্পনসরড ভিডিও', 'DeshKothon Sponsored Video')}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-stone-800 hover:bg-rose-800 text-stone-200 hover:text-white text-xs font-bold transition-colors cursor-pointer shrink-0"
            aria-label={ui('ভিডিও বিজ্ঞাপন বন্ধ করুন', 'Close video advertisement')}
          >
            <span>{ui('বন্ধ করুন', 'Close')}</span>
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Video Stage or Third-Party Network Stage */}
        {hasNetworkCode && slot ? (
          <div className="p-3 bg-stone-950">
            <AdNetworkEmbed slot={slot} className="my-0! bg-stone-900! border-stone-800!" />
          </div>
        ) : (
        <div className="relative aspect-video w-full bg-black overflow-hidden">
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
                  <span>{ui('LIVE VIDEO SPOT · দেশকথন', 'LIVE VIDEO SPOT · DeshKothon')}</span>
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
