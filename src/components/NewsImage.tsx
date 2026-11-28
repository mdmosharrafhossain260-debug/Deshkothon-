import { useEffect, useState } from 'react';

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
  const [hasError, setHasError] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);

  const isLogoOrEmpty =
    !src ||
    !src.trim() ||
    src.toLowerCase().includes('/logo.svg') ||
    src.toLowerCase().includes('/logo-dark.svg');

  useEffect(() => {
    setHasError(false);
    setIsLoaded(isLogoOrEmpty || src === '/default-article.png');

    if (isLogoOrEmpty || src === '/default-article.png') return;

    // If a remote image stalls past 6 seconds, switch permanently to the website default image
    const timer = window.setTimeout(() => {
      setIsLoaded((loaded) => {
        if (!loaded) {
          setHasError(true);
        }
        return loaded;
      });
    }, 6000);

    return () => window.clearTimeout(timer);
  }, [src, isLogoOrEmpty]);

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
    <img
      src={src}
      alt={safeAlt}
      title={safeTitle}
      referrerPolicy="no-referrer"
      onLoad={() => setIsLoaded(true)}
      onError={() => setHasError(true)}
      loading="lazy"
      decoding="async"
      className={`${className} bg-[url('/default-article.png')] bg-cover bg-center ${
        isLoaded ? '' : 'text-transparent'
      }`}
    />
  );
}
