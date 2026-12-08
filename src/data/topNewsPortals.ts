export interface PresetNewsPortal {
  serial: number;
  name: string;
  url: string;
  domain: string;
  category: string;
}

/**
 * বাংলাদেশের শীর্ষ ৫০টি জনপ্রিয় ও নির্ভরযোগ্য সংবাদ পোর্টাল (অর্গানিক বাংলাদেশি পাঠকের শীর্ষ পছন্দ)
 */
export const TOP_50_BANGLADESHI_PORTALS: PresetNewsPortal[] = [
  { serial: 1, name: 'প্রথম আলো', url: 'https://www.prothomalo.com', domain: 'prothomalo.com', category: 'জাতীয় দৈনিক' },
  { serial: 2, name: 'বিডিনিউজ২৪.কম', url: 'https://bangla.bdnews24.com', domain: 'bangla.bdnews24.com', category: 'অনলাইন পোর্টাল' },
  { serial: 3, name: 'যুগান্তর', url: 'https://www.jugantor.com', domain: 'jugantor.com', category: 'জাতীয় দৈনিক' },
  { serial: 4, name: 'কালের কণ্ঠ', url: 'https://www.kalerkantho.com', domain: 'kalerkantho.com', category: 'জাতীয় দৈনিক' },
  { serial: 5, name: 'সমকাল', url: 'https://samakal.com', domain: 'samakal.com', category: 'জাতীয় দৈনিক' },
  { serial: 6, name: 'দৈনিক ইত্তেফাক', url: 'https://www.ittefaq.com.bd', domain: 'ittefaq.com.bd', category: 'জাতীয় দৈনিক' },
  { serial: 7, name: 'জাগোনিউজ২৪.কম', url: 'https://www.jagonews24.com', domain: 'jagonews24.com', category: 'অনলাইন পোর্টাল' },
  { serial: 8, name: 'বাংলা ট্রিবিউন', url: 'https://www.banglatribune.com', domain: 'banglatribune.com', category: 'অনলাইন পোর্টাল' },
  { serial: 9, name: 'বাংলানিউজ২৪.কম', url: 'https://www.banglanews24.com', domain: 'banglanews24.com', category: 'অনলাইন পোর্টাল' },
  { serial: 10, name: 'সময় নিউজ', url: 'https://www.somoynews.tv', domain: 'somoynews.tv', category: 'টেলিভিশন সংবাদ' },
  { serial: 11, name: 'যমুনা টিভি', url: 'https://www.jamuna.tv', domain: 'jamuna.tv', category: 'টেলিভিশন সংবাদ' },
  { serial: 12, name: 'চ্যানেল ২৪', url: 'https://www.channel24bd.tv', domain: 'channel24bd.tv', category: 'টেলিভিশন সংবাদ' },
  { serial: 13, name: 'ইন্ডিপেনডেন্ট টিভি', url: 'https://www.independent24.com', domain: 'independent24.com', category: 'টেলিভিশন সংবাদ' },
  { serial: 14, name: 'একাত্তর টিভি', url: 'https://ekattor.tv', domain: 'ekattor.tv', category: 'টেলিভিশন সংবাদ' },
  { serial: 15, name: 'ডিবিসি নিউজ', url: 'https://dbcnews.tv', domain: 'dbcnews.tv', category: 'টেলিভিশন সংবাদ' },
  { serial: 16, name: 'ঢাকা পোস্ট', url: 'https://www.dhakapost.com', domain: 'dhakapost.com', category: 'অনলাইন পোর্টাল' },
  { serial: 17, name: 'কালবেলা', url: 'https://www.kalbela.com', domain: 'kalbela.com', category: 'জাতীয় দৈনিক' },
  { serial: 18, name: 'আজকের পত্রিকা', url: 'https://www.ajkerpatrika.com', domain: 'ajkerpatrika.com', category: 'জাতীয় দৈনিক' },
  { serial: 19, name: 'দেশ রূপান্তর', url: 'https://www.deshrupantor.com', domain: 'deshrupantor.com', category: 'জাতীয় দৈনিক' },
  { serial: 20, name: 'মানবজমিন', url: 'https://mzamin.com', domain: 'mzamin.com', category: 'জাতীয় দৈনিক' },
  { serial: 21, name: 'নয়া দিগন্ত', url: 'https://www.dailynayadiganta.com', domain: 'dailynayadiganta.com', category: 'জাতীয় দৈনিক' },
  { serial: 22, name: 'দৈনিক ইনকিলাব', url: 'https://www.dailyinqilab.com', domain: 'dailyinqilab.com', category: 'জাতীয় দৈনিক' },
  { serial: 23, name: 'জনকণ্ঠ', url: 'https://www.dailyjanakantha.com', domain: 'dailyjanakantha.com', category: 'জাতীয় দৈনিক' },
  { serial: 24, name: 'আমাদের সময়', url: 'https://www.dainikamadershomoy.com', domain: 'dainikamadershomoy.com', category: 'জাতীয় দৈনিক' },
  { serial: 25, name: 'বণিক বার্তা', url: 'https://bonikbarta.net', domain: 'bonikbarta.net', category: 'অর্থনীতি ও বাণিজ্য' },
  { serial: 26, name: 'দ্য বিজনেস স্ট্যান্ডার্ড (বাংলা)', url: 'https://www.tbsnews.net/bangla', domain: 'tbsnews.net', category: 'অর্থনীতি ও বাণিজ্য' },
  { serial: 27, name: 'দ্য ডেইলি স্টার (বাংলা)', url: 'https://bangla.thedailystar.net', domain: 'bangla.thedailystar.net', category: 'জাতীয় দৈনিক' },
  { serial: 28, name: 'ঢাকা ট্রিবিউন (বাংলা)', url: 'https://bangla.dhakatribune.com', domain: 'bangla.dhakatribune.com', category: 'অনলাইন পোর্টাল' },
  { serial: 29, name: 'ফিন্যান্সিয়াল এক্সপ্রেস', url: 'https://thefinancialexpress.com.bd', domain: 'thefinancialexpress.com.bd', category: 'অর্থনীতি ও বাণিজ্য' },
  { serial: 30, name: 'ইউএনবি নিউজ', url: 'https://unb.com.bd/bangla', domain: 'unb.com.bd', category: 'বার্তা সংস্থা' },
  { serial: 31, name: 'বাংলাদেশ সংবাদ সংস্থা (বাসস)', url: 'https://www.bssnews.net/bangla', domain: 'bssnews.net', category: 'রাষ্ট্রীয় বার্তা সংস্থা' },
  { serial: 32, name: 'রাইজিংবিডি.কম', url: 'https://www.risingbd.com', domain: 'risingbd.com', category: 'অনলাইন পোর্টাল' },
  { serial: 33, name: 'সারাবাংলা.নেট', url: 'https://sarabangla.net', domain: 'sarabangla.net', category: 'অনলাইন পোর্টাল' },
  { serial: 34, name: 'বার্তা২৪.কম', url: 'https://barta24.com', domain: 'barta24.com', category: 'অনলাইন পোর্টাল' },
  { serial: 35, name: 'ঢাকা টাইমস', url: 'https://www.dhakatimes24.com', domain: 'dhakatimes24.com', category: 'অনলাইন পোর্টাল' },
  { serial: 36, name: 'আরটিভি নিউজ', url: 'https://www.rtvonline.com', domain: 'rtvonline.com', category: 'টেলিভিশন সংবাদ' },
  { serial: 37, name: 'এনটিভি অনলাইন', url: 'https://www.ntvbd.com', domain: 'ntvbd.com', category: 'টেলিভিশন সংবাদ' },
  { serial: 38, name: 'এটিএন নিউজ', url: 'https://www.atnnewstv.com', domain: 'atnnewstv.com', category: 'টেলিভিশন সংবাদ' },
  { serial: 39, name: 'দেশ টিভি', url: 'https://www.desh.tv', domain: 'desh.tv', category: 'টেলিভিশন সংবাদ' },
  { serial: 40, name: 'নিউজ২৪ বিডি', url: 'https://www.news24bd.tv', domain: 'news24bd.tv', category: 'টেলিভিশন সংবাদ' },
  { serial: 41, name: 'চ্যানেল আই অনলাইন', url: 'https://www.channelionline.com', domain: 'channelionline.com', category: 'টেলিভিশন সংবাদ' },
  { serial: 42, name: 'বাংলাভিশন', url: 'https://www.banglavision.tv', domain: 'banglavision.tv', category: 'টেলিভিশন সংবাদ' },
  { serial: 43, name: 'মাছরাঙা টিভি', url: 'https://maasranga.tv', domain: 'maasranga.tv', category: 'টেলিভিশন সংবাদ' },
  { serial: 44, name: 'একুশে টিভি', url: 'https://www.ekushey-tv.com', domain: 'ekushey-tv.com', category: 'টেলিভিশন সংবাদ' },
  { serial: 45, name: 'দ্য ডেইলি ক্যাম্পাস', url: 'https://thedailycampus.com', domain: 'thedailycampus.com', category: 'শিক্ষা ও ক্যারিয়ার' },
  { serial: 46, name: 'টেকশহর', url: 'https://techshohor.com', domain: 'techshohor.com', category: 'তথ্যপ্রযুক্তি' },
  { serial: 47, name: 'অর্থসূচক', url: 'https://www.arthosuchak.com', domain: 'arthosuchak.com', category: 'অর্থনীতি ও শেয়ারবাজার' },
  { serial: 48, name: 'শেয়ারবিজ', url: 'https://sharebiz.net', domain: 'sharebiz.net', category: 'অর্থনীতি ও বাণিজ্য' },
  { serial: 49, name: 'যায়যায়দিন', url: 'https://www.jaijaidinbd.com', domain: 'jaijaidinbd.com', category: 'জাতীয় দৈনিক' },
  { serial: 50, name: 'প্রতিদিনের বাংলাদেশ', url: 'https://www.protidinerbangladesh.com', domain: 'protidinerbangladesh.com', category: 'জাতীয় দৈনিক' },
];
