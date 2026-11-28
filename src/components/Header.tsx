import { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CloudSun,
  LogIn,
  Menu,
  Moon,
  Newspaper,
  Search,
  ShieldCheck,
  Sun,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useFirebase } from '../contexts/FirebaseContext';
import { useLanguage } from '../contexts/LanguageContext';
import type { AdSlot, Category, PageRoute, SiteSettings } from '../types/news';
import { sanitizeAdHref } from '../utils/adNetworks';
import { formatBnDate, getBanglaCalendarDate, getIslamicDate, toBn } from '../utils/bengali';
import { AdNetworkEmbed } from './AdNetworkEmbed';

interface HeaderProps {
  categories: Category[];
  activeCategory: string;
  onNavigate: (route: PageRoute, param?: string) => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  adSlots: AdSlot[];
  settings: SiteSettings;
  onOpenAuth: () => void;
}

export function Header({
  categories,
  activeCategory,
  onNavigate,
  darkMode,
  onToggleDarkMode,
  adSlots,
  settings,
  onOpenAuth,
}: HeaderProps) {
  const { user, userAccount, isAdmin } = useFirebase();
  const { lang, languages, setLanguage, ui, t } = useLanguage();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [moreOpen, setMoreOpen] = useState(false);
  const [translateOpen, setTranslateOpen] = useState(false);
  const [hoveredCatId, setHoveredCatId] = useState<string | null>(null);
  const [expandedMobileCatId, setExpandedMobileCatId] = useState<string | null>(null);
  const [mobileDateOpen, setMobileDateOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const closeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const logoClickRef = useRef<{ count: number; lastAt: number }>({ count: 0, lastAt: 0 });
  const navScrollRef = useRef<HTMLDivElement | null>(null);

  const todayGregorian = formatBnDate(new Date());
  const todayBangla = getBanglaCalendarDate(new Date());
  const todayHijri = getIslamicDate(new Date());
  const headerAd = adSlots.find((s) => s.id === 'AD-01' || s.position === 'header_top');
  const logoSrc = settings.logoUrl || '/footer-logo.png';

  const handleLogoTap = (closeMobileDrawer = false) => {
    const now = Date.now();
    if (now - logoClickRef.current.lastAt > 3000) {
      logoClickRef.current = { count: 1, lastAt: now };
    } else {
      logoClickRef.current = { count: logoClickRef.current.count + 1, lastAt: now };
    }

    if (closeMobileDrawer) {
      setMobileOpen(false);
    }

    // Only verified admin email unlocks the Admin Panel after 3 clicks on the logo
    if (isAdmin && logoClickRef.current.count >= 3) {
      logoClickRef.current = { count: 0, lastAt: 0 };
      onNavigate('admin');
      return;
    }

    onNavigate('home');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 110);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const updateNavScrollButtons = () => {
    const el = navScrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  };

  useEffect(() => {
    const raf = requestAnimationFrame(updateNavScrollButtons);
    window.addEventListener('resize', updateNavScrollButtons);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', updateNavScrollButtons);
    };
  }, [isScrolled, categories.length, lang]);

  const scrollNavBy = (delta: number) => {
    navScrollRef.current?.scrollBy({ left: delta, behavior: 'smooth' });
  };

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && !target.closest('.group-cat-nav')) {
        setHoveredCatId(null);
      }
      if (target && !target.closest('.group-more-nav')) {
        setMoreOpen(false);
      }
      if (target && !target.closest('.group-translate-menu')) {
        setTranslateOpen(false);
      }
      if (target && !target.closest('.mobile-date-popover')) {
        setMobileDateOpen(false);
      }
    };
    window.addEventListener('click', handleOutside);
    return () => window.removeEventListener('click', handleOutside);
  }, []);

  const handleCatEnter = (id: string) => {
    if (closeTimeoutRef.current) {
      clearTimeout(closeTimeoutRef.current);
      closeTimeoutRef.current = null;
    }
    setHoveredCatId(id);
  };

  const handleCatLeave = () => {
    closeTimeoutRef.current = setTimeout(() => {
      setHoveredCatId(null);
    }, 180);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      onNavigate('search', searchQuery.trim());
      setSearchOpen(false);
    }
  };

  const primaryCategories = categories.slice(0, 10);
  const extraCategories = categories.slice(10);
  const displayName = userAccount?.displayName || user?.displayName || ui('অ্যাকাউন্ট', 'Account');
  const isCompactLang = lang !== 'bn';

  const desktopNavBtnClass = isCompactLang
    ? isScrolled
      ? 'px-1 xl:px-1.5 text-[12px] xl:text-[13px] 2xl:text-[14px] font-sans font-bold tracking-tight'
      : 'px-1.5 xl:px-1.5 2xl:px-2 text-[12.5px] xl:text-[13.5px] 2xl:text-[14.5px] font-sans font-bold tracking-tight'
    : isScrolled
      ? 'px-1.5 xl:px-1.5 2xl:px-2 text-[14px] xl:text-[15px] 2xl:text-[16px] font-serif font-bold tracking-tight'
      : 'px-1.5 sm:px-2 text-[15px] xl:text-[16px] 2xl:text-[16.5px] font-serif font-bold tracking-tight';

  return (
    <>
      <header className="w-full bg-white dark:bg-[#12151b] border-b border-stone-200 dark:border-stone-800 transition-colors">
        {/* Top Utility Strip */}
        <div className="relative border-b border-stone-200/80 dark:border-stone-800/80 text-[10.5px] min-[390px]:text-[11px] sm:text-[13px] text-stone-600 dark:text-stone-400 py-1 px-2 sm:px-6 lg:px-8">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-1.5 sm:gap-4">
            {/* Mobile: Clickable Gregorian Date + Temperature right next to it */}
            <div className="relative sm:hidden flex items-center gap-1.5 min-w-0 mobile-date-popover">
              <button
                type="button"
                onClick={() => setMobileDateOpen((prev) => !prev)}
                className="flex items-center gap-0.5 font-medium text-stone-700 dark:text-stone-200 hover:text-rose-800 dark:hover:text-rose-400 transition-colors min-w-0 cursor-pointer"
                aria-expanded={mobileDateOpen}
                aria-label={ui('বাংলা, ইংরেজি ও হিজরি তারিখ দেখুন', 'View Gregorian, Bangla & Hijri dates')}
              >
                <span className="truncate">
                  {todayGregorian || ui('বুধবার, ১৮ নভেম্বর ২০২৬', 'Wednesday, 18 November 2026')}
                </span>
                <ChevronDown
                  className={`w-3 h-3 shrink-0 text-rose-700 dark:text-rose-400 transition-transform duration-200 ${
                    mobileDateOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              <span className="text-stone-300 dark:text-stone-700 shrink-0">|</span>

              <span className="flex items-center gap-0.5 text-rose-800 dark:text-rose-400 font-semibold whitespace-nowrap shrink-0">
                <CloudSun className="w-3 h-3 shrink-0" />
                <span>{ui('২৮° সে.', '28°C')}</span>
              </span>

              {mobileDateOpen && (
                <div className="absolute left-0 top-full mt-2 z-50 w-[265px] bg-white dark:bg-[#171b24] border border-stone-200 dark:border-stone-700 rounded-md shadow-xl p-3 space-y-2 text-xs text-stone-700 dark:text-stone-200">
                  <div className="flex items-center justify-between border-b border-stone-100 dark:border-stone-800 pb-1.5">
                    <span className="font-bold text-rose-800 dark:text-rose-400">
                      {ui('আজকের দিনপঞ্জি', "Today's Almanac")}
                    </span>
                    <button
                      type="button"
                      onClick={() => setMobileDateOpen(false)}
                      className="text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 p-0.5 cursor-pointer"
                      aria-label={ui('বন্ধ করুন', 'Close')}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="space-y-1.5 leading-snug">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-stone-500 dark:text-stone-400 shrink-0">
                        {ui('ইংরেজি:', 'Gregorian:')}
                      </span>
                      <span className="font-semibold text-right">{todayGregorian}</span>
                    </div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-stone-500 dark:text-stone-400 shrink-0">
                        {ui('বাংলা:', 'Bangla:')}
                      </span>
                      <span className="font-semibold text-right">{t(todayBangla)}</span>
                    </div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-stone-500 dark:text-stone-400 shrink-0">
                        {ui('হিজরি:', 'Hijri:')}
                      </span>
                      <span className="font-semibold text-right">{t(todayHijri)}</span>
                    </div>
                    <div className="pt-1 border-t border-stone-100 dark:border-stone-800 flex items-center justify-between text-rose-800 dark:text-rose-400 font-semibold">
                      <span>{ui('আবহাওয়া:', 'Weather:')}</span>
                      <span className="flex items-center gap-1">
                        <CloudSun className="w-3.5 h-3.5" />
                        <span>{ui('ঢাকা ২৮° সে.', 'Dhaka 28°C')}</span>
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Desktop/Tablet: Full Date Strip */}
            <div className="hidden sm:flex items-center gap-3 overflow-x-auto whitespace-nowrap no-scrollbar">
              <span>{todayGregorian || ui('বুধবার, ১৮ নভেম্বর ২০২৬', 'Wednesday, 18 November 2026')}</span>
              <span className="text-stone-300 dark:text-stone-700">|</span>
              <span>{t(todayBangla)}</span>
              <span className="hidden lg:inline text-stone-300 dark:text-stone-700">|</span>
              <span className="hidden lg:inline font-medium text-stone-700 dark:text-stone-300">
                {t(todayHijri)}
              </span>
              <span className="text-stone-300 dark:text-stone-700">|</span>
              <span className="flex items-center gap-1 text-rose-800 dark:text-rose-400 font-medium">
                <CloudSun className="w-3.5 h-3.5" />
                <span>{ui('ঢাকা ২৮° সে.', 'Dhaka 28°C')}</span>
              </span>
            </div>

            {/* Right Quick Links: E-paper · Photos · Video */}
            <div className="flex items-center gap-1.5 sm:gap-4 shrink-0">
              <button
                type="button"
                onClick={() => onNavigate('epaper')}
                className="flex items-center gap-0.5 sm:gap-1 px-1.5 sm:px-2.5 py-0.5 rounded bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-900/60 hover:bg-rose-100 dark:hover:bg-rose-900 transition-colors font-bold text-[10.5px] sm:text-xs shadow-2xs whitespace-nowrap cursor-pointer"
                title={ui('আজকের মুদ্রিত ই-পেপার পড়ুন', "Read today's E-Paper")}
              >
                <Newspaper className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                <span>{ui('ই-পেপার', 'E-Paper')}</span>
              </button>
              <span className="text-stone-300 dark:text-stone-700">|</span>
              <button
                type="button"
                onClick={() => onNavigate('photo-gallery')}
                className="hover:text-rose-800 dark:hover:text-rose-400 transition-colors whitespace-nowrap cursor-pointer font-medium"
              >
                {ui('ছবি', 'Photos')}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('video')}
                className="hover:text-rose-800 dark:hover:text-rose-400 transition-colors whitespace-nowrap cursor-pointer font-medium"
              >
                {ui('ভিডিও', 'Video')}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('category', 'special')}
                className="hover:text-rose-800 dark:hover:text-rose-400 transition-colors hidden md:inline whitespace-nowrap cursor-pointer"
              >
                {ui('বিশেষ সংখ্যা', 'Special')}
              </button>
            </div>
          </div>
        </div>

        {/* Desktop Masthead + Header Leaderboard Ad */}
        <div className="hidden md:grid grid-cols-12 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-1.5 items-center gap-4">
          <div className="col-span-4 flex items-center">
            <button
              type="button"
              onClick={() => handleLogoTap(false)}
              className="group flex items-center text-left focus:outline-none cursor-pointer w-full"
              title={`${settings.siteName || ui('দেশকথন', 'DeshKothon')} ${ui('হোমপেজে যান', 'Home')}`}
              aria-label={ui('হোমপেজ', 'Home')}
            >
              <img
                src={logoSrc}
                alt={settings.siteName || ui('দেশকথন', 'DeshKothon')}
                className="h-16 lg:h-[78px] w-auto max-w-full object-contain object-left transition-transform duration-200 group-hover:scale-[1.02] dark:drop-shadow-[0_0_1px_rgba(255,255,255,0.45)]"
                onError={(e) => {
                  e.currentTarget.src = '/footer-logo.png';
                }}
              />
            </button>
          </div>

          <div className="col-span-8 flex items-center justify-end w-full">
            {headerAd && headerAd.isEnabled !== false && (() => {
              const hasNetworkCode = Boolean(
                headerAd.adNetwork &&
                  headerAd.adNetwork !== 'custom' &&
                  (headerAd.desktopCode?.trim() || headerAd.mobileCode?.trim())
              );
              if (hasNetworkCode) {
                return <AdNetworkEmbed slot={headerAd} compact />;
              }
              const href = sanitizeAdHref(headerAd.targetUrl);
              const isExternal = href.startsWith('http');
              const adInner = (
                <div className="relative h-[82px] w-full">
                  <img
                    src={
                      headerAd.imageUrl ||
                      '/src/assets/images/business_chattogram_port_1795069583082.jpg'
                    }
                    alt={headerAd.adText || ui('বিজ্ঞাপন', 'Advertisement')}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-r from-stone-950/80 via-stone-950/45 to-transparent flex items-center justify-between px-5">
                    <div>
                      <span className="text-[10px] font-semibold text-amber-300 block">
                        {ui('বিজ্ঞাপন · দেশকথন', 'Advertisement · DeshKothon')}
                      </span>
                      <span className="text-sm font-serif font-bold text-white">
                        {headerAd.adText ||
                          ui(
                            'দেশকথন ডিজিটাল ও প্রিন্ট সংস্করণে বিজ্ঞাপন দিন',
                            'Advertise on DeshKothon Digital & Print Edition'
                          )}
                      </span>
                    </div>
                    <span className="px-3 py-1 bg-rose-800 text-white text-xs font-semibold rounded-xs">
                      {ui('যোগাযোগ করুন', 'Contact Us')}
                    </span>
                  </div>
                </div>
              );
              return isExternal ? (
                <a
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group relative block w-full overflow-hidden rounded-xs border border-stone-200/90 dark:border-stone-800 shadow-2xs hover:opacity-95 transition-opacity text-left cursor-pointer"
                >
                  {adInner}
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => onNavigate('contact')}
                  className="group relative block w-full overflow-hidden rounded-xs border border-stone-200/90 dark:border-stone-800 shadow-2xs hover:opacity-95 transition-opacity text-left cursor-pointer"
                >
                  {adInner}
                </button>
              );
            })()}
          </div>
        </div>

        {/* Mobile Masthead: Larger menu icon, big centered logo, and right column (Search/Theme/Profile above Translate) */}
        <div className="md:hidden flex items-center justify-between gap-1 pl-1.5 pr-1.5 py-1.5 bg-white dark:bg-[#12151b]">
          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            className="p-1.5 rounded-md text-stone-800 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors focus:outline-none shrink-0"
            aria-label={mobileOpen ? ui('মেনু বন্ধ করুন', 'Close menu') : ui('মোবাইল মেনু খুলুন', 'Open mobile menu')}
          >
            {mobileOpen ? <X className="w-7 h-7" /> : <Menu className="w-7 h-7" />}
          </button>

          <button
            type="button"
            onClick={() => handleLogoTap(false)}
            className="flex-1 min-w-0 flex items-center justify-center focus:outline-none px-0.5 cursor-pointer"
            title={`${settings.siteName || ui('দেশকথন', 'DeshKothon')} ${ui('হোমপেজ', 'Home')}`}
            aria-label={ui('হোমপেজ', 'Home')}
          >
            <img
              src={logoSrc}
              alt={settings.siteName || ui('দেশকথন', 'DeshKothon')}
              className="h-[68px] sm:h-[76px] w-full max-w-[260px] sm:max-w-[310px] object-contain dark:drop-shadow-[0_0_1px_rgba(255,255,255,0.45)]"
              onError={(e) => {
                e.currentTarget.src = '/footer-logo.png';
              }}
            />
          </button>

          <div className="flex flex-col items-end gap-1 shrink-0">
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={() => setSearchOpen(!searchOpen)}
                className="p-1 rounded-md text-stone-700 dark:text-stone-300 hover:text-rose-800 dark:hover:text-rose-400 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
                title={ui('অনুসন্ধান', 'Search')}
                aria-label={ui('অনুসন্ধান', 'Search')}
              >
                <Search className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onToggleDarkMode}
                className="p-1 rounded-md text-stone-700 dark:text-stone-300 hover:text-amber-500 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
                title={darkMode ? ui('লাইট মোড', 'Light Mode') : ui('ডার্ক মোড', 'Dark Mode')}
                aria-label={ui('মুড পরিবর্তন', 'Toggle theme')}
              >
                {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={onOpenAuth}
                className={`rounded-full transition-colors cursor-pointer flex items-center justify-center ${
                  user
                    ? 'p-0.5 hover:bg-stone-100 dark:hover:bg-stone-800'
                    : 'p-1 rounded-md text-stone-700 dark:text-stone-300 hover:text-rose-800 dark:hover:text-rose-400 hover:bg-stone-100 dark:hover:bg-stone-800'
                }`}
                title={user ? `${displayName} (${ui('প্রোফাইল', 'Profile')})` : ui('লগইন', 'Login')}
                aria-label={user ? ui('প্রোফাইল', 'Profile') : ui('লগইন', 'Login')}
              >
                {user ? (
                  user.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt={displayName}
                      referrerPolicy="no-referrer"
                      className="w-5 h-5 rounded-full object-cover ring-1 ring-rose-700/60"
                    />
                  ) : (
                    <span className="w-5 h-5 rounded-full bg-rose-900 text-white flex items-center justify-center text-[10px] font-bold">
                      <UserIcon className="w-3 h-3" />
                    </span>
                  )
                ) : (
                  <LogIn className="w-4 h-4" />
                )}
              </button>
            </div>

            <div className="relative group-translate-menu">
              <button
                type="button"
                onClick={() => setTranslateOpen((prev) => !prev)}
                className="px-2 py-0.5 rounded border border-rose-800/35 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-950/60 text-rose-900 dark:text-rose-200 text-[10.5px] font-bold whitespace-nowrap cursor-pointer"
                aria-expanded={translateOpen}
                aria-label="Translate"
                title="Translate"
              >
                <span>Translate</span>
              </button>

              {translateOpen && !isScrolled && (
                <div className="absolute right-0 top-full mt-1.5 w-52 max-h-80 overflow-y-auto z-50 bg-white dark:bg-[#151821] border border-stone-200 dark:border-stone-700 rounded-md shadow-xl py-1">
                  {languages.map((item) => {
                    const isSelected = lang === item.code;
                    return (
                      <button
                        key={item.code}
                        type="button"
                        onClick={() => {
                          setLanguage(item.code);
                          setTranslateOpen(false);
                        }}
                        className={`w-full px-3 py-1.5 text-left text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 font-bold'
                            : 'text-stone-800 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800'
                        }`}
                      >
                        <span className="truncate">
                          {item.label}
                          {item.nativeLabel !== item.label ? (
                            <span className="ml-1.5 text-[10px] text-stone-500 dark:text-stone-400">
                              ({item.nativeLabel})
                            </span>
                          ) : null}
                        </span>
                        {isSelected && <Check className="w-3.5 h-3.5 shrink-0 text-rose-700 dark:text-rose-400" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Expandable Search Bar (when not scrolled) */}
        {searchOpen && !isScrolled && (
          <div className="bg-stone-100 dark:bg-stone-900 border-t border-b border-stone-200 dark:border-stone-800 px-4 py-3">
            <form onSubmit={handleSearchSubmit} className="max-w-2xl mx-auto flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-2.5 w-4 h-4 text-stone-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={ui('যেকোনো খবর বা বিষয় লিখে সার্চ করুন...', 'Search any news headline or topic...')}
                  className="w-full pl-9 pr-4 py-2 text-sm bg-white dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-1 focus:ring-rose-800"
                  autoFocus
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2 bg-rose-900 text-white text-sm font-medium rounded hover:bg-rose-800 transition-colors shrink-0 cursor-pointer"
              >
                {ui('অনুসন্ধান', 'Search')}
              </button>
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="p-2 text-stone-500 hover:text-stone-800 dark:hover:text-stone-200 cursor-pointer"
                aria-label={ui('বন্ধ করুন', 'Close')}
              >
                <X className="w-4 h-4" />
              </button>
            </form>
          </div>
        )}
      </header>

      {/* Mobile Sticky Bar (appears on scroll with Menu, Logo, Translate, Search, DarkMode, Profile) */}
      {isScrolled && (
        <div className="md:hidden fixed top-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#12151b]/95 border-b border-stone-200 dark:border-stone-800 shadow-sm backdrop-blur-md">
          <div className="flex items-center justify-between gap-1 px-2 py-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <button
                type="button"
                onClick={() => setMobileOpen(!mobileOpen)}
                className="p-1 rounded-md text-stone-800 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors shrink-0 cursor-pointer"
                aria-label={mobileOpen ? ui('মেনু বন্ধ করুন', 'Close menu') : ui('মোবাইল মেনু খুলুন', 'Open mobile menu')}
              >
                {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>

              <button
                type="button"
                onClick={() => handleLogoTap(false)}
                className="flex items-center focus:outline-none cursor-pointer min-w-0"
                title={`${settings.siteName || ui('দেশকথন', 'DeshKothon')} ${ui('হোমপেজ', 'Home')}`}
                aria-label={ui('হোমপেজ', 'Home')}
              >
                <img
                  src={logoSrc}
                  alt={settings.siteName || ui('দেশকথন', 'DeshKothon')}
                  className="h-8 max-w-[125px] w-auto object-contain dark:drop-shadow-[0_0_1px_rgba(255,255,255,0.45)]"
                  onError={(e) => {
                    e.currentTarget.src = '/footer-logo.png';
                  }}
                />
              </button>
            </div>

            <div className="flex items-center gap-0.5 shrink-0">
              <div className="relative group-translate-menu">
                <button
                  type="button"
                  onClick={() => setTranslateOpen((prev) => !prev)}
                  className="px-1.5 py-0.5 rounded border border-rose-800/35 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-950/60 text-rose-900 dark:text-rose-200 text-[10.5px] font-bold whitespace-nowrap cursor-pointer mr-0.5"
                  aria-expanded={translateOpen}
                  aria-label="Translate"
                  title="Translate"
                >
                  <span>Translate</span>
                </button>

                {translateOpen && (
                  <div className="absolute right-0 top-full mt-1.5 w-52 max-h-80 overflow-y-auto z-50 bg-white dark:bg-[#151821] border border-stone-200 dark:border-stone-700 rounded-md shadow-xl py-1">
                    {languages.map((item) => {
                      const isSelected = lang === item.code;
                      return (
                        <button
                          key={item.code}
                          type="button"
                          onClick={() => {
                            setLanguage(item.code);
                            setTranslateOpen(false);
                          }}
                          className={`w-full px-3 py-1.5 text-left text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 font-bold'
                              : 'text-stone-800 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800'
                          }`}
                        >
                          <span className="truncate">
                            {item.label}
                            {item.nativeLabel !== item.label ? (
                              <span className="ml-1.5 text-[10px] text-stone-500 dark:text-stone-400">
                                ({item.nativeLabel})
                              </span>
                            ) : null}
                          </span>
                          {isSelected && <Check className="w-3.5 h-3.5 shrink-0 text-rose-700 dark:text-rose-400" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => setSearchOpen(!searchOpen)}
                className="p-1.5 rounded-md text-stone-700 dark:text-stone-300 hover:text-rose-800 dark:hover:text-rose-400 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
                title={ui('অনুসন্ধান', 'Search')}
                aria-label={ui('অনুসন্ধান', 'Search')}
              >
                <Search className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onToggleDarkMode}
                className="p-1.5 rounded-md text-stone-700 dark:text-stone-300 hover:text-amber-500 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
                title={darkMode ? ui('লাইট মোড', 'Light Mode') : ui('ডার্ক মোড', 'Dark Mode')}
                aria-label={ui('মুড পরিবর্তন', 'Toggle theme')}
              >
                {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={onOpenAuth}
                className={`rounded-full transition-colors cursor-pointer flex items-center justify-center ${
                  user
                    ? 'p-1 hover:bg-stone-100 dark:hover:bg-stone-800'
                    : 'p-1.5 rounded-md text-stone-700 dark:text-stone-300 hover:text-rose-800 dark:hover:text-rose-400 hover:bg-stone-100 dark:hover:bg-stone-800'
                }`}
                title={user ? `${displayName} (${ui('প্রোফাইল', 'Profile')})` : ui('লগইন', 'Login')}
                aria-label={user ? ui('প্রোফাইল', 'Profile') : ui('লগইন', 'Login')}
              >
                {user ? (
                  user.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt={displayName}
                      referrerPolicy="no-referrer"
                      className="w-5 h-5 rounded-full object-cover ring-1 ring-rose-700/60"
                    />
                  ) : (
                    <span className="w-5 h-5 rounded-full bg-rose-900 text-white flex items-center justify-center text-[10px] font-bold">
                      <UserIcon className="w-3 h-3" />
                    </span>
                  )
                ) : (
                  <LogIn className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          {searchOpen && (
            <div className="bg-stone-100 dark:bg-stone-900 border-t border-stone-200 dark:border-stone-800 px-3 py-2">
              <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={ui('যেকোনো খবর বা বিষয় লিখে সার্চ করুন...', 'Search any news headline or topic...')}
                  className="flex-1 px-3 py-1.5 text-sm bg-white dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-1 focus:ring-rose-800"
                  autoFocus
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 bg-rose-900 text-white text-xs font-medium rounded hover:bg-rose-800 transition-colors shrink-0 cursor-pointer"
                >
                  {ui('অনুসন্ধান', 'Search')}
                </button>
              </form>
            </div>
          )}
        </div>
      )}

      {/* Desktop & Tablet Sticky Category Navigation Bar (hidden on mobile; mobile shows Breaking News directly below logo) */}
      <nav className="hidden md:block sticky top-0 z-40 bg-white/95 dark:bg-[#12151b]/95 border-y border-stone-200 dark:border-stone-800 shadow-xs backdrop-blur-md transition-colors">
        <div className="max-w-7xl mx-auto px-2 sm:px-5 lg:px-6">
          <div className="flex items-center justify-between gap-1 sm:gap-2">
            {isScrolled && (
              <div className="flex items-center shrink-0">
                <button
                  type="button"
                  onClick={() => handleLogoTap(false)}
                  className="flex items-center py-0.5 px-1 sm:px-1.5 rounded hover:bg-stone-100 dark:hover:bg-stone-800 transition-all shrink-0 group focus:outline-none cursor-pointer"
                  title={`${settings.siteName || ui('দেশকথন', 'DeshKothon')} ${ui('হোমপেজ', 'Home')}`}
                  aria-label={ui('হোমপেজ', 'Home')}
                >
                  <img
                    src={logoSrc}
                    alt={settings.siteName || ui('দেশকথন', 'DeshKothon')}
                    className="max-h-6 sm:max-h-7 lg:max-h-7 max-w-[82px] sm:max-w-[116px] xl:max-w-[120px] w-auto object-contain dark:drop-shadow-[0_0_1px_rgba(255,255,255,0.45)]"
                    onError={(e) => {
                      e.currentTarget.src = '/footer-logo.png';
                    }}
                  />
                </button>
                <span
                  className="h-4 sm:h-5 w-px bg-stone-200 dark:bg-stone-800 mx-1 sm:mx-1.5 shrink-0"
                  aria-hidden="true"
                />
              </div>
            )}

            <div className="relative flex items-center flex-1 min-w-0">
              {canScrollLeft && (
                <button
                  type="button"
                  onClick={() => scrollNavBy(-180)}
                  className="hidden md:inline-flex xl:hidden shrink-0 p-1 rounded-full bg-white/95 dark:bg-[#12151b]/95 border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-200 hover:text-[#b91c1c] shadow-xs mr-1 cursor-pointer"
                  aria-label={ui('বামের মেনু দেখুন', 'Scroll menus left')}
                  title={ui('বামের মেনু', 'Previous menus')}
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
              )}

              <div
                ref={navScrollRef}
                onScroll={updateNavScrollButtons}
                className="flex items-center overflow-x-auto xl:overflow-visible no-scrollbar gap-1 xl:gap-0 xl:justify-between text-sm font-medium flex-1 min-w-0"
              >
                <button
                  type="button"
                  onClick={() => onNavigate('latest')}
                  className={`py-1.5 whitespace-nowrap transition-colors border-b-2 flex items-center shrink-0 cursor-pointer ${desktopNavBtnClass} ${
                    activeCategory === 'latest'
                      ? 'border-[#b91c1c] text-[#b91c1c] dark:border-rose-500 dark:text-rose-400'
                      : 'border-transparent text-stone-900 dark:text-stone-100 hover:text-[#b91c1c] dark:hover:text-rose-400'
                  }`}
                >
                  <span>{ui('সর্বশেষ', 'Latest')}</span>
                </button>

                {primaryCategories.map((cat, idx) => {
                  const subs = cat.subCategories || [];
                  const hasSubs = subs.length > 0;
                  const isActive = activeCategory === cat.slug;
                  const isHovered = hoveredCatId === cat.id;

                  return (
                    <div
                      key={cat.id}
                      className="relative group-cat-nav shrink-0"
                      onMouseEnter={() => hasSubs && handleCatEnter(cat.id)}
                      onMouseLeave={handleCatLeave}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onNavigate('category', cat.slug);
                          setHoveredCatId(null);
                        }}
                        className={`py-1.5 whitespace-nowrap transition-colors border-b-2 cursor-pointer ${desktopNavBtnClass} ${
                          isActive
                            ? 'border-[#b91c1c] text-[#b91c1c] dark:border-rose-500 dark:text-rose-400'
                            : 'border-transparent text-stone-900 dark:text-stone-100 hover:text-[#b91c1c] dark:hover:text-rose-400'
                        }`}
                      >
                        <span>{cat.name}</span>
                      </button>

                      {hasSubs && isHovered && (
                        <div
                          onMouseEnter={() => handleCatEnter(cat.id)}
                          onMouseLeave={handleCatLeave}
                          className={`hidden xl:block absolute top-full pt-1 z-50 ${
                            idx > 5 ? 'right-0' : 'left-0'
                          } min-w-[260px] sm:min-w-[320px] max-w-[420px]`}
                        >
                          <div className="relative bg-white dark:bg-[#151821] border border-stone-200 dark:border-stone-800 border-t-2 border-t-[#b91c1c] rounded-md shadow-2xl overflow-hidden">
                            <div className="px-3.5 py-2 bg-stone-50 dark:bg-stone-900/70 border-b border-stone-100 dark:border-stone-800 flex items-center justify-between">
                              <button
                                type="button"
                                onClick={() => {
                                  onNavigate('category', cat.slug);
                                  setHoveredCatId(null);
                                }}
                                className="font-serif font-bold text-stone-900 dark:text-stone-100 text-sm hover:text-[#b91c1c] dark:hover:text-rose-400 transition-colors text-left cursor-pointer"
                              >
                                {cat.name}
                              </button>
                              <span className="text-[11px] text-stone-500 dark:text-stone-400">
                                {toBn(subs.length)} {ui('টি উপ-বিভাগ', 'subtopics')}
                              </span>
                            </div>

                            <div className={`p-2 ${subs.length > 3 ? 'grid grid-cols-2 gap-1' : 'space-y-1'}`}>
                              {subs.map((sub) => (
                                <button
                                  key={sub.id}
                                  type="button"
                                  onClick={() => {
                                    onNavigate('search', sub.name);
                                    setHoveredCatId(null);
                                  }}
                                  className="w-full text-left px-2.5 py-2 rounded text-xs sm:text-[13px] font-serif font-medium text-stone-800 dark:text-stone-200 hover:text-[#b91c1c] dark:hover:text-rose-400 hover:bg-rose-50/80 dark:hover:bg-rose-950/40 transition-all flex items-center justify-between group/subitem truncate cursor-pointer"
                                >
                                  <span className="truncate">{sub.name}</span>
                                  <ChevronRight className="w-3 h-3 text-[#b91c1c] opacity-0 group-hover/subitem:opacity-100 transition-opacity shrink-0 ml-1" />
                                </button>
                              ))}
                            </div>

                            <div className="px-3.5 py-2 bg-stone-50 dark:bg-stone-900 border-t border-stone-100 dark:border-stone-800 flex items-center justify-between">
                              <span className="text-[11px] font-serif text-stone-500 dark:text-stone-400">
                                {ui('বিভাগ:', 'Section:')} {cat.name}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  onNavigate('category', cat.slug);
                                  setHoveredCatId(null);
                                }}
                                className="text-xs font-serif font-bold text-[#b91c1c] dark:text-rose-400 hover:underline flex items-center gap-0.5 cursor-pointer"
                              >
                                <span>{ui('সব খবর', 'All News')}</span>
                                <ChevronRight className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
                {/* "আরও / More" Menu Item — Right alongside the other menus */}
                <div className="relative group/more group-more-nav shrink-0">
                  <button
                    type="button"
                    onClick={() => setMoreOpen((prev) => !prev)}
                    className={`py-1.5 whitespace-nowrap transition-colors border-b-2 flex items-center cursor-pointer ${desktopNavBtnClass} ${
                      moreOpen
                        ? 'border-[#b91c1c] text-[#b91c1c] dark:border-rose-500 dark:text-rose-400'
                        : 'border-transparent text-stone-900 dark:text-stone-100 hover:text-[#b91c1c] dark:hover:text-rose-400'
                    }`}
                    aria-expanded={moreOpen}
                    title={ui('আরও বিভাগসমূহ', 'More Sections')}
                  >
                    <span>{ui('আরও', 'More')}</span>
                  </button>

                  <div
                    className={`${
                      moreOpen ? 'hidden xl:block' : 'hidden xl:group-hover/more:block'
                    } absolute right-0 top-full pt-1 z-50`}
                  >
                      <div className="relative bg-white dark:bg-[#151821] border border-stone-200 dark:border-stone-800 border-t-2 border-t-[#b91c1c] rounded-lg shadow-2xl w-[280px] overflow-hidden">
                        <div className="px-3.5 py-2 bg-stone-50 dark:bg-stone-900/60 border-b border-stone-100 dark:border-stone-800 flex items-center justify-between">
                          <span className="font-serif font-bold text-stone-900 dark:text-stone-100 text-xs">
                            {ui('অন্যান্য বিভাগসমূহ', 'Other Categories')}
                          </span>
                          <span className="text-[11px] text-stone-400">
                            {toBn(extraCategories.length)}
                            {ui('টি', '')}
                          </span>
                        </div>
                        <div className="p-2 max-h-[300px] overflow-y-auto no-scrollbar grid grid-cols-2 gap-1">
                          {extraCategories.map((cat) => (
                            <button
                              key={cat.id}
                              type="button"
                              onClick={() => {
                                onNavigate('category', cat.slug);
                                setMoreOpen(false);
                              }}
                              className="px-2.5 py-1.5 rounded text-left text-xs font-serif font-medium text-stone-800 dark:text-stone-200 hover:text-[#b91c1c] dark:hover:text-rose-400 hover:bg-stone-100 dark:hover:bg-stone-800/60 transition-all flex items-center justify-between truncate cursor-pointer"
                            >
                              <span className="truncate">{cat.name}</span>
                              <ChevronRight className="w-2.5 h-2.5 text-[#b91c1c] opacity-60 shrink-0" />
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                </div>
              </div>

              {canScrollRight && (
                <button
                  type="button"
                  onClick={() => scrollNavBy(180)}
                  className="hidden md:inline-flex xl:hidden shrink-0 p-1 rounded-full bg-white/95 dark:bg-[#12151b]/95 border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-200 hover:text-[#b91c1c] shadow-xs ml-1 cursor-pointer"
                  aria-label={ui('ডানের আরও মেনু দেখুন', 'Scroll menus right')}
                  title={ui('আরও মেনু', 'More menus')}
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Fixed Text-Only Translate Button + 14-Language Selector */}
            <div className="relative group-translate-menu shrink-0 ml-1.5">
              <button
                type="button"
                onClick={() => setTranslateOpen((prev) => !prev)}
                className="px-2.5 py-1 rounded border border-rose-800/35 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-900 hover:text-white dark:hover:bg-rose-700 text-rose-900 dark:text-rose-200 text-xs font-bold whitespace-nowrap transition-colors shadow-2xs cursor-pointer"
                aria-expanded={translateOpen}
                aria-label="Translate"
                title="Translate"
              >
                <span>Translate</span>
              </button>

              {translateOpen && (
                <div className="absolute right-0 top-full mt-1.5 w-56 max-h-80 overflow-y-auto z-50 bg-white dark:bg-[#151821] border border-stone-200 dark:border-stone-700 rounded-md shadow-xl py-1">
                  {languages.map((item) => {
                    const isSelected = lang === item.code;
                    return (
                      <button
                        key={item.code}
                        type="button"
                        onClick={() => {
                          setLanguage(item.code);
                          setTranslateOpen(false);
                        }}
                        className={`w-full px-3 py-1.5 text-left text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 font-bold'
                            : 'text-stone-800 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800'
                        }`}
                      >
                        <span className="truncate">
                          {item.label}
                          {item.nativeLabel !== item.label ? (
                            <span className="ml-1.5 text-[10px] text-stone-500 dark:text-stone-400">
                              ({item.nativeLabel})
                            </span>
                          ) : null}
                        </span>
                        {isSelected && <Check className="w-3.5 h-3.5 shrink-0 text-rose-700 dark:text-rose-400" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Tablet & Desktop Menubar Right Utility Icons */}
            <div className="hidden md:flex items-center gap-0.5 shrink-0 relative z-20 bg-white/95 dark:bg-[#12151b]/95 pl-2 border-l border-stone-200 dark:border-stone-800">
              <button
                type="button"
                onClick={() => setSearchOpen(!searchOpen)}
                className="p-1.5 lg:p-2 rounded text-stone-700 dark:text-stone-300 hover:text-rose-800 dark:hover:text-rose-400 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
                title={ui('সংবাদ অনুসন্ধান করুন', 'Search News')}
                aria-label={ui('অনুসন্ধান', 'Search')}
              >
                <Search className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onToggleDarkMode}
                className="p-1.5 lg:p-2 rounded text-stone-700 dark:text-stone-300 hover:text-amber-500 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
                title={darkMode ? ui('লাইট মোড', 'Light Mode') : ui('ডার্ক মোড', 'Dark Mode')}
                aria-label={ui('থিম পরিবর্তন', 'Toggle theme')}
              >
                {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={onOpenAuth}
                className={`ml-0.5 rounded-full transition-colors cursor-pointer flex items-center justify-center ${
                  user
                    ? 'p-1 hover:bg-stone-100 dark:hover:bg-stone-800'
                    : 'p-1.5 lg:p-2 rounded text-stone-700 dark:text-stone-300 hover:text-rose-800 dark:hover:text-rose-400 hover:bg-stone-100 dark:hover:bg-stone-800'
                }`}
                title={user ? `${displayName} · ${ui('প্রোফাইল দেখুন', 'View Profile')}` : ui('লগইন', 'Login')}
                aria-label={user ? ui('প্রোফাইল', 'Profile') : ui('লগইন', 'Login')}
              >
                {user ? (
                  user.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt={displayName}
                      referrerPolicy="no-referrer"
                      className="w-6 h-6 rounded-full object-cover ring-1 ring-rose-700/60"
                    />
                  ) : (
                    <span className="w-6 h-6 rounded-full bg-rose-900 text-white flex items-center justify-center">
                      <UserIcon className="w-3.5 h-3.5" />
                    </span>
                  )
                ) : (
                  <LogIn className="w-4 h-4" />
                )}
              </button>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => onNavigate('admin')}
                  className="ml-1 px-2 py-1 rounded bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 text-[11px] font-bold flex items-center gap-1 hover:bg-stone-800 dark:hover:bg-stone-200 transition-colors cursor-pointer"
                  title={ui('অ্যাডমিন প্যানেল', 'Admin Panel')}
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 dark:text-emerald-700" />
                  <span className="hidden lg:inline">{ui('অ্যাডমিন', 'Admin')}</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Desktop & Tablet Sticky Search Bar (when scrolled) */}
        {searchOpen && isScrolled && (
          <div className="border-t border-stone-200 dark:border-stone-800 bg-stone-100 dark:bg-stone-900 px-4 py-2.5">
            <form onSubmit={handleSearchSubmit} className="max-w-2xl mx-auto flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-2.5 w-4 h-4 text-stone-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={ui('যেকোনো খবর বা বিষয় লিখে সার্চ করুন...', 'Search any news headline or topic...')}
                  className="w-full pl-9 pr-4 py-1.5 text-sm bg-white dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-1 focus:ring-rose-800"
                  autoFocus
                />
              </div>
              <button
                type="submit"
                className="px-4 py-1.5 bg-rose-900 text-white text-sm font-medium rounded hover:bg-rose-800 transition-colors shrink-0 cursor-pointer"
              >
                {ui('অনুসন্ধান', 'Search')}
              </button>
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="p-1.5 text-stone-500 hover:text-stone-800 dark:hover:text-stone-200 cursor-pointer"
                aria-label={ui('বন্ধ করুন', 'Close')}
              >
                <X className="w-4 h-4" />
              </button>
            </form>
          </div>
        )}

        {/* Inline Extra Categories Strip on Mobile/Tablet when "আরও" is clicked (no popup modal) */}
        {moreOpen && (
          <div className="xl:hidden group-more-nav border-t border-stone-200 dark:border-stone-800 bg-stone-50/95 dark:bg-[#151821] px-3 sm:px-5 py-2.5">
            <div className="max-w-7xl mx-auto flex flex-wrap items-center gap-1.5">
              {extraCategories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    onNavigate('category', cat.slug);
                    setMoreOpen(false);
                  }}
                  className={`px-2.5 py-1 rounded text-xs sm:text-sm font-serif font-semibold transition-colors cursor-pointer ${
                    activeCategory === cat.slug
                      ? 'bg-[#b91c1c] text-white'
                      : 'bg-white dark:bg-stone-800 text-stone-800 dark:text-stone-200 border border-stone-200 dark:border-stone-700 hover:text-[#b91c1c] dark:hover:text-rose-400'
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </div>
        )}
      </nav>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative w-[86%] max-w-sm bg-white dark:bg-stone-900 p-5 overflow-y-auto z-10 flex flex-col justify-between shadow-2xl">
            <div>
              <div className="flex items-center justify-between border-b border-stone-200 dark:border-stone-800 pb-3 mb-4">
                <button
                  type="button"
                  onClick={() => handleLogoTap(true)}
                  className="focus:outline-none cursor-pointer text-left"
                >
                  <img
                    src={logoSrc}
                    alt={settings.siteName || ui('দেশকথন', 'DeshKothon')}
                    className="max-h-12 w-auto object-contain dark:drop-shadow-[0_0_1px_rgba(255,255,255,0.45)]"
                    onError={(e) => {
                      e.currentTarget.src = '/footer-logo.png';
                    }}
                  />
                </button>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  className="p-2 rounded text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-base font-medium mb-3.5">
                <button
                  type="button"
                  onClick={() => {
                    onNavigate('epaper');
                    setMobileOpen(false);
                  }}
                  className="col-span-2 flex items-center justify-center gap-2 px-3 py-3 rounded bg-rose-900 text-white font-bold text-[15px] shadow-xs"
                >
                  <Newspaper className="w-4 h-4 text-amber-300" />
                  <span>{ui('আজকের ই-পেপার (মুদ্রিত সংস্করণ)', "Today's E-Paper (Print Edition)")}</span>
                </button>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate('admin');
                      setMobileOpen(false);
                    }}
                    className="col-span-2 flex items-center justify-center gap-2 px-3 py-2.5 rounded bg-stone-900 dark:bg-stone-800 text-white font-bold text-sm shadow-xs cursor-pointer"
                  >
                    <ShieldCheck className="w-4 h-4 text-emerald-400" />
                    <span>{ui('অ্যাডমিন প্যানেল', 'Admin Panel')}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    onNavigate('latest');
                    setMobileOpen(false);
                  }}
                  className="text-left px-3.5 py-3 rounded bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 font-semibold"
                >
                  {ui('সর্বশেষ সংবাদ', 'Latest News')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onNavigate('breaking');
                    setMobileOpen(false);
                  }}
                  className="text-left px-3.5 py-3 rounded bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 font-semibold"
                >
                  {ui('ব্রেকিং নিউজ', 'Breaking News')}
                </button>
              </div>

              <div className="space-y-2">
                {categories.map((cat) => {
                  const hasSubs = Boolean(cat.subCategories && cat.subCategories.length > 0);
                  const isExpanded = expandedMobileCatId === cat.id;
                  return (
                    <div
                      key={cat.id}
                      className="rounded border border-stone-200/70 dark:border-stone-800 bg-stone-50/50 dark:bg-stone-800/30"
                    >
                      <div className="flex items-center justify-between">
                        <button
                          type="button"
                          onClick={() => {
                            onNavigate('category', cat.slug);
                            setMobileOpen(false);
                          }}
                          className="flex-1 text-left px-3.5 py-3 text-base text-stone-800 dark:text-stone-200 hover:text-rose-800 dark:hover:text-rose-400 font-semibold"
                        >
                          {cat.name}
                        </button>
                        {hasSubs && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setExpandedMobileCatId(isExpanded ? null : cat.id);
                            }}
                            className="p-2 text-stone-500 hover:text-rose-800"
                            aria-label={`${cat.name} ${ui('উপ-বিভাগ', 'subtopics')}`}
                          >
                            <ChevronDown
                              className={`w-4 h-4 transition-transform duration-200 ${
                                isExpanded ? 'rotate-180 text-rose-800 dark:text-rose-400' : ''
                              }`}
                            />
                          </button>
                        )}
                      </div>
                      {hasSubs && isExpanded && (
                        <div className="px-3 pb-2.5 pt-1 border-t border-stone-200/60 dark:border-stone-700/60 space-y-1">
                          {cat.subCategories!.map((sub) => (
                            <button
                              key={sub.id}
                              type="button"
                              onClick={() => {
                                onNavigate('search', sub.name);
                                setMobileOpen(false);
                              }}
                              className="w-full text-left px-2 py-1.5 text-xs text-stone-600 dark:text-stone-300 hover:text-rose-800 dark:hover:text-rose-400 rounded flex items-center justify-between"
                            >
                              <span>{sub.name}</span>
                              <ChevronRight className="w-3 h-3 text-stone-400" />
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-stone-200 dark:border-stone-800 pt-4 mt-6 text-xs text-stone-500 space-y-2">
              <button
                type="button"
                onClick={() => {
                  onNavigate('about');
                  setMobileOpen(false);
                }}
                className="block hover:text-stone-800 dark:hover:text-stone-200"
              >
                {ui('আমাদের সম্পর্কে', 'About Us')}
              </button>
              <button
                type="button"
                onClick={() => {
                  onNavigate('contact');
                  setMobileOpen(false);
                }}
                className="block hover:text-stone-800 dark:hover:text-stone-200"
              >
                {ui('যোগাযোগ ও বিজ্ঞাপন', 'Contact & Advertising')}
              </button>
              <button
                type="button"
                onClick={() => {
                  onNavigate('editorial-policy');
                  setMobileOpen(false);
                }}
                className="block hover:text-stone-800 dark:hover:text-stone-200"
              >
                {ui('সম্পাদকীয় নীতিমালা', 'Editorial Policy')}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
