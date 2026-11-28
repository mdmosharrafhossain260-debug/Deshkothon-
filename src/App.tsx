import { useEffect, useMemo, useRef, useState } from 'react';
import { Analytics } from '@vercel/analytics/react';
import { StickyBottomAd } from './components/AdBanner';
import { AdminPanel } from './components/AdminPanel';
import { ArticleDetail } from './components/ArticleDetail';
import { AuthModal } from './components/AuthModal';
import { BreakingTicker } from './components/BreakingTicker';
import { CreatorStudioPage } from './components/CreatorStudioPage';
import { EPaperPage } from './components/EPaperPage';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { HomePage } from './components/HomePage';
import { NewsCardModal } from './components/NewsCardModal';
import { EntryVideoAd, NotificationAd } from './components/SpecialAds';
import {
  BreakingPage,
  CategoryPage,
  LatestPage,
  PhotoGalleryPage,
  SearchPage,
  StaticPage,
  VideoPage,
} from './components/SecondaryPages';
import { FirebaseProvider, useFirebase } from './contexts/FirebaseContext';
import { LanguageProvider, useLanguage } from './contexts/LanguageContext';
import {
  INITIAL_BREAKING_NEWS,
  INITIAL_CATEGORIES,
  INITIAL_HOMEPAGE_SECTIONS,
} from './data/newsStore';
import type { Article, PageRoute } from './types/news';

function parseRouteFromPath(): { route: PageRoute; param: string } {
  if (typeof window === 'undefined') return { route: 'home', param: '' };
  const p = window.location.pathname;
  if (p === '/admin') return { route: 'admin', param: '' };
  if (p === '/creator') return { route: 'creator', param: '' };
  if (p.startsWith('/article/')) {
    return { route: 'article', param: decodeURIComponent(p.replace('/article/', '')) };
  }
  if (p.startsWith('/category/')) {
    return { route: 'category', param: decodeURIComponent(p.replace('/category/', '')) };
  }
  if (p === '/epaper') return { route: 'epaper', param: '' };
  if (p === '/latest') return { route: 'latest', param: '' };
  if (p === '/photos' || p === '/photo-gallery') return { route: 'photo-gallery', param: '' };
  if (p === '/videos' || p === '/video') return { route: 'video', param: '' };
  if (p === '/breaking') return { route: 'breaking', param: '' };
  if (p === '/about') return { route: 'about', param: '' };
  if (p === '/contact') return { route: 'contact', param: '' };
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

  const {
    user,
    userAccount,
    articles,
    adSlots,
    settings,
    updateUserProfile,
    trackAnalyticsEvent,
  } = useFirebase();

  const {
    lang,
    translateArticle,
    translateCategory,
    translateAdSlot,
    translateSettings,
    translateBreakingItem,
    translateSection,
  } = useLanguage();

  const lastTrackedRouteRef = useRef<string>('');

  const categories = INITIAL_CATEGORIES;
  const breakingNews = INITIAL_BREAKING_NEWS;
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
    if (typeof document !== 'undefined') {
      document.title =
        lang !== 'bn'
          ? `${displaySettings.siteName || 'DeshKothon'} | ${displaySettings.tagline || 'Truth with the People'}`
          : `${settings.siteName || 'দেশকথন'} | ${settings.tagline || 'সত্যের সাথে মানুষের কথা'}`;
    }
  }, [lang, displaySettings.siteName, displaySettings.tagline, settings.siteName, settings.tagline]);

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
    if (route === 'admin' || route === 'creator') return;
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

  const handleNavigate = (nextRoute: PageRoute, nextParam = '') => {
    setRoute(nextRoute);
    setParam(nextParam);
    window.scrollTo({ top: 0, behavior: 'smooth' });

    try {
      let path = '/';
      if (nextRoute === 'admin') path = '/admin';
      else if (nextRoute === 'creator') path = '/creator';
      else if (nextRoute === 'epaper') path = '/epaper';
      else if (nextRoute === 'latest') path = '/latest';
      else if (nextRoute === 'photo-gallery') path = '/photos';
      else if (nextRoute === 'video') path = '/videos';
      else if (nextRoute === 'category') path = `/category/${encodeURIComponent(nextParam)}`;
      else if (nextRoute === 'article') path = `/article/${encodeURIComponent(nextParam)}`;
      else if (nextRoute !== 'home') path = `/${nextRoute}`;

      if (window.location.pathname !== path) {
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

    if (route === 'creator') {
      return <CreatorStudioPage categories={displayCategories} onNavigate={handleNavigate} />;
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
          onNavigate={handleNavigate}
        />
      );
    }

    if (route === 'photo-gallery') {
      return <PhotoGalleryPage articles={displayArticles} />;
    }

    if (route === 'video') {
      return <VideoPage articles={displayArticles} onNavigate={handleNavigate} />;
    }

    if (route === 'breaking') {
      return <BreakingPage items={displayBreakingNews} onNavigate={handleNavigate} />;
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
          />
        </>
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
        <LanguageProvider>
          <AppContent />
        </LanguageProvider>
      </FirebaseProvider>
      <Analytics />
    </ErrorBoundary>
  );
}
