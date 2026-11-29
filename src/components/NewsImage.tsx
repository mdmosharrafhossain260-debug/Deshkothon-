import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  buildImageProxyUrl,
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

export function NewsImage({
  src,
  alt,
  title,
  className = 'w-full h-full object-cover',
  priority = false,
}: NewsImageProps) {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isEmptyOrBrand = isDefaultOrBrandImage(src);
  const resolvedSrc = isEmptyOrBrand ? '/default-article.png' : resolveArticleImageUrl(src);

  const [activeSrc, setActiveSrc] = useState<string>(resolvedSrc);
  const [usedProxy, setUsedProxy] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [hasError, setHasError] = useState(false);
  const [isLoaded, setIsLoaded] = useState<boolean>(isEmptyOrBrand);
  const [showSlowDefault, setShowSlowDefault] = useState(false);

  useEffect(() => {
    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
    setActiveSrc(resolvedSrc);
    setUsedProxy(false);
    setRetryCount(0);
    setHasError(false);
    setShowSlowDefault(false);
    setIsLoaded(isEmptyOrBrand);
  }, [resolvedSrc, isEmptyOrBrand]);

  useLayoutEffect(() => {
    if (isEmptyOrBrand) {
      setIsLoaded(true);
      return;
    }
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) {
      setIsLoaded(true);
    }
  }, [activeSrc, isEmptyOrBrand]);

  // Only reveal the default fallback image if loading genuinely takes longer than 280ms
  useEffect(() => {
    if (isEmptyOrBrand || isLoaded || hasError) {
      setShowSlowDefault(false);
      return;
    }
    const timer = setTimeout(() => {
      setShowSlowDefault(true);
    }, 280);
    return () => clearTimeout(timer);
  }, [isEmptyOrBrand, isLoaded, hasError, activeSrc]);

  useEffect(() => {
    return () => {
      if (retryTimerRef.current) {
        clearTimeout(retryTimerRef.current);
      }
    };
  }, []);

  const handleImageError = () => {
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
        setIsLoaded(false);
        setActiveSrc(`${baseForRetry}${sep}r=${nextRetry}`);
      }, 450);
      return;
    }

    // 3. Final fallback only after direct + proxy + retry all fail
    setHasError(true);
    setIsLoaded(false);
  };

  const safeAlt = (alt || 'দেশকথন সংবাদচিত্র').trim();
  const safeTitle = (title || safeAlt).trim();

  if (hasError || isEmptyOrBrand) {
    return (
      <img
        src="/default-article.png"
        alt={safeAlt}
        title={safeTitle}
        decoding="async"
        className={className}
      />
    );
  }

  return (
    <div className="relative w-full h-full overflow-hidden bg-stone-200/70 dark:bg-stone-800/70">
      {!isLoaded && showSlowDefault && (
        <img
          src="/default-article.png"
          alt=""
          aria-hidden="true"
          decoding="async"
          className={`${className} absolute inset-0 w-full h-full object-cover pointer-events-none select-none`}
        />
      )}
      <img
        ref={imgRef}
        src={activeSrc}
        alt={safeAlt}
        title={safeTitle}
        referrerPolicy={usedProxy ? 'same-origin' : 'no-referrer'}
        onLoad={() => {
          setIsLoaded(true);
          setShowSlowDefault(false);
        }}
        onError={handleImageError}
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : 'auto'}
        decoding="async"
        className={`${className} relative z-10 transition-opacity duration-200 ${
          isLoaded ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
}
