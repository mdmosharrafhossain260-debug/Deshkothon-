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

  useEffect(() => {
    setHasError(false);
  }, [src]);

  const isLogoOrEmpty =
    !src ||
    !src.trim() ||
    src.toLowerCase().includes('/logo.svg') ||
    src.toLowerCase().includes('/logo-dark.svg');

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
        loading="lazy"
      />
    );
  }

  return (
    <img
      src={src}
      alt={safeAlt}
      title={safeTitle}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      loading="lazy"
      decoding="async"
      className={className}
    />
  );
}
