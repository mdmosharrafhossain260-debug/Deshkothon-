import { useEffect, useMemo, useRef, useState } from 'react';
import { BellRing, Check, Loader2, Square, X } from 'lucide-react';
import { StickyBottomAd } from './components/AdBanner';
import { AdminPanel } from './components/AdminPanel';
import { ArticleDetail } from './components/ArticleDetail';
import { AuthModal } from './components/AuthModal';
import { BreakingTicker } from './components/BreakingTicker';
import { EPaperPage } from './components/EPaperPage';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { HomePage } from './components/HomePage';
import { NewsCardModal } from './components/NewsCardModal';
import { EntryVideoAd, NotificationAd } from './components/SpecialAds';
import {
  AuthorProfilePage,
  BreakingPage,
  CategoryPage,
  LatestPage,
  PhotoGalleryPage,
  SearchPage,
  StaticPage,
  VideoPage,
} from './components/SecondaryPages';
import { AutoPublisherProvider, useAutoPublisher } from './contexts/AutoPublisherContext';
import { FirebaseProvider, useFirebase } from './contexts/FirebaseContext';
import { LanguageProvider, useLanguage } from './contexts/LanguageContext';
import {
  INITIAL_CATEGORIES,
  INITIAL_HOMEPAGE_SECTIONS,
} from './data/newsStore';
import type { Article, PageRoute } from './types/news';
import { toBn } from './utils/bengali';
import { getAutoBreakingItems } from './utils/breakingNews';
import { applyPageSeoMeta } from './utils/seoMeta';

function parseRouteFromPath(): { route: PageRoute; param: string } {
  if (typeof window === 'undefined') return { route: 'home', param: '' };
  const p = window.location.pathname.replace(/\/+$/, '') || '/';
  if (p === '/admin') return { route: 'admin', param: '' };
  if (p === '/creator') return { route: 'home', param: '' };
  if (p.startsWith('/article/')) {
    return { route: 'article', param: decodeURIComponent(p.slice('/article/'.length)) };
  }
  if (p.startsWith('/category/')) {
    return { route: 'category', param: decodeURIComponent(p.slice('/category/'.length)) };
  }
  if (p.startsWith('/author/')) {
    return { route: 'author', param: decodeURIComponent(p.slice('/author/'.length)) };
  }
  if (p === '/epaper') return { route: 'epaper', param: '' };
  if (p === '/latest') return { route: 'latest', param: '' };
  if (p === '/photos' || p === '/photo-gallery') return { route: 'photo-gallery', param: '' };
  if (p === '/videos' || p === '/video') return { route: 'video', param: '' };
  if (p === '/breaking') return { route: 'breaking', param: '' };
  if (p === '/opinion') return { route: 'opinion', param: '' };
  if (p === '/jobs') return { route: 'jobs', param: '' };
  if (p === '/special') return { route: 'special', param: '' };
  if (p === '/search') {
    const q = new URLSearchParams(window.location.search).get('q') || '';
    return { route: 'search', param: q };
  }
  if (p === '/about') return { route: 'about', param: '' };
  if (p === '/contact') return { route: 'contact', param: '' };
  if (p === '/editorial-policy') return { route: 'editorial-policy', param: '' };
  if (p === '/corrections-policy') return { route: 'corrections-policy', param: '' };
  if (p === '/privacy-policy') return { route: 'privacy-policy', param: '' };
  if (p === '/terms') return { route: 'terms', param: '' };
  if (p === '/ad-policy') return { route: 'ad-policy', param: '' };
  return { route: 'home', param: '' };
}

function AppContent() {
  const initial = parseRouteFromPath();
  const [route, setRoute] = useState<PageRoute>(initial.route);
  const [param, setParam] = useState<string>(initial.param);
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('sb_dark_mode') === 'true';
  });
  const [cardModalArticle, setCardModalArticle] = useState<Article | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [isSubscribed, setIsSubscribed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('dk_yt_subscribed') === 'true';
  });
  const [subscribeToast, setSubscribeToast] = useState<string | null>(null);
  const [showNotifPrompt, setShowNotifPrompt] = useState(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const {
    user,
    userAccount,
    isAdmin,
    articles,
    adSlots,
    settings,
    updateUserProfile,
    subscribeNewsletter,
    trackAnalyticsEvent,
  } = useFirebase();

  const {
    batchPosting,
    batchProgress,
    batchSummary,
    clearBatchSummary,
    stopBatchPublish,
  } = useAutoPublisher();

  const {
    lang,
    ui,
    translateArticle,
    translateCategory,
    translateAdSlot,
    translateSettings,
    translateBreakingItem,
    translateSection,
  } = useLanguage();

  const lastTrackedRouteRef = useRef<string>('');
  const seenArticleIdsRef = useRef<Set<string> | null>(null);
  const subscribeToastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 30000);
    return () => window.clearInterval(timer);
  }, []);

  // Show notification permission alert card ("হ্যাঁ" / "না") once for first-time website visitors
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (route === 'admin' || route === 'epaper') {
      setShowNotifPrompt(false);
      return;
    }
    if (!('Notification' in window)) return;
    if (Notification.permission !== 'default') return;
    if (localStorage.getItem('dk_notif_prompt_decision')) return;

    const timer = window.setTimeout(() => {
      setShowNotifPrompt(true);
    }, 1100);
    return () => window.clearTimeout(timer);
  }, [route]);

  const handleNotifPromptYes = async () => {
    try {
      localStorage.setItem('dk_notif_prompt_decision', 'yes');
    } catch {
      // ignore storage errors
    }
    setShowNotifPrompt(false);

    if (typeof window === 'undefined' || !('Notification' in window)) return;
    try {
      const permission = await Notification.requestPermission();
      if (permission === 'granted') {
        localStorage.setItem('dk_browser_notif_enabled', 'true');
        new Notification(ui('সংবাদী লাইভ নোটিফিকেশন চালু হয়েছে', 'Sangbadi Live Alerts Enabled'), {
          body: ui(
            'নতুন সংবাদ প্রকাশিত হওয়ার সাথে সাথেই আপনি নোটিফিকেশন পাবেন।',
            'You will receive instant alerts whenever breaking stories are published.'
          ),
          icon: '/assets/aistudio/Bengali_News_Globe_Emblem__1__3ee19f52.png',
        });
      } else {
        localStorage.setItem('dk_browser_notif_enabled', 'false');
      }
    } catch {
      // ignore Notification permission errors
    }
  };

  const handleNotifPromptNo = () => {
    try {
      localStorage.setItem('dk_notif_prompt_decision', 'no');
      localStorage.setItem('dk_browser_notif_enabled', 'false');
    } catch {
      // ignore storage errors
    }
    setShowNotifPrompt(false);
  };

  const markSubscribedState = () => {
    setIsSubscribed(true);
    try {
      localStorage.setItem('dk_yt_subscribed', 'true');
    } catch {
      // ignore storage errors
    }
  };

  const handleToggleSubscribe = () => {
    if (isSubscribed) return;
    markSubscribedState();

    const emailCandidate =
      user?.email?.trim().toLowerCase() ||
      (typeof window !== 'undefined'
        ? (localStorage.getItem('dk_subscribed_email') || '').trim().toLowerCase()
        : '');

    if (emailCandidate) {
      try {
        localStorage.setItem('dk_subscribed_email', emailCandidate);
      } catch {
        // ignore
      }
      void subscribeNewsletter(emailCandidate).catch(() => {});
      void fetch('/api/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: emailCandidate }),
      }).catch(() => {});
    }

    setSubscribeToast(ui('সংবাদী সাবস্ক্রাইব করা হয়েছে', 'Subscribed to Sangbadi Updates'));
    if (subscribeToastTimerRef.current) clearTimeout(subscribeToastTimerRef.current);
    subscribeToastTimerRef.current = setTimeout(() => {
      setSubscribeToast(null);
    }, 3000);
  };

  const categories = INITIAL_CATEGORIES;
  const breakingNews = useMemo(() => getAutoBreakingItems(articles, nowMs), [articles, nowMs]);
  const sections = INITIAL_HOMEPAGE_SECTIONS;

  const displayArticles = useMemo(() => {
    if (lang === 'bn') return articles;
    return articles.map((art, idx) =>
      translateArticle(art, false, route === 'article' || (route === 'home' && idx >= 28))
    );
  }, [lang, articles, route, translateArticle]);

  const displayCategories = useMemo(
    () => (lang !== 'bn' ? categories.map(translateCategory) : categories),
    [lang, categories, translateCategory]
  );

  const displayAdSlots = useMemo(
    () => (lang !== 'bn' ? adSlots.map(translateAdSlot) : adSlots),
    [lang, adSlots, translateAdSlot]
  );

  const displaySettings = useMemo(
    () => (lang !== 'bn' ? translateSettings(settings) : settings),
    [lang, settings, translateSettings]
  );

  const displayBreakingNews = useMemo(
    () => (lang !== 'bn' ? breakingNews.map(translateBreakingItem) : breakingNews),
    [lang, breakingNews, translateBreakingItem]
  );

  const displaySections = useMemo(
    () => (lang !== 'bn' ? sections.map(translateSection) : sections),
    [lang, sections, translateSection]
  );

  useEffect(() => {
    const activeArticle =
      route === 'article'
        ? displayArticles.find((a) => a.slug === param || a.id === param) || displayArticles[0]
        : undefined;
    const activeCategory =
      route === 'category'
        ? displayCategories.find((c) => c.slug === param || c.id === param)
        : undefined;

    applyPageSeoMeta({
      route,
      lang,
      article: activeArticle,
      category: activeCategory,
      settings: lang !== 'bn' ? displaySettings : settings,
    });
  }, [route, param, lang, displayArticles, displayCategories, displaySettings, settings]);

  useEffect(() => {
    if (typeof userAccount?.darkMode === 'boolean') {
      setDarkMode(userAccount.darkMode);
    }
  }, [userAccount?.darkMode]);

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('sb_dark_mode', 'true');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('sb_dark_mode', 'false');
    }
  }, [darkMode]);

  const handleToggleDarkMode = () => {
    setDarkMode((prev) => {
      const next = !prev;
      if (user) {
        void updateUserProfile({ darkMode: next });
      }
      return next;
    });
  };

  useEffect(() => {
    const onPopState = () => {
      const next = parseRouteFromPath();
      setRoute(next.route);
      setParam(next.param);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (route === 'admin') return;
    const navKey = `${route}:${param}`;
    if (lastTrackedRouteRef.current === navKey) return;
    lastTrackedRouteRef.current = navKey;

    if (route === 'article') {
      const matched = articles.find((a) => a.slug === param || a.id === param) || articles[0];
      trackAnalyticsEvent({
        eventType: 'page_view',
        path: typeof window !== 'undefined' ? window.location.pathname : `/article/${param}`,
        articleId: matched?.id,
        articleTitle: matched?.title,
      });
    } else {
      trackAnalyticsEvent({
        eventType: 'page_view',
        path: typeof window !== 'undefined' ? window.location.pathname : '/',
      });
    }
  }, [route, param, articles, trackAnalyticsEvent]);

  // Live Browser Notification + in-app toast alert whenever new articles are published
  useEffect(() => {
    if (articles.length === 0) return;

    if (seenArticleIdsRef.current === null) {
      let persistedIds: string[] = [];
      try {
        const raw = localStorage.getItem('dk_notified_article_ids');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) persistedIds = parsed.map(String);
        }
      } catch {
        // ignore storage parse failure
      }
      const initialSet = new Set<string>([...persistedIds, ...articles.map((a) => a.id)]);
      seenArticleIdsRef.current = initialSet;
      try {
        localStorage.setItem('dk_notified_article_ids', JSON.stringify(Array.from(initialSet).slice(-120)));
      } catch {
        // ignore quota errors
      }
      return;
    }

    const seen = seenArticleIdsRef.current;
    const newlyPublished = articles.filter(
      (a) => a.status === 'published' && !seen.has(a.id)
    );
    if (newlyPublished.length === 0) return;

    newlyPublished.forEach((a) => seen.add(a.id));
    try {
      localStorage.setItem('dk_notified_article_ids', JSON.stringify(Array.from(seen).slice(-120)));
    } catch {
      // ignore quota errors
    }

    if (
      typeof window !== 'undefined' &&
      'Notification' in window &&
      Notification.permission === 'granted' &&
      localStorage.getItem('dk_browser_notif_enabled') !== 'false'
    ) {
      newlyPublished.slice(0, 2).forEach((art) => {
        try {
          const notif = new Notification(`সংবাদী · ${art.categoryName || 'ব্রেকিং নিউজ'}`, {
            body: art.title,
            icon: art.featuredImage || '/assets/aistudio/Bengali_News_Globe_Emblem__1__3ee19f52.png',
            tag: `sangbadi-${art.id}`,
          });
          notif.onclick = () => {
            window.focus();
            setRoute('article');
            setParam(art.slug || art.id);
            try {
              window.history.pushState(null, '', `/article/${encodeURIComponent(art.slug || art.id)}`);
            } catch {
              // ignore
            }
            notif.close();
          };
        } catch {
          // ignore Notification constructor errors in restricted browsers
        }
      });
    }
  }, [articles, route]);

  const handleNavigate = (nextRoute: PageRoute, nextParam = '') => {
    setRoute(nextRoute);
    setParam(nextParam);
    window.scrollTo({ top: 0, behavior: 'smooth' });

    try {
      let path = '/';
      if (nextRoute === 'admin') path = '/admin';
      else if (nextRoute === 'epaper') path = '/epaper';
      else if (nextRoute === 'latest') path = '/latest';
      else if (nextRoute === 'photo-gallery') path = '/photos';
      else if (nextRoute === 'video') path = '/videos';
      else if (nextRoute === 'category') path = `/category/${encodeURIComponent(nextParam)}`;
      else if (nextRoute === 'article') path = `/article/${encodeURIComponent(nextParam)}`;
      else if (nextRoute === 'author') path = `/author/${encodeURIComponent(nextParam)}`;
      else if (nextRoute === 'search') {
        path = nextParam ? `/search?q=${encodeURIComponent(nextParam)}` : '/search';
      } else if (nextRoute !== 'home') path = `/${nextRoute}`;

      if (`${window.location.pathname}${window.location.search}` !== path) {
        window.history.pushState(null, '', path);
      }
    } catch {
      // ignore history errors
    }
  };

  const renderMainContent = () => {
    if (route === 'admin') {
      return (
        <AdminPanel
          categories={categories}
          onNavigate={handleNavigate}
          onOpenNewsCardGenerator={(art) => setCardModalArticle(art)}
        />
      );
    }

    if (route === 'home') {
      return (
        <HomePage
          articles={displayArticles}
          categories={displayCategories}
          adSlots={displayAdSlots}
          sections={displaySections}
          onNavigate={handleNavigate}
        />
      );
    }

    if (route === 'epaper') {
      return (
        <EPaperPage
          articles={displayArticles}
          categories={displayCategories}
          settings={displaySettings}
          onNavigate={handleNavigate}
        />
      );
    }

    if (route === 'latest') {
      return (
        <LatestPage
          articles={displayArticles}
          adSlots={displayAdSlots}
          onNavigate={handleNavigate}
        />
      );
    }

    if (route === 'article') {
      const rawCurrentArticle =
        articles.find((a) => a.slug === param || a.id === param) || articles[0];
      const currentArticle =
        lang !== 'bn' ? translateArticle(rawCurrentArticle, true, false) : rawCurrentArticle;
      let rawRelated = articles.filter(
        (a) =>
          a.id !== rawCurrentArticle.id &&
          (a.categoryId === rawCurrentArticle.categoryId ||
            a.categoryName === rawCurrentArticle.categoryName)
      );
      if (rawRelated.length < 6) {
        const extra = articles.filter(
          (a) => a.id !== rawCurrentArticle.id && !rawRelated.some((r) => r.id === a.id)
        );
        rawRelated = [...rawRelated, ...extra];
      }
      const related =
        lang !== 'bn'
          ? rawRelated.slice(0, 6).map((a) => translateArticle(a, false, false))
          : rawRelated.slice(0, 6);
      return (
        <ArticleDetail
          article={currentArticle}
          relatedArticles={related}
          adSlots={displayAdSlots}
          onNavigate={handleNavigate}
          onOpenNewsCardGenerator={(art) => setCardModalArticle(art)}
          onOpenAuth={() => setAuthModalOpen(true)}
        />
      );
    }

    if (route === 'category' || ['opinion', 'jobs', 'special'].includes(route)) {
      const catKey = route === 'category' ? param : route;
      const rawCat = categories.find((c) => c.slug === catKey || c.id === catKey) || categories[0];
      const category =
        displayCategories.find((c) => c.slug === catKey || c.id === catKey) || displayCategories[0];
      const rawCatArticles = articles.filter(
        (a) => a.categoryId === rawCat.id || a.categoryName === rawCat.name
      );
      const catArticles =
        lang !== 'bn'
          ? rawCatArticles.map((a) => translateArticle(a, false, false))
          : rawCatArticles;
      return (
        <CategoryPage
          category={category}
          articles={catArticles}
          adSlots={displayAdSlots}
          onNavigate={handleNavigate}
        />
      );
    }

    if (route === 'search') {
      return (
        <SearchPage
          initialQuery={param}
          articles={displayArticles}
          categories={displayCategories}
          adSlots={displayAdSlots}
          onNavigate={handleNavigate}
        />
      );
    }

    if (route === 'photo-gallery') {
      return <PhotoGalleryPage articles={displayArticles} adSlots={displayAdSlots} />;
    }

    if (route === 'video') {
      return (
        <VideoPage
          articles={displayArticles}
          adSlots={displayAdSlots}
          onNavigate={handleNavigate}
        />
      );
    }

    if (route === 'breaking') {
      return (
        <BreakingPage
          items={displayBreakingNews}
          adSlots={displayAdSlots}
          onNavigate={handleNavigate}
        />
      );
    }

    if (route === 'author') {
      return (
        <AuthorProfilePage
          authorParam={param}
          articles={displayArticles}
          adSlots={displayAdSlots}
          onNavigate={handleNavigate}
        />
      );
    }

    const staticTypeMap: Record<
      string,
      'about' | 'contact' | 'editorial' | 'corrections' | 'privacy' | 'terms' | 'ad-policy'
    > = {
      about: 'about',
      contact: 'contact',
      'editorial-policy': 'editorial',
      'corrections-policy': 'corrections',
      'privacy-policy': 'privacy',
      terms: 'terms',
      'ad-policy': 'ad-policy',
    };

    const staticType = staticTypeMap[route] || 'about';
    return <StaticPage type={staticType} />;
  };

  if (route === 'admin') {
    return (
      <>
        <AdminPanel
          categories={categories}
          onNavigate={handleNavigate}
          onOpenNewsCardGenerator={(art) => setCardModalArticle(art)}
        />
        <NewsCardModal article={cardModalArticle} onClose={() => setCardModalArticle(null)} />
      </>
    );
  }

  return (
    <div className="min-h-screen flex flex-col justify-between bg-[#FDFBF7] dark:bg-[#0f1115] text-[#1c1917] dark:text-[#f3f4f6]">
      <div>
        {route !== 'epaper' && (
          <>
            <Header
              categories={displayCategories}
              activeCategory={route === 'category' ? param : route}
              onNavigate={handleNavigate}
              darkMode={darkMode}
              onToggleDarkMode={handleToggleDarkMode}
              adSlots={displayAdSlots}
              settings={displaySettings}
              onOpenAuth={() => setAuthModalOpen(true)}
              isSubscribed={isSubscribed}
              onToggleSubscribe={handleToggleSubscribe}
            />
            <BreakingTicker
              items={displayBreakingNews}
              articles={displayArticles}
              onNavigate={handleNavigate}
            />
          </>
        )}
        <main>{renderMainContent()}</main>
      </div>

      {route !== 'epaper' && (
        <>
          {(route === 'home' || route === 'article') && (
            <EntryVideoAd
              adSlots={displayAdSlots}
              routeKey={`${route}:${param}`}
              onNavigateContact={() => handleNavigate('contact')}
            />
          )}
          <NotificationAd
            adSlots={displayAdSlots}
            routeKey={`${route}:${param}`}
            onNavigateContact={() => handleNavigate('contact')}
          />
          <StickyBottomAd
            adSlots={displayAdSlots}
            onNavigateContact={() => handleNavigate('contact')}
          />
          <Footer
            categories={displayCategories}
            settings={displaySettings}
            adSlots={displayAdSlots}
            onNavigate={handleNavigate}
            onOpenAuth={() => setAuthModalOpen(true)}
            isSubscribed={isSubscribed}
            onSubscribed={markSubscribedState}
          />
        </>
      )}

      {showNotifPrompt && route !== 'epaper' && (
        <div
          role="dialog"
          aria-label={ui('নোটিফিকেশন অনুমতি', 'Notification Permission')}
          className="fixed top-3 sm:top-4 left-1/2 -translate-x-1/2 z-[95] max-w-md w-[calc(100%-1.5rem)] bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 border-t-4 border-t-rose-800 shadow-2xl rounded-xs p-3.5 animate-in fade-in slide-in-from-top-4"
        >
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-full bg-rose-100 dark:bg-rose-950/70 text-rose-800 dark:text-rose-400 flex items-center justify-center shrink-0">
              <BellRing className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1 space-y-2">
              <div>
                <p className="text-xs font-bold text-stone-900 dark:text-stone-100">
                  {ui('সংবাদী সংবাদ নোটিফিকেশন', 'Sangbadi Breaking News Alerts')}
                </p>
                <p className="text-[11px] text-stone-600 dark:text-stone-300 mt-0.5 leading-snug">
                  {ui(
                    'নতুন সংবাদ প্রকাশিত হলেই আপনার ব্রাউজারে লাইভ নোটিফিকেশন পেতে চান?',
                    'Would you like instant browser notifications when breaking news is published?'
                  )}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleNotifPromptYes()}
                  className="px-4 py-1.5 rounded bg-rose-900 hover:bg-rose-800 text-white text-xs font-bold cursor-pointer transition-colors"
                >
                  {ui('হ্যাঁ', 'Allow Alerts')}
                </button>
                <button
                  type="button"
                  onClick={handleNotifPromptNo}
                  className="px-4 py-1.5 rounded bg-stone-200 dark:bg-stone-800 hover:bg-stone-300 dark:hover:bg-stone-700 text-stone-800 dark:text-stone-200 text-xs font-bold cursor-pointer transition-colors"
                >
                  {ui('না', 'No Thanks')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {isAdmin && (batchPosting || batchSummary) && route !== 'epaper' && (
        <div className="fixed bottom-16 left-4 z-[93] max-w-sm w-[calc(100%-2rem)] bg-stone-900 text-white border border-amber-500/70 rounded-xs shadow-2xl p-3 text-xs space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-2 min-w-0">
              {batchPosting ? (
                <Loader2 className="w-4 h-4 animate-spin text-amber-400 shrink-0 mt-0.5" />
              ) : (
                <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              )}
              <div className="min-w-0">
                <p className="font-bold text-amber-300 tabular-nums">
                  {batchPosting
                    ? batchProgress
                      ? ui(
                          `ব্যাকগ্রাউন্ডে অটো-পোস্ট চলছে (${toBn(batchProgress.current)}/${toBn(batchProgress.total)})`,
                          `Auto-Publishing in Background (${batchProgress.current}/${batchProgress.total})`
                        )
                      : ui('ব্যাকগ্রাউন্ডে অটো-পোস্ট চলছে...', 'Auto-Publishing in Background...')
                    : ui('অটো-পোস্ট সম্পন্ন', 'Auto-Publishing Complete')}
                </p>
                <p className="text-[11px] text-stone-300 truncate mt-0.5">
                  {batchPosting ? batchProgress?.currentTitle || '' : batchSummary}
                </p>
              </div>
            </div>
            {!batchPosting && (
              <button
                type="button"
                onClick={clearBatchSummary}
                aria-label={ui('বন্ধ করুন', 'Close')}
                className="p-0.5 text-stone-400 hover:text-white cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleNavigate('admin')}
              className="px-2.5 py-1 rounded bg-rose-800 hover:bg-rose-700 text-white text-[11px] font-bold cursor-pointer"
            >
              {ui('অ্যাডমিন প্যানেলে যান', 'Open Admin Panel')}
            </button>
            {batchPosting && (
              <button
                type="button"
                onClick={stopBatchPublish}
                className="px-2.5 py-1 rounded bg-stone-700 hover:bg-stone-600 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Square className="w-2.5 h-2.5 fill-current" />
                <span>{ui('থামান', 'Stop')}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {subscribeToast && route !== 'epaper' && (
        <div className="fixed bottom-16 right-4 z-[92] bg-stone-900 dark:bg-stone-800 text-white px-3.5 py-2 rounded shadow-xl border border-stone-700 flex items-center gap-2 text-xs font-semibold">
          <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span>{subscribeToast}</span>
        </div>
      )}

      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onNavigate={handleNavigate}
      />

      <NewsCardModal article={cardModalArticle} onClose={() => setCardModalArticle(null)} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <FirebaseProvider>
        <AutoPublisherProvider>
          <LanguageProvider>
            <AppContent />
          </LanguageProvider>
        </AutoPublisherProvider>
      </FirebaseProvider>
    </ErrorBoundary>
  );
}
