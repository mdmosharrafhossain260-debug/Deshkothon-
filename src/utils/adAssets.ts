import imgBusiness from '../assets/images/business_chattogram_port_1795069583082.jpg';
import imgCinema from '../assets/images/entertainment_cinema_1795069582717.jpg';
import imgHealth from '../assets/images/health_campus_feature_1795069582713.jpg';
import imgMetro from '../assets/images/hero_dhaka_metro_1795069583224.jpg';
import imgSummit from '../assets/images/international_summit_1795069582862.jpg';
import imgParliament from '../assets/images/politics_parliament_1795069582288.jpg';
import imgCricket from '../assets/images/sports_cricket_1795069582822.jpg';
import imgTech from '../assets/images/tech_dhaka_lab_1795069582524.jpg';

const BUNDLED_IMAGE_MAP: Record<string, string> = {
  'business_chattogram_port_1795069583082.jpg': imgBusiness,
  'entertainment_cinema_1795069582717.jpg': imgCinema,
  'health_campus_feature_1795069582713.jpg': imgHealth,
  'hero_dhaka_metro_1795069583224.jpg': imgMetro,
  'international_summit_1795069582862.jpg': imgSummit,
  'politics_parliament_1795069582288.jpg': imgParliament,
  'sports_cricket_1795069582822.jpg': imgCricket,
  'tech_dhaka_lab_1795069582524.jpg': imgTech,
};

export const AD_BUNDLED_IMAGES = {
  business: imgBusiness,
  cinema: imgCinema,
  health: imgHealth,
  metro: imgMetro,
  summit: imgSummit,
  parliament: imgParliament,
  cricket: imgCricket,
  tech: imgTech,
};

export function resolveAdImageUrl(rawUrl?: string, fallbackUrl: string = imgMetro): string {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return fallbackUrl;

  if (trimmed.includes('/src/assets/images/')) {
    const fileName = trimmed.split('/').pop()?.split('?')[0] || '';
    if (fileName && BUNDLED_IMAGE_MAP[fileName]) {
      return BUNDLED_IMAGE_MAP[fileName];
    }
    return fallbackUrl;
  }

  return trimmed;
}

export function cleanAdHeadline(rawText?: string, fallbackText = ''): string {
  const text = (rawText || '').trim();
  if (!text) return fallbackText;
  const cleaned = text
    .replace(/^(?:বিজ্ঞাপন\s*স্থান|স্পন্সরড\s*বিজ্ঞাপন|বিজ্ঞাপন)\s*[|·:—-]\s*/i, '')
    .trim();
  if (!cleaned || /^বিজ্ঞাপন(?:\s*স্থান)?$/i.test(cleaned)) {
    return fallbackText;
  }
  return cleaned;
}
