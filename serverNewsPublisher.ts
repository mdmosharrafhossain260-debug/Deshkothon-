import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  composeEditorialImage,
  type CustomPaletteHex,
  type VisualMood,
  type VisualSceneType,
} from './serverImageComposer.ts';
import { fetchArticleContentForRewrite } from './serverRecentPosts.ts';

export interface RewriteCategoryOption {
  id: string;
  name: string;
}

export interface RewritePublishPrepInput {
  sourceUrl: string;
  originalTitle: string;
  originalExcerpt?: string;
  website?: string;
  categories: RewriteCategoryOption[];
  generatedMediaDir: string;
}

export interface RewritePublishPrepResult {
  title: string;
  subTitle: string;
  excerpt: string;
  content: string;
  categoryId: string;
  categoryName: string;
  tags: string[];
  imageUrl: string;
  imageCaption: string;
  imageAlt: string;
  imagePhotographer: string;
  seoTitle: string;
  seoDescription: string;
  seoSlug: string;
  readingTimeMinutes: number;
  resolvedSourceUrl: string;
}

const VALID_SCENES = new Set<VisualSceneType>([
  'parliament',
  'cityscape',
  'economy',
  'diplomacy',
  'stadium',
  'court',
  'tech',
  'campus',
  'hospital',
  'nature',
  'newsroom',
]);

const VALID_MOODS = new Set<VisualMood>(['serious', 'hopeful', 'urgent', 'analytical']);

function inferSceneFromCategory(categoryId: string): VisualSceneType {
  const id = categoryId.toLowerCase();
  if (id.includes('politic')) return 'parliament';
  if (id.includes('econom') || id.includes('business')) return 'economy';
  if (id.includes('internat') || id.includes('world')) return 'diplomacy';
  if (id.includes('sport')) return 'stadium';
  if (id.includes('tech')) return 'tech';
  if (id.includes('edu') || id.includes('campus')) return 'campus';
  if (id.includes('health')) return 'hospital';
  if (id.includes('crime') || id.includes('law')) return 'court';
  if (id.includes('environ') || id.includes('climate')) return 'nature';
  if (id.includes('bangladesh') || id.includes('national')) return 'cityscape';
  return 'newsroom';
}

export async function rewriteAndPrepareNewsPost(
  input: RewritePublishPrepInput
): Promise<RewritePublishPrepResult> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('সার্ভারে GEMINI_API_KEY কনফিগার করা নেই।');
  }

  const cleanCategories =
    input.categories.length > 0
      ? input.categories.slice(0, 20)
      : [{ id: 'bangladesh', name: 'বাংলাদেশ' }];

  const extracted = await fetchArticleContentForRewrite(input.sourceUrl);

  const sourceMaterialLines = [
    `মূল শিরোনাম: ${input.originalTitle.trim()}`,
    extracted.pageTitle && extracted.pageTitle !== input.originalTitle
      ? `পেজ শিরোনাম: ${extracted.pageTitle}`
      : '',
    input.originalExcerpt?.trim() ? `সংক্ষিপ্ত তথ্য: ${input.originalExcerpt.trim()}` : '',
    extracted.description && extracted.description !== input.originalExcerpt
      ? `মেটা বিবরণ: ${extracted.description}`
      : '',
    extracted.paragraphs.length > 0
      ? `উৎস অনুচ্ছেদসমূহ:\n${extracted.paragraphs.slice(0, 12).join('\n\n')}`
      : '',
  ].filter(Boolean);

  const categoryGuide = cleanCategories.map((c) => `${c.id} (${c.name})`).join(', ');

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const prompt =
    `আপনি 'দেশকথন' বাংলা সংবাদপত্রের একজন জ্যেষ্ঠ বার্তা সম্পাদক। নিচের সংবাদ তথ্য সম্পূর্ণ নতুন, স্বত্বমুক্ত (copyright-free), সাবলীল ও পেশাদার বাংলা সাংবাদিকতার ভাষায় রি-রাইট করুন।\n\n` +
    `কঠোর নিয়মাবলি:\n` +
    `১. কোনো বাক্য বা শিরোনাম হুবহু কপি করবেন না—পুরো প্রতিবেদন নতুন ভাষায় ও নতুন কাঠামোতে সাজান।\n` +
    `২. প্রদত্ত তথ্যের বাইরে কোনো কাল্পনিক উক্তি বা অসত্য সংখ্যা যোগ করবেন না।\n` +
    `৩. বিস্তারিত সংবাদ ৪ থেকে ৫টি সুসংগঠিত অনুচ্ছেদে (\\n\\n দিয়ে আলাদা করে) লিখুন যাতে পাঠক পুরো প্রেক্ষাপট ও মূল বিষয় সহজে বুঝতে পারেন।\n` +
    `৪. মূল সংবাদ উৎস বা অন্য পত্রিকার নাম প্রতিবেদনের ভেতরে উল্লেখ করবেন না।\n` +
    `৫. নিচের বিভাগ তালিকা থেকে সবচেয়ে উপযুক্ত categoryId বেছে নিন: ${categoryGuide}\n` +
    `৬. visualScene হিসেবে নিচের যেকোনো একটি নির্বাচন করুন: parliament, cityscape, economy, diplomacy, stadium, court, tech, campus, hospital, nature, newsroom।\n` +
    `৭. visualMood হিসেবে বেছে নিন: serious, hopeful, urgent, analytical।\n` +
    `৮. imageSearchQueries-এ এই নির্দিষ্ট সংবাদের মূল বিষয়বস্তুর সাথে মিল রেখে ৩টি সুনির্দিষ্ট ইংরেজি বাস্তব আলোকচিত্র (photograph) সার্চ শব্দগুচ্ছ দিন (যেমন: "dhaka metro rail station", "bangladesh cricket team stadium", "chattogram seaport cargo ship", "bangladesh flood river boat")—কখনোই "logo", "icon" বা বিমূর্ত শব্দ দেবেন না।\n` +
    `৯. customColors-এ সংবাদের মেজাজের সাথে মানানসই ৪টি আলাদা #RRGGBB হেক্স রঙ দিন (bgStart, bgMid, bgEnd গাঢ় রঙ এবং accent উজ্জ্বল রঙ)।\n` +
    `১০. SEO-র জন্য seoTitle (৫০-৬৫ অক্ষরের মধ্যে কীওয়ার্ড সমৃদ্ধ বাংলা শিরোনাম), seoDescription (১৩৫-১৬০ অক্ষরের আকর্ষণীয় সার্চ বিবরণ), imageAlt (গুগল ইমেজ র‍্যাংকিংয়ের জন্য ছবির বর্ণনামূলক বাংলা alt টেক্সট) এবং imageSeoSlug (ছবির ফাইলের নামের জন্য ২-৫ শব্দের ছোট হাতের ইংরেজি হাইফেন-যুক্ত স্লাগ, যেমন: "dhaka-metro-rail-update") অবশ্যই দিন।\n\n` +
    `উৎস তথ্য:\n${sourceMaterialLines.join('\n')}`;

  const candidateModels = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'];
  let parsed: {
    title?: string;
    subTitle?: string;
    excerpt?: string;
    content?: string;
    categoryId?: string;
    tags?: string[];
    imageCaption?: string;
    imageAlt?: string;
    imageSeoSlug?: string;
    seoTitle?: string;
    seoDescription?: string;
    visualScene?: string;
    visualMood?: string;
    imageSearchQueries?: string[];
    customColors?: CustomPaletteHex;
  } | null = null;
  let lastError: unknown = null;

  for (const model of candidateModels) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          abortSignal: AbortSignal.timeout(28000),
          ...(model === 'gemini-4-hydrogen'
            ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
            : {}),
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              subTitle: { type: Type.STRING },
              excerpt: { type: Type.STRING },
              content: { type: Type.STRING },
              categoryId: { type: Type.STRING },
              tags: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              imageCaption: { type: Type.STRING },
              imageAlt: { type: Type.STRING },
              imageSeoSlug: { type: Type.STRING },
              seoTitle: { type: Type.STRING },
              seoDescription: { type: Type.STRING },
              visualScene: { type: Type.STRING },
              visualMood: { type: Type.STRING },
              imageSearchQueries: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              customColors: {
                type: Type.OBJECT,
                properties: {
                  bgStart: { type: Type.STRING },
                  bgMid: { type: Type.STRING },
                  bgEnd: { type: Type.STRING },
                  accent: { type: Type.STRING },
                },
              },
            },
            required: [
              'title',
              'excerpt',
              'content',
              'categoryId',
              'tags',
              'imageCaption',
              'imageAlt',
              'imageSeoSlug',
              'seoTitle',
              'seoDescription',
              'visualScene',
              'visualMood',
              'imageSearchQueries',
            ],
          },
        },
      });

      const raw = response.text || '{}';
      const candidate = JSON.parse(raw);
      if (candidate && typeof candidate.title === 'string' && typeof candidate.content === 'string') {
        parsed = candidate;
        break;
      }
    } catch (err) {
      lastError = err;
    }
  }

  if (!parsed || !parsed.title?.trim() || !parsed.content?.trim()) {
    const errMsg = lastError instanceof Error ? lastError.message : 'সংবাদটি রি-রাইট করা যায়নি।';
    throw new Error(`স্বয়ংক্রিয় রি-রাইট ব্যর্থ হয়েছে: ${errMsg}`);
  }

  const matchedCat =
    cleanCategories.find((c) => c.id === parsed?.categoryId?.trim()) || cleanCategories[0];

  const sceneCandidate = String(parsed.visualScene || '').trim().toLowerCase() as VisualSceneType;
  const sceneType: VisualSceneType = VALID_SCENES.has(sceneCandidate)
    ? sceneCandidate
    : inferSceneFromCategory(matchedCat.id);

  const moodCandidate = String(parsed.visualMood || '').trim().toLowerCase() as VisualMood;
  const mood: VisualMood = VALID_MOODS.has(moodCandidate) ? moodCandidate : 'serious';

  const imageSearchQueries = Array.isArray(parsed.imageSearchQueries)
    ? parsed.imageSearchQueries
        .map((q) => String(q).trim().slice(0, 80))
        .filter((q) => q.length >= 3)
        .slice(0, 4)
    : [];

  const cleanSeoSlugPrefix = (parsed.imageSeoSlug || imageSearchQueries[0] || matchedCat.id)
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 60);

  const generatedGraphic = await composeEditorialImage({
    sceneType,
    mood,
    categoryName: matchedCat.name,
    seedText: `${parsed.title}-${Date.now()}`,
    outputDir: input.generatedMediaDir,
    seoSlug: cleanSeoSlugPrefix,
    imageSearchQueries,
    customColors: parsed.customColors,
  });

  const cleanContent = parsed.content.trim().slice(0, 29000);
  const wordCount = cleanContent.split(/\s+/).filter(Boolean).length;
  const readingTimeMinutes = Math.max(1, Math.min(12, Math.round(wordCount / 160) || 2));

  const cleanTags = Array.isArray(parsed.tags)
    ? parsed.tags
        .map((t) => String(t).trim().slice(0, 50))
        .filter((t) => t.length >= 2)
        .slice(0, 6)
    : [];

  const cleanTitle = parsed.title.trim().slice(0, 280);
  const cleanExcerpt = (parsed.excerpt || cleanContent.slice(0, 220)).trim().slice(0, 900);
  const cleanCaption = (
    parsed.imageCaption || `${cleanTitle} — ${matchedCat.name} | দেশকথন`
  )
    .trim()
    .slice(0, 350);
  const cleanImageAlt = (
    parsed.imageAlt || `${cleanTitle} (${matchedCat.name}) — দেশকথন সংবাদচিত্র`
  )
    .trim()
    .slice(0, 220);
  const cleanSeoTitle = (
    parsed.seoTitle || (cleanTitle.length <= 52 ? `${cleanTitle} | দেশকথন` : cleanTitle)
  )
    .trim()
    .slice(0, 70);
  const cleanSeoDesc = (parsed.seoDescription || cleanExcerpt).trim().slice(0, 160);

  return {
    title: cleanTitle,
    subTitle: (parsed.subTitle || '').trim().slice(0, 280),
    excerpt: cleanExcerpt,
    content: cleanContent,
    categoryId: matchedCat.id,
    categoryName: matchedCat.name,
    tags: cleanTags,
    imageUrl: generatedGraphic.publicPath,
    imageCaption: cleanCaption,
    imageAlt: cleanImageAlt,
    imagePhotographer: generatedGraphic.photographer,
    seoTitle: cleanSeoTitle,
    seoDescription: cleanSeoDesc,
    seoSlug: cleanSeoSlugPrefix ? `${cleanSeoSlugPrefix}-${Date.now().toString().slice(-6)}` : '',
    readingTimeMinutes,
    resolvedSourceUrl: extracted.finalUrl || input.sourceUrl,
  };
}
