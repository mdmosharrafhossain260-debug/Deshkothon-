const BUNDLED_ARTICLE_IMAGES = import.meta.glob<string>('../assets/images/*', {
  eager: true,
  import: 'default',
});

const ASSET_BY_FILENAME: Record<string, string> = Object.entries(BUNDLED_ARTICLE_IMAGES).reduce(
  (acc, [fullPath, resolvedUrl]) => {
    const fileName = fullPath.split('/').pop()?.split('?')[0];
    if (fileName && typeof resolvedUrl === 'string' && resolvedUrl) {
      acc[fileName] = resolvedUrl;
    }
    return acc;
  },
  {} as Record<string, string>
);

export function isDefaultOrBrandImage(rawSrc?: string): boolean {
  const normalized = (rawSrc || '').trim();
  if (!normalized) return true;
  const lower = normalized.toLowerCase();
  return (
    normalized === '/default-article.png' ||
    lower.includes('/logo.svg') ||
    lower.includes('/logo-dark.svg')
  );
}

export function resolveArticleImageUrl(rawSrc?: string): string {
  const normalized = (rawSrc || '').trim();
  if (!normalized) return '/default-article.png';

  if (normalized.includes('/src/assets/images/')) {
    const fileName = normalized.split('/').pop()?.split('?')[0] || '';
    if (fileName && ASSET_BY_FILENAME[fileName]) {
      return ASSET_BY_FILENAME[fileName];
    }
  }

  return normalized;
}

export function buildImageProxyUrl(rawUrl: string): string {
  return `/api/image-proxy?url=${encodeURIComponent(rawUrl)}`;
}
