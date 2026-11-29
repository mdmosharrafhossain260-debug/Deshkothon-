import { useEffect, useRef, useState } from 'react';

interface NewsImageProps {
  src?: string;
  alt: string;
  title?: string;
  className?: string;
}

export function NewsImage({
  src,
  alt,
  title,
  className = 'w-full h-full object-cover',
}: NewsImageProps) {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [hasError, setHasError] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);

  const normalizedSrc = (src || '').trim();
  const isLogoOrEmpty =
    !normalizedSrc ||
    normalizedSrc === '/default-article.png' ||
    normalizedSrc.toLowerCase().includes('/logo.svg') ||
    normalizedSrc.toLowerCase().includes('/logo-dark.svg');

  useEffect(() => {
    setHasError(false);
    if (isLogoOrEmpty) {
      setIsLoaded(true);
      return;
    }
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) {
      setIsLoaded(true);
    } else {
      setIsLoaded(false);
    }
  }, [normalizedSrc, isLogoOrEmpty]);

  const safeAlt = (alt || 'দেশকথন সংবাদচিত্র').trim();
  const safeTitle = (title || safeAlt).trim();

  if (hasError || isLogoOrEmpty) {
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
    <div className="relative w-full h-full overflow-hidden">
      {!isLoaded && (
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
        src={normalizedSrc}
        alt={safeAlt}
        title={safeTitle}
        referrerPolicy="no-referrer"
        onLoad={() => setIsLoaded(true)}
        onError={() => {
          setHasError(true);
          setIsLoaded(false);
        }}
        loading="eager"
        decoding="async"
        className={`${className} relative z-10 transition-opacity duration-200 ${
          isLoaded ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
}
