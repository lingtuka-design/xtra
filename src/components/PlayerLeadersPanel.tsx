import React, { useState, useRef, useEffect, useMemo } from 'react';
import { toPng } from 'html-to-image';
import {
  Download,
  RefreshCw,
  Sparkles,
  CheckCircle,
  Trophy,
  Palette,
  Copy,
  Users,
  Award,
  Upload,
} from 'lucide-react';

interface PlayerLeadersPanelProps {
  onPostCreated?: (newPost: any) => void;
  onSwitchMode?: (mode: 'stats' | 'fixtures' | 'results' | 'table' | 'players' | 'team_stats') => void;
}

export interface PlayerLeaderRow {
  rank: number;
  name: string;
  teamName: string;
  teamLogo: string;
  matches: string;
  value: string;
  photoUrl: string;
  selected: boolean;
}

interface SupportedLeague {
  id: string;
  name: string;
  logo: string;
  season: string;
}

const SUPPORTED_LEAGUES: SupportedLeague[] = [
  { id: 'eng.1', name: 'PREMIER LEAGUE', logo: '/logos/pl.png', season: '2026/27' },
  { id: 'esp.1', name: 'LA LIGA', logo: '/logos/ll.png', season: '2026/27' },
  { id: 'ger.1', name: 'BUNDESLIGA', logo: '/logos/bl.png', season: '2026/27' },
  { id: 'ita.1', name: 'SERIE A', logo: '/logos/sa.png', season: '2026/27' },
  { id: 'uefa.champions', name: 'UEFA CHAMPIONS LEAGUE', logo: '/logos/ucl.png', season: '2026/27' },
  { id: 'ind.1', name: 'INDIAN SUPER LEAGUE', logo: '/logos/isl.png', season: '2026/27' },
  { id: 'ind.2', name: 'INDIAN FOOTBALL LEAGUE', logo: '/logos/ifl.png', season: '2026/27' },
];

function shortenClubName(name: string): string {
  return (name || '')
    .trim()
    .replace(/\s+FC$/i, '')
    .replace(/^FC\s+/i, '')
    .replace(/\s+AFC$/i, '')
    .replace(/^AFC\s+/i, '');
}

export const PlayerLeadersPanel: React.FC<PlayerLeadersPanelProps> = ({ onSwitchMode }) => {
  const [selectedLeagueId, setSelectedLeagueId] = useState<string>('eng.1');
  const [statCategory, setStatCategory] = useState<'goals' | 'assists'>('goals');
  const [topCount, setTopCount] = useState<5 | 10>(5);

  const [customTitle, setCustomTitle] = useState<string>('TOP SCORERS');
  const [customSubtitle, setCustomSubtitle] = useState<string>('PREMIER LEAGUE • 2026/27');
  const [brandLogo, setBrandLogo] = useState<'fb' | 'wa'>('fb');

  const [players, setPlayers] = useState<PlayerLeaderRow[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const cardRef = useRef<HTMLDivElement>(null);
  const previewContainerRef = useRef<HTMLDivElement>(null);
  const [previewScale, setPreviewScale] = useState<number>(1);
  const [cardHeight, setCardHeight] = useState<number>(920);
  const [isDownloading, setIsDownloading] = useState<boolean>(false);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const currentLeague = useMemo(
    () => SUPPORTED_LEAGUES.find((l) => l.id === selectedLeagueId) || SUPPORTED_LEAGUES[0],
    [selectedLeagueId]
  );

  const showNotice = (msg: string) => {
    setActionNotice(msg);
    setTimeout(() => setActionNotice(null), 3500);
  };

  const getSafeImageSrc = (url: string) => {
    if (!url) return '';
    if (url.startsWith('data:') || url.startsWith('blob:') || url.startsWith('/')) return url;
    return `/api/proxy-image?url=${encodeURIComponent(url)}`;
  };

  useEffect(() => {
    const updateScale = () => {
      if (previewContainerRef.current) {
        const containerWidth = previewContainerRef.current.clientWidth;
        setPreviewScale(Math.min(1, containerWidth / 820));
      }
      if (cardRef.current) {
        setCardHeight(cardRef.current.offsetHeight);
      }
    };
    updateScale();
    const ro = new ResizeObserver(updateScale);
    if (cardRef.current) ro.observe(cardRef.current);
    if (previewContainerRef.current) ro.observe(previewContainerRef.current);
    window.addEventListener('resize', updateScale);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', updateScale);
    };
  }, [players, topCount, brandLogo]);

  const fetchLeaders = async (leagueId: string, stat: 'goals' | 'assists') => {
    setIsLoading(true);
    setFetchError(null);
    try {
      const res = await fetch(`/api/live/player-leaders?league=${encodeURIComponent(leagueId)}&stat=${stat}&limit=10`);
      const data = (await res.json()) as any;
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Player stats lak theih loh');
      }
      const list: PlayerLeaderRow[] = (data.players || []).map((p: any) => ({
        rank: p.rank,
        name: p.name,
        teamName: shortenClubName(p.teamName || ''),
        teamLogo: p.teamLogo || '',
        matches: p.matches || '-',
        value: p.value || '0',
        photoUrl: p.photoUrl || '',
        selected: true,
      }));
      setPlayers(list);
      showNotice(`${list.length} players stats lak fel a ni e!`);
    } catch (err: any) {
      setFetchError(err.message || 'Player stats fetch laiin buaina a awm');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    const leagueObj = SUPPORTED_LEAGUES.find((l) => l.id === selectedLeagueId) || SUPPORTED_LEAGUES[0];
    setCustomTitle(statCategory === 'goals' ? 'TOP SCORERS' : 'MOST ASSISTS');
    setCustomSubtitle(`${leagueObj.name} • ${leagueObj.season}`);
    fetchLeaders(selectedLeagueId, statCategory);
  }, [selectedLeagueId, statCategory]);

  const displayedPlayers = useMemo(() => {
    return players.filter((p) => p.selected).slice(0, topCount);
  }, [players, topCount]);

  const handleUpdatePlayer = (rank: number, patch: Partial<PlayerLeaderRow>) => {
    setPlayers((prev) => prev.map((p) => (p.rank === rank ? { ...p, ...patch } : p)));
  };

  const handleUploadPlayerPhoto = (rank: number, file: File) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target?.result as string;
      if (dataUrl) {
        handleUpdatePlayer(rank, { photoUrl: dataUrl });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDownloadHd = async () => {
    if (!cardRef.current) return;
    setIsDownloading(true);
    try {
      const fileName = `${currentLeague.name}_${customTitle}_Top${topCount}_${brandLogo === 'fb' ? 'Xtra' : 'Inkhel'}.png`
        .replace(/\s+/g, '_')
        .replace(/[^a-zA-Z0-9-_.]/g, '_');

      const dataUrl = await toPng(cardRef.current, {
        pixelRatio: 2,
        includeQueryParams: true,
        cacheBust: false,
      });

      const link = document.createElement('a');
      link.download = fileName;
      link.href = dataUrl;
      link.click();
      showNotice('HD Player Stats Card download fel a ni e!');
    } catch (err: any) {
      showNotice('Download theih loh: ' + (err.message || 'Canvas error'));
    } finally {
      setIsDownloading(false);
    }
  };

  const handleCopyImage = async () => {
    if (!cardRef.current) return;
    setIsDownloading(true);
    try {
      const dataUrl = await toPng(cardRef.current, {
        pixelRatio: 2,
        includeQueryParams: true,
        cacheBust: false,
      });
      const blob = await (await fetch(dataUrl)).blob();
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      showNotice('Clipboard-ah copy fel a ni e!');
    } catch {
      showNotice('Copy a theih loh, Download button hmang mai rawh.');
    } finally {
      setIsDownloading(false);
    }
  };

  const statUnitLabel = statCategory === 'goals' ? 'GOALS' : 'ASSISTS';

  return (
    <div className="space-y-6">
      {/* Top Bar: Graphic Mode Switcher */}
      <div className="bg-white border border-stone-200/90 rounded-2xl p-3 sm:p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center font-black">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-black text-stone-900">Graphic Maker Studio</h2>
            <p className="text-xs text-stone-500">Thlan tur: Stats, Fixtures, League Table emaw Player Stats</p>
          </div>
        </div>

        <div className="sm:hidden w-full">
          <select
            value="players"
            onChange={(e) => {
              const val = e.target.value as 'stats' | 'fixtures' | 'results' | 'table' | 'players' | 'team_stats';
              if (onSwitchMode) onSwitchMode(val);
            }}
            className="w-full px-3 py-2 text-xs font-bold border border-stone-300 rounded-xl bg-stone-100 text-stone-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
          >
            <option value="stats">⚽ Stats Card</option>
            <option value="fixtures">📅 Fixtures</option>
            <option value="results">✅ Results</option>
            <option value="table">🏆 League Table</option>
            <option value="players">🏅 Player Stats</option>
            <option value="team_stats">🏟️ Team Stats</option>
          </select>
        </div>

        <div className="hidden sm:flex bg-stone-100 p-1 rounded-xl border border-stone-200/80">
          <button
            type="button"
            onClick={() => onSwitchMode?.('stats')}
            className="px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all text-stone-600 hover:text-stone-900 cursor-pointer"
          >
            Stats Card
          </button>
          <button
            type="button"
            onClick={() => onSwitchMode?.('fixtures')}
            className="px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all text-stone-600 hover:text-stone-900 cursor-pointer"
          >
            Fixtures
          </button>
          <button
            type="button"
            onClick={() => onSwitchMode?.('results')}
            className="px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all text-stone-600 hover:text-stone-900 cursor-pointer"
          >
            Results
          </button>
          <button
            type="button"
            onClick={() => onSwitchMode?.('table')}
            className="px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all text-stone-600 hover:text-stone-900 cursor-pointer"
          >
            League Table
          </button>
          <button
            type="button"
            className="px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all bg-stone-900 text-white shadow-xs cursor-pointer"
          >
            Player Stats
          </button>
          <button
            type="button"
            onClick={() => onSwitchMode?.('team_stats')}
            className="px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all text-stone-600 hover:text-stone-900 cursor-pointer"
          >
            Team Stats
          </button>
        </div>
      </div>

      {actionNotice && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold rounded-xl flex items-center gap-2 shadow-xs">
          <CheckCircle className="w-4 h-4 text-emerald-600 flex-shrink-0" />
          <span>{actionNotice}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Controls */}
        <div className="lg:col-span-6 space-y-5">
          {/* 1. League & Stat Category */}
          <div className="bg-white border border-stone-200/90 rounded-2xl p-5 shadow-xs space-y-4">
            <h3 className="text-xs font-black uppercase text-stone-800 tracking-wider flex items-center gap-2 border-b border-stone-100 pb-3">
              <Trophy className="w-4 h-4 text-amber-500" />
              <span>1. League &amp; Player Stat Thlan</span>
            </h3>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {SUPPORTED_LEAGUES.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => setSelectedLeagueId(l.id)}
                  className={`p-2 rounded-xl border text-left transition-all flex items-center gap-2 cursor-pointer ${
                    selectedLeagueId === l.id
                      ? 'border-amber-500 bg-amber-50/70 shadow-xs text-stone-950 font-black'
                      : 'border-stone-200 hover:border-stone-300 bg-white text-stone-700 font-bold'
                  }`}
                >
                  <img src={l.logo} alt={l.name} className="w-5 h-5 object-contain flex-shrink-0" />
                  <span className="text-[11px] truncate">{l.name}</span>
                </button>
              ))}
            </div>

            {/* Category & Top 5 / Top 10 */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-stone-500 uppercase tracking-wider mb-1.5">
                  Stat Category
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setStatCategory('goals')}
                    className={`py-2 px-3 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                      statCategory === 'goals'
                        ? 'bg-stone-900 text-amber-300 shadow-xs'
                        : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
                    }`}
                  >
                    ⚽ Top Scorers
                  </button>
                  <button
                    type="button"
                    onClick={() => setStatCategory('assists')}
                    className={`py-2 px-3 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                      statCategory === 'assists'
                        ? 'bg-stone-900 text-sky-300 shadow-xs'
                        : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
                    }`}
                  >
                    🎯 Most Assists
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-stone-500 uppercase tracking-wider mb-1.5">
                  Player Zat (Top 5 / Top 10)
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setTopCount(5)}
                    className={`py-2 px-3 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                      topCount === 5
                        ? 'bg-amber-500 text-stone-950 shadow-xs'
                        : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
                    }`}
                  >
                    Top 5
                  </button>
                  <button
                    type="button"
                    onClick={() => setTopCount(10)}
                    className={`py-2 px-3 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                      topCount === 10
                        ? 'bg-amber-500 text-stone-950 shadow-xs'
                        : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
                    }`}
                  >
                    Top 10
                  </button>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => fetchLeaders(selectedLeagueId, statCategory)}
              disabled={isLoading}
              className="w-full py-2.5 px-4 bg-stone-900 hover:bg-stone-800 text-white font-bold rounded-xl text-xs transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              <span>{isLoading ? 'ESPN & FotMob Lak Mek...' : 'Refresh Player Leaders'}</span>
            </button>

            {fetchError && (
              <p className="text-xs text-red-600 font-medium bg-red-50 p-2.5 rounded-xl border border-red-200">
                {fetchError}
              </p>
            )}
          </div>

          {/* 2. Title & Branding */}
          <div className="bg-white border border-stone-200/90 rounded-2xl p-5 shadow-xs space-y-4">
            <h3 className="text-xs font-black uppercase text-stone-800 tracking-wider flex items-center gap-2 border-b border-stone-100 pb-3">
              <Palette className="w-4 h-4 text-purple-600" />
              <span>2. Title &amp; Brand Logo</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-stone-500 uppercase tracking-wider mb-1">
                  Card Title
                </label>
                <input
                  type="text"
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-bold border border-stone-200 rounded-xl bg-stone-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-stone-500 uppercase tracking-wider mb-1">
                  Subtitle
                </label>
                <input
                  type="text"
                  value={customSubtitle}
                  onChange={(e) => setCustomSubtitle(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-bold border border-stone-200 rounded-xl bg-stone-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setBrandLogo('fb')}
                className={`p-2.5 rounded-xl border text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
                  brandLogo === 'fb'
                    ? 'border-amber-500 bg-amber-50/50 text-stone-950 font-black'
                    : 'border-stone-200 hover:border-stone-300 text-stone-600'
                }`}
              >
                <span>Inkhel Xtra</span>
                <span className="text-[10px] bg-blue-100 text-blue-700 font-extrabold px-1.5 py-0.5 rounded">
                  Facebook
                </span>
              </button>
              <button
                type="button"
                onClick={() => setBrandLogo('wa')}
                className={`p-2.5 rounded-xl border text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
                  brandLogo === 'wa'
                    ? 'border-amber-500 bg-amber-50/50 text-stone-950 font-black'
                    : 'border-stone-200 hover:border-stone-300 text-stone-600'
                }`}
              >
                <span>Inkhel</span>
                <span className="text-[10px] bg-emerald-100 text-emerald-700 font-extrabold px-1.5 py-0.5 rounded">
                  WA / TG
                </span>
              </button>
            </div>
          </div>

          {/* 3. Player Editor (Edit / Upload Photo) */}
          <div className="bg-white border border-stone-200/90 rounded-2xl p-5 shadow-xs space-y-3">
            <h3 className="text-xs font-black uppercase text-stone-800 tracking-wider flex items-center gap-2 border-b border-stone-100 pb-2.5">
              <Users className="w-4 h-4 text-stone-600" />
              <span>3. Players Edit / Photo ({displayedPlayers.length})</span>
            </h3>

            <div className="max-h-[300px] overflow-y-auto space-y-2 pr-1">
              {players.slice(0, topCount).map((p) => (
                <div
                  key={p.rank}
                  className="flex items-center gap-2 p-2 rounded-xl border border-stone-200 bg-stone-50/70 text-xs"
                >
                  <span className="w-5 text-center font-black text-stone-500">{p.rank}</span>
                  <div className="w-8 h-8 rounded-full bg-white border border-stone-200 overflow-hidden flex items-center justify-center flex-shrink-0">
                    {p.photoUrl ? (
                      <img src={getSafeImageSrc(p.photoUrl)} alt={p.name} className="w-full h-full object-cover" />
                    ) : (
                      <Award className="w-4 h-4 text-stone-400" />
                    )}
                  </div>
                  <input
                    type="text"
                    value={p.name}
                    onChange={(e) => handleUpdatePlayer(p.rank, { name: e.target.value })}
                    className="flex-1 min-w-0 px-2 py-1 text-xs font-bold bg-white border border-stone-200 rounded-lg"
                  />
                  <input
                    type="text"
                    value={p.value}
                    onChange={(e) => handleUpdatePlayer(p.rank, { value: e.target.value })}
                    className="w-12 text-center px-1.5 py-1 text-xs font-black bg-white border border-stone-200 rounded-lg"
                    title="Stat Value"
                  />
                  <label
                    className="p-1.5 rounded-lg bg-white border border-stone-200 hover:bg-stone-100 cursor-pointer"
                    title="Upload player photo"
                  >
                    <Upload className="w-3.5 h-3.5 text-stone-600" />
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleUploadPlayerPhoto(p.rank, f);
                      }}
                    />
                  </label>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column: Live Graphic Preview */}
        <div className="lg:col-span-6 space-y-4">
          <div className="bg-white border border-stone-200/90 rounded-2xl p-5 shadow-xs sticky top-4">
            <div className="flex items-center justify-between border-b border-stone-100 pb-3 mb-4">
              <span className="text-xs font-black uppercase text-stone-700 tracking-wider flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                <span>Live Player Stats Preview</span>
              </span>
              <span className="text-[11px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                Top {displayedPlayers.length}
              </span>
            </div>

            <div
              ref={previewContainerRef}
              className="w-full overflow-hidden rounded-xl bg-stone-100 flex justify-center items-start border border-stone-200"
              style={{ height: `${Math.ceil(cardHeight * previewScale)}px` }}
            >
              <div
                style={{
                  transform: `scale(${previewScale})`,
                  transformOrigin: 'top center',
                  width: '820px',
                  flexShrink: 0,
                }}
              >
                {/* 820px HD Canvas */}
                <div
                  ref={cardRef}
                  className="w-[820px] rounded-3xl overflow-hidden relative shadow-2xl select-none"
                  style={{
                    backgroundColor: '#06398A',
                    fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
                    padding: '24px 20px 24px 20px',
                  }}
                >
                  {/* Royal Blue Geometric Background */}
                  <svg
                    className="absolute inset-0 w-full h-full pointer-events-none z-0"
                    viewBox="0 0 1024 1024"
                    preserveAspectRatio="xMidYMid slice"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <path d="M460 30 L1080 -70" stroke="#0C4DA8" strokeWidth="145" strokeLinecap="round" />
                    <path d="M-20 315 L1080 140" stroke="#0C4DA8" strokeWidth="145" strokeLinecap="round" />
                    <path d="M180 575 L1080 430" stroke="#0C4DA8" strokeWidth="145" strokeLinecap="round" />
                    <path d="M-40 940 L1080 760" stroke="#0C4DA8" strokeWidth="145" strokeLinecap="round" />
                    <path d="M120 1060 L920 620" stroke="#0C4DA8" strokeWidth="115" strokeLinecap="round" />
                  </svg>

                  {/* Top Header */}
                  <div className="relative z-10 flex flex-col items-center justify-center text-center mb-4">
                    <svg className="h-3.5 w-auto mb-2" viewBox="0 0 130 28" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <g stroke="#FFFFFF" strokeWidth="6.5" strokeLinecap="round">
                        <line x1="8" y1="6" x2="22" y2="20" /><line x1="22" y1="6" x2="8" y2="20" />
                        <line x1="38" y1="6" x2="52" y2="20" /><line x1="52" y1="6" x2="38" y2="20" />
                        <line x1="68" y1="6" x2="82" y2="20" /><line x1="82" y1="6" x2="68" y2="20" />
                        <line x1="98" y1="6" x2="112" y2="20" /><line x1="112" y1="6" x2="98" y2="20" />
                      </g>
                    </svg>

                    <div className="inline-flex items-center gap-2.5 px-5 py-1.5 rounded-full bg-[#041C48]/80 border border-white/20 shadow-md mb-2">
                      <img src={currentLeague.logo} alt={currentLeague.name} className="h-6 w-auto object-contain" />
                      <span className="text-[14px] font-black uppercase tracking-widest text-white">
                        {currentLeague.name}
                      </span>
                    </div>

                    <h1
                      className="text-[52px] font-black uppercase text-white tracking-wider leading-none"
                      style={{
                        letterSpacing: '2px',
                        textShadow: '0 4px 14px rgba(0, 0, 0, 0.35)',
                        fontFamily: "'Anton', 'Impact', 'Arial Black', sans-serif",
                      }}
                    >
                      {customTitle}
                    </h1>
                    <div className="text-[15px] font-extrabold uppercase text-amber-300 mt-1" style={{ letterSpacing: '2.5px' }}>
                      {customSubtitle}
                    </div>
                  </div>

                  {/* Player Leaders Card */}
                  <div className="relative z-10 bg-[#041C48]/75 rounded-2xl border border-white/15 overflow-hidden shadow-2xl">
                    {/* Column Header */}
                    <div className="flex items-center px-4 py-3 bg-[#021230]/85 border-b border-white/15 text-slate-200 text-[15px] font-black uppercase tracking-wider">
                      <div className="w-11 text-center">#</div>
                      <div className="flex-1 pl-3">PLAYER &amp; CLUB</div>
                      <div className="w-20 text-center">MATCHES</div>
                      <div className="w-24 text-center text-amber-300">{statUnitLabel}</div>
                    </div>

                    {displayedPlayers.length === 0 ? (
                      <div className="py-16 text-center text-white/60 text-base font-bold">
                        {isLoading ? 'Player stats a in-load mek...' : 'Player stats hmuh tur a awm lo.'}
                      </div>
                    ) : (
                      <div className="divide-y divide-white/10">
                        {displayedPlayers.map((p, idx) => {
                          const isTop1 = idx === 0;
                          const isCompact = displayedPlayers.length > 5;
                          return (
                            <div
                              key={p.rank}
                              className={`flex items-center px-4 ${isCompact ? 'py-2.5' : 'py-3.5'} ${
                                isTop1 ? 'bg-amber-400/15' : idx % 2 === 0 ? 'bg-white/[0.04]' : 'bg-transparent'
                              }`}
                            >
                              {/* Rank */}
                              <div className="w-11 flex items-center justify-center flex-shrink-0">
                                <span
                                  className={`${isCompact ? 'w-9 h-9 text-[19px]' : 'w-11 h-11 text-[23px]'} rounded-xl flex items-center justify-center font-black ${
                                    isTop1
                                      ? 'bg-amber-400 text-slate-950 shadow-md'
                                      : 'bg-white/10 text-white border border-white/15'
                                  }`}
                                >
                                  {p.rank}
                                </span>
                              </div>

                              {/* Player Photo + Name + Club */}
                              <div className="flex-1 flex items-center gap-3.5 pl-3 min-w-0 pr-2">
                                <div
                                  className={`${
                                    isCompact ? 'w-14 h-14' : 'w-16 h-16'
                                  } rounded-2xl bg-gradient-to-b from-sky-400/30 to-[#021230] border-2 ${
                                    isTop1 ? 'border-amber-400' : 'border-white/25'
                                  } overflow-hidden flex items-end justify-center flex-shrink-0 shadow-md`}
                                >
                                  {p.photoUrl ? (
                                    <img
                                      src={getSafeImageSrc(p.photoUrl)}
                                      alt={p.name}
                                      crossOrigin="anonymous"
                                      className="w-full h-full object-cover object-top"
                                    />
                                  ) : (
                                    <span className="text-2xl pb-2">⚽</span>
                                  )}
                                </div>

                                <div className="min-w-0 flex-1">
                                  <div
                                    className={`${
                                      isCompact ? 'text-[22px]' : 'text-[26px]'
                                    } font-black text-white uppercase truncate tracking-tight leading-tight`}
                                  >
                                    {p.name}
                                  </div>
                                  <div className="flex items-center gap-2 mt-1">
                                    {p.teamLogo && (
                                      <div className="w-6 h-6 rounded-md bg-white p-0.5 flex items-center justify-center flex-shrink-0">
                                        <img
                                          src={getSafeImageSrc(p.teamLogo)}
                                          alt={p.teamName}
                                          crossOrigin="anonymous"
                                          className="w-5 h-5 object-contain"
                                        />
                                      </div>
                                    )}
                                    <span
                                      className={`${
                                        isCompact ? 'text-[14px]' : 'text-[16px]'
                                      } font-bold text-sky-200 uppercase truncate tracking-wide`}
                                    >
                                      {p.teamName}
                                    </span>
                                  </div>
                                </div>
                              </div>

                              {/* Matches */}
                              <div
                                className={`w-20 text-center font-extrabold ${
                                  isCompact ? 'text-[21px]' : 'text-[24px]'
                                } text-slate-200 flex-shrink-0`}
                              >
                                {p.matches}
                              </div>

                              {/* Stat Value */}
                              <div className="w-24 flex items-center justify-center flex-shrink-0">
                                <span
                                  className={`inline-flex items-center justify-center min-w-[66px] px-3 py-1.5 rounded-xl font-black ${
                                    isCompact ? 'text-[24px]' : 'text-[28px]'
                                  } leading-none shadow-md ${
                                    isTop1
                                      ? 'bg-amber-400 text-slate-950'
                                      : 'bg-sky-500 text-white'
                                  }`}
                                >
                                  {p.value}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Footer Brand */}
                  <div className="relative z-10 flex items-center justify-center mt-5">
                    <img
                      src={brandLogo === 'fb' ? '/logos/inkhel-xtra-goal.png' : '/logos/inkhel-wa-goal.png?v=3'}
                      alt={brandLogo === 'fb' ? 'Inkhel Xtra' : 'Inkhel'}
                      className="h-14 w-auto object-contain"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Download & Copy Buttons */}
            <div className="mt-4 pt-3 border-t border-stone-100 space-y-2">
              <button
                type="button"
                onClick={handleDownloadHd}
                disabled={isDownloading || displayedPlayers.length === 0}
                className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-xl text-sm transition-all flex items-center justify-center gap-2 shadow-sm disabled:opacity-50 cursor-pointer"
              >
                <Download className={`w-4 h-4 ${isDownloading ? 'animate-bounce' : ''}`} />
                <span>{isDownloading ? 'Graphic Siam Mek A Ni...' : 'Download HD Player Stats Card (PNG)'}</span>
              </button>

              <button
                type="button"
                onClick={handleCopyImage}
                disabled={isDownloading || displayedPlayers.length === 0}
                className="w-full py-2.5 px-4 bg-stone-100 hover:bg-stone-200 text-stone-800 font-extrabold rounded-xl text-xs transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy Image to Clipboard</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
