import { useState } from 'react';
import {
  Archive,
  BookOpen,
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Home,
  LayoutGrid,
  Maximize2,
  Minimize2,
  Printer,
  Scissors,
  Search,
  Volume2,
  VolumeX,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import type { Article, Category, PageRoute, SiteSettings } from '../types/news';
import { formatBnDate, getBanglaCalendarDate, getIslamicDate, getLangLocale, toBn } from '../utils/bengali';
import { NewsImage } from './NewsImage';

interface EPaperPageProps {
  articles: Article[];
  categories: Category[];
  settings: SiteSettings;
  onNavigate: (route: PageRoute, param?: string) => void;
}

const EPAPER_PAGES = [
  { pageNumber: 1, pageTitle: 'প্রথম পাতা', categorySlug: 'bangladesh' },
  { pageNumber: 2, pageTitle: 'রাজনীতি ও জাতীয়', categorySlug: 'politics' },
  { pageNumber: 3, pageTitle: 'আন্তর্জাতিক', categorySlug: 'international' },
  { pageNumber: 4, pageTitle: 'অর্থনীতি ও বাণিজ্য', categorySlug: 'economy' },
  { pageNumber: 5, pageTitle: 'খেলাধুলা', categorySlug: 'sports' },
  { pageNumber: 6, pageTitle: 'বিনোদন ও সংস্কৃতি', categorySlug: 'entertainment' },
  { pageNumber: 7, pageTitle: 'প্রযুক্তি ও শিক্ষা', categorySlug: 'technology' },
  { pageNumber: 8, pageTitle: 'শেষ পাতা', categorySlug: 'special' },
];

export function EPaperPage({ articles, settings, onNavigate }: EPaperPageProps) {
  const { lang, ui, t } = useLanguage();
  const [pageNum, setPageNum] = useState(1);
  const [edition, setEdition] = useState(settings.epaperEdition || 'ঢাকা সংস্করণ');
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().slice(0, 10));
  const [viewMode, setViewMode] = useState<'single' | 'double'>('single');
  const [zoom, setZoom] = useState(1);
  const [newsprintTexture, setNewsprintTexture] = useState(true);
  const [showThumbnails, setShowThumbnails] = useState(false);
  const [clipMode, setClipMode] = useState(false);
  const [selectedClipping, setSelectedClipping] = useState<Article | null>(null);
  const [clipTab, setClipTab] = useState<'clipping' | 'text'>('clipping');
  const [clipFontSize, setClipFontSize] = useState<'normal' | 'large'>('normal');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSpeaking, setIsSpeaking] = useState(false);

  const pageConfig = EPAPER_PAGES[pageNum - 1] || EPAPER_PAGES[0];
  const nextPageConfig = EPAPER_PAGES[pageNum];

  const getPageArticles = (catSlug: string, offset: number) => {
    const matching = articles.filter((a) => a.categoryId === catSlug);
    const pool = matching.length >= 6 ? matching : [...matching, ...articles];
    const start = offset % Math.max(1, pool.length - 6);
    const slice = pool.slice(start, start + 6);
    return slice.length >= 6 ? slice : articles.slice(0, 6);
  };

  const pageArticles = getPageArticles(pageConfig.categorySlug, (pageNum - 1) * 3);
  const nextArticles = nextPageConfig
    ? getPageArticles(nextPageConfig.categorySlug, pageNum * 3)
    : [];

  const dateObj = new Date(selectedDate);
  const banglaDateStr = formatBnDate(dateObj);
  const banglaCalStr = getBanglaCalendarDate(dateObj);
  const hijriStr = getIslamicDate(dateObj);

  const shiftDate = (delta: number) => {
    const d = new Date(selectedDate);
    d.setDate(d.getDate() + delta);
    setSelectedDate(d.toISOString().slice(0, 10));
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen?.().catch(() => {});
      setIsFullscreen(false);
    }
  };

  const toggleSpeech = (text: string) => {
    if (!('speechSynthesis' in window)) return;
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = getLangLocale(lang);
    u.onend = () => setIsSpeaking(false);
    setIsSpeaking(true);
    window.speechSynthesis.speak(u);
  };

  const renderBroadsheetPage = (
    num: number,
    config: (typeof EPAPER_PAGES)[number],
    list: Article[]
  ) => {
    const lead = list[0];
    const second = list[1];
    const side = list.slice(2, 5);
    const bottom = list.slice(4, 6);

    return (
      <div
        className={`w-full max-w-[1040px] border-2 border-stone-900 shadow-2xl p-5 sm:p-8 text-stone-950 transition-colors ${
          newsprintTexture ? 'bg-[#f6f1e6]' : 'bg-white'
        }`}
      >
        {/* Newspaper Masthead */}
        <div className="border-b-4 border-double border-stone-900 pb-3 mb-4">
          <div className="flex flex-wrap items-center justify-between text-[11px] font-serif border-b border-stone-400 pb-1.5 mb-3 gap-2">
            <span>
              {t(settings.epaperVolume || 'বর্ষ ২৭')} · {t(settings.epaperIssue || 'সংখ্যা ৩১৮')} ·{' '}
              {t(edition)}
            </span>
            <span>
              {banglaDateStr} | {t(banglaCalStr)} | {t(hijriStr)}
            </span>
            <span>
              {ui('পৃষ্ঠা', 'Page')} {toBn(num)} / {toBn(EPAPER_PAGES.length)} · {ui('মূল্য:', 'Price:')}{' '}
              {t(settings.epaperPrice || '১২ টাকা')}
            </span>
          </div>

          <div className="flex items-center justify-between gap-4">
            <div className="hidden sm:block text-xs font-serif border border-stone-700 px-2.5 py-1">
              {t(config.pageTitle)}
            </div>
            <div className="flex-1 flex justify-center">
              <img
                src={
                  settings.logoUrl ||
                  '/assets/aistudio/_______News_Logo_with_Globe_and_Pen_799b5d6c.png'
                }
                alt={t(settings.siteName) || ui('সংবাদী', 'Sangbadi')}
                className="h-16 sm:h-20 w-auto object-contain"
              />
            </div>
            <div className="hidden sm:block text-xs font-serif text-right">
              <div>{ui('সত্যের সাথে মানুষের কথা দেশের কথা', 'Voice of the People and the Nation with Truth')}</div>
              <div className="text-[10px] text-stone-600">sangbadi.com</div>
            </div>
          </div>
        </div>

        {/* Broadsheet Grid */}
        <div className="grid grid-cols-12 gap-5">
          {/* Lead Column */}
          {lead && (
            <div className="col-span-12 lg:col-span-8 space-y-4">
              <article
                onClick={() => {
                  setSelectedClipping(lead);
                  setClipTab('clipping');
                }}
                className={`p-3 border transition-all cursor-pointer group ${
                  clipMode
                    ? 'border-dashed border-rose-600 bg-rose-50/60 hover:ring-2 hover:ring-rose-500'
                    : 'border-transparent hover:border-dashed hover:border-rose-400'
                }`}
              >
                <span className="text-[11px] font-bold text-rose-800 block mb-1">
                  {lead.categoryName}
                </span>
                <h1 className="text-2xl sm:text-4xl font-bold font-serif text-stone-950 leading-tight mb-3 group-hover:text-rose-900">
                  {lead.title}
                </h1>
                <div className="aspect-16/9 w-full overflow-hidden border border-stone-800 mb-3 bg-stone-200">
                  <NewsImage
                    src={lead.featuredImage}
                    alt={lead.title}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="columns-1 sm:columns-2 gap-5 text-xs sm:text-sm font-serif leading-relaxed text-stone-800 space-y-2 text-justify">
                  <p className="first-letter:text-4xl first-letter:font-bold first-letter:float-left first-letter:mr-2 first-letter:leading-none first-letter:text-rose-900">
                    {lead.excerpt || t(lead.content).slice(0, 320)}
                  </p>
                  <p>{t(lead.content).slice(0, 520)}</p>
                </div>
                <div className="mt-2 text-right">
                  <span className="text-[11px] font-serif font-bold text-rose-800 group-hover:underline">
                    {ui('(বিস্তারিত ও কাটিং দেখতে ক্লিক করুন) »', '(Click to view details & clipping) »')}
                  </span>
                </div>
              </article>

              {bottom.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t-2 border-stone-800">
                  {bottom.map((art) => (
                    <article
                      key={`bot-${art.id}`}
                      onClick={() => {
                        setSelectedClipping(art);
                        setClipTab('clipping');
                      }}
                      className="p-2.5 border border-stone-300 hover:border-dashed hover:border-rose-600 cursor-pointer space-y-1.5"
                    >
                      <span className="text-[10px] font-bold text-rose-800">{art.categoryName}</span>
                      <h3 className="text-base font-bold font-serif text-stone-950 leading-snug">
                        {art.title}
                      </h3>
                      <p className="text-xs font-serif text-stone-700 line-clamp-3">
                        {art.excerpt}
                      </p>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Sidebar Column */}
          <div className="col-span-12 lg:col-span-4 space-y-4 border-t lg:border-t-0 lg:border-l border-stone-400 lg:pl-5 pt-4 lg:pt-0">
            {second && (
              <section
                onClick={() => {
                  setSelectedClipping(second);
                  setClipTab('clipping');
                }}
                className="p-3 border border-stone-900 bg-stone-50/70 hover:border-dashed hover:border-rose-600 cursor-pointer space-y-2"
              >
                <span className="text-[10px] font-bold text-rose-800 block">
                  {ui('বিশেষ সংবাদ', 'Special Report')} · {second.categoryName}
                </span>
                <h2 className="text-lg font-bold font-serif text-stone-950 leading-snug">
                  {second.title}
                </h2>
                <div className="aspect-16/10 overflow-hidden border border-stone-700">
                  <NewsImage
                    src={second.featuredImage}
                    alt={second.title}
                    className="w-full h-full object-cover"
                  />
                </div>
                <p className="text-xs font-serif text-stone-700 line-clamp-4">{second.excerpt}</p>
              </section>
            )}

            <div className="divide-y divide-stone-400">
              {side.map((art) => (
                <article
                  key={`ep-side-${art.id}`}
                  onClick={() => {
                    setSelectedClipping(art);
                    setClipTab('clipping');
                  }}
                  className="py-3 first:pt-0 cursor-pointer hover:bg-rose-50/40 px-1.5 transition-colors space-y-1"
                >
                  <span className="text-[10px] font-bold text-rose-800">{art.categoryName}</span>
                  <h4 className="text-sm font-bold font-serif text-stone-950 leading-snug">
                    {art.title}
                  </h4>
                  <p className="text-xs font-serif text-stone-700 line-clamp-2">{art.excerpt}</p>
                </article>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-stone-200 dark:bg-stone-950 flex flex-col">
      {/* Top E-Paper Bar */}
      <div className="bg-white border-b border-stone-300 px-4 sm:px-6 py-2.5 text-stone-800 print:hidden">
        <div className="max-w-[1520px] mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <select
              value={edition}
              onChange={(e) => setEdition(e.target.value)}
              className="text-xs font-serif font-bold bg-stone-100 border border-stone-300 rounded px-2.5 py-1.5 text-stone-900"
            >
              <option value="ঢাকা সংস্করণ">{ui('ঢাকা সংস্করণ', 'Dhaka Edition')}</option>
              <option value="চট্টগ্রাম সংস্করণ">{ui('চট্টগ্রাম সংস্করণ', 'Chattogram Edition')}</option>
              <option value="সিলেট সংস্করণ">{ui('সিলেট সংস্করণ', 'Sylhet Edition')}</option>
            </select>

            <div className="flex items-center gap-1 bg-stone-100 border border-stone-300 rounded px-1.5 py-1">
              <button
                type="button"
                onClick={() => shiftDate(-1)}
                className="p-1 hover:bg-stone-200 text-stone-600 rounded cursor-pointer"
                title={ui('পূর্বের দিন', 'Previous Day')}
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="text-xs font-mono bg-transparent text-stone-800 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => shiftDate(1)}
                className="p-1 hover:bg-stone-200 text-stone-600 rounded cursor-pointer"
                title={ui('পরের দিন', 'Next Day')}
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setArchiveOpen(true)}
              className="hidden md:flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-stone-700 hover:text-rose-700 bg-stone-100 hover:bg-stone-200 border border-stone-300 rounded cursor-pointer"
            >
              <Archive className="w-3.5 h-3.5" />
              <span>{ui('আর্কাইভ', 'Archive')}</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="p-1.5 text-stone-600 hover:text-stone-900 hover:bg-stone-100 rounded cursor-pointer"
              title={ui('ই-পেপারে সংবাদ অনুসন্ধান', 'Search news in E-Paper')}
            >
              <Search className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3 py-1.5 bg-stone-800 hover:bg-stone-900 text-white text-xs font-semibold rounded flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{ui('পত্রিকা মুদ্রণ', 'Print Edition')}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="px-3 py-1.5 bg-rose-700 hover:bg-rose-800 text-white text-xs font-semibold rounded flex items-center gap-1.5 cursor-pointer"
            >
              <Home className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{ui('মূল পোর্টাল', 'Main Portal')}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Sub-Toolbar */}
      <div className="bg-[#f8f9fa] border-b border-stone-300 px-4 sm:px-6 py-1.5 text-stone-700 print:hidden">
        <div className="max-w-[1520px] mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="flex items-center bg-white border border-stone-300 rounded">
              <button
                type="button"
                disabled={pageNum <= 1}
                onClick={() => setPageNum((p) => Math.max(1, p - 1))}
                className="p-1.5 text-stone-600 hover:bg-stone-100 disabled:opacity-30 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <div className="relative">
                <select
                  value={pageNum}
                  onChange={(e) => setPageNum(Number(e.target.value))}
                  className="appearance-none bg-transparent text-xs font-serif font-bold text-stone-900 pl-3 pr-7 py-1 cursor-pointer focus:outline-none"
                >
                  {EPAPER_PAGES.map((p) => (
                    <option key={p.pageNumber} value={p.pageNumber}>
                      {ui('পাতা', 'Page')} {toBn(p.pageNumber)} : {t(p.pageTitle)}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3 h-3 text-stone-500 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
              <button
                type="button"
                disabled={pageNum >= EPAPER_PAGES.length}
                onClick={() => setPageNum((p) => Math.min(EPAPER_PAGES.length, p + 1))}
                className="p-1.5 text-stone-600 hover:bg-stone-100 disabled:opacity-30 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowThumbnails(!showThumbnails)}
              className={`px-2.5 py-1.5 text-xs font-semibold rounded flex items-center gap-1.5 border cursor-pointer ${
                showThumbnails
                  ? 'bg-rose-50 border-rose-300 text-rose-700'
                  : 'bg-white border-stone-300 text-stone-700 hover:bg-stone-100'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>{ui('পাতাসমূহ', 'Pages')}</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setClipMode(!clipMode)}
              className={`px-2.5 py-1.5 text-xs font-bold rounded flex items-center gap-1.5 border cursor-pointer ${
                clipMode
                  ? 'bg-rose-700 text-white border-rose-800'
                  : 'bg-white text-stone-800 border-stone-300 hover:bg-rose-50'
              }`}
            >
              <Scissors className="w-3.5 h-3.5" />
              <span>
                {clipMode ? ui('কাটিং চালু আছে', 'Clipping Active') : ui('কাটিং টুল', 'Clipping Tool')}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setViewMode(viewMode === 'single' ? 'double' : 'single')}
              className="hidden md:flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded border bg-white border-stone-300 text-stone-700 hover:bg-stone-100 cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>{viewMode === 'double' ? ui('দুই পাতা', 'Two Pages') : ui('এক পাতা', 'Single Page')}</span>
            </button>

            <div className="flex items-center bg-white border border-stone-300 rounded">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.7, +(z - 0.1).toFixed(1)))}
                className="p-1.5 hover:bg-stone-100 text-stone-600 cursor-pointer"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setZoom(1)}
                className="px-2 text-xs font-mono font-semibold text-stone-700 border-x border-stone-200 cursor-pointer"
              >
                {Math.round(zoom * 100)}%
              </button>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(1.4, +(z + 0.1).toFixed(1)))}
                className="p-1.5 hover:bg-stone-100 text-stone-600 cursor-pointer"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setNewsprintTexture(!newsprintTexture)}
              className={`p-1.5 rounded border cursor-pointer ${
                newsprintTexture
                  ? 'bg-amber-100 border-amber-300 text-amber-900'
                  : 'bg-white border-stone-300 text-stone-600'
              }`}
              title={ui('নিউজপ্রিন্ট পেপার মোড', 'Newsprint Paper Mode')}
            >
              <FileText className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={toggleFullscreen}
              className="p-1.5 bg-white hover:bg-stone-100 text-stone-600 border border-stone-300 rounded cursor-pointer"
              title={ui('পূর্ণ পর্দা', 'Fullscreen')}
            >
              {isFullscreen ? (
                <Minimize2 className="w-3.5 h-3.5" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Thumbnail Page Drawer */}
      {showThumbnails && (
        <div className="bg-white border-b border-stone-300 px-4 py-3 print:hidden">
          <div className="max-w-[1520px] mx-auto flex items-center gap-3 overflow-x-auto no-scrollbar">
            {EPAPER_PAGES.map((p) => {
              const active = p.pageNumber === pageNum;
              return (
                <button
                  key={p.pageNumber}
                  type="button"
                  onClick={() => {
                    setPageNum(p.pageNumber);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className={`shrink-0 flex flex-col items-center p-2 rounded border transition-all cursor-pointer ${
                    active
                      ? 'bg-rose-50 border-rose-600 ring-1 ring-rose-500'
                      : 'bg-stone-50 border-stone-300 hover:bg-stone-100'
                  }`}
                >
                  <div className="w-16 h-20 bg-white border border-stone-300 p-1 flex flex-col justify-between">
                    <div className="h-1 bg-stone-900 w-full" />
                    <div className="h-7 bg-stone-200 w-full" />
                    <div className="text-[8px] font-mono text-stone-500 text-center">
                      {ui('পৃ.', 'P.')}{toBn(p.pageNumber)}
                    </div>
                  </div>
                  <span className="text-[11px] font-serif font-bold mt-1 text-stone-800">
                    {toBn(p.pageNumber)}. {t(p.pageTitle)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Broadsheet Canvas */}
      <main className="flex-1 overflow-x-auto p-4 sm:p-6 lg:p-8 flex items-start justify-center">
        <div
          style={{ transform: `scale(${zoom})`, transformOrigin: 'top center' }}
          className={`flex gap-6 transition-transform ${
            viewMode === 'double' ? 'flex-row' : 'flex-col items-center'
          }`}
        >
          {renderBroadsheetPage(pageNum, pageConfig, pageArticles)}
          {viewMode === 'double' &&
            nextPageConfig &&
            renderBroadsheetPage(pageNum + 1, nextPageConfig, nextArticles)}
        </div>
      </main>

      {/* Clipping Modal */}
      {selectedClipping && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/75 backdrop-blur-xs">
          <div className="relative w-full max-w-4xl max-h-[92vh] bg-[#faf8f4] text-stone-900 rounded-xs shadow-2xl flex flex-col overflow-hidden border border-stone-300">
            <div className="bg-white px-5 py-3 flex items-center justify-between border-b border-stone-200 shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-7 h-7 bg-rose-700 text-white flex items-center justify-center rounded font-serif font-black text-sm">
                  {ui('সং', 'S')}
                </div>
                <div>
                  <h3 className="font-serif font-bold text-sm text-stone-900">
                    {t(settings.siteName)} {ui('ই-পেপার · সংবাদ কাটিং', 'E-Paper · News Clipping')}
                  </h3>
                  <span className="text-[11px] text-stone-500">
                    {t(edition)} · {ui('পৃষ্ঠা', 'Page')} {toBn(pageNum)} ({t(pageConfig.pageTitle)})
                  </span>
                </div>
              </div>

              <div className="hidden sm:flex items-center bg-stone-100 p-0.5 rounded border border-stone-300">
                <button
                  type="button"
                  onClick={() => setClipTab('clipping')}
                  className={`px-3 py-1 text-xs font-semibold rounded flex items-center gap-1.5 cursor-pointer ${
                    clipTab === 'clipping' ? 'bg-white text-rose-700 shadow-2xs' : 'text-stone-600'
                  }`}
                >
                  <Scissors className="w-3.5 h-3.5" />
                  <span>{ui('সংবাদ কাটিং', 'News Clipping')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setClipTab('text')}
                  className={`px-3 py-1 text-xs font-semibold rounded flex items-center gap-1.5 cursor-pointer ${
                    clipTab === 'text' ? 'bg-white text-rose-700 shadow-2xs' : 'text-stone-600'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>{ui('টেক্সট ভিউ', 'Text View')}</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                {clipTab === 'text' && (
                  <div className="flex items-center bg-stone-100 rounded px-1.5 py-1 text-xs border border-stone-300">
                    <button
                      type="button"
                      onClick={() => setClipFontSize('normal')}
                      className={`px-1.5 py-0.5 rounded text-[11px] cursor-pointer ${
                        clipFontSize === 'normal' ? 'bg-rose-700 text-white font-bold' : ''
                      }`}
                    >
                      {ui('স্বাভাবিক', 'Normal')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setClipFontSize('large')}
                      className={`px-1.5 py-0.5 rounded text-[11px] cursor-pointer ${
                        clipFontSize === 'large' ? 'bg-rose-700 text-white font-bold' : ''
                      }`}
                    >
                      {ui('বড়', 'Large')}
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() =>
                    toggleSpeech(
                      `${selectedClipping.title}${lang === 'bn' ? '। ' : '. '}${selectedClipping.content}`
                    )
                  }
                  className={`px-2.5 py-1 rounded text-xs flex items-center gap-1 border cursor-pointer ${
                    isSpeaking
                      ? 'bg-amber-600 text-white border-amber-700'
                      : 'bg-stone-100 text-stone-700 border-stone-300'
                  }`}
                >
                  {isSpeaking ? (
                    <VolumeX className="w-3.5 h-3.5" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5" />
                  )}
                  <span className="hidden sm:inline">
                    {isSpeaking ? ui('থামুন', 'Stop') : ui('শুনুন', 'Listen')}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-2.5 py-1 bg-stone-100 hover:bg-stone-200 text-stone-800 border border-stone-300 rounded text-xs flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-rose-700" />
                  <span className="hidden sm:inline">{ui('প্রিন্ট / সেভ', 'Print / Save')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    window.speechSynthesis?.cancel();
                    setIsSpeaking(false);
                    setSelectedClipping(null);
                  }}
                  className="p-1.5 rounded-full hover:bg-stone-100 text-stone-500 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="overflow-y-auto p-5 sm:p-8 flex-1">
              <div className="bg-white p-6 sm:p-8 rounded-xs border-2 border-dashed border-stone-400 shadow-md max-w-3xl mx-auto">
                <div className="border-b-2 border-stone-900 pb-3 mb-4 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <img
                      src={
                        settings.logoUrl ||
                        '/assets/aistudio/_______News_Logo_with_Globe_and_Pen_799b5d6c.png'
                      }
                      alt={t(settings.siteName) || ui('সংবাদী', 'Sangbadi')}
                      className="h-9 sm:h-10 w-auto object-contain"
                    />
                    <span className="text-stone-400">·</span>
                    <span className="text-xs font-serif font-bold text-rose-700">{t(edition)}</span>
                  </div>
                  <div className="text-[11px] font-serif text-stone-600 text-right">
                    <div>{banglaDateStr}</div>
                    <div className="font-bold text-stone-800">
                      {ui('পৃষ্ঠা', 'Page')} {toBn(pageNum)} ({t(pageConfig.pageTitle)})
                    </div>
                  </div>
                </div>

                <span className="text-xs font-serif font-bold text-rose-800 block mb-1">
                  {selectedClipping.categoryName}
                </span>
                <h1 className="text-2xl sm:text-3xl font-bold font-serif text-stone-950 leading-tight mb-3">
                  {selectedClipping.title}
                </h1>
                <div className="text-xs text-stone-600 mb-4 pb-2 border-b border-stone-200 flex items-center justify-between">
                  <span>
                    {ui('প্রতিবেদক:', 'Reporter:')}{' '}
                    {selectedClipping.authorName || ui('নিজস্ব প্রতিবেদক', 'Staff Correspondent')}
                  </span>
                  <span>{formatBnDate(selectedClipping.publishedAt)}</span>
                </div>

                {clipTab === 'clipping' && selectedClipping.featuredImage && (
                  <div className="mb-4">
                    <div className="w-full aspect-16/10 bg-stone-200 overflow-hidden border border-stone-800">
                      <NewsImage
                        src={selectedClipping.featuredImage}
                        alt={selectedClipping.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  </div>
                )}

                <div
                  className={`font-serif text-stone-800 leading-relaxed space-y-4 ${
                    clipTab === 'text' && clipFontSize === 'large'
                      ? 'text-lg sm:text-xl'
                      : 'text-sm sm:text-base'
                  }`}
                >
                  <p className="font-semibold text-stone-900">{selectedClipping.excerpt}</p>
                  {t(selectedClipping.content)
                    .split(/\n+/)
                    .map((p, i) => (
                      <p key={i}>{p}</p>
                    ))}
                </div>

                <div className="mt-6 pt-4 border-t border-stone-200 flex justify-between items-center">
                  <button
                    type="button"
                    onClick={() => {
                      const slug = selectedClipping.slug;
                      setSelectedClipping(null);
                      onNavigate('article', slug);
                    }}
                    className="text-xs font-bold text-rose-800 hover:underline cursor-pointer"
                  >
                    {ui('মূল পোর্টালে সম্পূর্ণ সংবাদ পড়ুন »', 'Read full article on Main Portal »')}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Archive Modal */}
      {archiveOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xs max-w-md w-full p-5 space-y-4 shadow-2xl border border-stone-200">
            <div className="flex items-center justify-between border-b border-stone-200 pb-2">
              <h3 className="font-serif font-bold text-base text-stone-900 flex items-center gap-2">
                <Calendar className="w-4 h-4 text-rose-700" />
                <span>{ui('পুরোনো সংখ্যা আর্কাইভ', 'Past Editions Archive')}</span>
              </h3>
              <button
                type="button"
                onClick={() => setArchiveOpen(false)}
                className="p-1 hover:bg-stone-100 rounded text-stone-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2">
              {[0, 1, 2, 3, 4].map((daysAgo) => {
                const d = new Date();
                d.setDate(d.getDate() - daysAgo);
                const iso = d.toISOString().slice(0, 10);
                return (
                  <button
                    key={iso}
                    type="button"
                    onClick={() => {
                      setSelectedDate(iso);
                      setArchiveOpen(false);
                    }}
                    className="w-full text-left px-3 py-2.5 rounded border border-stone-200 hover:border-rose-700 hover:bg-rose-50/40 text-xs font-serif flex items-center justify-between cursor-pointer"
                  >
                    <span className="font-bold text-stone-900">{formatBnDate(d)}</span>
                    <span className="text-stone-500">{t(edition)}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Search Modal */}
      {searchOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xs max-w-lg w-full p-5 space-y-4 shadow-2xl border border-stone-200 max-h-[80vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-stone-200 pb-2">
              <h3 className="font-serif font-bold text-base text-stone-900">
                {ui('ই-পেপারে সংবাদ খুঁজুন', 'Search in E-Paper')}
              </h3>
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="p-1 hover:bg-stone-100 rounded text-stone-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={ui('শিরোনাম লিখুন...', 'Enter headline...')}
              className="w-full px-3 py-2 text-xs border border-stone-300 rounded text-stone-900"
              autoFocus
            />
            <div className="overflow-y-auto space-y-2 flex-1">
              {articles
                .filter(
                  (a) =>
                    !searchQuery.trim() ||
                    a.title.toLowerCase().includes(searchQuery.trim().toLowerCase())
                )
                .slice(0, 8)
                .map((art) => (
                  <button
                    key={art.id}
                    type="button"
                    onClick={() => {
                      setSelectedClipping(art);
                      setSearchOpen(false);
                    }}
                    className="w-full text-left p-2.5 rounded border border-stone-200 hover:border-rose-700 text-xs font-serif font-bold text-stone-900 block cursor-pointer"
                  >
                    {art.title}
                  </button>
                ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
