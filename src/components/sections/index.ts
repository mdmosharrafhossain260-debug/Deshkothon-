import type { ComponentType } from 'react';
import { CategoryGridSection } from './CategoryGridSection';
import { CategorySplitSection } from './CategorySplitSection';
import { ClosingBroadsheetSection } from './ClosingBroadsheetSection';
import { HeroLeadSection } from './HeroLeadSection';
import { PhotoGallerySection } from './PhotoGallerySection';
import {
  buildOrderedSections,
  getSectionArticles,
  SECTION_ACCENT_MAP,
  SECTION_TYPE_REGISTRY,
  type SectionRenderProps,
} from './sectionConfig';
import { TrendingSection } from './TrendingSection';
import { TwoColumnCardsSection } from './TwoColumnCardsSection';
import { VideoSection } from './VideoSection';

/**
 * সেকশন রেন্ডারার ম্যাপ — নতুন কোনো সেকশন টাইপ তৈরি করলে এখানে যুক্ত করুন।
 */
export const SECTION_RENDERERS: Record<string, ComponentType<SectionRenderProps>> = {
  hero: HeroLeadSection,
  hero_lead: HeroLeadSection,
  photo_gallery: PhotoGallerySection,
  video: VideoSection,
  trending: TrendingSection,
  two_column_cards: TwoColumnCardsSection,
  category_grid: CategoryGridSection,
  category_split: CategorySplitSection,
  opinion: CategorySplitSection,
};

export {
  buildOrderedSections,
  CategoryGridSection,
  CategorySplitSection,
  ClosingBroadsheetSection,
  getSectionArticles,
  HeroLeadSection,
  PhotoGallerySection,
  SECTION_ACCENT_MAP,
  SECTION_TYPE_REGISTRY,
  TrendingSection,
  TwoColumnCardsSection,
  VideoSection,
};
export type { SectionRenderProps };
