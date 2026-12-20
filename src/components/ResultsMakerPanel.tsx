import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  Download,
  Calendar,
  Sparkles,
  Trophy,
  RefreshCw,
  Check,
  AlertCircle,
  Plus,
  Trash2,
  Sliders,
  Table as TableIcon,
} from 'lucide-react';
import { toPng } from 'html-to-image';

export type GraphicMode = 'stats' | 'fixtures' | 'results' | 'table' | 'players' | 'team_stats';

interface ResultsMakerPanelProps {
  onPostCreated?: (silent?: boolean) => Promise<void>;
  onSwitchMode?: (mode: GraphicMode) => void;
}

export interface ResultMatch {
  id: string;
  utcDate: string;
  istDateFormatted: string;
  istDateSortKey: string;
  homeTeam: string;
  homeLogo: string;
  homeScore: string;
  awayTeam: string;
  awayLogo: string;
  awayScore: string;
  statusLabel: string;
  isCompleted: boolean;
  selected: boolean;
}

const SUPPORTED_LEAGUES = [
  { id: 'eng.1', name: 'Premier League', tag: 'PREMIER LEAGUE', icon: '🦁' },
  { id: 'uefa.champions', name: 'Champions League', tag: 'UEFA CHAMPIONS LEAGUE', icon: '⭐' },
  { id: 'esp.1', name: 'La Liga', tag: 'LA LIGA', icon: '🇪🇸' },
  { id: 'ger.1', name: 'Bundesliga', tag: 'BUNDESLIGA', icon: '🇩🇪' },
  { id: 'ita.1', name: 'Serie A', tag: 'SERIE A', icon: '🇮🇹' },
  { id: 'ind.1', name: 'ISL', tag: 'INDIAN SUPER LEAGUE', icon: '🇮🇳' },
  { id: 'ind.2', name: 'IFL', tag: 'INDIAN FOOTBALL LEAGUE', icon: '⚽' },
  { id: 'uefa.nations', name: 'Nations League', tag: 'UEFA NATIONS LEAGUE', icon: '🇪🇺' },
];

const CLUB_SHORT_NAMES: Record<string, string> = {
  'brighton & hove albion': 'Brighton',
  'brighton and hove albion': 'Brighton',
  'tottenham hotspur': 'Tottenham',
  'wolverhampton wanderers': 'Wolves',
  'west ham united': 'West Ham',
  'newcastle united': 'Newcastle',
  'manchester united': 'Man United',
  'manchester city': 'Man City',
  'nottingham forest': 'Nottm Forest',
  'afc bournemouth': 'Bournemouth',
  'leicester city': 'Leicester',
  'ipswich town': 'Ipswich',
  'leeds united': 'Leeds',
  'crystal palace': 'Crystal Palace',
  'sheffield united': 'Sheff Utd',
  'paris saint-germain': 'PSG',
  'borussia dortmund': 'Dortmund',
  'bayer leverkusen': 'Leverkusen',
  'eintracht frankfurt': 'Frankfurt',
  'internazionale': 'Inter',
  'inter milan': 'Inter',
  'as roma': 'Roma',
  'ss lazio': 'Lazio',
  'atletico madrid': 'Atlético',
  'atlético madrid': 'Atlético',
  'athletic club': 'Athletic',
  'athletic bilbao': 'Athletic',
  'real sociedad': 'Sociedad',
  'real betis': 'Betis',
  'deportivo alaves': 'Alavés',
  'celta vigo': 'Celta',
  'rayo vallecano': 'Rayo',
};

function shortenClubName(name: string): string {
  const trimmed = (name || '').trim();
  if (!trimmed) return trimmed;
  const mapped = CLUB_SHORT_NAMES[trimmed.toLowerCase()];
  if (mapped) return mapped;
  return trimmed
    .replace(/\s+Hotspur$/i, '')
    .replace(/\s+&\s+Hove\s+Albion$/i, '')
    .replace(/\s+Wanderers$/i, '')
    .replace(/^AFC\s+/i, '')
    .trim();
}

function toYyyyMmDd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}${m}${day}`;
}

export const ResultsMakerPanel: React.FC<ResultsMakerPanelProps> = ({ onSwitchMode }) => {
  const [selectedLeagueId, setSelectedLeagueId] = useState<string>('eng.1');
  const [customLeagueTitle, setCustomLeagueTitle] = useState<string>('PREMIER LEAGUE');
  const [customHeader, setCustomHeader] = useState<string>('MATCH RESULTS');
  const [groupByDate, setGroupByDate] = useState<boolean>(true);

  const todayStr = useMemo(() => toYyyyMmDd(new Date()), []);
  const yesterdayStr = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return toYyyyMmDd(d);
  }, []);

  const last3Days = useMemo(() => {
    const arr: string[] = [];
    for (let i = 2; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      arr.push(toYyyyMmDd(d));
    }
    return arr;
  }, []);

  const last7Days = useMemo(() => {
    const arr: string[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      arr.push(toYyyyMmDd(d));
    }
    return arr;
  }, []);

  const recentWeekendDays = useMemo(() => {
    // Find the most recent Friday..Monday window (relative to today)
    const now = new Date();
    const day = now.getDay(); // 0=Sun, 1=Mon, 5=Fri, 6=Sat
    const daysSinceFri = (day + 2) % 7; // Fri->0, Sat->1, Sun->2, Mon->3, Tue->4...
    const fri = new Date(now);
    fri.setDate(now.getDate() - daysSinceFri);
    const arr: string[] = [];
    for (let i = 0; i < 4; i++) {
      const d = new Date(fri);
      d.setDate(fri.getDate() + i);
      if (d.getTime() <= now.getTime() + 86400000) {
        arr.push(toYyyyMmDd(d));
      }
    }
    return arr;
  }, []);

  const [selectedDates, setSelectedDates] = useState<string[]>(last3Days);
  const [customDateInput, setCustomDateInput] = useState<string>('');

  const [results, setResults] = useState<ResultMatch[]>([]);
  const [isPulling, setIsPulling] = useState<boolean>(false);
  const [pullError, setPullError] = useState<string | null>(null);

  const [brandLogo, setBrandLogo] = useState<'fb' | 'wa'>('fb');
  const [cardAspect, setCardAspect] = useState<'auto' | '4:5' | '9:16'>('auto');

  const cardRef = useRef<HTMLDivElement>(null);
  const previewContainerRef = useRef<HTMLDivElement>(null);
  const [previewScale, setPreviewScale] = useState<number>(1);
  const [cardHeight, setCardHeight] = useState<number>(920);
  const [isDownloading, setIsDownloading] = useState<boolean>(false);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const showNotice = (msg: string) => {
    setActionNotice(msg);
    setTimeout(() => setActionNotice(null), 3500);
  };

  const getSafeImageSrc = (url: string) => {
    if (!url) return '';
    if (url.startsWith('data:') || url.startsWith('blob:')) return url;
    if (url.includes('espncdn.com')) return url;
    return `/api/proxy-image?url=${encodeURIComponent(url)}`;
  };

  useEffect(() => {
    const updateScale = () => {
      if (previewContainerRef.current) {
        const containerWidth = previewContainerRef.current.clientWidth;
        setPreviewScale(Math.min(1, containerWidth / 819));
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
  }, [results, cardAspect, groupByDate]);

  const formatIsoDateLabel = (dateStr: string) => {
    try {
      if (dateStr.length === 8) {
        const y = dateStr.slice(0, 4);
        const m = dateStr.slice(4, 6);
        const d = dateStr.slice(6, 8);
        const dateObj = new Date(`${y}-${m}-${d}`);
        return dateObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric', weekday: 'short' });
      }
      return dateStr;
    } catch {
      return dateStr;
    }
  };

  const handleToggleDateStr = (dStr: string) => {
    setSelectedDates((prev) =>
      prev.includes(dStr) ? prev.filter((item) => item !== dStr) : [...prev, dStr].sort()
    );
  };

  const handleAddCustomDate = () => {
    if (!customDateInput) return;
    const clean = customDateInput.replace(/-/g, '');
    if (clean.length === 8 && !selectedDates.includes(clean)) {
      setSelectedDates((prev) => [...prev, clean].sort());
    }
    setCustomDateInput('');
  };

  const handlePullResults = async (datesOverride?: string[]) => {
    const datesToFetch = datesOverride || selectedDates;
    if (datesToFetch.length === 0) {
      setPullError('Khawngaihin date pakhat tal thlang rawh le.');
      return;
    }

    setIsPulling(true);
    setPullError(null);

    try {
      const responses = await Promise.all(
        datesToFetch.map((d) =>
          fetch(`https://site.api.espn.com/apis/site/v2/sports/soccer/${selectedLeagueId}/scoreboard?dates=${d}`)
            .then((r) => (r.ok ? r.json() : null))
            .catch(() => null)
        )
      );

      const uniqueMap = new Map<string, any>();
      for (const json of responses as any[]) {
        if (Array.isArray(json?.events)) {
          for (const ev of json.events) {
            if (!uniqueMap.has(ev.id)) {
              uniqueMap.set(ev.id, ev);
            }
          }
        }
      }

      if (uniqueMap.size === 0) {
        setPullError('He ni (dates) leh league-ah hian match results hmuh tur a awm rih lo.');
        setResults([]);
        setIsPulling(false);
        return;
      }

      const parsed: ResultMatch[] = [];
      for (const ev of uniqueMap.values()) {
        const comp = ev.competitions?.[0];
        const competitors = comp?.competitors || [];
        const home = competitors.find((c: any) => c.homeAway === 'home');
        const away = competitors.find((c: any) => c.homeAway === 'away');
        const statusType = comp?.status?.type || ev.status?.type || {};
        const isCompleted =
          Boolean(statusType.completed) ||
          statusType.state === 'post' ||
          ['STATUS_FINAL', 'STATUS_FULL_TIME', 'STATUS_FINAL_AET', 'STATUS_FINAL_PEN'].includes(
            statusType.name || ''
          );

        const dUtc = new Date(ev.date);
        const istDateFormatted = dUtc
          .toLocaleDateString('en-US', {
            timeZone: 'Asia/Kolkata',
            weekday: 'long',
            day: 'numeric',
            month: 'long',
          })
          .toUpperCase();
        const istDateSortKey = dUtc.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

        parsed.push({
          id: String(ev.id),
          utcDate: ev.date,
          istDateFormatted,
          istDateSortKey,
          homeTeam: shortenClubName(home?.team?.shortDisplayName || home?.team?.displayName || 'Home'),
          homeLogo: home?.team?.logo || home?.team?.logos?.[0]?.href || '',
          homeScore: String(home?.score ?? '0'),
          awayTeam: shortenClubName(away?.team?.shortDisplayName || away?.team?.displayName || 'Away'),
          awayLogo: away?.team?.logo || away?.team?.logos?.[0]?.href || '',
          awayScore: String(away?.score ?? '0'),
          statusLabel: statusType.shortDetail || (isCompleted ? 'FT' : 'Upcoming'),
          isCompleted,
          selected: isCompleted,
        });
      }

      parsed.sort((a, b) => new Date(a.utcDate).getTime() - new Date(b.utcDate).getTime());
      setResults(parsed);

      const matchedLeague = SUPPORTED_LEAGUES.find((l) => l.id === selectedLeagueId);
      if (matchedLeague) {
        setCustomLeagueTitle(matchedLeague.tag);
      }

      const completedCount = parsed.filter((m) => m.isCompleted).length;
      showNotice(`Match ${parsed.length} lakkhawm a ni (${completedCount} FT results).`);
    } catch (err: any) {
      setPullError(err?.message || 'ESPN atanga results lak laiin buaina a awm.');
    } finally {
      setIsPulling(false);
    }
  };

  const handleToggleSelect = (id: string) => {
    setResults((prev) => prev.map((m) => (m.id === id ? { ...m, selected: !m.selected } : m)));
  };

  const handleUpdateMatch = (id: string, field: keyof ResultMatch, value: string) => {
    setResults((prev) => prev.map((m) => (m.id === id ? { ...m, [field]: value } : m)));
  };

  const handleRemoveMatch = (id: string) => {
    setResults((prev) => prev.filter((m) => m.id !== id));
  };

  const handleAddManualMatch = () => {
    const now = new Date();
    const istDateFormatted = now
      .toLocaleDateString('en-US', {
        timeZone: 'Asia/Kolkata',
        weekday: 'long',
        day: 'numeric',
        month: 'long',
      })
      .toUpperCase();
    const istDateSortKey = now.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

    setResults((prev) => [
      ...prev,
      {
        id: `manual_${Date.now()}`,
        utcDate: now.toISOString(),
        istDateFormatted,
        istDateSortKey,
        homeTeam: 'Home FC',
        homeLogo: '',
        homeScore: '2',
        awayTeam: 'Away FC',
        awayLogo: '',
        awayScore: '1',
        statusLabel: 'FT',
        isCompleted: true,
        selected: true,
      },
    ]);
  };

  const selectedMatches = useMemo(() => results.filter((m) => m.selected), [results]);

  const groupedResults = useMemo(() => {
    if (!groupByDate) {
      return selectedMatches.length > 0 ? [{ dateLabel: '', matches: selectedMatches }] : [];
    }
    const groups: { dateLabel: string; sortKey: string; matches: ResultMatch[] }[] = [];
    const map = new Map<string, ResultMatch[]>();

    for (const m of selectedMatches) {
      if (!map.has(m.istDateSortKey)) {
        map.set(m.istDateSortKey, []);
        groups.push({ dateLabel: m.istDateFormatted, sortKey: m.istDateSortKey, matches: map.get(m.istDateSortKey)! });
      }
      map.get(m.istDateSortKey)!.push(m);
    }
    return groups;
  }, [selectedMatches, groupByDate]);

  const handleDownloadHd = async () => {
    if (!cardRef.current || selectedMatches.length === 0) return;
    setIsDownloading(true);
    try {
      const dataUrl = await toPng(cardRef.current, {
        pixelRatio: 2,
        includeQueryParams: true,
        cacheBust: false,
        backgroundColor: '#06398A',
      });
      const link = document.createElement('a');
      link.download = `results-${selectedLeagueId}-${Date.now()}.png`;
      link.href = dataUrl;
      link.click();
      showNotice('HD Results Card download a zo fel ta!');
    } catch (err: any) {
      setPullError(err?.message || 'Graphic download laiin buaina a awm.');
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Studio Top Bar */}
      <div className="bg-white border border-stone-200/90 rounded-2xl p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-700">
            <Trophy className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-black text-stone-900 flex items-center gap-2">
              <span>Graphic Studio</span>
              <span className="text-[10px] bg-stone-100 text-stone-600 font-bold px-2 py-0.5 rounded-full border border-stone-200">
                HD Generator
              </span>
            </h2>
            <p className="text-xs text-stone-500">League Results Graphic (Club, Logo & Score)</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="sm:hidden relative w-full">
            <select
              value="results"
              onChange={(e) => {
                const val = e.target.value as GraphicMode;
                if (onSwitchMode) onSwitchMode(val);
              }}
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
            <button
              type="button"
              onClick={() => onSwitchMode?.('stats')}
              className="px-3 py-1.5 rounded-lg text-xs font-extrabold uppercase tracking-wide transition-all flex items-center gap-1.5 text-stone-600 hover:text-stone-900 cursor-pointer"
            >
              <Sliders className="w-3.5 h-3.5 text-stone-500" />
              <span>Stats Card</span>
            </button>
            <button
              type="button"
              onClick={() => onSwitchMode?.('fixtures')}
              className="px-3 py-1.5 rounded-lg text-xs font-extrabold uppercase tracking-wide transition-all flex items-center gap-1.5 text-stone-600 hover:text-stone-900 cursor-pointer"
            >
              <Calendar className="w-3.5 h-3.5 text-stone-500" />
              <span>Fixtures</span>
            </button>
            <button
              type="button"
              onClick={() => onSwitchMode?.('results')}
              className="px-3 py-1.5 rounded-lg text-xs font-extrabold uppercase tracking-wide transition-all flex items-center gap-1.5 bg-amber-500 text-stone-950 shadow-xs cursor-pointer"
            >
              <Check className="w-3.5 h-3.5 text-stone-950" />
              <span>Results</span>
            </button>
            <button
              type="button"
              onClick={() => onSwitchMode?.('table')}
              className="px-3 py-1.5 rounded-lg text-xs font-extrabold uppercase tracking-wide transition-all flex items-center gap-1.5 text-stone-600 hover:text-stone-900 cursor-pointer"
            >
              <TableIcon className="w-3.5 h-3.5 text-stone-500" />
              <span>League Table</span>
            </button>
            <button
              type="button"
              onClick={() => onSwitchMode?.('players')}
              className="px-3 py-1.5 rounded-lg text-xs font-extrabold uppercase tracking-wide transition-all flex items-center gap-1.5 text-stone-600 hover:text-stone-900 cursor-pointer"
            >
              <span>Player Stats</span>
            </button>
            <button
              type="button"
              onClick={() => onSwitchMode?.('team_stats')}
              className="px-3 py-1.5 rounded-lg text-xs font-extrabold uppercase tracking-wide transition-all flex items-center gap-1.5 text-stone-600 hover:text-stone-900 cursor-pointer"
            >
              <span>Team Stats</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Studio Area */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Editor Column (7 Cols) */}
        <div className="lg:col-span-7 space-y-5">
          {/* League & Date Picker Card */}
          <div className="bg-white border border-stone-200/90 rounded-2xl p-5 shadow-xs space-y-4">
            <div>
              <label className="block text-[11px] font-bold text-stone-500 uppercase tracking-wider mb-2">
                1. League Thlang Rawh
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {SUPPORTED_LEAGUES.map((lg) => {
                  const isSelected = selectedLeagueId === lg.id;
                  return (
                    <button
                      key={lg.id}
                      type="button"
                      onClick={() => {
                        setSelectedLeagueId(lg.id);
                        setCustomLeagueTitle(lg.tag);
                      }}
                      className={`p-2.5 rounded-xl border text-xs font-bold transition-all text-left flex flex-col gap-1 cursor-pointer ${
                        isSelected
                          ? 'border-amber-500 bg-amber-500/10 text-stone-950 ring-1 ring-amber-500'
                          : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
                      }`}
                    >
                      <span className="text-base">{lg.icon}</span>
                      <span className="truncate">{lg.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quick Date Pickers for Results */}
            <div>
              <label className="block text-[11px] font-bold text-stone-500 uppercase tracking-wider mb-2">
                2. Ni / Kar Thlang Rawh
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedDates([yesterdayStr])}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold border border-stone-200 bg-white text-stone-700 hover:bg-stone-50 cursor-pointer"
                >
                  Nimin
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedDates([todayStr])}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold border border-stone-200 bg-white text-stone-700 hover:bg-stone-50 cursor-pointer"
                >
                  Vawiin
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedDates(last3Days)}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold border border-stone-200 bg-stone-100 text-stone-800 hover:bg-stone-200 cursor-pointer"
                >
                  Last 3 Days (UCL)
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedDates(recentWeekendDays)}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold border border-stone-200 bg-stone-100 text-stone-800 hover:bg-stone-200 cursor-pointer"
                >
                  Weekend (Fri–Mon)
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedDates(last7Days)}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold border border-stone-200 bg-stone-100 text-stone-800 hover:bg-stone-200 cursor-pointer"
                >
                  Tun Kar (7 Days)
                </button>
              </div>

              {/* Selected Dates Chips + Custom Date */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-2 mt-3 pt-2 border-t border-stone-100">
                <div className="flex items-center gap-1.5 flex-wrap flex-1">
                  {selectedDates.map((d) => (
                    <span
                      key={d}
                      className="inline-flex items-center gap-1.5 text-xs font-bold bg-amber-100 text-amber-900 border border-amber-300 px-2.5 py-1 rounded-lg"
                    >
                      <span>{formatIsoDateLabel(d)}</span>
                      <button
                        type="button"
                        onClick={() => handleToggleDateStr(d)}
                        className="hover:text-red-700 font-extrabold cursor-pointer"
                        title="Remove date"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    type="date"
                    value={customDateInput}
                    onChange={(e) => setCustomDateInput(e.target.value)}
                    className="text-xs border border-stone-300 rounded-lg px-2 py-1.5 bg-white"
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomDate}
                    className="px-2.5 py-1.5 rounded-lg bg-stone-900 text-white text-xs font-bold hover:bg-stone-800 cursor-pointer"
                  >
                    + Add
                  </button>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => handlePullResults()}
              disabled={isPulling}
              className="w-full py-2.5 px-4 bg-stone-900 hover:bg-stone-800 text-white font-black rounded-xl text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${isPulling ? 'animate-spin' : ''}`} />
              <span>{isPulling ? 'Results Lakkhawm Mek...' : 'Fetch Match Results (ESPN)'}</span>
            </button>

            {pullError && (
              <div className="flex items-center gap-2 text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 p-3 rounded-xl">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{pullError}</span>
              </div>
            )}
          </div>

          {/* Fetched Results Editor */}
          <div className="bg-white border border-stone-200/90 rounded-2xl p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black uppercase text-stone-700 tracking-wider">
                3. Results Select & Edit ({selectedMatches.length}/{results.length})
              </span>
              <div className="flex items-center gap-2">
                <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={groupByDate}
                    onChange={(e) => setGroupByDate(e.target.checked)}
                    className="rounded border-stone-300"
                  />
                  <span>Group by Date</span>
                </label>
                <button
                  type="button"
                  onClick={handleAddManualMatch}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-bold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add</span>
                </button>
              </div>
            </div>

            {results.length === 0 ? (
              <p className="text-xs text-stone-500 py-4 text-center">
                A chungah league leh date thlang la, &quot;Fetch Match Results&quot; hmet rawh.
              </p>
            ) : (
              <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
                {results.map((m) => (
                  <div
                    key={m.id}
                    className={`p-2.5 rounded-xl border flex flex-wrap sm:flex-nowrap items-center gap-2 text-xs ${
                      m.selected ? 'border-amber-400 bg-amber-50/40' : 'border-stone-200 bg-stone-50/60 opacity-65'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={m.selected}
                      onChange={() => handleToggleSelect(m.id)}
                      className="rounded border-stone-300 shrink-0 cursor-pointer"
                    />
                    <input
                      type="text"
                      value={m.homeTeam}
                      onChange={(e) => handleUpdateMatch(m.id, 'homeTeam', e.target.value)}
                      className="flex-1 min-w-[90px] px-2 py-1 border border-stone-200 rounded-lg bg-white font-bold text-stone-800"
                    />
                    <input
                      type="text"
                      value={m.homeScore}
                      onChange={(e) => handleUpdateMatch(m.id, 'homeScore', e.target.value)}
                      className="w-10 text-center px-1 py-1 border border-stone-200 rounded-lg bg-white font-black text-stone-900"
                    />
                    <span className="font-black text-stone-400">-</span>
                    <input
                      type="text"
                      value={m.awayScore}
                      onChange={(e) => handleUpdateMatch(m.id, 'awayScore', e.target.value)}
                      className="w-10 text-center px-1 py-1 border border-stone-200 rounded-lg bg-white font-black text-stone-900"
                    />
                    <input
                      type="text"
                      value={m.awayTeam}
                      onChange={(e) => handleUpdateMatch(m.id, 'awayTeam', e.target.value)}
                      className="flex-1 min-w-[90px] px-2 py-1 border border-stone-200 rounded-lg bg-white font-bold text-stone-800"
                    />
                    <span className="text-[10px] font-bold text-stone-500 whitespace-nowrap">{m.statusLabel}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveMatch(m.id)}
                      className="text-stone-400 hover:text-rose-600 p-1 cursor-pointer"
                      title="Remove"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Appearance & Labels */}
          <div className="bg-white border border-stone-200/90 rounded-2xl p-5 shadow-xs space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-stone-500 uppercase tracking-wider mb-1">
                  League Pill Title
                </label>
                <input
                  type="text"
                  value={customLeagueTitle}
                  onChange={(e) => setCustomLeagueTitle(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-bold border border-stone-200 rounded-xl bg-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-stone-500 uppercase tracking-wider mb-1">
                  Main Heading
                </label>
                <input
                  type="text"
                  value={customHeader}
                  onChange={(e) => setCustomHeader(e.target.value)}
                  placeholder="MATCH RESULTS"
                  className="w-full px-3 py-2 text-xs font-bold border border-stone-200 rounded-xl bg-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-stone-500 uppercase tracking-wider mb-1.5">
                Branding Logo
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setBrandLogo('fb')}
                  className={`flex-1 py-2 px-3 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                    brandLogo === 'fb'
                      ? 'border-amber-500 bg-amber-500/10 text-stone-950 ring-1 ring-amber-500'
                      : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-50'
                  }`}
                >
                  Inkhel Xtra (Facebook)
                </button>
                <button
                  type="button"
                  onClick={() => setBrandLogo('wa')}
                  className={`flex-1 py-2 px-3 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                    brandLogo === 'wa'
                      ? 'border-amber-500 bg-amber-500/10 text-stone-950 ring-1 ring-amber-500'
                      : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-50'
                  }`}
                >
                  Inkhel (WhatsApp)
                </button>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-stone-500 uppercase tracking-wider mb-1.5">
                Card Height / Aspect Ratio
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCardAspect('auto')}
                  className={`flex-1 py-1.5 px-3 rounded-xl border text-xs font-bold cursor-pointer ${
                    cardAspect === 'auto'
                      ? 'border-stone-900 bg-stone-900 text-white'
                      : 'border-stone-200 bg-white text-stone-700'
                  }`}
                >
                  Auto Height (Fit)
                </button>
                <button
                  type="button"
                  onClick={() => setCardAspect('4:5')}
                  className={`flex-1 py-1.5 px-3 rounded-xl border text-xs font-bold cursor-pointer ${
                    cardAspect === '4:5'
                      ? 'border-stone-900 bg-stone-900 text-white'
                      : 'border-stone-200 bg-white text-stone-700'
                  }`}
                >
                  Portrait 4:5 (1024px)
                </button>
                <button
                  type="button"
                  onClick={() => setCardAspect('9:16')}
                  className={`flex-1 py-1.5 px-3 rounded-xl border text-xs font-bold cursor-pointer ${
                    cardAspect === '9:16'
                      ? 'border-stone-900 bg-stone-900 text-white'
                      : 'border-stone-200 bg-white text-stone-700'
                  }`}
                >
                  Story 9:16 (1458px)
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Live Graphic Preview & Download (5 Cols) */}
        <div className="lg:col-span-5 space-y-4 sticky top-6">
          <div className="bg-white border border-stone-200/90 rounded-2xl p-4 shadow-xs">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-black uppercase text-stone-700 tracking-wider flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                <span>Live Results Preview</span>
              </span>
              <span className="text-[11px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                819px HD Card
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
                  width: '819px',
                  flexShrink: 0,
                }}
              >
                <div
                  ref={cardRef}
                  style={{
                    width: '819px',
                    minHeight: cardAspect === '4:5' ? '1024px' : cardAspect === '9:16' ? '1458px' : '920px',
                    position: 'relative',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '28px 18px 26px 18px',
                    color: '#ffffff',
                    fontFamily:
                      "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
                    backgroundColor: '#06398A',
                    overflow: 'hidden',
                  }}
                >
                  {/* Royal Blue Geometric Background Shapes */}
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

                  {/* Content Container */}
                  <div className="relative z-10 flex flex-col items-center w-full">
                    {/* Top XXXX Mark */}
                    <svg
                      className="h-4 w-auto mb-2.5"
                      viewBox="0 0 130 28"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      <g stroke="#FFFFFF" strokeWidth="6.5" strokeLinecap="round">
                        <line x1="8" y1="6" x2="22" y2="20" /><line x1="22" y1="6" x2="8" y2="20" />
                        <line x1="38" y1="6" x2="52" y2="20" /><line x1="52" y1="6" x2="38" y2="20" />
                        <line x1="68" y1="6" x2="82" y2="20" /><line x1="82" y1="6" x2="68" y2="20" />
                        <line x1="98" y1="6" x2="112" y2="20" /><line x1="112" y1="6" x2="98" y2="20" />
                      </g>
                    </svg>

                    {/* Top League Pill */}
                    <div className="inline-flex items-center gap-2 px-5 py-1.5 rounded-full bg-[#041C48]/80 border border-white/20 shadow-md mb-2.5">
                      <span className="text-[15px] font-black uppercase text-amber-300 tracking-[2.5px]">
                        {customLeagueTitle || 'PREMIER LEAGUE'}
                      </span>
                    </div>

                    {/* Big Header */}
                    <div
                      className="text-[54px] font-black uppercase tracking-[2px] text-white leading-none mb-5"
                      style={{
                        fontFamily: "'Anton', Impact, 'Arial Black', sans-serif",
                        textShadow: '0 4px 14px rgba(0, 0, 0, 0.35)',
                      }}
                    >
                      {customHeader || 'MATCH RESULTS'}
                    </div>

                    {/* Results Rows */}
                    {groupedResults.length === 0 ? (
                      <div className="py-20 text-center text-sky-100/70 space-y-2">
                        <p className="text-base font-bold">Match results thlan a la awm lo</p>
                      </div>
                    ) : (
                      <div className="w-[782px] space-y-5">
                        {groupedResults.map((group, gIdx) => (
                          <div key={gIdx} className="space-y-2.5">
                            {group.dateLabel && (
                              <div className="w-full py-2 px-5 rounded-xl bg-[#041C48]/85 border border-sky-300/30 flex items-center justify-center font-black text-[20px] uppercase tracking-[2px] text-amber-300 shadow-md">
                                {group.dateLabel}
                              </div>
                            )}

                            <div className="space-y-2.5">
                              {group.matches.map((m) => (
                                <div
                                  key={m.id}
                                  className="w-full h-[74px] bg-white rounded-2xl px-4 flex items-center justify-between shadow-xl"
                                >
                                  {/* Home Team */}
                                  <div className="flex items-center justify-end gap-3 flex-1 min-w-0 pr-3">
                                    <span className="font-black text-[22px] text-slate-900 truncate uppercase tracking-tight text-right">
                                      {shortenClubName(m.homeTeam)}
                                    </span>
                                    <div className="w-[46px] h-[46px] flex items-center justify-center shrink-0">
                                      {m.homeLogo ? (
                                        <img
                                          src={getSafeImageSrc(m.homeLogo)}
                                          alt=""
                                          className="max-w-[44px] max-h-[44px] object-contain"
                                          crossOrigin="anonymous"
                                        />
                                      ) : (
                                        <span className="text-2xl">⚽</span>
                                      )}
                                    </div>
                                  </div>

                                  {/* Center Score Pill */}
                                  <div
                                    className="bg-[#041C48] text-white rounded-xl px-4 py-2 text-center shrink-0 flex items-center justify-center border-2 border-[#0C4DA8] shadow-md"
                                    style={{ minWidth: '122px' }}
                                  >
                                    <span className="text-[28px] font-black tracking-wider leading-none text-amber-300">
                                      {m.homeScore} - {m.awayScore}
                                    </span>
                                  </div>

                                  {/* Away Team */}
                                  <div className="flex items-center justify-start gap-3 flex-1 min-w-0 pl-3">
                                    <div className="w-[46px] h-[46px] flex items-center justify-center shrink-0">
                                      {m.awayLogo ? (
                                        <img
                                          src={getSafeImageSrc(m.awayLogo)}
                                          alt=""
                                          className="max-w-[44px] max-h-[44px] object-contain"
                                          crossOrigin="anonymous"
                                        />
                                      ) : (
                                        <span className="text-2xl">⚽</span>
                                      )}
                                    </div>
                                    <span className="font-black text-[22px] text-slate-900 truncate uppercase tracking-tight text-left">
                                      {shortenClubName(m.awayTeam)}
                                    </span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Footer Branding Logo */}
                  <div className="relative z-10 flex items-center justify-center mt-6">
                    <img
                      src={brandLogo === 'fb' ? '/logos/inkhel-xtra-goal.png' : '/logos/inkhel-wa-goal.png?v=3'}
                      alt={brandLogo === 'fb' ? 'Inkhel Xtra' : 'Inkhel'}
                      className="h-14 w-auto object-contain"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-4 pt-2 border-t border-stone-100">
              <button
                type="button"
                onClick={handleDownloadHd}
                disabled={isDownloading || selectedMatches.length === 0}
                className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-xl text-sm transition-all flex items-center justify-center gap-2 shadow-sm disabled:opacity-50 cursor-pointer"
              >
                <Download className={`w-4 h-4 ${isDownloading ? 'animate-bounce' : ''}`} />
                <span>
                  {isDownloading ? 'Graphic Siam Mek A Ni...' : 'Download HD Results Card (PNG)'}
                </span>
              </button>
              {actionNotice && (
                <div className="mt-2 text-center text-xs font-bold text-emerald-800 bg-emerald-50 p-2 rounded-lg border border-emerald-200">
                  {actionNotice}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
