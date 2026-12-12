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

function getRatingColor(ratingStr: string): string {
  const r = parseFloat(ratingStr);
  if (Number.isNaN(r)) return '#64748B';
  if (r >= 8.0) return '#1E88E5'; // Blue (MOTM / elite)
  if (r >= 7.0) return '#16A34A'; // Green (good)
  if (r >= 6.0) return '#F59E0B'; // Orange (average)
  return '#EF4444'; // Red (poor)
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

  const [pitchTheme, setPitchTheme] = useState<'green' | 'blue'>('green');
  const [brandLogo, setBrandLogo] = useState<'fb' | 'wa'>('fb');
  const [isDownloading, setIsDownloading] = useState<boolean>(false);

  const cardRef = useRef<HTMLDivElement>(null);
  const previewContainerRef = useRef<HTMLDivElement>(null);
  const [previewScale, setPreviewScale] = useState<number>(1);
  const [cardHeight, setCardHeight] = useState<number>(760);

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
      setErrorMsg(err?.message || 'FotMob search error');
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
      showNotice(`${data.homeTeam.name} vs ${data.awayTeam.name} FotMob stats lak fel a ni!`);
    } catch (err: any) {
      setErrorMsg(err?.message || 'FotMob match load error');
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
        cacheBust: true,
        backgroundColor: pitchTheme === 'green' ? '#0C7A43' : '#041C48',
      });
      const link = document.createElement('a');
      const slug = `${matchData.homeTeam.name}-vs-${matchData.awayTeam.name}`
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-');
      link.download = `team-stats-${slug}-${Date.now()}.png`;
      link.href = dataUrl;
      link.click();
      showNotice('HD Team Stats Pitch Card download a zo fel ta!');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Download laiin buaina a awm.');
    } finally {
      setIsDownloading(false);
    }
  };

  const renderPlayerNode = (p: PitchPlayer) => {
    const ratingColor = p.rating ? getRatingColor(p.rating) : '#475569';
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
          width: '108px',
          zIndex: 5,
        }}
      >
        {/* Player circle photo + badges */}
        <div style={{ position: 'relative', width: '58px', height: '58px' }}>
          <div
            style={{
              width: '58px',
              height: '58px',
              borderRadius: '9999px',
              backgroundColor: '#FFFFFF',
              overflow: 'hidden',
              border: '2.5px solid #FFFFFF',
              boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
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

          {/* Rating pill top-right */}
          {p.rating && (
            <div
              style={{
                position: 'absolute',
                top: '-6px',
                right: '-14px',
                backgroundColor: ratingColor,
                color: '#FFFFFF',
                fontSize: '12px',
                fontWeight: 900,
                padding: '1px 6px',
                borderRadius: '9999px',
                border: '1.5px solid rgba(255,255,255,0.9)',
                boxShadow: '0 2px 6px rgba(0,0,0,0.35)',
                lineHeight: 1.3,
              }}
            >
              {p.rating}
            </div>
          )}

          {/* Sub out minute top-left */}
          {p.subOutMin && (
            <div
              style={{
                position: 'absolute',
                top: '-10px',
                left: '-14px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
              }}
            >
              <span style={{ fontSize: '10px', fontWeight: 800, color: '#FFFFFF', textShadow: '0 1px 3px rgba(0,0,0,0.8)' }}>
                {p.subOutMin}&apos;
              </span>
              <span
                style={{
                  backgroundColor: '#EF4444',
                  color: '#FFFFFF',
                  fontSize: '9px',
                  fontWeight: 900,
                  width: '15px',
                  height: '15px',
                  borderRadius: '9999px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  border: '1px solid #fff',
                }}
              >
                ←
              </span>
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
                padding: '1px',
                boxShadow: '0 2px 4px rgba(0,0,0,0.3)',
              }}
            >
              ⚽
            </div>
          )}

          {/* Card badge bottom-left */}
          {(p.redCard || p.yellowCard) && (
            <div
              style={{
                position: 'absolute',
                bottom: '0px',
                left: '-4px',
                width: '10px',
                height: '13px',
                borderRadius: '2px',
                backgroundColor: p.redCard ? '#EF4444' : '#FACC15',
                border: '1px solid #fff',
                boxShadow: '0 2px 4px rgba(0,0,0,0.3)',
              }}
            />
          )}
        </div>

        {/* Name + shirt number */}
        <div
          style={{
            marginTop: '4px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '3px',
            textAlign: 'center',
            maxWidth: '108px',
          }}
        >
          {p.isCaptain && (
            <span
              style={{
                backgroundColor: '#FFFFFF',
                color: '#0f172a',
                fontSize: '9px',
                fontWeight: 900,
                width: '14px',
                height: '14px',
                borderRadius: '9999px',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              C
            </span>
          )}
          <span
            style={{
              fontSize: '12.5px',
              fontWeight: 800,
              color: '#FFFFFF',
              textShadow: '0 1px 4px rgba(0,0,0,0.7)',
              lineHeight: 1.15,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {p.shirtNumber ? `${p.shirtNumber} ` : ''}
            {p.shortName}
          </span>
        </div>
      </div>
    );
  };

  const bgMain = pitchTheme === 'green' ? '#0C8A4B' : '#06398A';
  const bgHeader = pitchTheme === 'green' ? '#087A40' : '#041C48';
  const lineStroke = pitchTheme === 'green' ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.18)';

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
                FotMob Pitch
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

      {/* Controls: Match Search + Options */}
      <div className="bg-white border border-stone-200/90 rounded-2xl p-5 shadow-xs space-y-4">
        <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Match zawng rawh (e.g. Liverpool Leeds, Arsenal, Real Madrid)..."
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

        {/* Search results list */}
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

        {/* Theme & Branding */}
        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-stone-100">
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-bold text-stone-500 uppercase">Theme:</span>
            <button
              type="button"
              onClick={() => setPitchTheme('green')}
              className={`px-3 py-1 rounded-lg text-xs font-bold border cursor-pointer ${
                pitchTheme === 'green' ? 'bg-emerald-600 text-white border-emerald-700' : 'bg-white text-stone-700 border-stone-200'
              }`}
            >
              FotMob Green
            </button>
            <button
              type="button"
              onClick={() => setPitchTheme('blue')}
              className={`px-3 py-1 rounded-lg text-xs font-bold border cursor-pointer ${
                pitchTheme === 'blue' ? 'bg-[#06398A] text-white border-[#041C48]' : 'bg-white text-stone-700 border-stone-200'
              }`}
            >
              Xtra Royal Blue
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
            <span>Live FotMob Pitch Preview</span>
          </span>
          <span className="text-[11px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
            1080px HD Card
          </span>
        </div>

        {!matchData ? (
          <div className="py-16 text-center text-stone-500 text-xs font-semibold bg-stone-50 rounded-xl border border-dashed border-stone-300">
            A chungah match search la, i duh match click-in FotMob pitch stats a rawn lang nghal ang!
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
                    backgroundColor: bgMain,
                    color: '#FFFFFF',
                    fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
                    overflow: 'hidden',
                  }}
                >
                  {/* Top Header Bar */}
                  <div
                    style={{
                      backgroundColor: bgHeader,
                      padding: '16px 28px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      borderBottom: `1px solid ${lineStroke}`,
                    }}
                  >
                    {/* Home Meta */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1 }}>
                      {matchData.homeTeam.rating && (
                        <div
                          style={{
                            backgroundColor: getRatingColor(matchData.homeTeam.rating),
                            color: '#FFFFFF',
                            fontWeight: 900,
                            fontSize: '15px',
                            padding: '3px 10px',
                            borderRadius: '9999px',
                          }}
                        >
                          {matchData.homeTeam.rating}
                        </div>
                      )}
                      {matchData.homeTeam.logo && (
                        <img
                          src={proxySrc(matchData.homeTeam.logo)}
                          alt=""
                          crossOrigin="anonymous"
                          style={{ width: '34px', height: '34px', objectFit: 'contain' }}
                        />
                      )}
                      <span style={{ fontWeight: 800, fontSize: '18px' }}>{matchData.homeTeam.name}</span>
                      {matchData.homeTeam.formation && (
                        <span style={{ fontSize: '15px', fontWeight: 700, color: 'rgba(255,255,255,0.8)' }}>
                          {matchData.homeTeam.formation}
                        </span>
                      )}
                    </div>

                    {/* Center Score / League */}
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', px: '12px' } as any}>
                      <span style={{ fontSize: '11px', fontWeight: 800, letterSpacing: '1.5px', textTransform: 'uppercase', color: 'rgba(255,255,255,0.75)' }}>
                        {matchData.leagueName} {matchData.statusText ? `· ${matchData.statusText}` : ''}
                      </span>
                      {(matchData.homeScore !== '' || matchData.awayScore !== '') && (
                        <span style={{ fontSize: '26px', fontWeight: 900, lineHeight: 1.1, letterSpacing: '1px' }}>
                          {matchData.homeScore} - {matchData.awayScore}
                        </span>
                      )}
                    </div>

                    {/* Away Meta */}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '12px', flex: 1 }}>
                      {matchData.awayTeam.formation && (
                        <span style={{ fontSize: '15px', fontWeight: 700, color: 'rgba(255,255,255,0.8)' }}>
                          {matchData.awayTeam.formation}
                        </span>
                      )}
                      <span style={{ fontWeight: 800, fontSize: '18px', textAlign: 'right' }}>{matchData.awayTeam.name}</span>
                      {matchData.awayTeam.logo && (
                        <img
                          src={proxySrc(matchData.awayTeam.logo)}
                          alt=""
                          crossOrigin="anonymous"
                          style={{ width: '34px', height: '34px', objectFit: 'contain' }}
                        />
                      )}
                      {matchData.awayTeam.rating && (
                        <div
                          style={{
                            backgroundColor: getRatingColor(matchData.awayTeam.rating),
                            color: '#FFFFFF',
                            fontWeight: 900,
                            fontSize: '15px',
                            padding: '3px 10px',
                            borderRadius: '9999px',
                          }}
                        >
                          {matchData.awayTeam.rating}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Football Pitch Area */}
                  <div style={{ position: 'relative', width: `${CARD_WIDTH}px`, height: '660px', backgroundColor: bgMain }}>
                    {/* Pitch Lines SVG */}
                    <svg
                      viewBox="0 0 1080 660"
                      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
                    >
                      {/* Outer pitch border */}
                      <rect x="20" y="16" width="1040" height="628" fill="none" stroke={lineStroke} strokeWidth="2.5" />
                      {/* Halfway line */}
                      <line x1="540" y1="16" x2="540" y2="644" stroke={lineStroke} strokeWidth="2.5" />
                      {/* Center circle & spot */}
                      <circle cx="540" cy="330" r="82" fill="none" stroke={lineStroke} strokeWidth="2.5" />
                      <circle cx="540" cy="330" r="4" fill={lineStroke} />
                      {/* Left penalty box */}
                      <rect x="20" y="165" width="150" height="330" fill="none" stroke={lineStroke} strokeWidth="2.5" />
                      <rect x="20" y="235" width="54" height="190" fill="none" stroke={lineStroke} strokeWidth="2.5" />
                      <circle cx="122" cy="330" r="3.5" fill={lineStroke} />
                      {/* Right penalty box */}
                      <rect x="910" y="165" width="150" height="330" fill="none" stroke={lineStroke} strokeWidth="2.5" />
                      <rect x="1006" y="235" width="54" height="190" fill="none" stroke={lineStroke} strokeWidth="2.5" />
                      <circle cx="958" cy="330" r="3.5" fill={lineStroke} />
                    </svg>

                    {/* Render Home & Away Starters */}
                    {matchData.homeTeam.starters.map(renderPlayerNode)}
                    {matchData.awayTeam.starters.map(renderPlayerNode)}

                    {/* Watermark logo subtly at bottom center of pitch */}
                    <div
                      style={{
                        position: 'absolute',
                        bottom: '24px',
                        left: '50%',
                        transform: 'translateX(-50%)',
                        opacity: 0.9,
                        zIndex: 4,
                      }}
                    >
                      <img
                        src={brandLogo === 'fb' ? '/logos/inkhel-xtra-goal.png' : '/logos/inkhel-wa-goal.png?v=3'}
                        alt="Inkhel"
                        style={{ height: '38px', width: 'auto', objectFit: 'contain' }}
                      />
                    </div>
                  </div>

                  {/* Coach Footer Bar */}
                  <div
                    style={{
                      backgroundColor: '#FFFFFF',
                      color: '#0f172a',
                      padding: '12px 28px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      borderTop: '1px solid #e2e8f0',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: 1 }}>
                      {matchData.homeTeam.coach?.photoUrl && (
                        <img
                          src={proxySrc(matchData.homeTeam.coach.photoUrl)}
                          alt=""
                          crossOrigin="anonymous"
                          style={{ width: '38px', height: '38px', borderRadius: '9999px', objectFit: 'cover', objectPosition: 'top', backgroundColor: '#f1f5f9' }}
                        />
                      )}
                      <span style={{ fontWeight: 700, fontSize: '15px' }}>{matchData.homeTeam.coach?.name || ''}</span>
                    </div>

                    <div style={{ fontWeight: 800, fontSize: '13px', color: '#475569', textTransform: 'uppercase', letterSpacing: '1px' }}>
                      Coach
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '10px', flex: 1 }}>
                      <span style={{ fontWeight: 700, fontSize: '15px', textAlign: 'right' }}>{matchData.awayTeam.coach?.name || ''}</span>
                      {matchData.awayTeam.coach?.photoUrl && (
                        <img
                          src={proxySrc(matchData.awayTeam.coach.photoUrl)}
                          alt=""
                          crossOrigin="anonymous"
                          style={{ width: '38px', height: '38px', borderRadius: '9999px', objectFit: 'cover', objectPosition: 'top', backgroundColor: '#f1f5f9' }}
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
                <span>{isDownloading ? 'Graphic Siam Mek A Ni...' : 'Download HD Team Stats Card (PNG)'}</span>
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
