import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  buildImageProxyUrl,
  DEFAULT_ARTICLE_IMAGE,
  isDefaultOrBrandImage,
  resolveArticleImageUrl,
} from '../utils/resolveAssetUrl';

interface NewsImageProps {
  src?: string;
  alt: string;
  title?: string;
  className?: string;
  priority?: boolean;
}

type ObserverCallback = () => void;

const loadedImageCache = new Set<string>();
const observerCallbacks = new WeakMap<Element, ObserverCallback>();
let sharedObserver: IntersectionObserver | null = null;

function getSharedIntersectionObserver(): IntersectionObserver | null {
  if (typeof window === 'undefined' || typeof IntersectionObserver === 'undefined') {
    return null;
  }
  if (!sharedObserver) {
    sharedObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting || entry.intersectionRatio > 0) {
            const cb = observerCallbacks.get(entry.target);
            if (cb) {
              observerCallbacks.delete(entry.target);
              sharedObserver?.unobserve(entry.target);
              cb();
            }
          }
        }
      },
      {
        rootMargin: '250px 0px',
        threshold: 0.01,
      }
    );
  }
  return sharedObserver;
}

function isElementNearViewport(el: Element, marginPx = 250): boolean {
  if (typeof window === 'undefined') return true;
  const rect = el.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) return false;
  const viewH = window.innerHeight || document.documentElement.clientHeight;
  const viewW = window.innerWidth || document.documentElement.clientWidth;
  return (
    rect.bottom >= -marginPx &&
    rect.top <= viewH + marginPx &&
    rect.right >= -marginPx &&
    rect.left <= viewW + marginPx
  );
}

export function NewsImage({
  src,
  alt,
  title,
  className = 'w-full h-full object-cover',
  priority = false,
}: NewsImageProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(true);

  const isEmptyOrBrand = isDefaultOrBrandImage(src);
  const resolvedSrc = isEmptyOrBrand ? DEFAULT_ARTICLE_IMAGE : resolveArticleImageUrl(src);
  const skipFadeRef = useRef<boolean>(loadedImageCache.has(resolvedSrc));

  const [shouldLoad, setShouldLoad] = useState<boolean>(
    () => priority || skipFadeRef.current || typeof IntersectionObserver === 'undefined'
  );
  const [activeSrc, setActiveSrc] = useState<string>(resolvedSrc);
  const [usedProxy, setUsedProxy] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [hasError, setHasError] = useState(false);
  const [isLoaded, setIsLoaded] = useState<boolean>(skipFadeRef.current);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
    const cached = loadedImageCache.has(resolvedSrc);
    skipFadeRef.current = cached;
    setActiveSrc(resolvedSrc);
    setUsedProxy(false);
    setRetryCount(0);
    setHasError(false);
    setIsLoaded(cached);
    if (priority || cached || typeof IntersectionObserver === 'undefined') {
      setShouldLoad(true);
    }
  }, [resolvedSrc, priority]);

  useLayoutEffect(() => {
    if (shouldLoad) return;
    const el = containerRef.current;
    if (!el) return;

    if (isElementNearViewport(el, 250)) {
      setShouldLoad(true);
      return;
    }

    const observer = getSharedIntersectionObserver();
    if (!observer) {
      setShouldLoad(true);
      return;
    }

    observerCallbacks.set(el, () => {
      if (mountedRef.current) {
        setShouldLoad(true);
      }
    });
    observer.observe(el);

    return () => {
      observerCallbacks.delete(el);
      observer.unobserve(el);
    };
  }, [shouldLoad, resolvedSrc]);

  useLayoutEffect(() => {
    if (!shouldLoad) return;
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) {
      loadedImageCache.add(resolvedSrc);
      setIsLoaded(true);
    }
  }, [shouldLoad, activeSrc, resolvedSrc]);

  useEffect(() => {
    return () => {
      if (retryTimerRef.current) {
        clearTimeout(retryTimerRef.current);
      }
    };
  }, []);

  const handleImageLoad = () => {
    const el = imgRef.current;
    const finalize = () => {
      if (!mountedRef.current) return;
      loadedImageCache.add(resolvedSrc);
      if (!hasError && activeSrc !== DEFAULT_ARTICLE_IMAGE) {
        loadedImageCache.add(activeSrc);
      }
      setIsLoaded(true);
    };

    if (el && typeof el.decode === 'function') {
      el.decode().then(finalize, finalize);
    } else {
      finalize();
    }
  };

  const handleImageError = () => {
    if (hasError || isEmptyOrBrand) {
      setIsLoaded(true);
      return;
    }

    // 1. If an external http(s) URL failed directly (hotlink/CORS/rate-limit), route through server proxy
    if (!usedProxy && /^https?:\/\//i.test(resolvedSrc)) {
      setUsedProxy(true);
      setIsLoaded(false);
      setActiveSrc(buildImageProxyUrl(resolvedSrc));
      return;
    }

    // 2. Allow one short automatic retry for transient network / 429 hiccups
    if (retryCount < 1) {
      const nextRetry = retryCount + 1;
      setRetryCount(nextRetry);
      const baseForRetry = usedProxy ? buildImageProxyUrl(resolvedSrc) : resolvedSrc;
      const sep = baseForRetry.includes('?') ? '&' : '?';
      retryTimerRef.current = setTimeout(() => {
        if (!mountedRef.current) return;
        setIsLoaded(false);
        setActiveSrc(`${baseForRetry}${sep}r=${nextRetry}`);
      }, 350);
      return;
    }

    // 3. Final fallback only after direct + proxy + retry all fail
    setHasError(true);
    setIsLoaded(false);
  };

  const safeAlt = (alt || 'সংবাদী সংবাদচিত্র').trim();
  const safeTitle = (title || safeAlt).trim();
  const displaySrc = hasError || isEmptyOrBrand ? DEFAULT_ARTICLE_IMAGE : activeSrc;
  const isContain = className.includes('object-contain');

  return (
    <div
      ref={containerRef}
      className={`relative w-full h-full overflow-hidden bg-stone-200 dark:bg-stone-800 ${
        isContain ? 'flex items-center justify-center' : ''
      }`}
    >
      {!isLoaded && (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-stone-200 via-stone-100 to-stone-200 dark:from-stone-800 dark:via-stone-700/75 dark:to-stone-800 animate-pulse pointer-events-none"
        />
      )}
      {shouldLoad && (
        <img
          ref={imgRef}
          src={displaySrc}
          alt={safeAlt}
          title={safeTitle}
          referrerPolicy={usedProxy ? 'same-origin' : 'no-referrer'}
          onLoad={handleImageLoad}
          onError={handleImageError}
          loading={priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? 'high' : 'auto'}
          decoding="async"
          className={`${className} relative z-10 ${
            skipFadeRef.current
              ? 'opacity-100'
              : `transition-opacity duration-200 ease-out ${isLoaded ? 'opacity-100' : 'opacity-0'}`
          }`}
        />
      )}
    </div>
  );
}
