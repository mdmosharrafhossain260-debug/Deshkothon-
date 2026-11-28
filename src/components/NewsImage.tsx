import { useEffect, useState } from 'react';

interface NewsImageProps {
  src?: string;
  alt: string;
  className?: string;
}

export function NewsImage({ src, alt, className = 'w-full h-full object-cover' }: NewsImageProps) {
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [src]);

  const isLogoOrEmpty =
    !src ||
    !src.trim() ||
    src.toLowerCase().includes('/logo.svg') ||
    src.toLowerCase().includes('/logo-dark.svg');

  if (hasError || isLogoOrEmpty) {
    return (
      <img
        src="/default-article.png"
        alt={alt || 'DeshKothon'}
        className={className}
        loading="lazy"
      />
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      loading="lazy"
      className={className}
    />
  );
}
