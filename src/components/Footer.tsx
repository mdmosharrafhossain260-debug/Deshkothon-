import { useState } from 'react';
import { ArrowUp, CheckCircle2, Mail } from 'lucide-react';
import { useFirebase } from '../contexts/FirebaseContext';
import { useLanguage } from '../contexts/LanguageContext';
import { saveSubscriber } from '../data/newsStore';
import type { AdSlot, Category, PageRoute, SiteSettings } from '../types/news';
import { AdBanner } from './AdBanner';
import {
  FacebookBrandIcon,
  InstagramBrandIcon,
  LinkedInBrandIcon,
  TelegramBrandIcon,
  ThreadsBrandIcon,
  WhatsAppBrandIcon,
  XTwitterBrandIcon,
  YouTubeBrandIcon,
} from './SocialBrandIcons';

interface FooterProps {
  categories: Category[];
  settings: SiteSettings;
  adSlots: AdSlot[];
  onNavigate: (route: PageRoute, param?: string) => void;
  onOpenAuth: () => void;
  isSubscribed?: boolean;
  onSubscribed?: () => void;
}

export function Footer({
  settings,
  adSlots,
  onNavigate,
  onOpenAuth,
  isSubscribed = false,
  onSubscribed,
}: FooterProps) {
  const { user, subscribeNewsletter } = useFirebase();
  const { ui, t } = useLanguage();
  const [email, setEmail] = useState('');
  const [subscribed, setSubscribed] = useState(isSubscribed);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim().toLowerCase();
    if (!trimmed) return;
    try {
      await fetch('/api/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: trimmed }),
      });
    } catch {
      // ignore network error and still persist locally/Firestore
    }
    if (user) {
      await subscribeNewsletter(trimmed).catch(() => {});
    } else {
      saveSubscriber(trimmed);
    }
    try {
      localStorage.setItem('dk_subscribed_email', trimmed);
    } catch {
      // ignore
    }
    setSubscribed(true);
    onSubscribed?.();
    setEmail('');
  };

  return (
    <footer className="bg-[#111317] text-stone-300 border-t border-stone-800 mt-12 pb-16 sm:pb-12 print:hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-8">
        {/* Top Row: Brand Logo & Description + Newsletter */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 pb-8 border-b border-stone-800 items-start">
          <div className="lg:col-span-6 space-y-3 flex flex-col items-center text-center lg:items-start lg:text-left">
            <button
              type="button"
              onClick={() => {
                onNavigate('home');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="focus:outline-none cursor-pointer flex justify-center lg:justify-start"
            >
              <img
                src={
                  settings.logoUrl ||
                  '/assets/aistudio/_______News_Logo_with_Globe_and_Pen_799b5d6c.png'
                }
                alt={t(settings.siteName) || ui('সংবাদী', 'Sangbadi')}
                onError={(e) => {
                  e.currentTarget.src =
                    '/assets/aistudio/_______News_Logo_with_Globe_and_Pen_799b5d6c.png';
                }}
                className="h-20 sm:h-24 lg:h-20 w-auto max-w-[280px] sm:max-w-[320px] lg:max-w-[290px] object-contain mx-auto lg:mx-0 bg-white px-3.5 py-2 rounded-md shadow-xs"
              />
            </button>
            <p className="text-xs sm:text-sm text-stone-400 max-w-lg leading-relaxed">
              {settings.siteDescription
                ? t(settings.siteDescription)
                : ui(
                    'সংবাদী - বাংলাদেশের শীর্ষস্থানীয় আধুনিক ও বস্তুনিষ্ঠ বাংলা সংবাদ পোর্টাল। সত্যের সাথে মানুষের কথা দেশের কথা।',
                    "Sangbadi - Bangladesh's leading modern and objective digital news portal. Voice of the people with truth."
                  )}
            </p>
            <div className="text-xs text-stone-400 space-y-1 pt-1">
              <p>{t(settings.officeAddress)}</p>
              <p>
                {ui('ইমেইল:', 'Email:')} {settings.contactEmail} · {ui('ফোন:', 'Phone:')}{' '}
                {t(settings.contactPhone)}
              </p>
            </div>
            <div className="w-full flex flex-nowrap items-center justify-center lg:justify-start gap-1 sm:gap-2 pt-2 overflow-x-auto no-scrollbar">
              {[
                {
                  key: 'facebook',
                  label: 'Facebook',
                  url: settings.facebookUrl?.trim(),
                  bgClass: 'bg-[#1877F2] hover:bg-[#166fe5]',
                  icon: <FacebookBrandIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />,
                },
                {
                  key: 'youtube',
                  label: 'YouTube',
                  url: settings.youtubeUrl?.trim(),
                  bgClass: 'bg-[#FF0000] hover:bg-[#e00000]',
                  icon: <YouTubeBrandIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />,
                },
                {
                  key: 'instagram',
                  label: 'Instagram',
                  url: settings.instagramUrl?.trim(),
                  bgClass: 'bg-gradient-to-tr from-[#f58529] via-[#dd2a7b] to-[#8134af] hover:opacity-90',
                  icon: <InstagramBrandIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />,
                },
                {
                  key: 'twitter',
                  label: 'Twitter / X',
                  url: settings.xUrl?.trim(),
                  bgClass: 'bg-stone-950 hover:bg-black border border-stone-700',
                  icon: <XTwitterBrandIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />,
                },
                {
                  key: 'linkedin',
                  label: 'LinkedIn',
                  url: settings.linkedinUrl?.trim(),
                  bgClass: 'bg-[#0A66C2] hover:bg-[#0958a8]',
                  icon: <LinkedInBrandIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />,
                },
                {
                  key: 'threads',
                  label: 'Threads',
                  url: settings.threadsUrl?.trim(),
                  bgClass: 'bg-neutral-900 hover:bg-black border border-stone-700',
                  icon: <ThreadsBrandIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />,
                },
                {
                  key: 'whatsapp',
                  label: 'WhatsApp',
                  url: settings.whatsappChannelUrl?.trim(),
                  bgClass: 'bg-[#25D366] hover:bg-[#20bd5a]',
                  icon: <WhatsAppBrandIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />,
                },
                {
                  key: 'telegram',
                  label: 'Telegram',
                  url: settings.telegramUrl?.trim(),
                  bgClass: 'bg-[#229ED9] hover:bg-[#1b8ec4]',
                  icon: <TelegramBrandIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />,
                },
              ].map((item) => (
                <a
                  key={item.key}
                  href={item.url || '#'}
                  target={item.url ? '_blank' : undefined}
                  rel={item.url ? 'noopener noreferrer' : undefined}
                  onClick={(e) => {
                    if (!item.url) e.preventDefault();
                  }}
                  className={`w-8 h-8 sm:w-9 sm:h-9 shrink-0 rounded-md flex items-center justify-center text-white shadow-xs transition-transform hover:scale-105 ${item.bgClass}`}
                  aria-label={item.label}
                  title={
                    item.url
                      ? item.label
                      : `${item.label} (${ui('অ্যাডমিন প্যানেল থেকে লিংক যোগ করুন', 'Add link from Admin Panel')})`
                  }
                >
                  {item.icon}
                </a>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6 bg-stone-900/70 border border-stone-800 p-5 rounded-xs space-y-3">
            <h4 className="font-serif font-bold text-white text-base">
              {ui('দৈনিক সংবাদপত্র ও ব্রেকিং নিউজলেটার', 'Daily Newspaper & Breaking Newsletter')}
            </h4>
            <p className="text-xs text-stone-400">
              {ui(
                'প্রতিদিন সকালের শীর্ষ খবর ও বিশেষ প্রতিবেদন সরাসরি আপনার ইনবক্সে পেতে সাবস্ক্রাইব করুন।',
                'Subscribe to receive daily top morning headlines and special reports directly in your inbox.'
              )}
            </p>
            {subscribed || isSubscribed ? (
              <div className="flex items-center gap-2 text-xs text-emerald-400 bg-emerald-950/40 border border-emerald-900 p-2.5 rounded">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  {ui(
                    'ধন্যবাদ! সংবাদীর নিউজলেটার তালিকায় আপনার ইমেইল যুক্ত হয়েছে।',
                    'Thank you! Your email has been added to the Sangbadi newsletter.'
                  )}
                </span>
              </div>
            ) : (
              <form onSubmit={handleSubscribe} className="flex gap-2">
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={ui('আপনার ইমেইল ঠিকানা দিন...', 'Enter your email address...')}
                  required
                  className="flex-1 bg-stone-800 border border-stone-700 text-stone-100 text-xs px-3 py-2 rounded focus:outline-none focus:ring-1 focus:ring-rose-500"
                />
                <button
                  type="submit"
                  className="bg-rose-900 hover:bg-rose-800 text-white text-xs font-semibold px-4 py-2 rounded transition-colors flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>{ui('সাবস্ক্রাইব', 'Subscribe')}</span>
                </button>
              </form>
            )}
            {!user && (
              <p className="text-[11px] text-stone-500">
                {ui('স্থায়ীভাবে অ্যাকাউন্টে সংরক্ষণের জন্য ', 'To save permanently to your account, ')}
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="text-rose-400 hover:underline font-semibold cursor-pointer"
                >
                  {ui('লগইন করুন', 'Log in')}
                </button>
              </p>
            )}
          </div>
        </div>

        {/* Ad Between Bottom Logo/Description & Bottom Menu */}
        <div className="py-2 border-b border-stone-800">
          <AdBanner slotId="AD-FOOTER-MID" adSlots={adSlots} className="my-0!" />
        </div>

        {/* 6-Column Directory (Bottom Menu) */}
        <div className="py-8 grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-6 text-xs border-b border-stone-800">
          <div>
            <h5 className="font-bold text-white text-xs mb-3">
              {ui('জাতীয় ও রাজনীতি', 'National & Politics')}
            </h5>
            <ul className="space-y-2">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('category', 'bangladesh')}
                  className="hover:text-rose-400 cursor-pointer"
                >
                  {ui('বাংলাদেশ', 'Bangladesh')}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('category', 'politics')}
                  className="hover:text-rose-400 cursor-pointer"
                >
                  {ui('রাজনীতি', 'Politics')}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('category', 'national')}
                  className="hover:text-rose-400 cursor-pointer"
                >
                  {ui('জাতীয়', 'National')}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('category', 'crime')}
                  className="hover:text-rose-400 cursor-pointer"
                >
                  {ui('আইন ও অপরাধ', 'Law & Crime')}
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h5 className="font-bold text-white text-xs mb-3">
              {ui('বাণিজ্য ও বিশ্ব', 'Business & World')}
            </h5>
            <ul className="space-y-2">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('category', 'economy')}
                  className="hover:text-rose-400 cursor-pointer"
                >
                  {ui('অর্থনীতি', 'Economy')}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('category', 'business')}
                  className="hover:text-rose-400 cursor-pointer"
                >
                  {ui('ব্যবসা-বাণিজ্য', 'Business')}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('category', 'international')}
                  className="hover:text-rose-400 cursor-pointer"
                >
                  {ui('আন্তর্জাতিক', 'International')}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('category', 'special')}
                  className="hover:text-rose-400 cursor-pointer"
                >
                  {ui('বিশেষ প্রতিবেদন', 'Special Reports')}
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h5 className="font-bold text-white text-xs mb-3">
              {ui('বিনোদন ও ক্রীড়া', 'Entertainment & Sports')}
            </h5>
            <ul className="space-y-2">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('category', 'sports')}
                  className="hover:text-rose-400 cursor-pointer"
                >
                  {ui('খেলাধুলা', 'Sports')}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('category', 'entertainment')}
                  className="hover:text-rose-400 cursor-pointer"
                >
                  {ui('বিনোদন', 'Entertainment')}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('photo-gallery')}
                  className="hover:text-rose-400 cursor-pointer"
                >
                  {ui('ফটো গ্যালারি', 'Photo Gallery')}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('video')}
                  className="hover:text-rose-400 cursor-pointer"
                >
                  {ui('ভিডিও সংবাদ', 'Video News')}
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h5 className="font-bold text-white text-xs mb-3">
              {ui('প্রযুক্তি ও জীবন', 'Tech & Lifestyle')}
            </h5>
            <ul className="space-y-2">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('category', 'technology')}
                  className="hover:text-rose-400 cursor-pointer"
                >
                  {ui('তথ্যপ্রযুক্তি', 'Technology')}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('category', 'education')}
                  className="hover:text-rose-400 cursor-pointer"
                >
                  {ui('শিক্ষা', 'Education')}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('category', 'lifestyle')}
                  className="hover:text-rose-400 cursor-pointer"
                >
                  {ui('জীবনযাপন', 'Lifestyle')}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('category', 'health')}
                  className="hover:text-rose-400 cursor-pointer"
                >
                  {ui('স্বাস্থ্য', 'Health')}
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h5 className="font-bold text-white text-xs mb-3">
              {ui('সমাজ ও মতামত', 'Society & Opinion')}
            </h5>
            <ul className="space-y-2">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('category', 'opinion')}
                  className="hover:text-rose-400 cursor-pointer"
                >
                  {ui('মতামত', 'Opinion')}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('category', 'religion')}
                  className="hover:text-rose-400 cursor-pointer"
                >
                  {ui('ধর্ম ও জীবন', 'Religion & Life')}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('category', 'jobs')}
                  className="hover:text-rose-400 cursor-pointer"
                >
                  {ui('চাকরি ও ক্যারিয়ার', 'Jobs & Career')}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('epaper')}
                  className="hover:text-rose-400 cursor-pointer"
                >
                  {ui('আজকের ই-পেপার', "Today's E-Paper")}
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h5 className="font-bold text-white text-xs mb-3">
              {ui('নীতিমালা ও সহায়তা', 'Policies & Support')}
            </h5>
            <ul className="space-y-2">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('about')}
                  className="hover:text-rose-400 cursor-pointer"
                >
                  {ui('আমাদের সম্পর্কে', 'About Us')}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('contact')}
                  className="hover:text-rose-400 cursor-pointer"
                >
                  {ui('যোগাযোগ', 'Contact')}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('editorial-policy')}
                  className="hover:text-rose-400 cursor-pointer"
                >
                  {ui('সম্পাদকীয় নীতিমালা', 'Editorial Policy')}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('corrections-policy')}
                  className="hover:text-rose-400 cursor-pointer"
                >
                  {ui('সংশোধনী নীতি', 'Corrections Policy')}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('privacy-policy')}
                  className="hover:text-rose-400 cursor-pointer"
                >
                  {ui('গোপনীয়তা নীতি', 'Privacy Policy')}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('terms')}
                  className="hover:text-rose-400 cursor-pointer"
                >
                  {ui('ব্যবহারের শর্তাবলী', 'Terms of Use')}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('ad-policy')}
                  className="hover:text-rose-400 cursor-pointer"
                >
                  {ui('বিজ্ঞাপন নীতিমালা', 'Advertising Policy')}
                </button>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Legal Row */}
        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-stone-500">
          <div>
            <p>
              {ui('ভারপ্রাপ্ত সম্পাদক:', 'Acting Editor:')} {t(settings.editorName)} |{' '}
              {ui('প্রকাশক:', 'Publisher:')} {t(settings.publisherName)}
            </p>
            <p className="mt-1">
              © {new Date().getFullYear()} {t(settings.siteName) || ui('সংবাদী', 'Sangbadi')} (
              {settings.siteNameEn || 'Sangbadi'}).{' '}
              {ui(
                'সর্বস্বত্ব সংরক্ষিত। অনুমতি ছাড়া লেখা বা ছবি পুনর্ব্যবহার নিষিদ্ধ।',
                'All rights reserved. Reproduction of articles or photos without permission is prohibited.'
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="flex items-center gap-1 text-stone-400 hover:text-white transition-colors cursor-pointer"
            title={ui('শীর্ষে যান', 'Back to top')}
          >
            <span>{ui('শীর্ষে', 'Top')}</span>
            <ArrowUp className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </footer>
  );
}
