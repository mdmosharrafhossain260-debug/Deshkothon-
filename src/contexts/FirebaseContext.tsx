import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  INITIAL_AD_SLOTS,
  INITIAL_AFFILIATE_PRODUCTS,
  INITIAL_ARTICLES,
  INITIAL_CATEGORIES,
  INITIAL_COMMENTS,
  INITIAL_SETTINGS,
  incrementArticleView,
} from '../data/newsStore';
import {
  ADMIN_EMAIL,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import type {
  AdSlot,
  AffiliateProduct,
  AnalyticsEventItem,
  Article,
  CommentItem,
  MonetizationConfig,
  PayoutMethod,
  SiteSettings,
  UserAccount,
  WithdrawalRequest,
} from '../types/news';
import {
  DEFAULT_MONETIZATION_CONFIG,
  detectDeviceType,
  detectSessionTrafficContext,
  getDateKeys,
  getLocalAnalyticsEvents,
  markLocalEventsSynced,
  saveLocalAnalyticsEvent,
} from '../utils/analyticsTracker';
import { autoEnrichArticleSeo } from '../utils/seoMeta';

// Revenue model constants: ৳500 gross per 1,000 article views (70% Contributor = ৳350, 30% Website = ৳150)
export const GROSS_REVENUE_PER_1000_VIEWS = 500;
export const CONTRIBUTOR_SHARE_RATIO = 0.7;
export const WEBSITE_SHARE_RATIO = 0.3;

export function calculateArticleGrossRevenue(views: number): number {
  return Math.round(((Math.max(0, views) / 1000) * GROSS_REVENUE_PER_1000_VIEWS) * 100) / 100;
}

export function calculateContributorEarnings(views: number): number {
  return Math.round(calculateArticleGrossRevenue(views) * CONTRIBUTOR_SHARE_RATIO * 100) / 100;
}

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').replace(/-+/g, '-').slice(0, 128);
  return cleaned || `id-${Date.now()}`;
}

function clampStr(val: unknown, max: number): string {
  if (val == null) return '';
  return String(val).trim().slice(0, max);
}

const inFlightAnalyticsIds = new Set<string>();
let isFlushingAnalytics = false;

interface FirebaseContextValue {
  user: User | null;
  userAccount: UserAccount | null;
  authReady: boolean;
  adSlotsReady: boolean;
  isAdmin: boolean;
  authLoading: boolean;
  authError: string | null;
  articles: Article[];
  adSlots: AdSlot[];
  affiliateLinks: AffiliateProduct[];
  settings: SiteSettings;
  bookmarks: string[];
  withdrawals: WithdrawalRequest[];
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  updateUserProfile: (patch: {
    displayName?: string;
    bio?: string;
    phone?: string;
    location?: string;
    payoutMethod?: PayoutMethod;
    payoutAccount?: string;
    preferredFontSize?: 'normal' | 'large';
    darkMode?: boolean;
  }) => Promise<void>;
  toggleUserBookmark: (articleId: string) => Promise<boolean>;
  subscribeNewsletter: (email?: string) => Promise<void>;
  fetchArticleComments: (articleId: string) => Promise<CommentItem[]>;
  submitArticleComment: (article: Article, content: string, authorDisplay?: string) => Promise<CommentItem>;
  saveAdminArticle: (article: Partial<Article> & { title: string; content: string; categoryId: string }) => Promise<Article>;
  deleteAdminArticle: (articleId: string) => Promise<void>;
  trackArticleView: (articleId: string) => Promise<void>;
  updateWithdrawalStatus: (
    withdrawalId: string,
    status: 'approved' | 'rejected',
    adminNote?: string
  ) => Promise<void>;
  saveAdminAdSlot: (slot: AdSlot) => Promise<void>;
  saveAdminAffiliateLink: (
    item: Partial<AffiliateProduct> & { title: string; platform: string; productUrl: string }
  ) => Promise<AffiliateProduct>;
  deleteAdminAffiliateLink: (linkId: string) => Promise<void>;
  trackAffiliateClick: (link: AffiliateProduct, article?: Article) => void;
  saveAdminSettings: (next: Partial<SiteSettings>) => Promise<void>;
  fetchAllUsers: () => Promise<UserAccount[]>;
  fetchAllComments: () => Promise<CommentItem[]>;
  moderateComment: (commentId: string, status: 'approved' | 'rejected') => Promise<void>;
  deleteAdminComment: (commentId: string) => Promise<void>;
  analyticsEvents: AnalyticsEventItem[];
  monetizationConfig: MonetizationConfig;
  trackAnalyticsEvent: (input: {
    eventType: 'page_view' | 'ad_impression' | 'ad_click';
    path?: string;
    articleId?: string;
    articleTitle?: string;
    slotId?: string;
  }) => void;
  saveMonetizationConfig: (patch: Partial<MonetizationConfig>) => Promise<void>;
}

const FirebaseContext = createContext<FirebaseContextValue | null>(null);

export function FirebaseProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [userAccount, setUserAccount] = useState<UserAccount | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [adSlotsReady, setAdSlotsReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [publishedRemoteArticles, setPublishedRemoteArticles] = useState<Article[]>([]);
  const [remoteAdSlots, setRemoteAdSlots] = useState<Record<string, AdSlot>>({});
  const [remoteAffiliateLinks, setRemoteAffiliateLinks] = useState<AffiliateProduct[]>([]);
  const [remoteSettings, setRemoteSettings] = useState<Partial<SiteSettings> | null>(null);
  const [withdrawals, setWithdrawals] = useState<WithdrawalRequest[]>([]);
  const [remoteAnalyticsEvents, setRemoteAnalyticsEvents] = useState<AnalyticsEventItem[]>([]);
  const remoteAnalyticsIdsRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    remoteAnalyticsIdsRef.current = new Set(remoteAnalyticsEvents.map((e) => e.id));
  }, [remoteAnalyticsEvents]);
  const [serverAnalyticsEvents, setServerAnalyticsEvents] = useState<AnalyticsEventItem[]>([]);
  const [localAnalyticsEvents, setLocalAnalyticsEvents] = useState<AnalyticsEventItem[]>(() =>
    getLocalAnalyticsEvents()
  );
  const [monetizationConfig, setMonetizationConfig] = useState<MonetizationConfig>(
    DEFAULT_MONETIZATION_CONFIG
  );
  const [guestBookmarks, setGuestBookmarks] = useState<string[]>(() => {
    try {
      const newKey = 'sangbadi_bookmarks_v1';
      const oldKey = ['desh', 'kothon_bookmarks_v1'].join('');
      const oldRaw = localStorage.getItem(oldKey);
      if (oldRaw && !localStorage.getItem(newKey)) {
        localStorage.setItem(newKey, oldRaw);
      }
      if (oldRaw !== null) localStorage.removeItem(oldKey);
      const raw = localStorage.getItem(newKey);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const isAdmin = Boolean(
    user &&
      user.emailVerified &&
      user.email &&
      user.email.toLowerCase() === ADMIN_EMAIL.toLowerCase()
  );

  // Sync user account doc in Firestore on sign-in without overwriting saved user edits
  const ensureUserAccount = useCallback(async (firebaseUser: User) => {
    const uid = sanitizeId(firebaseUser.uid);
    const userPath = `users/${uid}`;
    const userRef = doc(db, 'users', uid);

    try {
      const snap = await getDoc(userRef);
      const isVerifiedAdmin =
        Boolean(firebaseUser.emailVerified) &&
        firebaseUser.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase();

      if (!snap.exists()) {
        const displayName = clampStr(
          firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'পাঠক',
          120
        );
        const email = clampStr(firebaseUser.email || '', 320);
        const photoURL = clampStr(firebaseUser.photoURL || '', 500);

        let localBookmarks: string[] = [];
        try {
          const raw = localStorage.getItem('sangbadi_bookmarks_v1');
          localBookmarks = raw ? (JSON.parse(raw) as string[]).slice(0, 200) : [];
        } catch {
          localBookmarks = [];
        }

        const payload = {
          uid,
          email,
          displayName,
          photoURL,
          bio: '',
          phone: '',
          location: '',
          role: isVerifiedAdmin ? 'admin' : 'user',
          bookmarks: localBookmarks.map((id) => clampStr(String(id), 128)).filter(Boolean),
          preferredFontSize: 'normal',
          darkMode: localStorage.getItem('sb_dark_mode') === 'true',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };

        await setDoc(userRef, payload);
      }

      if (isVerifiedAdmin) {
        const adminRef = doc(db, 'admins', uid);
        const adminSnap = await getDoc(adminRef);
        if (!adminSnap.exists()) {
          await setDoc(adminRef, {
            uid,
            email: clampStr(firebaseUser.email || ADMIN_EMAIL, 320),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, userPath);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        try {
          await ensureUserAccount(nextUser);
        } catch (err) {
          console.error('Failed to sync user account:', err);
        }
      } else {
        setUserAccount(null);
        setWithdrawals([]);
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, [ensureUserAccount]);

  // Load public overrides when unauthenticated, or live onSnapshot when authenticated
  useEffect(() => {
    if (!authReady) return;

    if (!user) {
      let cancelled = false;
      const loadPublic = async () => {
        const articlesTask = (async () => {
          try {
            const artQuery = query(collection(db, 'articles'), where('status', '==', 'published'));
            const artSnap = await getDocs(artQuery);
            if (!cancelled) {
              setPublishedRemoteArticles(artSnap.docs.map((d) => d.data() as Article));
            }
          } catch {
            // ignore if public read empty or offline
          }
        })();

        const adsTask = (async () => {
          try {
            const adSnap = await getDocs(
              query(collection(db, 'adSlots'), where('isEnabled', 'in', [true, false]))
            );
            if (!cancelled) {
              const map: Record<string, AdSlot> = {};
              adSnap.docs.forEach((d) => {
                const s = d.data() as AdSlot;
                map[s.id] = s;
              });
              setRemoteAdSlots(map);
            }
          } catch {
            // ignore
          } finally {
            if (!cancelled) setAdSlotsReady(true);
          }
        })();

        const settingsTask = (async () => {
          try {
            const setSnap = await getDoc(doc(db, 'settings', 'site'));
            if (!cancelled && setSnap.exists()) {
              setRemoteSettings(setSnap.data() as Partial<SiteSettings>);
            }
          } catch {
            // ignore
          }
        })();

        const affiliatesTask = (async () => {
          try {
            const affSnap = await getDocs(
              query(collection(db, 'affiliateLinks'), where('isActive', '==', true))
            );
            if (!cancelled) {
              setRemoteAffiliateLinks(affSnap.docs.map((d) => d.data() as AffiliateProduct));
            }
          } catch {
            // ignore
          }
        })();

        await Promise.allSettled([articlesTask, adsTask, settingsTask, affiliatesTask]);
      };
      void loadPublic();
      return () => {
        cancelled = true;
      };
    }

    const uid = sanitizeId(user.uid);
    const unsubUser = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (snap.exists()) {
          setUserAccount(snap.data() as UserAccount);
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, `users/${uid}`)
    );

    const artQuery = isAdmin
      ? collection(db, 'articles')
      : query(collection(db, 'articles'), where('status', '==', 'published'));

    const unsubArticles = onSnapshot(
      artQuery,
      (snap) => {
        setPublishedRemoteArticles(snap.docs.map((d) => d.data() as Article));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'articles')
    );

    const withdrawalQuery = isAdmin
      ? collection(db, 'withdrawals')
      : query(collection(db, 'withdrawals'), where('userUid', '==', uid));

    const unsubWithdrawals = onSnapshot(
      withdrawalQuery,
      (snap) => {
        const list = snap.docs.map((d) => {
          const data = d.data();
          const createdIso =
            data.createdAt && typeof data.createdAt.toDate === 'function'
              ? data.createdAt.toDate().toISOString()
              : undefined;
          return {
            id: data.id || d.id,
            userUid: data.userUid,
            userName: data.userName,
            userEmail: data.userEmail,
            amount: Number(data.amount || 0),
            method: data.method,
            accountNumber: data.accountNumber,
            accountNote: data.accountNote || '',
            status: data.status || 'pending',
            adminNote: data.adminNote || '',
            createdAtIso: createdIso,
          } as WithdrawalRequest;
        });
        list.sort((a, b) =>
          String(b.createdAtIso || '').localeCompare(String(a.createdAtIso || ''))
        );
        setWithdrawals(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'withdrawals')
    );

    const adQuery = isAdmin
      ? collection(db, 'adSlots')
      : query(collection(db, 'adSlots'), where('isEnabled', 'in', [true, false]));

    const unsubAds = onSnapshot(
      adQuery,
      (snap) => {
        const map: Record<string, AdSlot> = {};
        snap.docs.forEach((d) => {
          const s = d.data() as AdSlot;
          map[s.id] = s;
        });
        setRemoteAdSlots(map);
        setAdSlotsReady(true);
      },
      (err) => {
        setAdSlotsReady(true);
        handleFirestoreError(err, OperationType.LIST, 'adSlots');
      }
    );

    const unsubSettings = onSnapshot(
      doc(db, 'settings', 'site'),
      (snap) => {
        if (snap.exists()) {
          setRemoteSettings(snap.data() as Partial<SiteSettings>);
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, 'settings/site')
    );

    const affQuery = isAdmin
      ? collection(db, 'affiliateLinks')
      : query(collection(db, 'affiliateLinks'), where('isActive', '==', true));

    const unsubAffiliates = onSnapshot(
      affQuery,
      (snap) => {
        setRemoteAffiliateLinks(snap.docs.map((d) => d.data() as AffiliateProduct));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'affiliateLinks')
    );

    let unsubAnalyticsEvents = () => {};
    let unsubMonetization = () => {};

    if (isAdmin) {
      unsubAnalyticsEvents = onSnapshot(
        collection(db, 'analyticsEvents'),
        (snap) => {
          const list = snap.docs.map((d) => {
            const data = d.data();
            const createdIso =
              data.createdAt && typeof data.createdAt.toDate === 'function'
                ? data.createdAt.toDate().toISOString()
                : undefined;
            return {
              id: data.id || d.id,
              actorUid: data.actorUid,
              eventType: data.eventType,
              dayKey: data.dayKey,
              monthKey: data.monthKey,
              year: Number(data.year),
              source: data.source,
              referrerDomain: data.referrerDomain || 'direct',
              utmSource: data.utmSource || '',
              utmMedium: data.utmMedium || '',
              utmCampaign: data.utmCampaign || '',
              device: data.device || 'desktop',
              path: data.path || '/',
              articleId: data.articleId || '',
              articleTitle: data.articleTitle || '',
              slotId: data.slotId || '',
              createdAtIso: createdIso,
              synced: true,
            } as AnalyticsEventItem;
          });
          setRemoteAnalyticsEvents(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'analyticsEvents')
      );

      unsubMonetization = onSnapshot(
        doc(db, 'analyticsConfig', 'monetization'),
        (snap) => {
          if (snap.exists()) {
            setMonetizationConfig({
              ...DEFAULT_MONETIZATION_CONFIG,
              ...(snap.data() as Partial<MonetizationConfig>),
            });
          }
        },
        (err) => handleFirestoreError(err, OperationType.GET, 'analyticsConfig/monetization')
      );

      void user
        .getIdToken()
        .then((token) =>
          fetch('/api/analytics/events', {
            headers: { Authorization: `Bearer ${token}` },
          })
        )
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data && Array.isArray(data.events)) {
            setServerAnalyticsEvents(data.events as AnalyticsEventItem[]);
          }
        })
        .catch(() => {});
    }

    return () => {
      unsubUser();
      unsubArticles();
      unsubWithdrawals();
      unsubAds();
      unsubSettings();
      unsubAffiliates();
      unsubAnalyticsEvents();
      unsubMonetization();
    };
  }, [authReady, user, isAdmin]);

  const articles = useMemo(() => {
    const cleanBn = (v?: string) =>
      v
        ? v
            .replace(/দেশকথনের/g, 'সংবাদীর')
            .replace(/দেশকথন-এর/g, 'সংবাদী-র')
            .replace(/দেশকথন-এ/g, 'সংবাদী-তে')
            .replace(/দেশকথন/g, 'সংবাদী')
            .replace(/deshkothon\.com|desherkotha\.com/gi, 'sangbadi.com')
            .replace(/DeshKothon|Deshkothon/gi, 'সংবাদী')
        : v;

    const byId = new Map<string, Article>();
    INITIAL_ARTICLES.forEach((a) => byId.set(a.id, a));
    publishedRemoteArticles.forEach((a) => {
      if (a.status === 'published' || isAdmin) {
        byId.set(a.id, {
          ...a,
          authorName: cleanBn(a.authorName) || a.authorName,
          imageCaption: cleanBn(a.imageCaption),
          imageAlt: cleanBn(a.imageAlt),
          seoTitle: cleanBn(a.seoTitle),
          seoDescription: cleanBn(a.seoDescription),
          tags: Array.isArray(a.tags)
            ? a.tags.map((t) => cleanBn(t) || t).filter(Boolean)
            : a.tags,
        });
      }
    });
    return Array.from(byId.values()).sort(
      (a, b) =>
        new Date(b.publishedAt || 0).getTime() - new Date(a.publishedAt || 0).getTime()
    );
  }, [publishedRemoteArticles, isAdmin]);

  const adSlots = useMemo(() => {
    const byId = new Map<string, AdSlot>();
    INITIAL_AD_SLOTS.forEach((s) => byId.set(s.id, s));
    Object.values(remoteAdSlots).forEach((s) => byId.set(s.id, s));
    return Array.from(byId.values());
  }, [remoteAdSlots]);

  const settings = useMemo(() => {
    const raw = remoteSettings || {};
    const normalizeBrandBn = (val?: string) =>
      val
        ? val
            .replace(/দেশকথনের/g, 'সংবাদীর')
            .replace(/দেশকথন-এর/g, 'সংবাদী-র')
            .replace(/দেশকথন-এ/g, 'সংবাদী-তে')
            .replace(/দেশকথন/g, 'সংবাদী')
            .replace(/deshkothon\.com|desherkotha\.com/gi, 'sangbadi.com')
            .replace(/DeshKothon|Deshkothon/gi, 'Sangbadi')
        : val;
    const normalizeBrandEn = (val?: string) =>
      val ? val.replace(/DeshKothon|Deshkothon/gi, 'Sangbadi') : val;

    const merged: SiteSettings = {
      ...INITIAL_SETTINGS,
      affiliatesEnabled: true,
      ...raw,
    };

    const cleanedSiteName = normalizeBrandBn(merged.siteName)
      ?.replace(/\bসংবাদী\s*[-–|]\s*Sangbadi\b/gi, 'সংবাদী')
      .trim();
    if (!cleanedSiteName || /^(দেশকথন|দেশের কথা|sangbadi)$/i.test(cleanedSiteName)) {
      merged.siteName = 'সংবাদী';
    } else {
      merged.siteName = cleanedSiteName;
    }

    if (!merged.siteNameEn || /^(deshkothon)$/i.test(merged.siteNameEn.trim())) {
      merged.siteNameEn = 'Sangbadi';
    } else {
      merged.siteNameEn = normalizeBrandEn(merged.siteNameEn) || 'Sangbadi';
    }

    const rawTagline = normalizeBrandBn(merged.tagline)?.trim();
    merged.tagline =
      !rawTagline || rawTagline === 'সত্যের সাথে মানুষের কথা'
        ? 'সত্যের সাথে মানুষের কথা দেশের কথা'
        : rawTagline;
    merged.headerNoticeText =
      normalizeBrandBn(merged.headerNoticeText)?.replace(
        /সত্যের সাথে মানুষের কথা(?!\s+দেশের কথা)/g,
        'সত্যের সাথে মানুষের কথা দেশের কথা'
      ) || INITIAL_SETTINGS.headerNoticeText;
    merged.siteDescription =
      normalizeBrandBn(merged.siteDescription)?.replace(
        /সত্যের সাথে মানুষের কথা(?!\s+দেশের কথা)/g,
        'সত্যের সাথে মানুষের কথা দেশের কথা'
      ) || INITIAL_SETTINGS.siteDescription;
    merged.publisherName =
      normalizeBrandBn(merged.publisherName) || INITIAL_SETTINGS.publisherName;

    if (
      !merged.contactEmail ||
      /deshkothon|desherkotha/i.test(merged.contactEmail)
    ) {
      merged.contactEmail = 'contact@sangbadi.com';
    }

    if (
      !merged.logoUrl ||
      merged.logoUrl === '/footer-logo.png' ||
      merged.logoUrl === '/logo.png' ||
      merged.logoUrl === '/logo.svg' ||
      merged.logoUrl === '/logo-dark.svg'
    ) {
      merged.logoUrl =
        '/assets/aistudio/_______News_Logo_with_Globe_and_Pen_799b5d6c.png';
    }

    if (
      !merged.faviconUrl ||
      merged.faviconUrl === '/favicon.png' ||
      merged.faviconUrl === '/favicon.svg'
    ) {
      merged.faviconUrl =
        '/assets/aistudio/Bengali_News_Globe_Emblem__1__3ee19f52.png';
    }

    return merged;
  }, [remoteSettings]);

  const affiliateLinks = useMemo(() => {
    const source =
      remoteSettings?.affiliatesSeeded || remoteAffiliateLinks.length > 0
        ? remoteAffiliateLinks
        : INITIAL_AFFILIATE_PRODUCTS;
    return [...source].sort(
      (a, b) => Number(a.priority ?? 100) - Number(b.priority ?? 100)
    );
  }, [remoteAffiliateLinks, remoteSettings?.affiliatesSeeded]);

  const bookmarks = user && userAccount ? userAccount.bookmarks || [] : guestBookmarks;

  const signInWithGoogle = async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code = typeof err === 'object' && err && 'code' in err ? String((err as { code?: unknown }).code) : '';
      const rawMsg = err instanceof Error ? err.message : 'লগইন করতে সমস্যা হয়েছে।';
      if (code === 'auth/unauthorized-domain' || rawMsg.includes('unauthorized-domain')) {
        const host = typeof window !== 'undefined' ? window.location.hostname : '';
        setAuthError(
          `Firebase: Error (auth/unauthorized-domain) — এই ডোমেইনটি (${host}) Firebase Authentication-এ Authorized Domains তালিকায় অনুমোদিত নয়। অনুগ্রহ করে Firebase Console > Authentication > Settings > Authorized domains-এ এই ডোমেইনটি যুক্ত করুন অথবা AI Studio Firebase সেটআপ পুনরায় কনফার্ম করুন।`
        );
      } else if (code === 'auth/popup-blocked') {
        setAuthError('ব্রাউজার পপ-আপ ব্লক করেছে। দয়া করে ব্রাউজার থেকে পপ-আপ Allow করে আবার চেষ্টা করুন।');
      } else if (code === 'auth/popup-closed-by-user') {
        setAuthError('Google লগইন পপ-আপটি বন্ধ করা হয়েছে। আবার চেষ্টা করুন।');
      } else {
        setAuthError(rawMsg);
      }
      throw err;
    } finally {
      setAuthLoading(false);
    }
  };

  const signOutUser = async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signOut(auth);
    } finally {
      setAuthLoading(false);
    }
  };

  const updateUserProfile = async (patch: {
    displayName?: string;
    bio?: string;
    phone?: string;
    location?: string;
    payoutMethod?: PayoutMethod;
    payoutAccount?: string;
    preferredFontSize?: 'normal' | 'large';
    darkMode?: boolean;
  }) => {
    if (!user) throw new Error('প্রোফাইল আপডেট করতে আগে লগইন করুন।');
    const uid = sanitizeId(user.uid);
    const path = `users/${uid}`;
    const updatePayload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (patch.displayName !== undefined) {
      updatePayload.displayName = clampStr(patch.displayName, 120) || 'পাঠক';
    }
    if (patch.bio !== undefined) updatePayload.bio = clampStr(patch.bio, 400);
    if (patch.phone !== undefined) updatePayload.phone = clampStr(patch.phone, 40);
    if (patch.location !== undefined) updatePayload.location = clampStr(patch.location, 120);
    if (patch.payoutMethod !== undefined) updatePayload.payoutMethod = patch.payoutMethod;
    if (patch.payoutAccount !== undefined) updatePayload.payoutAccount = clampStr(patch.payoutAccount, 120);
    if (patch.preferredFontSize !== undefined) {
      updatePayload.preferredFontSize = patch.preferredFontSize === 'large' ? 'large' : 'normal';
    }
    if (patch.darkMode !== undefined) updatePayload.darkMode = Boolean(patch.darkMode);

    try {
      await updateDoc(doc(db, 'users', uid), updatePayload);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  };

  const toggleUserBookmark = async (articleId: string): Promise<boolean> => {
    const cleanId = clampStr(articleId, 128);
    if (!cleanId) return false;
    const exists = bookmarks.includes(cleanId);
    const next = exists
      ? bookmarks.filter((id) => id !== cleanId)
      : [cleanId, ...bookmarks].slice(0, 200);

    if (!user) {
      setGuestBookmarks(next);
      try {
        localStorage.setItem('sangbadi_bookmarks_v1', JSON.stringify(next));
      } catch {
        // ignore
      }
      return !exists;
    }

    const uid = sanitizeId(user.uid);
    const path = `users/${uid}`;
    try {
      await updateDoc(doc(db, 'users', uid), {
        bookmarks: next,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
    return !exists;
  };

  const subscribeNewsletter = async (emailInput?: string) => {
    if (!user) {
      throw new Error('নিউজলেটার সাবস্ক্রাইব করতে অনুগ্রহ করে লগইন করুন।');
    }
    const uid = sanitizeId(user.uid);
    const path = `subscribers/${uid}`;
    const email = clampStr(emailInput || user.email || '', 320);
    if (!email || email.length < 3) throw new Error('সঠিক ইমেইল দিন।');

    try {
      const ref = doc(db, 'subscribers', uid);
      const snap = await getDoc(ref);
      if (snap.exists()) {
        await updateDoc(ref, {
          subscribed: true,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, {
          uid,
          email,
          subscribed: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  };

  const fetchArticleComments = useCallback(async (articleId: string): Promise<CommentItem[]> => {
    const seed = INITIAL_COMMENTS.filter((c) => c.articleId === articleId && c.status !== 'rejected');
    try {
      const q = query(
        collection(db, 'comments'),
        where('articleId', '==', articleId),
        where('status', '==', 'approved')
      );
      const snap = await getDocs(q);
      const remote = snap.docs.map((d) => {
        const data = d.data();
        const createdAtVal =
          data.createdAt && typeof data.createdAt.toDate === 'function'
            ? data.createdAt.toDate().toISOString()
            : new Date().toISOString();
        return {
          id: data.id || d.id,
          articleId: data.articleId,
          articleTitle: data.articleTitle,
          authorUid: data.authorUid,
          name: data.name,
          content: data.content,
          status: data.status,
          createdAt: createdAtVal,
        } as CommentItem;
      });
      return [...remote, ...seed].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    } catch {
      return seed;
    }
  }, []);

  const submitArticleComment = async (
    article: Article,
    content: string,
    authorDisplay?: string
  ): Promise<CommentItem> => {
    if (!user) throw new Error('মন্তব্য করতে অনুগ্রহ করে লগইন করুন।');
    const uid = sanitizeId(user.uid);
    const id = sanitizeId(`cmt-${Date.now()}-${uid.slice(0, 6)}`);
    const path = `comments/${id}`;
    const name = clampStr(
      authorDisplay || userAccount?.displayName || user.displayName || 'পাঠক',
      120
    );
    const cleanContent = clampStr(content, 2000);

    try {
      await setDoc(doc(db, 'comments', id), {
        id,
        articleId: clampStr(article.id, 128),
        articleTitle: clampStr(article.title, 300),
        authorUid: uid,
        name,
        content: cleanContent,
        status: 'approved',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }

    return {
      id,
      articleId: article.id,
      articleTitle: article.title,
      authorUid: uid,
      name,
      content: cleanContent,
      status: 'approved',
      createdAt: new Date().toISOString(),
    };
  };

  const saveAdminArticle = async (
    input: Partial<Article> & { title: string; content: string; categoryId: string }
  ): Promise<Article> => {
    if (!user || !isAdmin) throw new Error('শুধুমাত্র অ্যাডমিন সংবাদ প্রকাশ বা সম্পাদনা করতে পারবেন।');
    const uid = sanitizeId(user.uid);
    const isExplicitId = Boolean(input.id && input.id.trim());
    const generatedId = `art-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const id = sanitizeId(isExplicitId ? (input.id as string) : generatedId);
    const path = `articles/${id}`;
    const cat =
      INITIAL_CATEGORIES.find((c) => c.id === input.categoryId || c.slug === input.categoryId) ||
      INITIAL_CATEGORIES[0];
    const nowIso = input.publishedAt || new Date().toISOString();

    const docRef = doc(db, 'articles', id);
    const existingSnap = isExplicitId ? await getDoc(docRef) : null;
    const hasExisting = Boolean(existingSnap?.exists());

    const seoEnriched = autoEnrichArticleSeo({
      id,
      title: input.title,
      subTitle: input.subTitle,
      excerpt: input.excerpt,
      content: input.content,
      categoryId: cat.id,
      categoryName: input.categoryName || cat.name,
      slug: input.slug,
      featuredImage: input.featuredImage,
      imageCaption: input.imageCaption,
      tags: Array.isArray(input.tags) ? input.tags : undefined,
    });

    const tags = seoEnriched.tags
      .map((t) => clampStr(t, 60))
      .filter(Boolean)
      .slice(0, 15);

    const cleanKeyTakeaways = Array.isArray(input.keyTakeaways)
      ? input.keyTakeaways.map((k) => clampStr(k, 400)).filter(Boolean).slice(0, 10)
      : [];

    const payload: Record<string, unknown> = {
      id,
      title: clampStr(input.title, 300),
      subTitle: clampStr(input.subTitle, 300),
      slug: clampStr(seoEnriched.slug, 200),
      excerpt: clampStr(seoEnriched.excerpt, 1000),
      content: clampStr(input.content, 30000),
      featuredImage: clampStr(
        input.featuredImage ||
          '/assets/aistudio/Bangladesh_News_Banner_with_River_Sunrise_aa821fe4.png',
        500
      ),
      imageCaption: clampStr(seoEnriched.imageCaption, 400),
      imageAlt: clampStr(input.imageAlt || seoEnriched.imageAlt, 400),
      imagePhotographer: clampStr(input.imagePhotographer || 'সংবাদী ফটো ও গ্রাফিক্স ডেস্ক', 120),
      categoryId: clampStr(cat.id, 64),
      categoryName: clampStr(input.categoryName || cat.name, 120),
      authorId: clampStr(input.authorId || 'sangbadi-desk', 128),
      authorName: clampStr(input.authorName || userAccount?.displayName || 'সংবাদী বার্তাকক্ষ', 120),
      authorDesignation: clampStr(input.authorDesignation || 'নিজস্ব প্রতিবেদক', 120),
      authorAvatar: clampStr(input.authorAvatar, 500),
      authorBio: clampStr(input.authorBio, 500),
      sourceName: clampStr(input.sourceName, 160),
      sourceUrl: clampStr(input.sourceUrl, 600),
      keyTakeaways: cleanKeyTakeaways,
      originalAnalysis: clampStr(input.originalAnalysis, 4000),
      factCheckedBy: clampStr(input.factCheckedBy || 'সংবাদী তথ্য যাচাই ডেস্ক', 200),
      correctionNote: clampStr(input.correctionNote, 1000),
      isSponsored: Boolean(input.isSponsored),
      isAutoPublished: Boolean(input.isAutoPublished),
      seoTitle: clampStr(input.seoTitle || seoEnriched.seoTitle, 200),
      seoDescription: clampStr(input.seoDescription || seoEnriched.seoDescription, 400),
      sponsorBrandName: clampStr(input.sponsorBrandName, 160),
      sponsorLink: clampStr(input.sponsorLink, 500),
      publishedAt: clampStr(nowIso, 60),
      status: input.status === 'draft' ? 'draft' : 'published',
      isLead: Boolean(input.isLead),
      isFeatured: Boolean(input.isFeatured),
      isPinned: Boolean(input.isPinned),
      isBreaking: Boolean(input.isBreaking),
      isTrending: Boolean(input.isTrending),
      viewCount: Math.max(0, Number(input.viewCount ?? 0)),
      readingTimeMinutes: Math.max(1, Number(input.readingTimeMinutes || 3)),
      tags,
      createdByUid: hasExisting
        ? String(existingSnap!.data()!.createdByUid || uid)
        : uid,
      createdAt: hasExisting ? existingSnap!.data()!.createdAt : serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(docRef, payload);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }

    return {
      ...payload,
      createdAt: undefined,
      updatedAt: nowIso,
    } as unknown as Article;
  };

  const deleteAdminArticle = async (articleId: string) => {
    if (!user || !isAdmin) throw new Error('অ্যাডমিন অনুমোদন প্রয়োজন।');
    const cleanId = sanitizeId(articleId);
    const path = `articles/${cleanId}`;
    try {
      await deleteDoc(doc(db, 'articles', cleanId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  };

  const trackArticleView = useCallback(async (articleId: string) => {
    const cleanId = sanitizeId(articleId);
    if (!cleanId) return;
    incrementArticleView(cleanId);

    const currentUser = auth.currentUser;
    if (!currentUser || !currentUser.emailVerified) return;

    try {
      const ref = doc(db, 'articles', cleanId);
      const snap = await getDoc(ref);
      if (snap.exists() && snap.data()?.status === 'published') {
        await updateDoc(ref, {
          viewCount: increment(1),
          updatedAt: serverTimestamp(),
        });
      }
    } catch {
      // ignore if seed article has no remote doc or offline
    }
  }, []);

  const updateWithdrawalStatus = async (
    withdrawalId: string,
    status: 'approved' | 'rejected',
    adminNote?: string
  ) => {
    if (!user || !isAdmin) throw new Error('শুধুমাত্র সুপার অ্যাডমিন অনুমোদন করতে পারবেন।');
    const cleanId = sanitizeId(withdrawalId);
    const path = `withdrawals/${cleanId}`;
    try {
      await updateDoc(doc(db, 'withdrawals', cleanId), {
        status,
        adminNote: clampStr(adminNote, 300),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  };

  const saveAdminAdSlot = async (slot: AdSlot) => {
    if (!user || !isAdmin) throw new Error('অ্যাডমিন অনুমোদন প্রয়োজন।');
    const id = sanitizeId(slot.id);
    const path = `adSlots/${id}`;
    const payload = {
      id,
      name: clampStr(slot.name || id, 150),
      position: clampStr(slot.position || 'custom', 80),
      isEnabled: Boolean(slot.isEnabled),
      adType: clampStr(slot.adType || 'banner', 60),
      adNetwork: clampStr(slot.adNetwork || 'custom', 40) || 'custom',
      desktopCode: clampStr(slot.desktopCode, 8000),
      mobileCode: clampStr(slot.mobileCode, 8000),
      priority: Number(slot.priority || 1),
      adText: clampStr(slot.adText, 300),
      imageUrl: clampStr(slot.imageUrl, 500),
      targetUrl: clampStr(slot.targetUrl, 500),
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'adSlots', id), payload);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  };

  const saveAdminSettings = async (next: Partial<SiteSettings>) => {
    if (!user || !isAdmin) throw new Error('অ্যাডমিন অনুমোদন প্রয়োজন।');
    const path = 'settings/site';
    const merged = { ...settings, ...next };
    const payload = {
      siteName: clampStr(merged.siteName || 'সংবাদী', 120),
      siteNameEn: clampStr(merged.siteNameEn || 'Sangbadi', 120),
      tagline: clampStr(merged.tagline || 'সত্যের সাথে মানুষের কথা দেশের কথা', 200),
      siteDescription: clampStr(merged.siteDescription, 600),
      logoUrl: clampStr(
        merged.logoUrl ||
          '/assets/aistudio/_______News_Logo_with_Globe_and_Pen_799b5d6c.png',
        500
      ),
      faviconUrl: clampStr(
        merged.faviconUrl ||
          '/assets/aistudio/Bengali_News_Globe_Emblem__1__3ee19f52.png',
        500
      ),
      epaperPrice: clampStr(merged.epaperPrice, 60),
      epaperEdition: clampStr(merged.epaperEdition, 100),
      editorName: clampStr(merged.editorName, 120),
      publisherName: clampStr(merged.publisherName, 200),
      contactEmail: clampStr(merged.contactEmail, 200),
      contactPhone: clampStr(merged.contactPhone, 60),
      officeAddress: clampStr(merged.officeAddress, 300),
      facebookUrl: clampStr(merged.facebookUrl, 500),
      youtubeUrl: clampStr(merged.youtubeUrl, 500),
      instagramUrl: clampStr(merged.instagramUrl, 500),
      xUrl: clampStr(merged.xUrl, 500),
      linkedinUrl: clampStr(merged.linkedinUrl, 500),
      threadsUrl: clampStr(merged.threadsUrl, 500),
      whatsappChannelUrl: clampStr(merged.whatsappChannelUrl, 500),
      telegramUrl: clampStr(merged.telegramUrl, 500),
      affiliatesEnabled: merged.affiliatesEnabled !== false,
      affiliatesSeeded: Boolean(merged.affiliatesSeeded),
      autoSearchEnabled: Boolean(merged.autoSearchEnabled),
      autoSearchIntervalMinutes: Math.min(
        180,
        Math.max(5, Number(merged.autoSearchIntervalMinutes ?? 30) || 30)
      ),
      indexNowKey: clampStr(merged.indexNowKey || 'sangbadi-indexnow-2026', 128),
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'settings', 'site'), payload);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  };

  const materializeInitialAffiliatesIfNeeded = async (excludeId?: string) => {
    if (remoteSettings?.affiliatesSeeded) return;
    const existingIds = new Set(remoteAffiliateLinks.map((a) => a.id));
    for (let idx = 0; idx < INITIAL_AFFILIATE_PRODUCTS.length; idx += 1) {
      const def = INITIAL_AFFILIATE_PRODUCTS[idx];
      if (!def || def.id === excludeId || existingIds.has(def.id)) continue;
      const defId = sanitizeId(def.id);
      await setDoc(doc(db, 'affiliateLinks', defId), {
        id: defId,
        title: clampStr(def.title, 240),
        platform: clampStr(def.platform, 100),
        productUrl: clampStr(def.productUrl, 800),
        imageUrl: clampStr(def.imageUrl, 800),
        badgeText: clampStr(def.badgeText, 80),
        priceText: clampStr(def.priceText, 120),
        ctaText: clampStr(def.ctaText, 80),
        targetCategories: (def.targetCategories || []).map((c) => clampStr(c, 64)).filter(Boolean).slice(0, 30),
        keywords: (def.keywords || []).map((k) => clampStr(k, 60)).filter(Boolean).slice(0, 25),
        isActive: Boolean(def.isActive),
        clicksCount: Math.max(0, Number(def.clicksCount || 0)),
        priority: Number(def.priority ?? idx + 1),
        updatedAt: serverTimestamp(),
      });
    }
    await saveAdminSettings({ affiliatesSeeded: true });
  };

  const saveAdminAffiliateLink = async (
    input: Partial<AffiliateProduct> & { title: string; platform: string; productUrl: string }
  ): Promise<AffiliateProduct> => {
    if (!user || !isAdmin) throw new Error('অ্যাডমিন অনুমোদন প্রয়োজন।');
    const id = sanitizeId(input.id || `aff-${Date.now()}`);
    await materializeInitialAffiliatesIfNeeded(id);
    const path = `affiliateLinks/${id}`;
    const targetCategories = (input.targetCategories || [])
      .map((c) => clampStr(c, 64))
      .filter(Boolean)
      .slice(0, 30);
    const keywords = (input.keywords || [])
      .map((k) => clampStr(k, 60))
      .filter(Boolean)
      .slice(0, 25);

    const payload = {
      id,
      title: clampStr(input.title, 240),
      platform: clampStr(input.platform, 100) || 'অফার',
      productUrl: clampStr(input.productUrl, 800) || 'https://',
      imageUrl: clampStr(input.imageUrl, 800),
      badgeText: clampStr(input.badgeText, 80),
      priceText: clampStr(input.priceText, 120),
      ctaText: clampStr(input.ctaText || 'অফারটি দেখুন', 80),
      targetCategories,
      keywords,
      isActive: input.isActive !== false,
      clicksCount: Math.max(0, Number(input.clicksCount ?? 0)),
      priority: Number(input.priority ?? 1),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, 'affiliateLinks', id), payload);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }

    return {
      ...payload,
      updatedAt: new Date().toISOString(),
    };
  };

  const deleteAdminAffiliateLink = async (linkId: string) => {
    if (!user || !isAdmin) throw new Error('অ্যাডমিন অনুমোদন প্রয়োজন।');
    const cleanId = sanitizeId(linkId);
    await materializeInitialAffiliatesIfNeeded(cleanId);
    const path = `affiliateLinks/${cleanId}`;
    try {
      await deleteDoc(doc(db, 'affiliateLinks', cleanId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  };

  const fetchAllUsers = useCallback(async (): Promise<UserAccount[]> => {
    if (!user || !isAdmin) return [];
    try {
      const snap = await getDocs(collection(db, 'users'));
      return snap.docs.map((d) => d.data() as UserAccount);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'users');
    }
  }, [user, isAdmin]);

  const fetchAllComments = useCallback(async (): Promise<CommentItem[]> => {
    if (!user || !isAdmin) return [];
    try {
      const snap = await getDocs(collection(db, 'comments'));
      return snap.docs.map((d) => {
        const data = d.data();
        const createdAtVal =
          data.createdAt && typeof data.createdAt.toDate === 'function'
            ? data.createdAt.toDate().toISOString()
            : new Date().toISOString();
        return {
          id: data.id || d.id,
          articleId: data.articleId,
          articleTitle: data.articleTitle,
          authorUid: data.authorUid,
          name: data.name,
          content: data.content,
          status: data.status,
          createdAt: createdAtVal,
        } as CommentItem;
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'comments');
    }
  }, [user, isAdmin]);

  const moderateComment = async (commentId: string, status: 'approved' | 'rejected') => {
    if (!user || !isAdmin) throw new Error('অ্যাডমিন অনুমোদন প্রয়োজন।');
    const cleanId = sanitizeId(commentId);
    const path = `comments/${cleanId}`;
    try {
      await updateDoc(doc(db, 'comments', cleanId), {
        status,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  };

  const deleteAdminComment = async (commentId: string) => {
    if (!user || !isAdmin) throw new Error('অ্যাডমিন অনুমোদন প্রয়োজন।');
    const cleanId = sanitizeId(commentId);
    const path = `comments/${cleanId}`;
    try {
      await deleteDoc(doc(db, 'comments', cleanId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  };

  const analyticsEvents = useMemo(() => {
    const byId = new Map<string, AnalyticsEventItem>();
    remoteAnalyticsEvents.forEach((e) => byId.set(e.id, e));
    serverAnalyticsEvents.forEach((e) => {
      if (e?.id && !byId.has(e.id)) byId.set(e.id, e);
    });
    localAnalyticsEvents.forEach((e) => {
      if (!byId.has(e.id)) byId.set(e.id, e);
    });
    return Array.from(byId.values()).sort((a, b) =>
      String(b.createdAtIso || b.dayKey).localeCompare(String(a.createdAtIso || a.dayKey))
    );
  }, [remoteAnalyticsEvents, serverAnalyticsEvents, localAnalyticsEvents]);

  const buildAnalyticsFirestorePayload = (item: AnalyticsEventItem, uid: string) => {
    const cleanId = sanitizeId(item.id || `evt-${Date.now()}`);
    const fallbackDates = getDateKeys();
    const dayKey = /^\d{4}-\d{2}-\d{2}$/.test(item.dayKey || '')
      ? item.dayKey
      : fallbackDates.dayKey;
    const monthKey = /^\d{4}-\d{2}$/.test(item.monthKey || '')
      ? item.monthKey
      : fallbackDates.monthKey;
    const parsedYear = Number(item.year);
    const year =
      Number.isFinite(parsedYear) && parsedYear >= 2020 && parsedYear <= 2100
        ? parsedYear
        : fallbackDates.year;
    const eventType =
      item.eventType === 'ad_impression' || item.eventType === 'ad_click'
        ? item.eventType
        : 'page_view';
    const device =
      item.device === 'mobile' || item.device === 'tablet' ? item.device : 'desktop';

    const payload: Record<string, unknown> = {
      id: cleanId,
      actorUid: uid,
      eventType,
      dayKey,
      monthKey,
      year,
      source: clampStr(item.source || 'direct', 60) || 'direct',
      referrerDomain: clampStr(item.referrerDomain || 'direct', 200),
      device,
      path: clampStr(item.path || '/', 250),
      createdAt: serverTimestamp(),
    };
    const utmSource = clampStr(item.utmSource, 100);
    const utmMedium = clampStr(item.utmMedium, 100);
    const utmCampaign = clampStr(item.utmCampaign, 120);
    const articleId = clampStr(item.articleId, 128);
    const articleTitle = clampStr(item.articleTitle, 300);
    const slotId = clampStr(item.slotId, 64);

    if (utmSource) payload.utmSource = utmSource;
    if (utmMedium) payload.utmMedium = utmMedium;
    if (utmCampaign) payload.utmCampaign = utmCampaign;
    if (articleId) payload.articleId = articleId;
    if (articleTitle) payload.articleTitle = articleTitle;
    if (slotId) payload.slotId = slotId;
    return { cleanId, payload };
  };

  // Sync any pending guest local events to Firestore once auth is ready & verified user is signed in
  const userUid = user?.uid;
  const userEmailVerified = Boolean(user?.emailVerified);

  useEffect(() => {
    if (!authReady || !userUid || !userEmailVerified || isFlushingAnalytics) return;
    const pending = getLocalAnalyticsEvents()
      .filter((e) => !e.synced && !inFlightAnalyticsIds.has(sanitizeId(e.id || '')))
      .slice(0, 20);
    if (pending.length === 0) return;

    let cancelled = false;
    isFlushingAnalytics = true;

    const flush = async () => {
      try {
        const knownRemoteIds = remoteAnalyticsIdsRef.current;
        for (const evt of pending) {
          if (cancelled) break;
          const { cleanId, payload } = buildAnalyticsFirestorePayload(evt, userUid);
          if (knownRemoteIds.has(cleanId)) {
            markLocalEventsSynced([evt.id, cleanId]);
            continue;
          }
          if (inFlightAnalyticsIds.has(cleanId)) continue;
          inFlightAnalyticsIds.add(cleanId);
          const docRef = doc(db, 'analyticsEvents', cleanId);

          try {
            if (isAdmin) {
              let existingSnap;
              try {
                existingSnap = await getDoc(docRef);
              } catch (err) {
                handleFirestoreError(err, OperationType.GET, `analyticsEvents/${cleanId}`);
              }
              if (existingSnap?.exists()) {
                markLocalEventsSynced([evt.id, cleanId]);
                continue;
              }
            }

            try {
              await setDoc(docRef, payload);
              markLocalEventsSynced([evt.id, cleanId]);
            } catch (err) {
              handleFirestoreError(err, OperationType.CREATE, `analyticsEvents/${cleanId}`);
            }
          } finally {
            inFlightAnalyticsIds.delete(cleanId);
          }
        }
        if (!cancelled) {
          setLocalAnalyticsEvents(getLocalAnalyticsEvents());
        }
      } finally {
        isFlushingAnalytics = false;
      }
    };
    void flush();

    return () => {
      cancelled = true;
    };
  }, [authReady, userUid, userEmailVerified, isAdmin]);

  const trackAnalyticsEvent = useCallback(
    (input: {
      eventType: 'page_view' | 'ad_impression' | 'ad_click';
      path?: string;
      articleId?: string;
      articleTitle?: string;
      slotId?: string;
    }) => {
      const { dayKey, monthKey, year } = getDateKeys();
      const traffic = detectSessionTrafficContext();
      const device = detectDeviceType();
      const id = sanitizeId(
        `evt-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
      );
      const item: AnalyticsEventItem = {
        id,
        eventType: input.eventType,
        dayKey,
        monthKey,
        year,
        source: traffic.source || 'direct',
        referrerDomain: traffic.referrerDomain || 'direct',
        utmSource: traffic.utmSource || undefined,
        utmMedium: traffic.utmMedium || undefined,
        utmCampaign: traffic.utmCampaign || undefined,
        device,
        path: clampStr(input.path || (typeof window !== 'undefined' ? window.location.pathname : '/'), 250),
        articleId: input.articleId ? clampStr(input.articleId, 128) : undefined,
        articleTitle: input.articleTitle ? clampStr(input.articleTitle, 300) : undefined,
        slotId: input.slotId ? clampStr(input.slotId, 64) : undefined,
        createdAtIso: new Date().toISOString(),
        synced: false,
      };

      saveLocalAnalyticsEvent(item);
      setLocalAnalyticsEvents((prev) => [item, ...prev].slice(0, 1500));

      const currentUser = auth.currentUser;
      if (currentUser && currentUser.emailVerified) {
        const uid = currentUser.uid;
        const { cleanId, payload } = buildAnalyticsFirestorePayload(item, uid);
        const path = `analyticsEvents/${cleanId}`;
        inFlightAnalyticsIds.add(cleanId);
        setDoc(doc(db, 'analyticsEvents', cleanId), payload)
          .then(() => {
            markLocalEventsSynced([id, cleanId]);
            setLocalAnalyticsEvents(getLocalAnalyticsEvents());
          })
          .catch((error) => {
            handleFirestoreError(error, OperationType.CREATE, path);
          })
          .finally(() => {
            inFlightAnalyticsIds.delete(cleanId);
          });
      } else if (typeof fetch !== 'undefined') {
        void fetch('/api/analytics/track', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          keepalive: true,
          body: JSON.stringify(item),
        }).catch(() => {});
      }
    },
    []
  );

  const saveMonetizationConfig = async (patch: Partial<MonetizationConfig>) => {
    if (!user || !isAdmin) throw new Error('অ্যাডমিন অনুমোদন প্রয়োজন।');
    const merged: MonetizationConfig = {
      ...monetizationConfig,
      ...patch,
      id: 'monetization',
    };
    const payload = {
      id: 'monetization',
      cpmRate: Math.max(0, Number(merged.cpmRate || 0)),
      cpcRate: Math.max(0, Number(merged.cpcRate || 0)),
      sponsorToday: Math.max(0, Number(merged.sponsorToday || 0)),
      sponsorWeek: Math.max(0, Number(merged.sponsorWeek || 0)),
      sponsorMonth: Math.max(0, Number(merged.sponsorMonth || 0)),
      sponsorYear: Math.max(0, Number(merged.sponsorYear || 0)),
      sponsorLastYear: Math.max(0, Number(merged.sponsorLastYear || 0)),
      lastYearViews: Math.max(0, Number(merged.lastYearViews || 0)),
      lastYearImpressions: Math.max(0, Number(merged.lastYearImpressions || 0)),
      lastYearClicks: Math.max(0, Number(merged.lastYearClicks || 0)),
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'analyticsConfig', 'monetization'), payload);
      setMonetizationConfig(merged);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'analyticsConfig/monetization');
    }
  };

    const trackAffiliateClick = useCallback(
      (link: AffiliateProduct, article?: Article) => {
        const cleanId = sanitizeId(link.id);
        trackAnalyticsEvent({
          eventType: 'ad_click',
          slotId: `AFF-${cleanId}`,
          articleId: article?.id,
          articleTitle: article?.title,
        });
        const currentUser = auth.currentUser;
        if (!currentUser || !currentUser.emailVerified) return;
        const ref = doc(db, 'affiliateLinks', cleanId);
        void getDoc(ref)
          .then((snap) => {
            if (snap.exists() && snap.data()?.isActive === true) {
              return updateDoc(ref, {
                clicksCount: increment(1),
                updatedAt: serverTimestamp(),
              });
            }
            return undefined;
          })
          .catch(() => {});
      },
      [trackAnalyticsEvent]
    );

  return (
    <FirebaseContext.Provider
      value={{
        user,
        userAccount,
        authReady,
        adSlotsReady,
        isAdmin,
        authLoading,
        authError,
        articles,
        adSlots,
        affiliateLinks,
        settings,
        bookmarks,
        withdrawals,
        signInWithGoogle,
        signOutUser,
        updateUserProfile,
        toggleUserBookmark,
        subscribeNewsletter,
        fetchArticleComments,
        submitArticleComment,
        saveAdminArticle,
        deleteAdminArticle,
        trackArticleView,
        updateWithdrawalStatus,
        saveAdminAdSlot,
        saveAdminAffiliateLink,
        deleteAdminAffiliateLink,
        trackAffiliateClick,
        saveAdminSettings,
        fetchAllUsers,
        fetchAllComments,
        moderateComment,
        deleteAdminComment,
        analyticsEvents,
        monetizationConfig,
        trackAnalyticsEvent,
        saveMonetizationConfig,
      }}
    >
      {children}
    </FirebaseContext.Provider>
  );
}

export function useFirebase(): FirebaseContextValue {
  const ctx = useContext(FirebaseContext);
  if (!ctx) throw new Error('useFirebase must be used inside FirebaseProvider');
  return ctx;
}
