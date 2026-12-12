import React, { useState, useEffect, useMemo, Suspense } from 'react';
import { Header } from './components/Header';
import { PostCard } from './components/PostCard';
import { ImageModal } from './components/ImageModal';
import { CreatePostCard } from './components/CreatePostCard';
import { LiveMatchesPanel } from './components/LiveMatchesPanel';
import { GraphicMakerPanel } from './components/GraphicMakerPanel';
import { FixturesMakerPanel } from './components/FixturesMakerPanel';
import { ResultsMakerPanel } from './components/ResultsMakerPanel';
import { TableMakerPanel } from './components/TableMakerPanel';
import { PlayerLeadersPanel } from './components/PlayerLeadersPanel';
import { TeamStatsPanel } from './components/TeamStatsPanel';
import { Q2Panel } from './components/Q2Panel';
import { LoginModal } from './components/LoginModal';

const FantasyPanel = React.lazy(() =>
  import('./components/fantasy/FantasyPanel').then((m) => ({ default: m.FantasyPanel }))
);
import { AnalyticsModal } from './components/AnalyticsModal';
import { Post } from './types';
import { Search, AlertCircle, ArrowUp, Clock, PenSquare, Radio, Sparkles, Moon, Flame } from 'lucide-react';

export default function App() {
  const [currentUser, setCurrentUser] = useState<{ username: string } | null>(() => {
    try {
      const saved = localStorage.getItem('xtra_auth_user');
      const token = localStorage.getItem('xtra_auth_token');
      if (saved && token) {
        return JSON.parse(saved);
      }
    } catch {
      // ignore
    }
    return null;
  });

  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'create' | 'live' | 'queue' | 'graphic' | 'q2' | 'fantasy'>('create');
  const [graphicMode, setGraphicMode] = useState<'stats' | 'fixtures' | 'results' | 'table' | 'players' | 'team_stats'>('stats');
  const [showScrollTop, setShowScrollTop] = useState<boolean>(false);
  const [showAnalyticsModal, setShowAnalyticsModal] = useState<boolean>(false);

  const handleLogout = () => {
    localStorage.removeItem('xtra_auth_token');
    localStorage.removeItem('xtra_auth_user');
    setCurrentUser(null);
  };

  // Fetch only active / queued / published posts from Cloudflare D1
  const fetchPosts = async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      const res = await fetch('/api/posts?limit=15');
      if (res.ok) {
        const data = (await res.json()) as any;
        if (data.success && Array.isArray(data.data)) {
          setPosts(data.data);
        }
      }
    } catch (err) {
      console.warn('API /api/posts error:', err);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    fetchPosts(false);

    // Auto-refresh queue and published posts every 25 seconds
    const interval = setInterval(() => {
      fetchPosts(true);
    }, 25000);

    const handleScroll = () => {
      setShowScrollTop(window.scrollY > 400);
    };

    window.addEventListener('scroll', handleScroll);
    return () => {
      clearInterval(interval);
      window.removeEventListener('scroll', handleScroll);
    };
  }, []);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handlePostUpdated = (updated: Post) => {
    setPosts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
  };

  const handlePostCreated = (newPost: Post) => {
    setPosts((prev) => [newPost, ...prev]);
  };

  const handlePostDeleted = (id: number) => {
    setPosts((prev) => prev.filter((p) => p.id !== id));
  };

  // Count scheduled/queued posts
  const queueCount = useMemo(() => {
    return posts.filter((p) => p.facebook_status === 'queued' || p.facebook_status === 'failed' || p.facebook_status === 'publishing').length;
  }, [posts]);

  // Q2 manual quad-post queue items
  const q2Posts = useMemo(() => {
    return posts.filter((p) => p.facebook_status === 'q2');
  }, [posts]);
  const q2Count = q2Posts.length;

  // Helper to parse SQLite UTC timestamps into epoch milliseconds
  const parseUtcMs = (dateStr?: string | null): number => {
    if (!dateStr) return 0;
    if (dateStr.includes('+0000')) return new Date(dateStr).getTime();
    const iso = dateStr.includes('T')
      ? (dateStr.endsWith('Z') ? dateStr : dateStr + 'Z')
      : dateStr.replace(' ', 'T') + 'Z';
    const d = new Date(iso);
    return isNaN(d.getTime()) ? new Date(dateStr).getTime() : d.getTime();
  };

  // FIFO sorted queued posts for drip scheduling
  const queuedSortedList = useMemo(() => {
    return posts
      .filter((p) => p.facebook_status === 'queued' || p.facebook_status === 'publishing')
      .sort((a, b) => {
        const timeA = parseUtcMs(a.updated_at || a.created_at);
        const timeB = parseUtcMs(b.updated_at || b.created_at);
        return timeA - timeB;
      });
  }, [posts]);

  // Last published post to compute remaining drip interval
  const lastPublished = useMemo(() => {
    return posts
      .filter((p) => p.facebook_status === 'published' && (p.publish_source === 'queue' || !p.publish_source))
      .sort((a, b) => {
        const timeA = parseUtcMs(a.updated_at || a.created_at);
        const timeB = parseUtcMs(b.updated_at || b.created_at);
        return timeB - timeA;
      })[0];
  }, [posts]);

  // Check if currently night pause (11 PM - 7 AM IST) for top-level banner & queue logic
  const isNightPauseActive = useMemo(() => {
    const istOffsetMs = 5.5 * 60 * 60 * 1000;
    const istNow = new Date(Date.now() + istOffsetMs);
    const istMins = istNow.getUTCHours() * 60 + istNow.getUTCMinutes();
    return istMins < 7 * 60 || istMins >= 23 * 60;
  }, []);

  // Map queue position & estimate with night pause awareness (11 PM - 7 AM IST)
  const queueInfoMap = useMemo(() => {
    const map = new Map<
      number,
      {
        position: number;
        estimatedMinutes: number;
        scheduledTimeStr: string;
        isNightPaused: boolean;
      }
    >();

    const now = Date.now();
    const DRIP_INTERVAL_MS = 45 * 60 * 1000;
    const INITIAL_DELAY_MS = 5 * 60 * 1000;
    const ACTIVE_START_MINS = 7 * 60; // 7:00 AM IST (420)
    const ACTIVE_END_MINS = 23 * 60;  // 11:00 PM IST (1380)
    const istOffsetMs = 5.5 * 60 * 60 * 1000;

    const istNow = new Date(now + istOffsetMs);
    const istNowTotalMins = istNow.getUTCHours() * 60 + istNow.getUTCMinutes();
    const isCurrentlyNight = istNowTotalMins < ACTIVE_START_MINS || istNowTotalMins >= ACTIVE_END_MINS;

    const lastPubMs = lastPublished?.updated_at ? parseUtcMs(lastPublished.updated_at) : 0;
    const firstQueuedMs = queuedSortedList[0] ? parseUtcMs(queuedSortedList[0].updated_at || queuedSortedList[0].created_at) : 0;

    const pushPastNightPause = (timeMs: number): { scheduledMs: number; isNightPaused: boolean } => {
      const istDate = new Date(timeMs + istOffsetMs);
      const istHours = istDate.getUTCHours();
      const istMinutes = istDate.getUTCMinutes();
      const istTotalMinutes = istHours * 60 + istMinutes;

      if (istTotalMinutes >= ACTIVE_END_MINS) {
        const minsToMidnight = 1440 - istTotalMinutes;
        const minsTo7Am = minsToMidnight + ACTIVE_START_MINS;
        return {
          scheduledMs: timeMs + minsTo7Am * 60 * 1000 - istDate.getUTCSeconds() * 1000 - istDate.getUTCMilliseconds(),
          isNightPaused: true,
        };
      } else if (istTotalMinutes < ACTIVE_START_MINS) {
        const minsTo7Am = ACTIVE_START_MINS - istTotalMinutes;
        return {
          scheduledMs: timeMs + minsTo7Am * 60 * 1000 - istDate.getUTCSeconds() * 1000 - istDate.getUTCMilliseconds(),
          isNightPaused: true,
        };
      }
      return { scheduledMs: timeMs, isNightPaused: false };
    };

    let baseCursor = now;
    if (isCurrentlyNight) {
      // If we are currently in night pause, queue resumes at upcoming 7:00 AM IST
      const { scheduledMs } = pushPastNightPause(now);
      baseCursor = scheduledMs;
    } else {
      // During daytime active hours (7 AM - 11 PM IST):
      let minReadyTime = 0;
      if (lastPubMs > 0) {
        minReadyTime = Math.max(minReadyTime, lastPubMs + DRIP_INTERVAL_MS);
      }
      if (firstQueuedMs > 0) {
        minReadyTime = Math.max(minReadyTime, firstQueuedMs + INITIAL_DELAY_MS);
      }
      baseCursor = Math.max(now, minReadyTime);
    }

    let cursor = baseCursor;
    queuedSortedList.forEach((post, index) => {
      const { scheduledMs, isNightPaused } = pushPastNightPause(cursor);
      const diffMs = Math.max(0, scheduledMs - now);
      const estimatedMinutes = Math.max(1, Math.round(diffMs / 60000));

      const istDate = new Date(scheduledMs + istOffsetMs);
      const istH = istDate.getUTCHours();
      const istM = istDate.getUTCMinutes();
      const h24 = istH.toString().padStart(2, '0');
      const m24 = istM.toString().padStart(2, '0');

      const isDueNow = scheduledMs <= now && !isCurrentlyNight;
      let scheduledTimeStr = `${h24}:${m24}`;
      if (isDueNow && index === 0) {
        scheduledTimeStr = 'In-post mek...';
      }

      const nightFlag = isNightPaused || (isCurrentlyNight && index === 0);

      map.set(post.id, {
        position: index + 1,
        estimatedMinutes,
        scheduledTimeStr,
        isNightPaused: nightFlag,
      });

      // Chain subsequent posts: next post is scheduled at least 45 mins after this one
      cursor = Math.max(scheduledMs, now) + DRIP_INTERVAL_MS;
    });

    return map;
  }, [queuedSortedList, lastPublished]);

  const latestScheduledTime = useMemo(() => {
    if (queuedSortedList.length === 0) return null;
    const lastPost = queuedSortedList[queuedSortedList.length - 1];
    return queueInfoMap.get(lastPost.id)?.scheduledTimeStr || null;
  }, [queuedSortedList, queueInfoMap]);

  // Filter posts based on activeTab (Queue or Published)
  const filteredPosts = useMemo(() => {
    let list = posts.filter((post) => {
      if (activeTab === 'queue' && post.facebook_status !== 'queued' && post.facebook_status !== 'failed' && post.facebook_status !== 'publishing') return false;

      const query = searchQuery.toLowerCase().trim();
      if (!query) return true;

      return (
        post.mizo_translation?.toLowerCase().includes(query) ||
        post.original_text?.toLowerCase().includes(query) ||
        post.author_name?.toLowerCase().includes(query)
      );
    });

    if (activeTab === 'queue') {
      list = [...list].sort((a, b) => {
        const posA = queueInfoMap.get(a.id)?.position ?? 9999;
        const posB = queueInfoMap.get(b.id)?.position ?? 9999;
        return posA - posB;
      });
    }

    return list;
  }, [posts, activeTab, searchQuery, queueInfoMap]);

  // Handle reordering of queued posts
  const handleReorderQueue = async (id: number, direction: 'up' | 'down') => {
    const currentIndex = queuedSortedList.findIndex((p) => p.id === id);
    if (currentIndex === -1) return;

    const targetIndex = direction === 'up' ? currentIndex - 1 : currentIndex + 1;
    if (targetIndex < 0 || targetIndex >= queuedSortedList.length) return;

    const currentPost = queuedSortedList[currentIndex];
    const targetPost = queuedSortedList[targetIndex];

    const tCurrent = parseUtcMs(currentPost.updated_at || currentPost.created_at);
    const tTarget = parseUtcMs(targetPost.updated_at || targetPost.created_at);

    let newCurrentMs = tTarget;
    let newTargetMs = tCurrent;

    if (direction === 'up' && newCurrentMs >= newTargetMs) {
      newCurrentMs = newTargetMs - 2000;
    } else if (direction === 'down' && newCurrentMs <= newTargetMs) {
      newCurrentMs = newTargetMs + 2000;
    }

    const newCurrentIso = new Date(newCurrentMs).toISOString().replace('T', ' ').replace(/\.\d{3}Z$/, '');
    const newTargetIso = new Date(newTargetMs).toISOString().replace('T', ' ').replace(/\.\d{3}Z$/, '');

    setPosts((prev) =>
      prev.map((p) => {
        if (p.id === currentPost.id) return { ...p, updated_at: newCurrentIso };
        if (p.id === targetPost.id) return { ...p, updated_at: newTargetIso };
        return p;
      })
    );

    try {
      const res = await fetch('/api/posts', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id,
          action: 'reorder_queue',
          direction,
        }),
      });
      if (!res.ok) {
        // Fallback for compatibility
        await fetch('/api/publish', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'swap_queue_order',
            postAId: currentPost.id,
            postBId: targetPost.id,
          }),
        });
      }
      await fetchPosts(true);
    } catch {
      await fetchPosts(true);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F6F0] text-stone-900 flex flex-col font-sans">
      {!currentUser && (
        <LoginModal
          onLoginSuccess={(token, user) => {
            setCurrentUser(user);
          }}
        />
      )}

      <Header
        onRefresh={() => fetchPosts(false)}
        isRefreshing={loading}
        totalPosts={posts.length}
        currentUser={currentUser}
        onLogout={handleLogout}
        onOpenAnalytics={() => setShowAnalyticsModal(true)}
        onOpenFantasy={() => setActiveTab((prev) => (prev === 'fantasy' ? 'create' : 'fantasy'))}
        isFantasyActive={activeTab === 'fantasy'}
      />

      <div className="flex-1 max-w-5xl w-full mx-auto px-2 sm:px-4 py-4 sm:py-6">
        {/* Main Column */}
        <main className={`flex-1 min-w-0 w-full mx-auto ${activeTab === 'graphic' || activeTab === 'fantasy' ? 'max-w-5xl' : 'max-w-2xl'}`}>
          {/* Top Primary Tabs (sticky below header on desktop, normal scroll on mobile) */}
          <div className="flex items-center gap-1.5 p-1 bg-[#EFECE6]/95 backdrop-blur-md border border-stone-300/80 rounded-2xl mb-3.5 text-xs font-bold uppercase tracking-wide overflow-x-auto no-scrollbar md:sticky md:top-[72px] md:z-20 md:shadow-sm">
            {/* 1. CREATE POST */}
            <button
              onClick={() => setActiveTab('create')}
              className={`flex-1 py-2 px-3 rounded-xl transition-all text-center flex items-center justify-center gap-1.5 font-bold uppercase tracking-wide whitespace-nowrap ${
                activeTab === 'create'
                  ? 'bg-amber-500 text-stone-950 shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <PenSquare className="w-3.5 h-3.5" />
              <span>CREATE POST</span>
            </button>

            {/* 2. LIVE MATCHES */}
            <button
              onClick={() => setActiveTab('live')}
              className={`flex-1 py-2 px-3 rounded-xl transition-all text-center flex items-center justify-center gap-1.5 font-bold uppercase tracking-wide whitespace-nowrap ${
                activeTab === 'live'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <Radio className={`w-3.5 h-3.5 ${activeTab === 'live' ? 'animate-pulse' : 'text-rose-600'}`} />
              <span>LIVE MATCHES</span>
            </button>

            {/* 3. SCHEDULED */}
            <button
              onClick={() => setActiveTab('queue')}
              className={`flex-1 py-2 px-3 rounded-xl transition-all text-center flex items-center justify-center gap-1.5 font-bold uppercase tracking-wide whitespace-nowrap ${
                activeTab === 'queue'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <span>SCHEDULED</span>
              {queueCount > 0 && (
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                    activeTab === 'queue'
                      ? 'bg-white text-blue-700'
                      : 'bg-blue-100 text-blue-800 border border-blue-200'
                  }`}
                >
                  {queueCount}
                </span>
              )}
            </button>

            {/* 4. GRAPHIC */}
            <button
              onClick={() => setActiveTab('graphic')}
              className={`flex-1 py-2 px-3 rounded-xl transition-all text-center flex items-center justify-center gap-1.5 font-bold uppercase tracking-wide whitespace-nowrap ${
                activeTab === 'graphic'
                  ? 'bg-stone-900 text-white shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              <span>GRAPHIC</span>
            </button>

            {/* 5. Q2 (Manual Quad Post Queue) */}
            <button
              onClick={() => setActiveTab('q2')}
              className={`flex-1 py-2 px-3 rounded-xl transition-all text-center flex items-center justify-center gap-1.5 font-bold uppercase tracking-wide whitespace-nowrap ${
                activeTab === 'q2'
                  ? 'bg-red-600 text-white shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <Flame className={`w-3.5 h-3.5 ${activeTab === 'q2' ? 'text-amber-200' : 'text-red-500'}`} />
              <span>Q2</span>
              {q2Count > 0 && (
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                    activeTab === 'q2'
                      ? 'bg-white text-red-700'
                      : 'bg-red-100 text-red-700 border border-red-200'
                  }`}
                >
                  {q2Count}
                </span>
              )}
            </button>
          </div>

          {/* Conditional: Fantasy vs Graphic Panel vs Create Post vs Live Matches vs Q2 vs Queue Views */}
          {activeTab === 'fantasy' ? (
            <Suspense
              fallback={
                <div className="bg-white border border-stone-200 rounded-2xl p-8 text-center text-xs font-semibold text-stone-500">
                  Loading Fantasy League...
                </div>
              }
            >
              <FantasyPanel currentUsername={currentUser?.username || 'admin'} />
            </Suspense>
          ) : activeTab === 'live' ? (
            <LiveMatchesPanel />
          ) : activeTab === 'q2' ? (
            <Q2Panel
              q2Posts={q2Posts}
              onPostCreated={handlePostCreated}
              onPostUpdated={handlePostUpdated}
              onPostDeleted={handlePostDeleted}
            />
          ) : activeTab === 'graphic' ? (
            graphicMode === 'fixtures' ? (
              <FixturesMakerPanel
                onPostCreated={fetchPosts}
                onSwitchMode={(mode) => setGraphicMode(mode)}
              />
            ) : graphicMode === 'results' ? (
              <ResultsMakerPanel
                onPostCreated={fetchPosts}
                onSwitchMode={(mode) => setGraphicMode(mode)}
              />
            ) : graphicMode === 'table' ? (
              <TableMakerPanel
                onPostCreated={fetchPosts}
                onSwitchMode={(mode) => setGraphicMode(mode)}
              />
            ) : graphicMode === 'players' ? (
              <PlayerLeadersPanel
                onPostCreated={fetchPosts}
                onSwitchMode={(mode) => setGraphicMode(mode)}
              />
            ) : graphicMode === 'team_stats' ? (
              <TeamStatsPanel
                onPostCreated={fetchPosts}
                onSwitchMode={(mode) => setGraphicMode(mode)}
              />
            ) : (
              <GraphicMakerPanel
                onPostCreated={fetchPosts}
                onSwitchMode={(mode) => setGraphicMode(mode)}
              />
            )
          ) : activeTab === 'create' ? (
            <CreatePostCard
              onPostCreated={handlePostCreated}
              onSwitchToQueue={() => setActiveTab('queue')}
            />
          ) : (
            <>
              {/* FB Queue Explainer Banner when on Queue tab */}
              {activeTab === 'queue' && (
                <div
                  className={`p-3 mb-4 rounded-xl flex items-center justify-between gap-3 text-xs shadow-xs ${
                    isNightPauseActive
                      ? 'bg-indigo-50/90 border border-indigo-200 text-indigo-950'
                      : 'bg-blue-50/80 border border-blue-200/80 text-blue-900'
                  }`}
                >
                  <div className="flex items-center gap-2 font-medium min-w-0">
                    {isNightPauseActive ? (
                      <Moon className="w-4 h-4 text-indigo-600 flex-shrink-0" />
                    ) : (
                      <Clock className="w-4 h-4 text-blue-600 flex-shrink-0" />
                    )}
                    <span className="truncate sm:whitespace-normal">
                      {isNightPauseActive ? (
                        <>
                          <strong>🌙 Night Pause Active:</strong> Zan dar 11:00 PM – Zing dar 7:00 AM inkar chu Night Pause a nih avangin post a chhuak lo a, queue hi <strong>Zing dar 7:00 AM-ah</strong> a chhuak tan leh ang.
                        </>
                      ) : (
                        <>
                          <strong>Scheduled Queue:</strong> Minute 45 danah (Active hours: 7:00 AM – 11:00 PM IST)
                        </>
                      )}
                      {latestScheduledTime && (
                        <>
                          {' · '}
                          <strong>Latest scheduled:</strong> {latestScheduledTime} IST
                        </>
                      )}
                    </span>
                  </div>
                  <span
                    className={`font-semibold bg-white px-2.5 py-0.5 rounded-full text-[11px] whitespace-nowrap flex-shrink-0 shadow-2xs ${
                      isNightPauseActive
                        ? 'text-indigo-700 border border-indigo-200'
                        : 'text-blue-700 border border-blue-200'
                    }`}
                  >
                    {queueCount} queued
                  </span>
                </div>
              )}

              {/* Search Bar for Queue */}
              <div className="mb-4">
                <div className="relative">
                  <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    placeholder="Search posts..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full bg-white border border-stone-300 rounded-2xl pl-10 pr-4 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:border-amber-500 transition-colors shadow-xs"
                  />
                  {searchQuery && (
                    <button
                      onClick={() => setSearchQuery('')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-stone-500 hover:text-stone-700 bg-stone-100 px-2 py-0.5 rounded border border-stone-200"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              {/* List Container */}
              <div className="border border-stone-200/90 rounded-2xl overflow-hidden bg-white divide-y divide-stone-200/80 shadow-xs">
                {loading && posts.length === 0 ? (
                  <div className="p-12 text-center text-stone-500 space-y-3">
                    <div className="inline-block animate-spin rounded-full h-7 w-7 border-2 border-stone-200 border-t-amber-500" />
                    <p className="text-sm font-medium text-stone-500">Post lakkhawm mek a ni...</p>
                  </div>
                ) : filteredPosts.length > 0 ? (
                  filteredPosts.map((post) => {
                    const qPos = queueInfoMap.get(post.id)?.position;
                    const isQ = post.facebook_status === 'queued';
                    const canMoveUp = isQ && typeof qPos === 'number' && qPos > 1;
                    const canMoveDown = isQ && typeof qPos === 'number' && qPos < queuedSortedList.length;

                    return (
                      <PostCard
                        key={post.id || post.tweet_id}
                        post={post}
                        onImageClick={(url) => setSelectedImage(url)}
                        onPostUpdated={handlePostUpdated}
                        onPostDeleted={handlePostDeleted}
                        queuePosition={qPos}
                        queueEstimatedMinutes={queueInfoMap.get(post.id)?.estimatedMinutes}
                        queueScheduledTime={queueInfoMap.get(post.id)?.scheduledTimeStr}
                        isNightPaused={queueInfoMap.get(post.id)?.isNightPaused}
                        onMoveUp={() => handleReorderQueue(post.id, 'up')}
                        onMoveDown={() => handleReorderQueue(post.id, 'down')}
                        canMoveUp={canMoveUp}
                        canMoveDown={canMoveDown}
                      />
                    );
                  })
                ) : (
                  <div className="p-12 text-center text-stone-500 space-y-3">
                    <AlertCircle className="w-8 h-8 mx-auto text-stone-400" />
                    <p className="text-sm font-medium">
                      {activeTab === 'queue'
                        ? 'Scheduled queue-ah post a awm rih lo! Create Post emaw Graphic aṭangin "+ Add to Queue" i ti thei e.'
                        : 'Post zawn hmuh a awm lo.'}
                    </p>
                  </div>
                )}
              </div>
            </>
          )}
        </main>
      </div>

      {/* Floating Scroll to Top Button */}
      {showScrollTop && (
        <button
          onClick={scrollToTop}
          className="fixed bottom-6 right-6 z-40 p-3 bg-white hover:bg-stone-50 border border-stone-300 rounded-full text-stone-700 shadow-lg backdrop-blur-md transition-all hover:scale-105"
          title="Scroll to top"
        >
          <ArrowUp className="w-4 h-4" />
        </button>
      )}

      {/* Full Resolution Photo Lightbox */}
      <ImageModal
        imageUrl={selectedImage}
        onClose={() => setSelectedImage(null)}
      />

      {/* Facebook Page Analytics Modal */}
      <AnalyticsModal
        isOpen={showAnalyticsModal}
        onClose={() => setShowAnalyticsModal(false)}
      />
    </div>
  );
}
