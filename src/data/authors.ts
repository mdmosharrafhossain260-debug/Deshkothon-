export interface EditorialAuthorProfile {
  id: string;
  slug: string;
  name: string;
  designation: string;
  beat: string;
  location: string;
  email: string;
  bio: string;
  credentials: string;
  avatar: string;
  xHandle?: string;
}

export const AUTHORS_DIRECTORY: EditorialAuthorProfile[] = [
  {
    id: 'rafiqul-islam',
    slug: 'rafiqul-islam',
    name: 'রফিকুল ইসলাম',
    designation: 'জ্যেষ্ঠ জাতীয় ও সংসদ প্রতিবেদক',
    beat: 'বাংলাদেশ, জাতীয় রাজনীতি, নির্বাচন ও সচিবালয়',
    location: 'ঢাকা, বাংলাদেশ',
    email: 'rafiqul.islam@sangbadi.com',
    bio: 'রফিকুল ইসলাম এক যুগেরও বেশি সময় ধরে জাতীয় সংসদ, নির্বাচন কমিশন, সচিবালয় ও দেশের নীতিনির্ধারণী পর্যায়ের সংবাদ পরিবেশন করছেন। তথ্যভিত্তিক অনুসন্ধানী প্রতিবেদন ও নিরপেক্ষ বিশ্লেষণে তাঁর বিশেষ দক্ষতা রয়েছে।',
    credentials: 'স্নাতকোত্তর, গণযোগাযোগ ও সাংবাদিকতা বিভাগ, ঢাকা বিশ্ববিদ্যালয় · সদস্য, ঢাকা রিপোর্টার্স ইউনিটি (ডিআরইউ)',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=300&q=80',
    xHandle: '@rafiqul_sangbadi',
  },
  {
    id: 'nusrat-jahan',
    slug: 'nusrat-jahan',
    name: 'নুসরাত জাহান',
    designation: 'প্রধান তথ্যপ্রযুক্তি ও ডিজিটাল সম্পাদক',
    beat: 'তথ্যপ্রযুক্তি, কৃত্রিম বুদ্ধিমত্তা, স্টার্টআপ ও সাইবার নিরাপত্তা',
    location: 'ঢাকা, বাংলাদেশ',
    email: 'nusrat.jahan@sangbadi.com',
    bio: 'নুসরাত জাহান বাংলাদেশের ডিজিটাল অর্থনীতি, ফ্রিল্যান্সিং, সফটওয়্যার খাত, টেলিকম ও আধুনিক প্রযুক্তি প্রবণতা নিয়ে নিয়মিত প্রতিবেদন ও বিশেষজ্ঞ বিশ্লেষণ তৈরি করেন।',
    credentials: 'বিএসসি ও এমএসসি, কম্পিউটার বিজ্ঞান ও প্রকৌশল, বুয়েট · টেক জার্নালিজম ফেলো',
    avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=300&q=80',
    xHandle: '@nusrat_techbd',
  },
  {
    id: 'mahmud-hasan',
    slug: 'mahmud-hasan',
    name: 'মাহমুদ হাসান',
    designation: 'অর্থনীতি ও বাণিজ্য বিভাগীয় প্রধান',
    beat: 'ব্যাংকিং, শেয়ারবাজার, রপ্তানি বাণিজ্য ও বৈদেশিক মুদ্রা',
    location: 'মতিঝিল, ঢাকা, বাংলাদেশ',
    email: 'mahmud.hasan@sangbadi.com',
    bio: 'মাহমুদ হাসান বাংলাদেশ ব্যাংক, জাতীয় রাজস্ব বোর্ড, পুঁজিবাজার, তৈরি পোশাক রপ্তানি এবং সামষ্টিক অর্থনীতির হালনাগাদ তথ্য বিশ্লেষণ করে পাঠকদের সামনে সহজবোধ্যভাবে তুলে ধরেন।',
    credentials: 'এমবিএ (ফিন্যান্স), ঢাকা বিশ্ববিদ্যালয় · অর্থনৈতিক সাংবাদিকতায় ১০ বছরের অভিজ্ঞতা',
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=300&q=80',
    xHandle: '@mahmud_bizbd',
  },
  {
    id: 'farhana-rahman',
    slug: 'farhana-rahman',
    name: 'ফারহানা রহমান',
    designation: 'আন্তর্জাতিক ও কূটনৈতিক সংবাদদাতা',
    beat: 'আন্তর্জাতিক সম্পর্ক, দক্ষিণ এশিয়া, প্রবাসী বাংলাদেশ ও কূটনীতি',
    location: 'ঢাকা ও চট্টগ্রাম ব্যুরো, বাংলাদেশ',
    email: 'farhana.rahman@sangbadi.com',
    bio: 'ফারহানা রহমান পররাষ্ট্র মন্ত্রণালয়, আঞ্চলিক ভূ-রাজনীতি, প্রবাসী বাংলাদেশিদের স্বার্থসংশ্লিষ্ট বিষয় এবং বিশ্ব অর্থনীতি ও কূটনৈতিক প্রবাহের ওপর প্রামাণ্য সংবাদ পরিবেশন করেন।',
    credentials: 'স্নাতকোত্তর, আন্তর্জাতিক সম্পর্ক বিভাগ, জাহাঙ্গীরনগর বিশ্ববিদ্যালয় · ৯ বছরের বৈদেশিক ডেস্ক অভিজ্ঞতা',
    avatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=300&q=80',
    xHandle: '@farhana_worldbd',
  },
  {
    id: 'tanvir-ahmed',
    slug: 'tanvir-ahmed',
    name: 'তানভীর আহমেদ',
    designation: 'শিক্ষা, স্বাস্থ্য ও জনস্বার্থ প্রতিবেদক',
    beat: 'শিক্ষা, জনস্বাস্থ্য, পরিবেশ, জলবায়ু ও নাগরিক জীবন',
    location: 'ঢাকা, বাংলাদেশ',
    email: 'tanvir.ahmed@sangbadi.com',
    bio: 'তানভীর আহমেদ পাবলিক বিশ্ববিদ্যালয়, শিক্ষানীতি, চিকিৎসা সেবা, জলবায়ু পরিবর্তন এবং সাধারণ মানুষের জীবনযাত্রা নিয়ে মাঠে থেকে সরাসরি তথ্য যাচাইপূর্বক প্রতিবেদন প্রকাশ করেন।',
    credentials: 'স্নাতকোত্তর, জনস্বাস্থ্য ও গণমাধ্যম · জাতীয় স্বাস্থ্য ও শিক্ষা প্রতিবেদক নেটওয়ার্ক সদস্য',
    avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=300&q=80',
    xHandle: '@tanvir_healthbd',
  },
  {
    id: 'sangbadi-desk',
    slug: 'sangbadi-editorial-desk',
    name: 'সংবাদী সম্পাদকীয় ডেস্ক',
    designation: 'যাচাইকৃত বার্তাকক্ষ ও তথ্য-যাচাই ডেস্ক',
    beat: 'ব্রেকিং নিউজ, বহুমুখী সূত্র যাচাই ও বিশেষ বিশ্লেষণ',
    location: 'ঢাকা কেন্দ্রীয় বার্তাকক্ষ, বাংলাদেশ',
    email: 'editorial@sangbadi.com',
    bio: 'সংবাদী সম্পাদকীয় ডেস্ক বাংলাদেশের ৬৪টি জেলার সংবাদদাতা ও কেন্দ্রীয় তথ্য-যাচাই টিমের সমন্বয়ে গঠিত। প্রতিটি সংবাদ প্রকাশের আগে একাধিক নির্ভরযোগ্য সরকারি, প্রাতিষ্ঠানিক ও মাঠপর্যায়ের সূত্র যাচাই করা হয়।',
    credentials: 'সংবাদী কেন্দ্রীয় বার্তাকক্ষ ও ফ্যাক্ট-চেকিং স্ট্যান্ডার্ড টিম',
    avatar: '/assets/aistudio/Bengali_News_Globe_Emblem__1__3ee19f52.png',
    xHandle: '@sangbadibd',
  },
];

export function slugifyAuthorName(name: string): string {
  return (
    (name || 'sangbadi-editorial-desk')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'sangbadi-editorial-desk'
  );
}

export function resolveAuthorProfile(
  authorIdOrSlug?: string,
  authorName?: string,
  authorDesignation?: string,
  authorBio?: string,
  authorAvatar?: string
): EditorialAuthorProfile {
  const cleanParam = (authorIdOrSlug || '').trim().toLowerCase();
  const cleanName = (authorName || '').trim();

  const match =
    AUTHORS_DIRECTORY.find(
      (a) =>
        (cleanParam && (a.id.toLowerCase() === cleanParam || a.slug.toLowerCase() === cleanParam)) ||
        (cleanName && a.name.toLowerCase() === cleanName.toLowerCase())
    ) || null;

  if (match) return match;

  if (cleanName && !/সংবাদী|sangbadi/i.test(cleanName)) {
    return {
      id: slugifyAuthorName(cleanName),
      slug: slugifyAuthorName(cleanName),
      name: cleanName,
      designation: authorDesignation || 'নিজস্ব প্রতিবেদক',
      beat: 'জাতীয় সংবাদ ও বিশ্লেষণ',
      location: 'ঢাকা, বাংলাদেশ',
      email: 'editorial@sangbadi.com',
      bio:
        authorBio ||
        `${cleanName} সংবাদীর হয়ে নির্ভরযোগ্য সূত্র যাচাই ও প্রামাণ্য তথ্যের ভিত্তিতে বাংলায় বস্তুনিষ্ঠ সংবাদ ও বিশ্লেষণ পরিবেশন করেন।`,
      credentials: 'সংবাদী সম্পাদকীয় অবদানকারী · যাচাইকৃত বার্তাকক্ষ প্রোফাইল',
      avatar: authorAvatar || '/assets/aistudio/Bengali_News_Globe_Emblem__1__3ee19f52.png',
    };
  }

  return AUTHORS_DIRECTORY[AUTHORS_DIRECTORY.length - 1];
}

export function assignAuthorForCategory(categoryId: string): EditorialAuthorProfile {
  const c = (categoryId || '').toLowerCase();
  if (c.includes('politic') || c.includes('national') || c.includes('bangladesh') || c.includes('crime')) {
    return AUTHORS_DIRECTORY[0];
  }
  if (c.includes('tech') || c.includes('sci')) {
    return AUTHORS_DIRECTORY[1];
  }
  if (c.includes('econ') || c.includes('busi') || c.includes('fin') || c.includes('job')) {
    return AUTHORS_DIRECTORY[2];
  }
  if (c.includes('intl') || c.includes('world') || c.includes('special')) {
    return AUTHORS_DIRECTORY[3];
  }
  if (c.includes('health') || c.includes('life') || c.includes('edu') || c.includes('religion')) {
    return AUTHORS_DIRECTORY[4];
  }
  return AUTHORS_DIRECTORY[5];
}
