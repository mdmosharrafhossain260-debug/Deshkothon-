import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  Globe,
  Layers,
  Loader2,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Square,
} from 'lucide-react';
import {
  PRESET_BD_NEWSPAPERS,
  useAutoPublisher,
} from '../../contexts/AutoPublisherContext';
import { toBn } from '../../utils/bengali';

interface WebsiteRecentPostsSearchProps {
  onUseAsDraft?: (post: { title: string; excerpt: string; url: string }) => void;
}

function isSafeHttpLink(url: string): boolean {
  return /^https?:\/\//i.test(url.trim());
}

/**
 * ১ ঘণ্টার মধ্যে প্রকাশিত সংবাদ খোঁজা (একক বা সব ২০টি ওয়েবসাইট একত্রে),
 * কঠোর ডুপ্লিকেট যাচাই, স্বয়ংক্রিয় রি-রাইট ও কপিরাইট-মুক্ত ছবিসহ ব্যাকগ্রাউন্ডে প্রকাশ।
 */
export function WebsiteRecentPostsSearch({
  onUseAsDraft,
}: WebsiteRecentPostsSearchProps) {
  const {
    urlInput,
    setUrlInput,
    activePresetSerial,
    setActivePresetSerial,
    loadingSingle,
    loadingAll,
    errorMsg,
    searchView,
    postStatusMap,
    batchPosting,
    batchProgress,
    batchSummary,
    checkStrictDuplicate,
    handleSearchSingle,
    handleSearchAllTwentyWebsites,
    publishSinglePost,
    handleBatchPublishAll,
    stopBatchPublish,
  } = useAutoPublisher();

  const anySearching = loadingSingle || loadingAll;

  return (
    <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-4 rounded-xs space-y-4 text-xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-stone-200 dark:border-stone-800 pb-2">
        <div>
          <h2 className="text-sm font-bold font-serif text-stone-900 dark:text-stone-100 flex items-center gap-1.5">
            <Globe className="w-4 h-4 text-rose-800" />
            <span>অন্য ওয়েবসাইটে শেষ ১ ঘণ্টার পোস্ট খুঁজুন ও একত্রে প্রকাশ করুন</span>
          </h2>
          <p className="text-[11px] text-stone-500">
            যেকোনো একটি বা সব ২০টি সংবাদপত্র একত্রে সার্চ করে প্রকাশ শুরু করলে আপনি অন্য পেজ বা ট্যাবে গেলেও ব্যাকগ্রাউন্ডে এক এক করে সব পোস্ট প্রকাশিত হতে থাকবে
          </p>
        </div>
        <span className="inline-flex items-center gap-1 px-2 py-1 rounded bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300 text-[10px] font-bold shrink-0">
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>কঠোর ডুপ্লিকেট প্রতিরোধ সক্রিয়</span>
        </span>
      </div>

      {/* সার্চ বক্স */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-2.5" />
          <input
            type="url"
            value={urlInput}
            onChange={(e) => {
              setUrlInput(e.target.value);
              setActivePresetSerial(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void handleSearchSingle();
              }
            }}
            placeholder="ওয়েবসাইটের লিংক লিখুন (যেমন: https://www.prothomalo.com বা example.com)"
            className="w-full pl-8 pr-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded text-xs"
          />
        </div>
        <button
          type="button"
          disabled={anySearching}
          onClick={() => void handleSearchSingle()}
          className="px-4 py-2 bg-rose-900 hover:bg-rose-800 disabled:opacity-60 text-white font-bold rounded flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
        >
          {loadingSingle && activePresetSerial === null ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>খোঁজা হচ্ছে...</span>
            </>
          ) : (
            <>
              <Search className="w-3.5 h-3.5" />
              <span>১ ঘণ্টার পোস্ট দেখুন</span>
            </>
          )}
        </button>
      </div>

      {/* ২০টি বাংলাদেশের প্রধান সংবাদপত্র + সবগুলো একত্রে সার্চ বাটন */}
      <div className="space-y-2">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-bold text-stone-800 dark:text-stone-200">
              জনপ্রিয় ২০টি জাতীয় সংবাদপত্র (সরাসরি ও একত্রে সার্চ তালিকা)
            </h3>
            <span className="text-[10px] text-stone-500">
              আলাদাভাবে ডান পাশের &ldquo;সার্চ&rdquo; বাটনে ক্লিক করুন অথবা ২০টি একত্রে সার্চ করুন
            </span>
          </div>
          <button
            type="button"
            disabled={anySearching}
            onClick={() => void handleSearchAllTwentyWebsites()}
            className="px-3.5 py-2 rounded bg-stone-900 hover:bg-stone-800 dark:bg-rose-800 dark:hover:bg-rose-700 disabled:opacity-60 text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
          >
            {loadingAll ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>সব ২০টি ওয়েবসাইট সার্চ হচ্ছে...</span>
              </>
            ) : (
              <>
                <Layers className="w-3.5 h-3.5" />
                <span>সবগুলো ওয়েবসাইট একত্রে সার্চ করুন (২০টি)</span>
              </>
            )}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5 max-h-80 overflow-y-auto pr-0.5">
          {PRESET_BD_NEWSPAPERS.map((paper) => {
            const isActive = activePresetSerial === paper.serial;
            return (
              <div
                key={paper.serial}
                className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded border transition-colors ${
                  isActive
                    ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-300 dark:border-rose-800'
                    : 'bg-stone-50 dark:bg-stone-950/50 border-stone-200 dark:border-stone-800 hover:bg-stone-100 dark:hover:bg-stone-800/60'
                }`}
              >
                <div className="min-w-0 flex items-center gap-2">
                  <span className="w-6 h-5 rounded bg-stone-200 dark:bg-stone-800 text-stone-800 dark:text-stone-200 font-bold text-[11px] inline-flex items-center justify-center shrink-0">
                    {toBn(paper.serial)}
                  </span>
                  <div className="min-w-0">
                    <p className="font-bold text-stone-900 dark:text-stone-100 text-xs truncate">
                      {paper.name}
                    </p>
                    <p className="text-[10px] text-stone-500 truncate">{paper.domain}</p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={anySearching}
                  onClick={() => void handleSearchSingle(paper.url, paper.serial)}
                  className="px-2.5 py-1 rounded bg-rose-900 hover:bg-rose-800 disabled:opacity-50 text-white font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  {loadingSingle && isActive ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Search className="w-3 h-3" />
                  )}
                  <span>সার্চ</span>
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {errorMsg && (
        <div className="p-2.5 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-300 rounded text-[11px] font-medium">
          {errorMsg}
        </div>
      )}

      {batchSummary && (
        <div className="p-2.5 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-emerald-900 dark:text-emerald-200 rounded text-[11px] font-bold flex items-center gap-1.5">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
          <span>{batchSummary}</span>
        </div>
      )}

      {searchView && (
        <div className="space-y-3 pt-2 border-t border-stone-200 dark:border-stone-800">
          <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 rounded-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold text-stone-900 dark:text-stone-100">
                {searchView.label}
              </span>
              <span className="px-2 py-0.5 rounded bg-rose-900 text-white font-extrabold text-xs">
                শেষ ১ ঘণ্টায় মোট পোস্ট: {toBn(searchView.totalCountLast60Min)}টি
              </span>
              {searchView.checkedSources.length > 0 && (
                <span className="text-[11px] text-stone-500">
                  ({searchView.checkedSources.join(', ')})
                </span>
              )}
            </div>

            {searchView.postsLast60Min.length > 0 && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={batchPosting}
                  onClick={() => void handleBatchPublishAll(searchView.postsLast60Min)}
                  className="px-3.5 py-1.5 rounded bg-emerald-700 hover:bg-emerald-600 disabled:opacity-60 text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {batchPosting ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>
                        {batchProgress
                          ? `ব্যাকগ্রাউন্ডে পোস্ট চলছে (${toBn(batchProgress.current)}/${toBn(batchProgress.total)})...`
                          : 'রি-রাইট ও পোস্ট চলছে...'}
                      </span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>
                        সব পোস্ট একত্রে পোস্ট করুন ({toBn(searchView.postsLast60Min.length)}টি)
                      </span>
                    </>
                  )}
                </button>
                {batchPosting && (
                  <button
                    type="button"
                    onClick={stopBatchPublish}
                    className="px-2.5 py-1.5 rounded bg-rose-800 hover:bg-rose-700 text-white font-bold text-xs inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Square className="w-3 h-3 fill-current" />
                    <span>থামান</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* ২০টি ওয়েবসাইটের সংক্ষিপ্ত ফলাফল সারসংক্ষেপ (যখন একত্রে সার্চ করা হয়) */}
          {searchView.mode === 'all' && searchView.siteSummaries.length > 0 && (
            <div className="flex flex-wrap gap-1.5 p-2 bg-stone-50 dark:bg-stone-950/50 border border-stone-200 dark:border-stone-800 rounded">
              {searchView.siteSummaries.map((site, i) => (
                <span
                  key={`${site.domain}-${i}`}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold border ${
                    !site.ok
                      ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300'
                      : site.countLast60Min > 0
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300'
                      : 'bg-white dark:bg-stone-900 border-stone-200 dark:border-stone-800 text-stone-500'
                  }`}
                >
                  <span>{site.name}:</span>
                  <strong>{site.ok ? `${toBn(site.countLast60Min)}টি` : 'ব্যর্থ'}</strong>
                </span>
              ))}
            </div>
          )}

          {searchView.postsLast60Min.length > 0 ? (
            <div className="divide-y divide-stone-200 dark:divide-stone-800 border border-stone-200 dark:border-stone-800 rounded-xs max-h-[30rem] overflow-y-auto">
              {searchView.postsLast60Min.map((post, idx) => {
                const status = postStatusMap[post.url] || { state: 'idle' };
                const liveDupPreview =
                  status.state === 'idle'
                    ? checkStrictDuplicate(post.title, [post.url])
                    : { isDuplicate: false };

                return (
                  <div
                    key={`${post.url}-${idx}`}
                    className="p-3 hover:bg-stone-50 dark:hover:bg-stone-800/40 space-y-2"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-rose-800 dark:text-rose-400">
                          {toBn(idx + 1)}.
                        </span>
                        {post.sourcePaperName && (
                          <span className="px-1.5 py-0.5 rounded bg-stone-200 dark:bg-stone-800 text-stone-800 dark:text-stone-200 text-[10px] font-bold">
                            {post.sourcePaperName}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 text-[10px] font-bold">
                          <Clock className="w-2.5 h-2.5" />
                          {post.minutesAgo === 0
                            ? 'এইমাত্র'
                            : `${toBn(post.minutesAgo)} মিনিট আগে`}
                        </span>
                        <span className="text-[10px] text-stone-400">({post.sourceMethod})</span>
                        {liveDupPreview.isDuplicate && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 text-[10px] font-bold">
                            <AlertTriangle className="w-2.5 h-2.5" />
                            ইতিমধ্যে প্রকাশিত (বাদ পড়বে)
                          </span>
                        )}
                      </div>
                      <p className="font-bold text-stone-900 dark:text-stone-100 text-xs leading-snug">
                        {post.title}
                      </p>
                      {post.excerpt && (
                        <p className="text-[11px] text-stone-500 line-clamp-2">{post.excerpt}</p>
                      )}
                    </div>

                    {/* প্রতিটি সংবাদের নিচে পোস্ট ও অন্যান্য অ্যাকশন বাটন */}
                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      <button
                        type="button"
                        disabled={
                          batchPosting ||
                          status.state === 'processing' ||
                          status.state === 'published'
                        }
                        onClick={() => void publishSinglePost(post)}
                        className="px-3 py-1.5 rounded bg-rose-900 hover:bg-rose-800 disabled:opacity-55 text-white text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {status.state === 'processing' ? (
                          <>
                            <Loader2 className="w-3 h-3 animate-spin" />
                            <span>প্রক্রিয়া চলছে...</span>
                          </>
                        ) : status.state === 'published' ? (
                          <>
                            <CheckCircle2 className="w-3 h-3" />
                            <span>পোস্ট হয়েছে</span>
                          </>
                        ) : (
                          <>
                            <Send className="w-3 h-3" />
                            <span>পোস্ট করুন</span>
                          </>
                        )}
                      </button>

                      {onUseAsDraft && (
                        <button
                          type="button"
                          onClick={() =>
                            onUseAsDraft({
                              title: post.title,
                              excerpt: post.excerpt,
                              url: post.url,
                            })
                          }
                          className="px-2.5 py-1.5 rounded bg-stone-100 dark:bg-stone-800 hover:bg-rose-50 hover:text-rose-800 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <FileText className="w-3 h-3" />
                          <span>ফর্মে নিন</span>
                        </button>
                      )}

                      {isSafeHttpLink(post.url) && (
                        <a
                          href={post.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1.5 rounded bg-stone-800 text-white hover:bg-stone-700 text-[11px] font-semibold inline-flex items-center gap-1"
                        >
                          <span>মূল লিংক</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>

                    {status.state === 'processing' && (
                      <p className="text-[11px] text-amber-700 dark:text-amber-300 font-semibold flex items-center gap-1.5">
                        <Loader2 className="w-3 h-3 animate-spin" />
                        <span>{status.step}</span>
                      </p>
                    )}

                    {status.state === 'published' && (
                      <div className="p-2 rounded bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-200 text-[11px]">
                        <span className="font-bold">সফলভাবে ওয়েবসাইটে প্রকাশিত হয়েছে:</span>{' '}
                        {status.newTitle}
                      </div>
                    )}

                    {status.state === 'duplicate' && (
                      <div className="p-2 rounded bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-amber-900 dark:text-amber-200 text-[11px] flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-600" />
                        <span>
                          <strong>ডুপ্লিকেট বাদ দেওয়া হয়েছে:</strong> {status.reason}
                        </span>
                      </div>
                    )}

                    {status.state === 'error' && (
                      <div className="p-2 rounded bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-200 text-[11px]">
                        {status.message}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-[11px] text-stone-600 dark:text-stone-400 bg-stone-50 dark:bg-stone-950/40 p-2.5 rounded border border-stone-200 dark:border-stone-800">
                শেষ ১ ঘণ্টার মধ্যে কোনো নতুন পোস্ট পাওয়া যায়নি।
              </p>
              {searchView.latestPostsSample.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold text-stone-500">
                    সাইটটিতে পাওয়া সর্বশেষ কয়েকটি পোস্ট (১ ঘণ্টার আগে প্রকাশিত):
                  </p>
                  <div className="divide-y divide-stone-200 dark:divide-stone-800 border border-stone-200 dark:border-stone-800 rounded-xs max-h-64 overflow-y-auto">
                    {searchView.latestPostsSample.map((post, idx) => {
                      const status = postStatusMap[post.url] || { state: 'idle' };
                      return (
                        <div key={`sample-${post.url}-${idx}`} className="p-2.5 space-y-1.5 text-[11px]">
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <span className="font-semibold text-stone-800 dark:text-stone-200 block truncate">
                                {post.title}
                              </span>
                              <span className="text-[10px] text-stone-400">
                                {toBn(post.minutesAgo)} মিনিট আগে · {post.sourceMethod}
                              </span>
                            </div>
                            {isSafeHttpLink(post.url) && (
                              <a
                                href={post.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-rose-800 dark:text-rose-400 hover:underline shrink-0 inline-flex items-center gap-0.5 font-semibold"
                              >
                                <span>লিংক</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={
                                batchPosting ||
                                status.state === 'processing' ||
                                status.state === 'published'
                              }
                              onClick={() => void publishSinglePost(post)}
                              className="px-2.5 py-1 rounded bg-rose-900 hover:bg-rose-800 disabled:opacity-55 text-white text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Send className="w-2.5 h-2.5" />
                              <span>
                                {status.state === 'published' ? 'পোস্ট হয়েছে' : 'পোস্ট করুন'}
                              </span>
                            </button>
                            {status.state === 'duplicate' && (
                              <span className="text-[10px] text-amber-700 font-semibold">
                                ডুপ্লিকেট — বাদ দেওয়া হয়েছে
                              </span>
                            )}
                            {status.state === 'published' && (
                              <span className="text-[10px] text-emerald-700 font-semibold">
                                প্রকাশিত হয়েছে
                              </span>
                            )}
                            {status.state === 'error' && (
                              <span className="text-[10px] text-rose-700 font-semibold">
                                {status.message}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
