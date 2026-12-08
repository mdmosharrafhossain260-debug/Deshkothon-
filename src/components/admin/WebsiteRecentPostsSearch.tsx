import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  Globe,
  Layers,
  Loader2,
  Power,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Square,
  Timer,
} from 'lucide-react';
import {
  TOP_50_BANGLADESHI_PORTALS,
  useAutoPublisher,
} from '../../contexts/AutoPublisherContext';
import { toBn } from '../../utils/bengali';

interface WebsiteRecentPostsSearchProps {
  onUseAsDraft?: (post: { title: string; excerpt: string; url: string; sourceName?: string }) => void;
}

function isSafeHttpLink(url: string): boolean {
  return /^https?:\/\//i.test(url.trim());
}

function formatCountdownBn(totalSec: number | null): string {
  if (totalSec === null) return toBn('30:00');
  const clamped = Math.max(0, totalSec);
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return toBn(`${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`);
}

/**
 * বাংলাদেশের শীর্ষ ৫০টি নিউজ পোর্টাল মনিটর,
 * অ্যাডমিন-নিয়ন্ত্রিত অটো-সার্চ চালু/বন্ধ টগল, ৩০ মিনিট কাউন্টডাউন অটো-পোস্ট চক্র,
 * ডুপ্লিকেট সুরক্ষা ও শূন্য-ড্রপ সম্পূর্ণ ব্যাচ বাংলা প্রকাশনা।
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
    scanProgress,
    errorMsg,
    searchView,
    postStatusMap,
    batchPosting,
    batchProgress,
    batchSummary,
    autoSearchEnabled,
    toggleAutoSearch,
    countdownSeconds,
    autoCycleStatus,
    checkStrictDuplicate,
    handleSearchSingle,
    handleSearchAllPortals,
    publishSinglePost,
    handleBatchPublishAll,
    retryFailedPosts,
    stopBatchPublish,
  } = useAutoPublisher();

  const [portalFilter, setPortalFilter] = useState('');
  const anySearching = loadingSingle || loadingAll;

  const failedItemsCount = useMemo(() => {
    if (!searchView) return 0;
    const allItems = [...searchView.postsLast60Min, ...searchView.latestPostsSample];
    const seen = new Set<string>();
    let count = 0;
    for (const item of allItems) {
      if (seen.has(item.url)) continue;
      seen.add(item.url);
      if (postStatusMap[item.url]?.state === 'error') {
        count += 1;
      }
    }
    return count;
  }, [searchView, postStatusMap]);

  const filteredPortals = useMemo(() => {
    const q = portalFilter.trim().toLowerCase();
    if (!q) return TOP_50_BANGLADESHI_PORTALS;
    return TOP_50_BANGLADESHI_PORTALS.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.domain.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        String(p.serial) === q ||
        toBn(p.serial) === q
    );
  }, [portalFilter]);

  return (
    <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-4 rounded-xs space-y-4 text-xs">
      {/* Header + Auto-Search ON/OFF Toggle & 30-Min Countdown */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-stone-200 dark:border-stone-800 pb-3">
        <div className="space-y-0.5">
          <h2 className="text-sm font-bold font-serif text-stone-900 dark:text-stone-100 flex items-center gap-1.5">
            <Globe className="w-4 h-4 text-rose-800" />
            <span>বাংলাদেশের শীর্ষ ৫০টি নিউজ পোর্টাল অটো-সার্চ ও প্রকাশনা</span>
          </h2>
          <p className="text-[11px] text-stone-500">
            যেকোনো একটি পোর্টাল কিংবা বাংলাদেশের শীর্ষ ৫০টি পোর্টাল একসাথে স্ক্যান করে নিচে প্রকাশিত সংবাদ দেখুন এবং পূর্ণাঙ্গ বাংলা অন-পেজ এসইওসহ স্বয়ংক্রিয়ভাবে প্রকাশ করুন।
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {autoSearchEnabled && (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-stone-900 dark:bg-stone-800 text-amber-300 font-mono font-bold text-xs tabular-nums border border-stone-700">
              <Timer className="w-3.5 h-3.5 text-amber-400" />
              <span>
                {loadingAll || batchPosting
                  ? 'চক্র চলমান'
                  : `পরবর্তী চক্র: ${formatCountdownBn(countdownSeconds)}`}
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={() => toggleAutoSearch()}
            aria-pressed={autoSearchEnabled}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded font-bold text-xs border transition-colors cursor-pointer ${
              autoSearchEnabled
                ? 'bg-emerald-700 hover:bg-emerald-600 text-white border-emerald-700'
                : 'bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-200 border-stone-300 dark:border-stone-700'
            }`}
          >
            <Power className="w-3.5 h-3.5" />
            <span>অটো-সার্চ (৩০ মিনিট চক্র): {autoSearchEnabled ? 'চালু' : 'বন্ধ'}</span>
          </button>

          <span className="inline-flex items-center gap-1 px-2 py-1.5 rounded bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300 text-[10px] font-bold">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>ডুপ্লিকেট সুরক্ষা সক্রিয়</span>
          </span>
        </div>
      </div>

      {/* Live Auto-Cycle / Progress Status Banner */}
      {(autoCycleStatus || scanProgress) && (
        <div className="p-2.5 bg-stone-50 dark:bg-stone-950/60 border border-stone-200 dark:border-stone-800 rounded flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex items-center gap-2 font-semibold text-stone-700 dark:text-stone-300">
            {(loadingAll || batchPosting) && (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-rose-700 shrink-0" />
            )}
            <span>{autoCycleStatus || 'পোর্টালসমূহ স্ক্যান করা হচ্ছে...'}</span>
          </div>
          {scanProgress && (
            <span className="font-mono font-bold text-rose-800 dark:text-rose-400 tabular-nums">
              {toBn(scanProgress.scanned)} / {toBn(scanProgress.total)} টি পোর্টাল যাচাই হয়েছে
            </span>
          )}
        </div>
      )}

      {/* Single Portal URL Search Input */}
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
            placeholder="যেকোনো বাংলাদেশি নিউজ পোর্টালের লিংক দিন (যেমন: https://www.prothomalo.com বা jugantor.com)"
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
              <span>গত ৬০ মিনিটের খবর আনুন</span>
            </>
          )}
        </button>
      </div>

      {/* Top 50 Bangladeshi Portals Directory */}
      <div className="space-y-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-bold text-stone-800 dark:text-stone-200">
              বাংলাদেশের শীর্ষ ৫০টি জনপ্রিয় নিউজ পোর্টাল
            </h3>
            <span className="text-[10px] text-stone-500">
              যেকোনো একটি পোর্টালে স্ক্যান চাপুন অথবা একসাথে সব ৫০টি পোর্টাল থেকে সর্বশেষ খবর সংগ্রহ করুন
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={portalFilter}
              onChange={(e) => setPortalFilter(e.target.value)}
              placeholder="৫০টি পোর্টাল খুঁজুন..."
              className="px-2.5 py-1.5 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded text-[11px] w-44"
            />
            <button
              type="button"
              disabled={anySearching}
              onClick={() => void handleSearchAllPortals()}
              className="px-3.5 py-2 rounded bg-stone-900 hover:bg-stone-800 dark:bg-rose-800 dark:hover:bg-rose-700 disabled:opacity-60 text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
            >
              {loadingAll ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>
                    স্ক্যান চলছে ({scanProgress ? `${toBn(scanProgress.scanned)}/${toBn(scanProgress.total)}` : '...'})
                  </span>
                </>
              ) : (
                <>
                  <Layers className="w-3.5 h-3.5" />
                  <span>সব ৫০টি পোর্টালে খুঁজুন</span>
                </>
              )}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-1.5 max-h-80 overflow-y-auto pr-0.5">
          {filteredPortals.map((paper) => {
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
                  <span className="w-6 h-5 rounded bg-stone-200 dark:bg-stone-800 text-stone-800 dark:text-stone-200 font-bold text-[10px] tabular-nums inline-flex items-center justify-center shrink-0">
                    {toBn(paper.serial)}
                  </span>
                  <div className="min-w-0">
                    <p className="font-bold text-stone-900 dark:text-stone-100 text-[11px] truncate">
                      {paper.name}
                    </p>
                    <p className="text-[10px] text-stone-500 truncate">
                      {paper.domain} · {paper.category}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={anySearching}
                  onClick={() => void handleSearchSingle(paper.url, paper.serial)}
                  className="px-2 py-1 rounded bg-rose-900 hover:bg-rose-800 disabled:opacity-50 text-white font-bold text-[10px] inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  {loadingSingle && isActive ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Search className="w-3 h-3" />
                  )}
                  <span>স্ক্যান</span>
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

      {/* Search Results & Batch Auto-Post Panel */}
      {searchView && (
        <div className="space-y-3 pt-2 border-t border-stone-200 dark:border-stone-800">
          <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 rounded-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold text-stone-900 dark:text-stone-100">
                {searchView.label}
              </span>
              <span className="px-2 py-0.5 rounded bg-rose-900 text-white font-extrabold text-xs tabular-nums">
                গত ৬০ মিনিটের খবর: {toBn(searchView.totalCountLast60Min)}টি
              </span>
              {searchView.checkedSources.length > 0 && (
                <span className="text-[11px] text-stone-500">
                  ({searchView.checkedSources.join(', ')})
                </span>
              )}
            </div>

            {searchView.postsLast60Min.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={batchPosting}
                  onClick={() => void handleBatchPublishAll(searchView.postsLast60Min)}
                  className="px-3.5 py-1.5 rounded bg-emerald-700 hover:bg-emerald-600 disabled:opacity-60 text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {batchPosting ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span className="tabular-nums">
                        {batchProgress
                          ? `প্রকাশ চলছে (${toBn(batchProgress.current)}/${toBn(batchProgress.total)})...`
                          : 'রি-রাইট ও প্রকাশ হচ্ছে...'}
                      </span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>
                        সবগুলো অটো-পোস্ট করুন ({toBn(searchView.postsLast60Min.length)}টি)
                      </span>
                    </>
                  )}
                </button>
                {!batchPosting && failedItemsCount > 0 && (
                  <button
                    type="button"
                    onClick={() => void retryFailedPosts()}
                    className="px-3 py-1.5 rounded bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>ব্যর্থগুলো পুনরায় চেষ্টা করুন ({toBn(failedItemsCount)}টি)</span>
                  </button>
                )}
                {batchPosting && (
                  <button
                    type="button"
                    onClick={stopBatchPublish}
                    className="px-2.5 py-1.5 rounded bg-rose-800 hover:bg-rose-700 text-white font-bold text-xs inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Square className="w-3 h-3 fill-current" />
                    <span>থামুন</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {searchView.mode === 'all' && searchView.siteSummaries.length > 0 && (
            <div className="flex flex-wrap gap-1.5 p-2 bg-stone-50 dark:bg-stone-950/50 border border-stone-200 dark:border-stone-800 rounded max-h-40 overflow-y-auto">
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
                  <strong className="tabular-nums">
                    {site.ok ? `${toBn(site.countLast60Min)}` : 'সংযোগ পাওয়া যায়নি'}
                  </strong>
                </span>
              ))}
            </div>
          )}

          {searchView.postsLast60Min.length > 0 ? (
            <div className="divide-y divide-stone-200 dark:divide-stone-800 border border-stone-200 dark:border-stone-800 rounded-xs max-h-[34rem] overflow-y-auto">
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
                        <span className="font-bold text-rose-800 dark:text-rose-400 tabular-nums">
                          {toBn(idx + 1)}.
                        </span>
                        {post.sourcePaperName && (
                          <span className="px-1.5 py-0.5 rounded bg-stone-200 dark:bg-stone-800 text-stone-800 dark:text-stone-200 text-[10px] font-bold">
                            {post.sourcePaperName}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 text-[10px] font-bold tabular-nums">
                          <Clock className="w-2.5 h-2.5" />
                          {post.minutesAgo === 0
                            ? 'এইমাত্র'
                            : `${toBn(post.minutesAgo)} মিনিট আগে`}
                        </span>
                        <span className="text-[10px] text-stone-400">({post.sourceMethod})</span>
                        {liveDupPreview.isDuplicate && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 text-[10px] font-bold">
                            <AlertTriangle className="w-2.5 h-2.5" />
                            ইতিমধ্যে প্রকাশিত (বাদ দেওয়া হবে)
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
                            <span>প্রক্রিয়াকরণ চলছে...</span>
                          </>
                        ) : status.state === 'published' ? (
                          <>
                            <CheckCircle2 className="w-3 h-3" />
                            <span>প্রকাশিত হয়েছে</span>
                          </>
                        ) : (
                          <>
                            <Send className="w-3 h-3" />
                            <span>রি-রাইট ও প্রকাশ</span>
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
                              sourceName: post.sourcePaperName || post.sourceDomain,
                            })
                          }
                          className="px-2.5 py-1.5 rounded bg-stone-100 dark:bg-stone-800 hover:bg-rose-50 hover:text-rose-800 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <FileText className="w-3 h-3" />
                          <span>এডিটরে নিন</span>
                        </button>
                      )}

                      {isSafeHttpLink(post.url) && (
                        <a
                          href={post.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1.5 rounded bg-stone-800 text-white hover:bg-stone-700 text-[11px] font-semibold inline-flex items-center gap-1"
                        >
                          <span>মূল সূত্র</span>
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
                        <span className="font-bold">সংবাদী-তে প্রকাশিত:</span> {status.newTitle}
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
                গত ৬০ মিনিটের মধ্যে এই উৎসে কোনো নতুন সংবাদ পাওয়া যায়নি।
              </p>
              {searchView.latestPostsSample.length > 0 && (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[11px] font-bold text-stone-600 dark:text-stone-400">
                      এই স্ক্যানে প্রাপ্ত সাম্প্রতিক সংবাদসমূহ ({toBn(searchView.latestPostsSample.length)}টি):
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={batchPosting}
                        onClick={() => void handleBatchPublishAll(searchView.latestPostsSample)}
                        className="px-3 py-1.5 rounded bg-emerald-700 hover:bg-emerald-600 disabled:opacity-60 text-white font-bold text-[11px] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {batchPosting ? (
                          <>
                            <Loader2 className="w-3 h-3 animate-spin" />
                            <span>
                              {batchProgress
                                ? `প্রকাশ চলছে (${toBn(batchProgress.current)}/${toBn(batchProgress.total)})...`
                                : 'প্রকাশ হচ্ছে...'}
                            </span>
                          </>
                        ) : (
                          <>
                            <Sparkles className="w-3 h-3" />
                            <span>
                              পাওয়া সবগুলো অটো-পোস্ট করুন ({toBn(searchView.latestPostsSample.length)}টি)
                            </span>
                          </>
                        )}
                      </button>
                      {!batchPosting && failedItemsCount > 0 && (
                        <button
                          type="button"
                          onClick={() => void retryFailedPosts()}
                          className="px-2.5 py-1.5 rounded bg-amber-600 hover:bg-amber-500 text-white font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>ব্যর্থগুলো পুনরায় চেষ্টা করুন ({toBn(failedItemsCount)}টি)</span>
                        </button>
                      )}
                      {batchPosting && (
                        <button
                          type="button"
                          onClick={stopBatchPublish}
                          className="px-2.5 py-1.5 rounded bg-rose-800 hover:bg-rose-700 text-white font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Square className="w-3 h-3 fill-current" />
                          <span>থামুন</span>
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="divide-y divide-stone-200 dark:divide-stone-800 border border-stone-200 dark:border-stone-800 rounded-xs max-h-80 overflow-y-auto">
                    {searchView.latestPostsSample.map((post, idx) => {
                      const status = postStatusMap[post.url] || { state: 'idle' };
                      return (
                        <div key={`sample-${post.url}-${idx}`} className="p-2.5 space-y-1.5 text-[11px]">
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap mb-0.5">
                                {post.sourcePaperName && (
                                  <span className="px-1.5 py-0.5 rounded bg-stone-200 dark:bg-stone-800 text-stone-800 dark:text-stone-200 text-[10px] font-bold">
                                    {post.sourcePaperName}
                                  </span>
                                )}
                                <span className="text-[10px] text-stone-400">
                                  {toBn(post.minutesAgo)} মিনিট আগে · {post.sourceMethod}
                                </span>
                              </div>
                              <span className="font-semibold text-stone-800 dark:text-stone-200 block truncate">
                                {post.title}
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
                                {status.state === 'published' ? 'প্রকাশিত' : 'রি-রাইট ও প্রকাশ'}
                              </span>
                            </button>
                            {status.state === 'duplicate' && (
                              <span className="text-[10px] text-amber-700 font-semibold">
                                ডুপ্লিকেট বাদ ({status.reason})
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
