import React, { useState, useRef, useEffect } from 'react';
import {
  Download,
  Calendar,
  Sparkles,
  Trophy,
  RefreshCw,
  Check,
  AlertCircle,
  Search,
  Sliders,
  Table as TableIcon,
  Users,
} from 'lucide-react';
import { toPng } from 'html-to-image';

export type GraphicMode = 'stats' | 'fixtures' | 'results' | 'table' | 'players' | 'team_stats';

interface TeamStatsPanelProps {
  onPostCreated?: (silent?: boolean) => Promise<void>;
  onSwitchMode?: (mode: GraphicMode) => void;
}

interface SearchMatchItem {
  id: string;
  homeTeam: string;
  awayTeam: string;
  homeLogo: string;
  awayLogo: string;
  leagueName: string;
  matchDate: string;
  scoreStr: string;
  finished: boolean;
  started: boolean;
  statusShort: string;
}

interface PitchPlayer {
  id: string;
  name: string;
  shortName: string;
  shirtNumber: string;
  rating: string;
  isCaptain: boolean;
  goals: number;
  yellowCard: boolean;
  redCard: boolean;
  subOutMin: string | null;
  photoUrl: string;
  hx: number;
  hy: number;
  vx: number;
  vy: number;
}

interface PitchTeamData {
  id: string;
  name: string;
  logo: string;
  formation: string;
  rating: string;
  coach: { id: string; name: string; photoUrl: string } | null;
  starters: PitchPlayer[];
  subs: PitchPlayer[];
}

interface TeamStatsPayload {
  matchId: string;
  leagueName: string;
  matchDate: string;
  statusText: string;
  homeScore: string;
  awayScore: string;
  potm: { name: string; rating: string; teamName: string } | null;
  homeTeam: PitchTeamData;
  awayTeam: PitchTeamData;
}

function getRatingStyle(ratingStr: string, isPotm: boolean): { bg: string; ring: string; text: string } {
  if (isPotm) return { bg: '#F59E0B', ring: '#FCD34D', text: '#0F172A' };
  const r = parseFloat(ratingStr);
  if (Number.isNaN(r)) return { bg: '#475569', ring: '#94A3B8', text: '#FFFFFF' };
  if (r >= 8.0) return { bg: '#0EA5E9', ring: '#7DD3FC', text: '#FFFFFF' };
  if (r >= 7.0) return { bg: '#10B981', ring: '#6EE7B7', text: '#FFFFFF' };
  if (r >= 6.0) return { bg: '#F59E0B', ring: '#FCD34D', text: '#0F172A' };
  return { bg: '#EF4444', ring: '#FCA5A5', text: '#FFFFFF' };
}

function formatShortDate(iso: string): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleDateString('en-US', {
      timeZone: 'Asia/Kolkata',
      day: 'numeric',
      month: 'short',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return '';
  }
}

export const TeamStatsPanel: React.FC<TeamStatsPanelProps> = ({ onSwitchMode }) => {
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [searchResults, setSearchResults] = useState<SearchMatchItem[]>([]);
  const [isSearching, setIsSearching] = useState<boolean>(false);

  const [matchData, setMatchData] = useState<TeamStatsPayload | null>(null);
  const [isLoadingMatch, setIsLoadingMatch] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const [pitchTheme, setPitchTheme] = useState<'blue' | 'turf'>('blue');
  const [brandLogo, setBrandLogo] = useState<'fb' | 'wa'>('fb');
  const [isDownloading, setIsDownloading] = useState<boolean>(false);

  const cardRef = useRef<HTMLDivElement>(null);
  const previewContainerRef = useRef<HTMLDivElement>(null);
  const [previewScale, setPreviewScale] = useState<number>(1);
  const [cardHeight, setCardHeight] = useState<number>(840);

  const CARD_WIDTH = 1080;

  const showNotice = (msg: string) => {
    setActionNotice(msg);
    setTimeout(() => setActionNotice(null), 3500);
  };

  const proxySrc = (url: string) => {
    if (!url) return '';
    if (url.startsWith('data:') || url.startsWith('blob:')) return url;
    return `/api/proxy-image?url=${encodeURIComponent(url)}`;
  };

  useEffect(() => {
    const updateScale = () => {
      if (previewContainerRef.current) {
        const w = previewContainerRef.current.clientWidth;
        setPreviewScale(Math.min(1, w / CARD_WIDTH));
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
  }, [matchData, pitchTheme, brandLogo]);

  const handleSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    setIsSearching(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/live/team-stats?search=${encodeURIComponent(q)}`);
      const data = (await res.json()) as any;
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || 'Match zawn laiin buaina a awm.');
      }
      setSearchResults(data.matches || []);
      if (!data.matches?.length) {
        setErrorMsg('Match hmuh a ni lo. Team hming dangin search chhin teh.');
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Match search error');
    } finally {
      setIsSearching(false);
    }
  };

  const handleLoadMatch = async (matchId: string) => {
    setIsLoadingMatch(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/live/team-stats?matchId=${encodeURIComponent(matchId)}`);
      const data = (await res.json()) as any;
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || 'Lineup/ratings lak theih loh.');
      }
      setMatchData(data as TeamStatsPayload);
      showNotice(`${data.homeTeam.name} vs ${data.awayTeam.name} live ratings lak fel a ni!`);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Match load error');
    } finally {
      setIsLoadingMatch(false);
    }
  };

  const handleDownloadHd = async () => {
    if (!cardRef.current || !matchData) return;
    setIsDownloading(true);
    try {
      const dataUrl = await toPng(cardRef.current, {
        pixelRatio: 2,
        includeQueryParams: true,
        cacheBust: false,
        backgroundColor: pitchTheme === 'blue' ? '#041C48' : '#06281F',
      });
      const link = document.createElement('a');
      const slug = `${matchData.homeTeam.name}-vs-${matchData.awayTeam.name}`
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-');
      link.download = `xtra-lineup-${slug}-${Date.now()}.png`;
      link.href = dataUrl;
      link.click();
      showNotice('HD Xtra Lineup Card download a zo fel ta!');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Download laiin buaina a awm.');
    } finally {
      setIsDownloading(false);
    }
  };

  const isBlue = pitchTheme === 'blue';
  const shellBg = isBlue ? '#041C48' : '#06281F';
  const pitchBase = isBlue ? '#06398A' : '#0B4635';
  const stripeAlt = isBlue ? 'rgba(12, 77, 168, 0.42)' : 'rgba(16, 102, 76, 0.42)';
  const lineStroke = 'rgba(255, 255, 255, 0.22)';
  const pillBg = isBlue ? 'rgba(4, 28, 72, 0.92)' : 'rgba(6, 40, 31, 0.92)';

  const potmNameLower = (matchData?.potm?.name || '').toLowerCase();

  const renderPlayerNode = (p: PitchPlayer) => {
    const isPotm = Boolean(potmNameLower && p.name.toLowerCase() === potmNameLower);
    const rs = getRatingStyle(p.rating, isPotm);

    return (
      <div
        key={p.id || p.name}
        style={{
          position: 'absolute',
          left: `${p.hx * 100}%`,
          top: `${p.hy * 100}%`,
          transform: 'translate(-50%, -50%)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          width: '120px',
          zIndex: isPotm ? 8 : 5,
        }}
      >
        {/* Headshot circle + rating ring */}
        <div style={{ position: 'relative', width: '64px', height: '64px' }}>
          <div
            style={{
              width: '64px',
              height: '64px',
              borderRadius: '9999px',
              backgroundColor: '#FFFFFF',
              overflow: 'hidden',
              border: `3.5px solid ${rs.ring}`,
              boxShadow: '0 6px 16px rgba(0,0,0,0.38)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {p.photoUrl ? (
              <img
                src={proxySrc(p.photoUrl)}
                alt={p.shortName}
                crossOrigin="anonymous"
                style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'top center' }}
              />
            ) : (
              <span style={{ color: '#0f172a', fontWeight: 900, fontSize: '20px' }}>
                {p.shortName.slice(0, 1)}
              </span>
            )}
          </div>

          {/* Sharp square-rounded rating tag at top-right */}
          {p.rating && (
            <div
              style={{
                position: 'absolute',
                top: '-5px',
                right: '-14px',
                backgroundColor: rs.bg,
                color: rs.text,
                fontSize: '12px',
                fontWeight: 900,
                padding: '2px 6px',
                borderRadius: '6px',
                border: '1.5px solid rgba(255,255,255,0.9)',
                boxShadow: '0 3px 8px rgba(0,0,0,0.35)',
                lineHeight: 1.15,
                display: 'flex',
                alignItems: 'center',
                gap: '2px',
              }}
            >
              {isPotm && <span style={{ fontSize: '10px' }}>★</span>}
              <span>{p.rating}</span>
            </div>
          )}

          {/* Captain armband badge */}
          {p.isCaptain && (
            <div
              style={{
                position: 'absolute',
                bottom: '2px',
                left: '-6px',
                backgroundColor: '#FCD34D',
                color: '#0F172A',
                fontSize: '10px',
                fontWeight: 900,
                width: '18px',
                height: '18px',
                borderRadius: '4px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                border: '1.5px solid #FFFFFF',
                boxShadow: '0 2px 5px rgba(0,0,0,0.35)',
              }}
            >
              C
            </div>
          )}

          {/* Sub out minute top-left */}
          {p.subOutMin && (
            <div
              style={{
                position: 'absolute',
                top: '-8px',
                left: '-14px',
                backgroundColor: '#DC2626',
                color: '#FFFFFF',
                fontSize: '9.5px',
                fontWeight: 900,
                padding: '1px 5px',
                borderRadius: '5px',
                border: '1px solid rgba(255,255,255,0.85)',
                boxShadow: '0 2px 5px rgba(0,0,0,0.3)',
              }}
            >
              ↓{p.subOutMin}&apos;
            </div>
          )}

          {/* Goal badge bottom-right */}
          {p.goals > 0 && (
            <div
              style={{
                position: 'absolute',
                bottom: '-2px',
                right: '-6px',
                backgroundColor: '#FFFFFF',
                borderRadius: '9999px',
                fontSize: '12px',
                lineHeight: 1,
                padding: '2px',
                boxShadow: '0 2px 5px rgba(0,0,0,0.35)',
              }}
            >
              ⚽
            </div>
          )}

          {/* Card badge bottom-left (shifts if captain) */}
          {(p.redCard || p.yellowCard) && (
            <div
              style={{
                position: 'absolute',
                bottom: p.isCaptain ? '22px' : '2px',
                left: '-6px',
                width: '10px',
                height: '14px',
                borderRadius: '2px',
                backgroundColor: p.redCard ? '#EF4444' : '#FACC15',
                border: '1px solid #fff',
                boxShadow: '0 2px 4px rgba(0,0,0,0.35)',
              }}
            />
          )}
        </div>

        {/* Original Xtra dark nameplate pill */}
        <div
          style={{
            marginTop: '5px',
            backgroundColor: pillBg,
            border: isPotm ? '1.5px solid #FCD34D' : '1px solid rgba(255,255,255,0.22)',
            borderRadius: '6px',
            padding: '2px 8px',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
            maxWidth: '116px',
            boxShadow: '0 3px 8px rgba(0,0,0,0.35)',
          }}
        >
          {p.shirtNumber && (
            <span style={{ fontSize: '11px', fontWeight: 900, color: '#FCD34D' }}>
              {p.shirtNumber}
            </span>
          )}
          <span
            style={{
              fontSize: '11.5px',
              fontWeight: 800,
              color: '#FFFFFF',
              textTransform: 'uppercase',
              letterSpacing: '0.3px',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {p.shortName}
          </span>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Studio Top Bar */}
      <div className="bg-white border border-stone-200/90 rounded-2xl p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-700">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-black text-stone-900 flex items-center gap-2">
              <span>Graphic Studio</span>
              <span className="text-[10px] bg-stone-100 text-stone-600 font-bold px-2 py-0.5 rounded-full border border-stone-200">
                Xtra Pitch
              </span>
            </h2>
            <p className="text-xs text-stone-500">Team Stats: Player faces, formation & live ratings</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="sm:hidden relative w-full">
            <select
              value="team_stats"
              onChange={(e) => onSwitchMode?.(e.target.value as GraphicMode)}
              className="w-full bg-[#EFECE6] border border-stone-300 font-bold text-xs py-1.5 pl-3 pr-8 rounded-xl text-stone-800 cursor-pointer focus:outline-none focus:ring-2 focus:ring-amber-500"
            >
              <option value="stats">📊 Stats Card</option>
              <option value="fixtures">📅 Fixtures</option>
              <option value="results">✅ Results</option>
              <option value="table">🏆 League Table</option>
              <option value="players">🏅 Player Stats</option>
              <option value="team_stats">🏟️ Team Stats</option>
            </select>
          </div>

          <div className="hidden sm:flex items-center gap-1 bg-[#EFECE6] p-1 rounded-xl border border-stone-300/80">
            <button type="button" onClick={() => onSwitchMode?.('stats')} className="px-2.5 py-1.5 rounded-lg text-xs font-extrabold uppercase tracking-wide text-stone-600 hover:text-stone-900 cursor-pointer flex items-center gap-1">
              <Sliders className="w-3.5 h-3.5 text-stone-500" />
              <span>Stats</span>
            </button>
            <button type="button" onClick={() => onSwitchMode?.('fixtures')} className="px-2.5 py-1.5 rounded-lg text-xs font-extrabold uppercase tracking-wide text-stone-600 hover:text-stone-900 cursor-pointer flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-stone-500" />
              <span>Fixtures</span>
            </button>
            <button type="button" onClick={() => onSwitchMode?.('results')} className="px-2.5 py-1.5 rounded-lg text-xs font-extrabold uppercase tracking-wide text-stone-600 hover:text-stone-900 cursor-pointer flex items-center gap-1">
              <Check className="w-3.5 h-3.5 text-stone-500" />
              <span>Results</span>
            </button>
            <button type="button" onClick={() => onSwitchMode?.('table')} className="px-2.5 py-1.5 rounded-lg text-xs font-extrabold uppercase tracking-wide text-stone-600 hover:text-stone-900 cursor-pointer flex items-center gap-1">
              <TableIcon className="w-3.5 h-3.5 text-stone-500" />
              <span>Table</span>
            </button>
            <button type="button" onClick={() => onSwitchMode?.('players')} className="px-2.5 py-1.5 rounded-lg text-xs font-extrabold uppercase tracking-wide text-stone-600 hover:text-stone-900 cursor-pointer">
              <span>Players</span>
            </button>
            <button type="button" onClick={() => onSwitchMode?.('team_stats')} className="px-2.5 py-1.5 rounded-lg text-xs font-extrabold uppercase tracking-wide bg-amber-500 text-stone-950 shadow-xs cursor-pointer flex items-center gap-1">
              <Trophy className="w-3.5 h-3.5" />
              <span>Team Stats</span>
            </button>
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="bg-white border border-stone-200/90 rounded-2xl p-5 shadow-xs space-y-4">
        <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Match zawng rawh (e.g. Arsenal Real Madrid, Liverpool Leeds)..."
              className="w-full pl-10 pr-4 py-2.5 border border-stone-300 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>
          <button
            type="submit"
            disabled={isSearching || !searchQuery.trim()}
            className="px-5 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-black uppercase tracking-wider disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2"
          >
            <Search className={`w-3.5 h-3.5 ${isSearching ? 'animate-spin' : ''}`} />
            <span>{isSearching ? 'Zawn Mek...' : 'Search Match'}</span>
          </button>
          {matchData && (
            <button
              type="button"
              onClick={() => handleLoadMatch(matchData.matchId)}
              disabled={isLoadingMatch}
              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black uppercase tracking-wider disabled:opacity-50 cursor-pointer flex items-center justify-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoadingMatch ? 'animate-spin' : ''}`} />
              <span>Refresh Live</span>
            </button>
          )}
        </form>

        {searchResults.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {searchResults.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => handleLoadMatch(m.id)}
                disabled={isLoadingMatch}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col gap-1 ${
                  matchData?.matchId === m.id
                    ? 'border-amber-500 bg-amber-50/70 ring-1 ring-amber-500'
                    : 'border-stone-200 bg-stone-50 hover:bg-stone-100'
                }`}
              >
                <div className="flex items-center justify-between text-[10px] font-bold text-stone-500 uppercase">
                  <span className="truncate">{m.leagueName}</span>
                  <span className="text-emerald-700">{m.statusShort || formatShortDate(m.matchDate)}</span>
                </div>
                <div className="flex items-center justify-between gap-2 text-xs font-black text-stone-900">
                  <span className="truncate">{m.homeTeam}</span>
                  <span className="px-2 py-0.5 rounded bg-stone-900 text-amber-300 text-[11px] shrink-0">
                    {m.scoreStr || 'VS'}
                  </span>
                  <span className="truncate text-right">{m.awayTeam}</span>
                </div>
              </button>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-stone-100">
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-bold text-stone-500 uppercase">Pitch Theme:</span>
            <button
              type="button"
              onClick={() => setPitchTheme('blue')}
              className={`px-3 py-1 rounded-lg text-xs font-bold border cursor-pointer ${
                pitchTheme === 'blue' ? 'bg-[#06398A] text-white border-[#041C48]' : 'bg-white text-stone-700 border-stone-200'
              }`}
            >
              Xtra Royal Blue
            </button>
            <button
              type="button"
              onClick={() => setPitchTheme('turf')}
              className={`px-3 py-1 rounded-lg text-xs font-bold border cursor-pointer ${
                pitchTheme === 'turf' ? 'bg-[#0B4635] text-white border-[#06281F]' : 'bg-white text-stone-700 border-stone-200'
              }`}
            >
              Stadium Turf
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-bold text-stone-500 uppercase">Logo:</span>
            <button
              type="button"
              onClick={() => setBrandLogo('fb')}
              className={`px-3 py-1 rounded-lg text-xs font-bold border cursor-pointer ${
                brandLogo === 'fb' ? 'bg-stone-900 text-white border-stone-900' : 'bg-white text-stone-700 border-stone-200'
              }`}
            >
              Inkhel Xtra
            </button>
            <button
              type="button"
              onClick={() => setBrandLogo('wa')}
              className={`px-3 py-1 rounded-lg text-xs font-bold border cursor-pointer ${
                brandLogo === 'wa' ? 'bg-stone-900 text-white border-stone-900' : 'bg-white text-stone-700 border-stone-200'
              }`}
            >
              Inkhel (WA)
            </button>
          </div>
        </div>

        {errorMsg && (
          <div className="flex items-center gap-2 text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 p-3 rounded-xl">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}
      </div>

      {/* Live Preview Canvas */}
      <div className="bg-white border border-stone-200/90 rounded-2xl p-4 shadow-xs">
        <div className="flex items-center justify-between mb-3">
          <span className="text-xs font-black uppercase text-stone-700 tracking-wider flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
            <span>Live Xtra Pitch Preview</span>
          </span>
          <span className="text-[11px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
            1080px HD Card
          </span>
        </div>

        {!matchData ? (
          <div className="py-16 text-center text-stone-500 text-xs font-semibold bg-stone-50 rounded-xl border border-dashed border-stone-300">
            A chungah match search la, i duh match click-in Xtra pitch lineup graphic a rawn lang nghal ang!
          </div>
        ) : (
          <>
            <div
              ref={previewContainerRef}
              className="w-full overflow-hidden rounded-xl bg-stone-100 flex justify-center items-start border border-stone-200"
              style={{ height: `${Math.ceil(cardHeight * previewScale)}px` }}
            >
              <div
                style={{
                  transform: `scale(${previewScale})`,
                  transformOrigin: 'top center',
                  width: `${CARD_WIDTH}px`,
                  flexShrink: 0,
                }}
              >
                <div
                  ref={cardRef}
                  style={{
                    width: `${CARD_WIDTH}px`,
                    backgroundColor: shellBg,
                    color: '#FFFFFF',
                    fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
                    overflow: 'hidden',
                  }}
                >
                  {/* Original Inkhel Xtra Broadcast Scoreboard Header */}
                  <div
                    style={{
                      backgroundColor: shellBg,
                      padding: '18px 28px 16px 28px',
                      position: 'relative',
                      borderBottom: '2px solid rgba(252, 211, 77, 0.35)',
                    }}
                  >
                    {/* Top row: XXXX + League pill + POTM */}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
                      <svg className="h-3.5 w-auto" viewBox="0 0 130 28" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <g stroke="#FFFFFF" strokeWidth="6.5" strokeLinecap="round">
                          <line x1="8" y1="6" x2="22" y2="20" /><line x1="22" y1="6" x2="8" y2="20" />
                          <line x1="38" y1="6" x2="52" y2="20" /><line x1="52" y1="6" x2="38" y2="20" />
                          <line x1="68" y1="6" x2="82" y2="20" /><line x1="82" y1="6" x2="68" y2="20" />
                          <line x1="98" y1="6" x2="112" y2="20" /><line x1="112" y1="6" x2="98" y2="20" />
                        </g>
                      </svg>

                      <div
                        style={{
                          padding: '4px 16px',
                          borderRadius: '9999px',
                          backgroundColor: 'rgba(255,255,255,0.1)',
                          border: '1px solid rgba(255,255,255,0.2)',
                          fontSize: '12px',
                          fontWeight: 900,
                          letterSpacing: '2px',
                          textTransform: 'uppercase',
                          color: '#FCD34D',
                        }}
                      >
                        {matchData.leagueName} {matchData.statusText ? `· ${matchData.statusText}` : ''}
                      </div>

                      <div style={{ minWidth: '140px', textAlign: 'right' }}>
                        {matchData.potm?.name && (
                          <span
                            style={{
                              display: 'inline-block',
                              backgroundColor: '#F59E0B',
                              color: '#0F172A',
                              fontSize: '11px',
                              fontWeight: 900,
                              padding: '3px 10px',
                              borderRadius: '9999px',
                            }}
                          >
                            ★ {matchData.potm.name.split(' ').slice(-1)[0]} {matchData.potm.rating}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Scoreboard row */}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px' }}>
                      {/* Home side */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flex: 1 }}>
                        <div
                          style={{
                            width: '54px',
                            height: '54px',
                            borderRadius: '14px',
                            backgroundColor: '#FFFFFF',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            padding: '6px',
                            boxShadow: '0 4px 14px rgba(0,0,0,0.28)',
                          }}
                        >
                          {matchData.homeTeam.logo && (
                            <img src={proxySrc(matchData.homeTeam.logo)} alt="" crossOrigin="anonymous" style={{ maxWidth: '42px', maxHeight: '42px', objectFit: 'contain' }} />
                          )}
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column' }}>
                          <span style={{ fontSize: '24px', fontWeight: 900, letterSpacing: '0.3px', lineHeight: 1.1, textTransform: 'uppercase' }}>
                            {matchData.homeTeam.name}
                          </span>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '4px' }}>
                            {matchData.homeTeam.formation && (
                              <span style={{ fontSize: '12px', fontWeight: 800, color: '#CBD5E1', letterSpacing: '1px' }}>
                                {matchData.homeTeam.formation}
                              </span>
                            )}
                            {matchData.homeTeam.rating && (
                              <span
                                style={{
                                  backgroundColor: getRatingStyle(matchData.homeTeam.rating, false).bg,
                                  color: getRatingStyle(matchData.homeTeam.rating, false).text,
                                  fontSize: '11px',
                                  fontWeight: 900,
                                  padding: '1px 7px',
                                  borderRadius: '5px',
                                }}
                              >
                                AVG {matchData.homeTeam.rating}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Center Anton Score */}
                      <div
                        style={{
                          fontFamily: "'Anton', Impact, 'Arial Black', sans-serif",
                          fontSize: '52px',
                          lineHeight: 1,
                          letterSpacing: '3px',
                          color: '#FFFFFF',
                          backgroundColor: 'rgba(255,255,255,0.08)',
                          border: '1.5px solid rgba(255,255,255,0.22)',
                          padding: '8px 26px',
                          borderRadius: '14px',
                          minWidth: '160px',
                          textAlign: 'center',
                        }}
                      >
                        {matchData.homeScore !== '' && matchData.awayScore !== ''
                          ? `${matchData.homeScore} - ${matchData.awayScore}`
                          : 'VS'}
                      </div>

                      {/* Away side */}
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '14px', flex: 1 }}>
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
                          <span style={{ fontSize: '24px', fontWeight: 900, letterSpacing: '0.3px', lineHeight: 1.1, textTransform: 'uppercase', textAlign: 'right' }}>
                            {matchData.awayTeam.name}
                          </span>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '4px' }}>
                            {matchData.awayTeam.rating && (
                              <span
                                style={{
                                  backgroundColor: getRatingStyle(matchData.awayTeam.rating, false).bg,
                                  color: getRatingStyle(matchData.awayTeam.rating, false).text,
                                  fontSize: '11px',
                                  fontWeight: 900,
                                  padding: '1px 7px',
                                  borderRadius: '5px',
                                }}
                              >
                                AVG {matchData.awayTeam.rating}
                              </span>
                            )}
                            {matchData.awayTeam.formation && (
                              <span style={{ fontSize: '12px', fontWeight: 800, color: '#CBD5E1', letterSpacing: '1px' }}>
                                {matchData.awayTeam.formation}
                              </span>
                            )}
                          </div>
                        </div>
                        <div
                          style={{
                            width: '54px',
                            height: '54px',
                            borderRadius: '14px',
                            backgroundColor: '#FFFFFF',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            padding: '6px',
                            boxShadow: '0 4px 14px rgba(0,0,0,0.28)',
                          }}
                        >
                          {matchData.awayTeam.logo && (
                            <img src={proxySrc(matchData.awayTeam.logo)} alt="" crossOrigin="anonymous" style={{ maxWidth: '42px', maxHeight: '42px', objectFit: 'contain' }} />
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Broadcast Pitch Surface with Alternating Mowing Stripes */}
                  <div style={{ position: 'relative', width: `${CARD_WIDTH}px`, height: '660px', backgroundColor: pitchBase }}>
                    <svg
                      viewBox="0 0 1080 660"
                      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
                    >
                      {/* Alternating stadium mowing stripes */}
                      {Array.from({ length: 12 }).map((_, idx) =>
                        idx % 2 === 1 ? (
                          <rect key={idx} x={idx * 90} y={0} width={90} height={660} fill={stripeAlt} />
                        ) : null
                      )}
                      {/* Pitch boundary & markings */}
                      <rect x="22" y="18" width="1036" height="624" fill="none" stroke={lineStroke} strokeWidth="2.5" rx="6" />
                      <line x1="540" y1="18" x2="540" y2="642" stroke={lineStroke} strokeWidth="2.5" />
                      <circle cx="540" cy="330" r="84" fill="none" stroke={lineStroke} strokeWidth="2.5" />
                      <circle cx="540" cy="330" r="4.5" fill={lineStroke} />
                      {/* Left penalty area & arc */}
                      <rect x="22" y="162" width="152" height="336" fill="none" stroke={lineStroke} strokeWidth="2.5" />
                      <rect x="22" y="232" width="56" height="196" fill="none" stroke={lineStroke} strokeWidth="2.5" />
                      <circle cx="128" cy="330" r="3.5" fill={lineStroke} />
                      {/* Right penalty area & arc */}
                      <rect x="906" y="162" width="152" height="336" fill="none" stroke={lineStroke} strokeWidth="2.5" />
                      <rect x="1002" y="232" width="56" height="196" fill="none" stroke={lineStroke} strokeWidth="2.5" />
                      <circle cx="952" cy="330" r="3.5" fill={lineStroke} />
                    </svg>

                    {matchData.homeTeam.starters.map(renderPlayerNode)}
                    {matchData.awayTeam.starters.map(renderPlayerNode)}
                  </div>

                  {/* Dark Broadcast Manager Footer */}
                  <div
                    style={{
                      backgroundColor: shellBg,
                      color: '#FFFFFF',
                      padding: '14px 28px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      borderTop: '2px solid rgba(252, 211, 77, 0.35)',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: 1 }}>
                      {matchData.homeTeam.coach?.photoUrl && (
                        <img
                          src={proxySrc(matchData.homeTeam.coach.photoUrl)}
                          alt=""
                          crossOrigin="anonymous"
                          style={{ width: '42px', height: '42px', borderRadius: '9999px', objectFit: 'cover', objectPosition: 'top', backgroundColor: '#FFFFFF', border: '2px solid rgba(255,255,255,0.65)' }}
                        />
                      )}
                      <div style={{ display: 'flex', flexDirection: 'column' }}>
                        <span style={{ fontSize: '10px', fontWeight: 800, color: '#FCD34D', letterSpacing: '1.2px', textTransform: 'uppercase' }}>Manager</span>
                        <span style={{ fontWeight: 800, fontSize: '15px' }}>{matchData.homeTeam.coach?.name || ''}</span>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <img
                        src={brandLogo === 'fb' ? '/logos/inkhel-xtra-goal.png' : '/logos/inkhel-wa-goal.png?v=3'}
                        alt="Inkhel"
                        style={{ height: '42px', width: 'auto', objectFit: 'contain' }}
                      />
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '10px', flex: 1 }}>
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
                        <span style={{ fontSize: '10px', fontWeight: 800, color: '#FCD34D', letterSpacing: '1.2px', textTransform: 'uppercase' }}>Manager</span>
                        <span style={{ fontWeight: 800, fontSize: '15px', textAlign: 'right' }}>{matchData.awayTeam.coach?.name || ''}</span>
                      </div>
                      {matchData.awayTeam.coach?.photoUrl && (
                        <img
                          src={proxySrc(matchData.awayTeam.coach.photoUrl)}
                          alt=""
                          crossOrigin="anonymous"
                          style={{ width: '42px', height: '42px', borderRadius: '9999px', objectFit: 'cover', objectPosition: 'top', backgroundColor: '#FFFFFF', border: '2px solid rgba(255,255,255,0.65)' }}
                        />
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-4 pt-2 border-t border-stone-100">
              <button
                type="button"
                onClick={handleDownloadHd}
                disabled={isDownloading}
                className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-xl text-sm transition-all flex items-center justify-center gap-2 shadow-sm disabled:opacity-50 cursor-pointer"
              >
                <Download className={`w-4 h-4 ${isDownloading ? 'animate-bounce' : ''}`} />
                <span>{isDownloading ? 'Graphic Siam Mek A Ni...' : 'Download HD Xtra Pitch Card (PNG)'}</span>
              </button>
              {actionNotice && (
                <div className="mt-2 text-center text-xs font-bold text-emerald-800 bg-emerald-50 p-2 rounded-lg border border-emerald-200">
                  {actionNotice}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
