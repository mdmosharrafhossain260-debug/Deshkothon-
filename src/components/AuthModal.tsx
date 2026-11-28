import { useEffect, useState } from 'react';
import {
  Bookmark,
  CheckCircle2,
  LogIn,
  LogOut,
  Mail,
  MapPin,
  PenSquare,
  Phone,
  Save,
  ShieldCheck,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useFirebase } from '../contexts/FirebaseContext';
import { useLanguage } from '../contexts/LanguageContext';
import type { PageRoute } from '../types/news';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (route: PageRoute, param?: string) => void;
}

export function AuthModal({ open, onClose, onNavigate }: AuthModalProps) {
  const {
    user,
    userAccount,
    isAdmin,
    authLoading,
    authError,
    articles,
    bookmarks,
    signInWithGoogle,
    signOutUser,
    updateUserProfile,
  } = useFirebase();
  const { ui, t } = useLanguage();

  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [location, setLocation] = useState('');
  const [bio, setBio] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState(false);
  const [tab, setTab] = useState<'profile' | 'bookmarks'>('profile');

  useEffect(() => {
    if (open) {
      setTab('profile');
    }
  }, [open]);

  useEffect(() => {
    if (userAccount || user) {
      setDisplayName(userAccount?.displayName || user?.displayName || '');
      setPhone(userAccount?.phone || '');
      setLocation(userAccount?.location || '');
      setBio(userAccount?.bio || '');
    }
  }, [userAccount, user]);

  if (!open) return null;

  const savedArticles = articles.filter((a) => bookmarks.includes(a.id));

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedToast(false);
    try {
      await updateUserProfile({
        displayName: displayName.trim() || user?.displayName || 'Reader',
        phone: phone.trim(),
        location: location.trim(),
        bio: bio.trim(),
      });
      setSavedToast(true);
      setTimeout(() => setSavedToast(false), 3000);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs">
      <div className="relative w-full max-w-lg bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xs shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="px-5 py-4 border-b border-stone-200 dark:border-stone-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <UserIcon className="w-5 h-5 text-rose-800 dark:text-rose-400" />
            <h3 className="font-serif font-bold text-lg text-stone-900 dark:text-stone-100">
              {user
                ? ui('প্রোফাইল বিবরণ', 'Profile Details')
                : ui('দেশকথন অ্যাকাউন্ট লগইন', 'DeshKothon Account Login')}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
            aria-label={ui('বন্ধ করুন', 'Close')}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {!user ? (
            <div className="space-y-4 text-center py-4">
              <div className="w-16 h-16 rounded-full bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 flex items-center justify-center mx-auto">
                <LogIn className="w-7 h-7 text-rose-800 dark:text-rose-400" />
              </div>
              <div className="space-y-1.5">
                <h4 className="text-base font-bold font-serif text-stone-900 dark:text-stone-100">
                  {ui('গুগল অ্যাকাউন্ট দিয়ে নিরাপদ লগইন করুন', 'Sign in securely with Google')}
                </h4>
                <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed max-w-sm mx-auto">
                  {ui(
                    'আপনার প্রোফাইল, সংরক্ষিত সংবাদ, মন্তব্য, নিজের লেখা সংবাদ ও আয় ক্লাউডে সুরক্ষিত থাকবে।',
                    'Your profile, saved articles, comments, submitted news, and earnings stay securely synced.'
                  )}
                </p>
              </div>

              {authError && (
                <div className="text-xs text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 rounded p-2.5">
                  {authError}
                </div>
              )}

              <button
                type="button"
                disabled={authLoading}
                onClick={() => void signInWithGoogle()}
                className="w-full py-2.5 px-4 bg-rose-900 hover:bg-rose-800 disabled:opacity-60 text-white text-sm font-bold rounded flex items-center justify-center gap-2 transition-colors shadow-xs cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                <span>
                  {authLoading
                    ? ui('লগইন হচ্ছে...', 'Signing in...')
                    : ui('Google দিয়ে লগইন করুন', 'Sign in with Google')}
                </span>
              </button>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-3.5 p-3.5 bg-stone-50 dark:bg-stone-950/50 border border-stone-200 dark:border-stone-800 rounded-xs">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={displayName || ui('ব্যবহারকারী', 'User')}
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 rounded-full object-cover border border-stone-300 dark:border-stone-700 shrink-0"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-full bg-rose-900 text-white flex items-center justify-center font-serif font-bold text-lg shrink-0">
                    {(displayName || user.email || 'U').slice(0, 1)}
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <h4 className="font-bold text-sm text-stone-900 dark:text-stone-100 truncate">
                      {userAccount?.displayName || user.displayName || ui('দেশকথন পাঠক', 'DeshKothon Reader')}
                    </h4>
                    {isAdmin && (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 text-[10px] font-bold rounded">
                        <ShieldCheck className="w-3 h-3" />
                        {ui('অ্যাডমিন', 'Admin')}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-stone-500 dark:text-stone-400 flex items-center gap-1 truncate mt-0.5">
                    <Mail className="w-3 h-3 shrink-0" />
                    <span className="truncate">{user.email}</span>
                  </p>
                </div>
                <button
                  type="button"
                  disabled={authLoading}
                  onClick={() => void signOutUser()}
                  className="px-2.5 py-1.5 text-xs font-semibold text-rose-800 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-rose-200 dark:border-rose-900 rounded flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>{ui('লগআউট', 'Logout')}</span>
                </button>
              </div>

              {/* Contributor News & Income Panel Shortcut */}
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onNavigate('creator');
                    onClose();
                  }}
                  className="flex-1 py-2 px-3 bg-rose-900 hover:bg-rose-800 text-white text-xs font-bold rounded flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <PenSquare className="w-3.5 h-3.5" />
                  <span>{ui('নিউজ পোস্ট ও আয় প্যানেল', 'Post News & Earnings Panel')}</span>
                </button>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate('admin');
                      onClose();
                    }}
                    className="py-2 px-3 bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 text-xs font-bold rounded flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>{ui('অ্যাডমিন প্যানেল', 'Admin Panel')}</span>
                  </button>
                )}
              </div>

              <div className="flex border-b border-stone-200 dark:border-stone-800 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setTab('profile')}
                  className={`px-4 py-2 border-b-2 transition-colors cursor-pointer ${
                    tab === 'profile'
                      ? 'border-rose-800 text-rose-800 dark:text-rose-400'
                      : 'border-transparent text-stone-500 hover:text-stone-800 dark:hover:text-stone-200'
                  }`}
                >
                  {ui('প্রোফাইল তথ্য', 'Profile Info')}
                </button>
                <button
                  type="button"
                  onClick={() => setTab('bookmarks')}
                  className={`px-4 py-2 border-b-2 transition-colors flex items-center gap-1.5 cursor-pointer ${
                    tab === 'bookmarks'
                      ? 'border-rose-800 text-rose-800 dark:text-rose-400'
                      : 'border-transparent text-stone-500 hover:text-stone-800 dark:hover:text-stone-200'
                  }`}
                >
                  <Bookmark className="w-3.5 h-3.5" />
                  <span>
                    {ui('সংরক্ষিত সংবাদ', 'Saved News')} ({savedArticles.length})
                  </span>
                </button>
              </div>

              {tab === 'profile' ? (
                <form onSubmit={handleSave} className="space-y-3 text-xs">
                  {savedToast && (
                    <div className="flex items-center gap-2 p-2.5 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900 rounded">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>{ui('আপনার প্রোফাইল সফলভাবে সংরক্ষিত হয়েছে।', 'Your profile has been saved.')}</span>
                    </div>
                  )}

                  <div className="space-y-1">
                    <label className="font-bold text-stone-700 dark:text-stone-300 block">
                      {ui('আপনার নাম', 'Your Name')}
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={120}
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded text-stone-900 dark:text-stone-100"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="font-bold text-stone-700 dark:text-stone-300 flex items-center gap-1">
                        <Phone className="w-3 h-3" />
                        <span>{ui('মোবাইল নম্বর', 'Phone Number')}</span>
                      </label>
                      <input
                        type="text"
                        maxLength={40}
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+880..."
                        className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded text-stone-900 dark:text-stone-100"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="font-bold text-stone-700 dark:text-stone-300 flex items-center gap-1">
                        <MapPin className="w-3 h-3" />
                        <span>{ui('শহর / এলাকা', 'City / Location')}</span>
                      </label>
                      <input
                        type="text"
                        maxLength={120}
                        value={location}
                        onChange={(e) => setLocation(e.target.value)}
                        placeholder={ui('ঢাকা, বাংলাদেশ', 'Dhaka, Bangladesh')}
                        className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded text-stone-900 dark:text-stone-100"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-stone-700 dark:text-stone-300 block">
                      {ui('সংক্ষিপ্ত পরিচিতি', 'Short Bio')}
                    </label>
                    <textarea
                      rows={2}
                      maxLength={400}
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                      placeholder={ui('আপনার সম্পর্কে কিছু লিখুন...', 'Write something about yourself...')}
                      className="w-full p-2.5 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded text-stone-900 dark:text-stone-100"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={saving}
                    className="w-full py-2.5 bg-rose-900 hover:bg-rose-800 disabled:opacity-60 text-white font-bold rounded flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>
                      {saving
                        ? ui('সংরক্ষণ হচ্ছে...', 'Saving...')
                        : ui('প্রোফাইল সংরক্ষণ করুন', 'Save Profile')}
                    </span>
                  </button>
                </form>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {savedArticles.length === 0 ? (
                    <p className="text-xs text-stone-500 text-center py-6">
                      {ui('আপনি এখনো কোনো সংবাদ সংরক্ষণ করেননি।', 'You have not bookmarked any articles yet.')}
                    </p>
                  ) : (
                    savedArticles.map((art) => (
                      <button
                        key={art.id}
                        type="button"
                        onClick={() => {
                          onNavigate('article', art.slug);
                          onClose();
                        }}
                        className="w-full text-left p-2.5 rounded border border-stone-200 dark:border-stone-800 hover:border-rose-700 transition-colors flex items-center justify-between gap-3 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <span className="text-[10px] font-bold text-rose-800 dark:text-rose-400 block">
                            {t(art.categoryName)}
                          </span>
                          <p className="text-xs font-serif font-bold text-stone-900 dark:text-stone-100 line-clamp-1">
                            {t(art.title)}
                          </p>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
