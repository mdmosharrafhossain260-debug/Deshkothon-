import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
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

function clampStr(val: string | undefined, max: number): string {
  return (val || '').trim().slice(0, max);
}

const inFlightAnalyticsIds = new Set<string>();
let isFlushingAnalytics = false;

interface FirebaseContextValue {
  user: User | null;
  userAccount: UserAccount | null;
  authReady: boolean;
  isAdmin: boolean;
  authLoading: boolean;
  authError: string | null;
  articles: Article[];
  myArticles: Article[];
  adSlots: AdSlot[];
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
  saveUserArticle: (article: Partial<Article> & { title: string; content: string; categoryId: string }) => Promise<Article>;
  deleteUserArticle: (articleId: string) => Promise<void>;
  trackArticleView: (articleId: string) => Promise<void>;
  submitWithdrawalRequest: (input: {
    amount: number;
    method: PayoutMethod;
    accountNumber: string;
    accountNote?: string;
  }) => Promise<WithdrawalRequest>;
  updateWithdrawalStatus: (
    withdrawalId: string,
    status: 'approved' | 'rejected',
    adminNote?: string
  ) => Promise<void>;
  saveAdminAdSlot: (slot: AdSlot) => Promise<void>;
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
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [publishedRemoteArticles, setPublishedRemoteArticles] = useState<Article[]>([]);
  const [ownRemoteArticles, setOwnRemoteArticles] = useState<Article[]>([]);
  const [remoteAdSlots, setRemoteAdSlots] = useState<Record<string, AdSlot>>({});
  const [remoteSettings, setRemoteSettings] = useState<Partial<SiteSettings> | null>(null);
  const [withdrawals, setWithdrawals] = useState<WithdrawalRequest[]>([]);
  const [remoteAnalyticsEvents, setRemoteAnalyticsEvents] = useState<AnalyticsEventItem[]>([]);
  const [localAnalyticsEvents, setLocalAnalyticsEvents] = useState<AnalyticsEventItem[]>(() =>
    getLocalAnalyticsEvents()
  );
  const [monetizationConfig, setMonetizationConfig] = useState<MonetizationConfig>(
    DEFAULT_MONETIZATION_CONFIG
  );
  const [guestBookmarks, setGuestBookmarks] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('deshkothon_bookmarks_v1');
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
          const raw = localStorage.getItem('deshkothon_bookmarks_v1');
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
        setOwnRemoteArticles([]);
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
        try {
          const artQuery = query(collection(db, 'articles'), where('status', '==', 'published'));
          const artSnap = await getDocs(artQuery);
          if (!cancelled) {
            setPublishedRemoteArticles(artSnap.docs.map((d) => d.data() as Article));
            setOwnRemoteArticles([]);
          }
        } catch {
          // ignore if public read empty or offline
        }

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
        }

        try {
          const setSnap = await getDoc(doc(db, 'settings', 'site'));
          if (!cancelled && setSnap.exists()) {
            setRemoteSettings(setSnap.data() as Partial<SiteSettings>);
          }
        } catch {
          // ignore
        }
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

    let unsubOwnArticles = () => {};
    if (!isAdmin) {
      const ownQuery = query(collection(db, 'articles'), where('createdByUid', '==', uid));
      unsubOwnArticles = onSnapshot(
        ownQuery,
        (snap) => {
          setOwnRemoteArticles(snap.docs.map((d) => d.data() as Article));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `articles?createdByUid=${uid}`)
      );
    } else {
      setOwnRemoteArticles([]);
    }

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
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'adSlots')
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
    }

    return () => {
      unsubUser();
      unsubArticles();
      unsubOwnArticles();
      unsubWithdrawals();
      unsubAds();
      unsubSettings();
      unsubAnalyticsEvents();
      unsubMonetization();
    };
  }, [authReady, user, isAdmin]);

  const remoteArticles = useMemo(() => {
    const byId = new Map<string, Article>();
    publishedRemoteArticles.forEach((a) => byId.set(a.id, a));
    ownRemoteArticles.forEach((a) => byId.set(a.id, a));
    return Array.from(byId.values());
  }, [publishedRemoteArticles, ownRemoteArticles]);

  const articles = useMemo(() => {
    const byId = new Map<string, Article>();
    INITIAL_ARTICLES.forEach((a) => byId.set(a.id, a));
    remoteArticles.forEach((a) => {
      if (a.status === 'published') {
        byId.set(a.id, a);
      } else if (isAdmin) {
        byId.set(a.id, a);
      }
    });
    return Array.from(byId.values()).sort(
      (a, b) =>
        new Date(b.publishedAt || 0).getTime() - new Date(a.publishedAt || 0).getTime()
    );
  }, [remoteArticles, isAdmin]);

  const myArticles = useMemo(() => {
    if (!user) return [];
    const uid = sanitizeId(user.uid);
    const byId = new Map<string, Article>();
    remoteArticles.forEach((a) => {
      if (a.createdByUid === uid) byId.set(a.id, a);
    });
    ownRemoteArticles.forEach((a) => {
      if (a.createdByUid === uid) byId.set(a.id, a);
    });
    return Array.from(byId.values()).sort(
      (a, b) =>
        new Date(b.publishedAt || 0).getTime() - new Date(a.publishedAt || 0).getTime()
    );
  }, [remoteArticles, ownRemoteArticles, user]);

  const adSlots = useMemo(() => {
    const byId = new Map<string, AdSlot>();
    INITIAL_AD_SLOTS.forEach((s) => byId.set(s.id, s));
    Object.values(remoteAdSlots).forEach((s) => byId.set(s.id, s));
    return Array.from(byId.values());
  }, [remoteAdSlots]);

  const settings = useMemo(() => {
    return {
      ...INITIAL_SETTINGS,
      ...(remoteSettings || {}),
    };
  }, [remoteSettings]);

  const bookmarks = user && userAccount ? userAccount.bookmarks || [] : guestBookmarks;

  const signInWithGoogle = async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'লগইন করতে সমস্যা হয়েছে।';
      setAuthError(msg);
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
        localStorage.setItem('deshkothon_bookmarks_v1', JSON.stringify(next));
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
    const id = sanitizeId(input.id || `art-${Date.now()}`);
    const path = `articles/${id}`;
    const cat =
      INITIAL_CATEGORIES.find((c) => c.id === input.categoryId || c.slug === input.categoryId) ||
      INITIAL_CATEGORIES[0];
    const nowIso = input.publishedAt || new Date().toISOString();

    const docRef = doc(db, 'articles', id);
    const existingSnap = await getDoc(docRef);

    const tags = Array.isArray(input.tags)
      ? input.tags.map((t) => clampStr(t, 60)).filter(Boolean).slice(0, 15)
      : [];

    const payload = {
      id,
      title: clampStr(input.title, 300),
      subTitle: clampStr(input.subTitle, 300),
      slug: clampStr(input.slug || `${id}-${input.title.slice(0, 40).replace(/\s+/g, '-')}`, 200),
      excerpt: clampStr(input.excerpt || input.content.slice(0, 220), 1000),
      content: clampStr(input.content, 30000),
      featuredImage: clampStr(input.featuredImage || '/default-article.png', 500),
      imageCaption: clampStr(input.imageCaption, 400),
      imagePhotographer: clampStr(input.imagePhotographer || 'দেশকথন ডেস্ক', 120),
      categoryId: clampStr(cat.id, 64),
      categoryName: clampStr(input.categoryName || cat.name, 120),
      authorName: clampStr(input.authorName || userAccount?.displayName || 'দেশকথন ডেস্ক', 120),
      authorDesignation: clampStr(input.authorDesignation || 'নিজস্ব প্রতিবেদক', 120),
      publishedAt: clampStr(nowIso, 60),
      status: input.status === 'draft' ? 'draft' : 'published',
      isLead: Boolean(input.isLead),
      isFeatured: Boolean(input.isFeatured),
      isPinned: Boolean(input.isPinned),
      isBreaking: Boolean(input.isBreaking),
      isTrending: Boolean(input.isTrending),
      viewCount: Math.max(0, Number(input.viewCount || 1)),
      readingTimeMinutes: Math.max(1, Number(input.readingTimeMinutes || 3)),
      tags,
      createdByUid: existingSnap.exists()
        ? String(existingSnap.data().createdByUid || uid)
        : uid,
      createdAt: existingSnap.exists() ? existingSnap.data().createdAt : serverTimestamp(),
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

  const saveUserArticle = async (
    input: Partial<Article> & { title: string; content: string; categoryId: string }
  ): Promise<Article> => {
    if (!user || !user.emailVerified) {
      throw new Error('সংবাদ প্রকাশ করতে যাচাইকৃত Google অ্যাকাউন্ট দিয়ে লগইন করুন।');
    }
    const uid = sanitizeId(user.uid);
    const id = sanitizeId(input.id || `usr-${Date.now()}-${uid.slice(0, 6)}`);
    const path = `articles/${id}`;
    const cat =
      INITIAL_CATEGORIES.find((c) => c.id === input.categoryId || c.slug === input.categoryId) ||
      INITIAL_CATEGORIES[0];

    const docRef = doc(db, 'articles', id);
    const existingSnap = await getDoc(docRef);
    const nowIso = new Date().toISOString();

    const tags = Array.isArray(input.tags)
      ? input.tags.map((t) => clampStr(t, 60)).filter(Boolean).slice(0, 15)
      : [];

    const safeImage = clampStr(input.featuredImage || '/default-article.png', 500) || '/default-article.png';
    const wordCount = clampStr(input.content, 30000).split(/\s+/).filter(Boolean).length;
    const readMins = Math.max(1, Math.ceil(wordCount / 180));

    if (existingSnap.exists()) {
      const existingData = existingSnap.data();
      if (existingData.createdByUid !== uid && !isAdmin) {
        throw new Error('আপনি শুধুমাত্র নিজের লেখা সংবাদ সম্পাদনা করতে পারবেন।');
      }
      const updatePayload = {
        title: clampStr(input.title, 300),
        subTitle: clampStr(input.subTitle, 300),
        slug: clampStr(
          existingData.slug || `${id}-${input.title.slice(0, 40).replace(/\s+/g, '-')}`,
          200
        ),
        excerpt: clampStr(input.excerpt || input.content.slice(0, 220), 1000),
        content: clampStr(input.content, 30000),
        featuredImage: safeImage,
        imageCaption: clampStr(input.imageCaption, 400),
        imagePhotographer: clampStr(
          input.imagePhotographer || userAccount?.displayName || user.displayName || 'প্রতিনিধি',
          120
        ),
        categoryId: clampStr(cat.id, 64),
        categoryName: clampStr(cat.name, 120),
        authorName: clampStr(
          input.authorName || userAccount?.displayName || user.displayName || 'কনট্রিবিউটর',
          120
        ),
        authorDesignation: clampStr(input.authorDesignation || 'কনট্রিবিউটর প্রতিবেদক', 120),
        readingTimeMinutes: readMins,
        tags,
        status: input.status === 'draft' ? 'draft' : 'published',
        updatedAt: serverTimestamp(),
      };
      try {
        await updateDoc(docRef, updatePayload);
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
      return {
        ...existingData,
        ...updatePayload,
        updatedAt: nowIso,
      } as unknown as Article;
    }

    const createPayload = {
      id,
      title: clampStr(input.title, 300),
      subTitle: clampStr(input.subTitle, 300),
      slug: clampStr(`${id}-${input.title.slice(0, 40).replace(/\s+/g, '-')}`, 200),
      excerpt: clampStr(input.excerpt || input.content.slice(0, 220), 1000),
      content: clampStr(input.content, 30000),
      featuredImage: safeImage,
      imageCaption: clampStr(input.imageCaption, 400),
      imagePhotographer: clampStr(
        input.imagePhotographer || userAccount?.displayName || user.displayName || 'প্রতিনিধি',
        120
      ),
      categoryId: clampStr(cat.id, 64),
      categoryName: clampStr(cat.name, 120),
      authorName: clampStr(
        input.authorName || userAccount?.displayName || user.displayName || 'কনট্রিবিউটর',
        120
      ),
      authorDesignation: clampStr(input.authorDesignation || 'কনট্রিবিউটর প্রতিবেদক', 120),
      publishedAt: clampStr(nowIso, 60),
      status: input.status === 'draft' ? 'draft' : 'published',
      isLead: false,
      isFeatured: false,
      isPinned: false,
      isBreaking: false,
      isTrending: false,
      viewCount: 1,
      readingTimeMinutes: readMins,
      tags,
      createdByUid: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(docRef, createPayload);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }

    return {
      ...createPayload,
      createdAt: undefined,
      updatedAt: nowIso,
    } as unknown as Article;
  };

  const deleteUserArticle = async (articleId: string) => {
    if (!user || !user.emailVerified) {
      throw new Error('লগইন প্রয়োজন।');
    }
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

  const submitWithdrawalRequest = async (input: {
    amount: number;
    method: PayoutMethod;
    accountNumber: string;
    accountNote?: string;
  }): Promise<WithdrawalRequest> => {
    if (!user || !user.emailVerified) {
      throw new Error('টাকা উত্তোলনের অনুরোধ করতে লগইন করুন।');
    }
    const uid = sanitizeId(user.uid);
    const id = sanitizeId(`wd-${Date.now()}-${uid.slice(0, 6)}`);
    const path = `withdrawals/${id}`;
    const cleanAmount = Math.round(Number(input.amount || 0));
    if (cleanAmount < 100) {
      throw new Error('সর্বনিম্ন ১০০ টাকা উত্তোলন করা যাবে।');
    }
    const cleanAccount = clampStr(input.accountNumber, 120);
    if (cleanAccount.length < 3) {
      throw new Error('সঠিক পেমেন্ট একাউন্ট নম্বর দিন।');
    }

    const userName = clampStr(
      userAccount?.displayName || user.displayName || user.email?.split('@')[0] || 'ব্যবহারকারী',
      120
    );
    const userEmail = clampStr(user.email || '', 320);

    const payload = {
      id,
      userUid: uid,
      userName,
      userEmail,
      amount: cleanAmount,
      method: input.method,
      accountNumber: cleanAccount,
      accountNote: clampStr(input.accountNote, 300),
      status: 'pending' as const,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, 'withdrawals', id), payload);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }

    return {
      ...payload,
      createdAtIso: new Date().toISOString(),
    };
  };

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
      siteName: clampStr(merged.siteName || 'দেশকথন', 120),
      siteNameEn: clampStr(merged.siteNameEn || 'DeshKothon', 120),
      tagline: clampStr(merged.tagline || 'সত্যের সাথে মানুষের কথা', 200),
      siteDescription: clampStr(merged.siteDescription, 600),
      logoUrl: clampStr(merged.logoUrl || '/footer-logo.png', 500),
      faviconUrl: clampStr(merged.faviconUrl || '/favicon.png', 500),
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
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'settings', 'site'), payload);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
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
    localAnalyticsEvents.forEach((e) => {
      if (!byId.has(e.id)) byId.set(e.id, e);
    });
    return Array.from(byId.values()).sort((a, b) =>
      String(b.createdAtIso || b.dayKey).localeCompare(String(a.createdAtIso || a.dayKey))
    );
  }, [remoteAnalyticsEvents, localAnalyticsEvents]);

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

  // Sync any pending guest local events to Firestore once verified user is signed in
  const userUid = user?.uid;
  const userEmailVerified = Boolean(user?.emailVerified);

  useEffect(() => {
    if (!userUid || !userEmailVerified || isFlushingAnalytics) return;
    const uid = sanitizeId(userUid);
    const pending = getLocalAnalyticsEvents()
      .filter((e) => !e.synced && !inFlightAnalyticsIds.has(sanitizeId(e.id || '')))
      .slice(0, 20);
    if (pending.length === 0) return;

    let cancelled = false;
    isFlushingAnalytics = true;

    const flush = async () => {
      try {
        for (const evt of pending) {
          if (cancelled) break;
          const { cleanId, payload } = buildAnalyticsFirestorePayload(evt, uid);
          if (inFlightAnalyticsIds.has(cleanId)) continue;
          inFlightAnalyticsIds.add(cleanId);
          const docRef = doc(db, 'analyticsEvents', cleanId);

          try {
            if (isAdmin) {
              const existingSnap = await getDoc(docRef);
              if (existingSnap.exists()) {
                markLocalEventsSynced([evt.id, cleanId]);
                continue;
              }
            }

            await setDoc(docRef, payload);
            markLocalEventsSynced([evt.id, cleanId]);
          } catch (err) {
            handleFirestoreError(err, OperationType.CREATE, `analyticsEvents/${cleanId}`);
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
  }, [userUid, userEmailVerified, isAdmin]);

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
        const uid = sanitizeId(currentUser.uid);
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

  return (
    <FirebaseContext.Provider
      value={{
        user,
        userAccount,
        authReady,
        isAdmin,
        authLoading,
        authError,
        articles,
        myArticles,
        adSlots,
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
        saveUserArticle,
        deleteUserArticle,
        trackArticleView,
        submitWithdrawalRequest,
        updateWithdrawalStatus,
        saveAdminAdSlot,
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
