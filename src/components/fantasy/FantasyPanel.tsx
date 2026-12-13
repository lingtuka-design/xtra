import React, { useState, useEffect, useMemo } from 'react';
import {
  Trophy,
  Users,
  RefreshCw,
  Search,
  Shield,
  Crown,
  Check,
  X,
  Save,
  Zap,
  AlertCircle,
  Plus,
} from 'lucide-react';

interface FantasyClub {
  id: number;
  name: string;
  shortName: string;
  slug: string;
  league: string;
  leagueCode: string;
  logo: string;
  playerCount: number;
}

interface FantasyPlayer {
  id: number;
  club_id: number;
  club_name: string;
  club_short: string;
  club_logo: string;
  league_code: string;
  name: string;
  position: 'GK' | 'DEF' | 'MID' | 'FWD';
  role?: string;
  shirt_number?: number | null;
  rating?: number | null;
  goals?: number;
  assists?: number;
  price: number;
  image_url: string;
  gw_points?: number | null;
  gw_breakdown?: string | null;
  gw_opponent?: string | null;
  gw_score?: string | null;
  gw_rating?: number | null;
  gw_goals?: number | null;
  gw_assists?: number | null;
  gw_minutes?: number | null;
}

interface SyncedMatch {
  club_id: number;
  match_id: string;
  opponent: string;
  score_str: string;
  match_date: string;
  players_scored: number;
}

interface LeaderboardEntry {
  username: string;
  team_name: string;
  formation: string;
  budget_spent: number;
  total_points: number;
  updated_at: string;
}

const BUDGET_CAP = 70.0;
const MAX_PER_CLUB = 2;

const FORMATIONS: Record<string, { GK: number; DEF: number; MID: number; FWD: number }> = {
  '1-2-2-2': { GK: 1, DEF: 2, MID: 2, FWD: 2 },
  '1-2-3-1': { GK: 1, DEF: 2, MID: 3, FWD: 1 },
  '1-3-2-1': { GK: 1, DEF: 3, MID: 2, FWD: 1 },
};

const POS_COLOR: Record<string, string> = {
  GK: 'bg-amber-100 text-amber-800 border-amber-300',
  DEF: 'bg-sky-100 text-sky-800 border-sky-300',
  MID: 'bg-emerald-100 text-emerald-800 border-emerald-300',
  FWD: 'bg-rose-100 text-rose-800 border-rose-300',
};

function shortName(full: string): string {
  const parts = full.trim().split(/\s+/);
  if (parts.length <= 1) return full;
  return parts[parts.length - 1];
}

export const FantasyPanel: React.FC<{ currentUsername?: string }> = ({
  currentUsername = 'admin',
}) => {
  const [subTab, setSubTab] = useState<'pitch' | 'market' | 'points'>('pitch');
  const [clubs, setClubs] = useState<FantasyClub[]>([]);
  const [players, setPlayers] = useState<FantasyPlayer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Squad state
  const [teamName, setTeamName] = useState(`${currentUsername}'s VII`);
  const [formation, setFormation] = useState<string>('1-2-2-2');
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [captainId, setCaptainId] = useState<number | null>(null);
  const [savingSquad, setSavingSquad] = useState(false);

  // Market filters
  const [search, setSearch] = useState('');
  const [clubFilter, setClubFilter] = useState<number | 'ALL'>('ALL');
  const [posFilter, setPosFilter] = useState<'ALL' | 'GK' | 'DEF' | 'MID' | 'FWD'>('ALL');

  // Sync state
  const [syncingSquads, setSyncingSquads] = useState(false);
  const [syncProgress, setSyncProgress] = useState<string | null>(null);
  const [syncingScores, setSyncingScores] = useState(false);

  // Points & leaderboard state
  const [topPlayers, setTopPlayers] = useState<FantasyPlayer[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [syncedMatches, setSyncedMatches] = useState<SyncedMatch[]>([]);
  const [windowLabel, setWindowLabel] = useState<string>('Weekend (Fri–Mon IST)');

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3500);
  };

  const loadAll = async () => {
    setLoading(true);
    setError(null);
    try {
      const [playersRes, squadRes, scoreRes] = await Promise.all([
        fetch('/api/fantasy/players'),
        fetch(`/api/fantasy/squad?username=${encodeURIComponent(currentUsername)}`),
        fetch('/api/fantasy/score'),
      ]);

      const playersJson = (await playersRes.json()) as any;
      if (playersJson.success) {
        setClubs(playersJson.clubs || []);
        setPlayers(playersJson.players || []);
      }

      const squadJson = (await squadRes.json()) as any;
      if (squadJson.success && squadJson.squad) {
        setTeamName(squadJson.squad.team_name || `${currentUsername}'s VII`);
        setFormation(squadJson.squad.formation || '1-2-2-2');
        setSelectedIds(squadJson.squad.player_ids || []);
        setCaptainId(squadJson.squad.captain_id || null);
      }

      const scoreJson = (await scoreRes.json()) as any;
      if (scoreJson.success) {
        setTopPlayers(scoreJson.topPlayers || []);
        setLeaderboard(scoreJson.leaderboard || []);
        setSyncedMatches(scoreJson.syncedMatches || []);
        if (scoreJson.windowLabel) setWindowLabel(scoreJson.windowLabel);
      }
    } catch (err: any) {
      setError(err?.message || 'Fantasy data load theih loh');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [currentUsername]);

  const playerMap = useMemo(() => {
    const m = new Map<number, FantasyPlayer>();
    for (const p of players) m.set(p.id, p);
    return m;
  }, [players]);

  const selectedPlayers = useMemo(
    () => selectedIds.map((id) => playerMap.get(id)).filter(Boolean) as FantasyPlayer[],
    [selectedIds, playerMap]
  );

  const budgetSpent = useMemo(
    () => Math.round(selectedPlayers.reduce((sum, p) => sum + Number(p.price || 0), 0) * 10) / 10,
    [selectedPlayers]
  );

  const budgetRemaining = Math.round((BUDGET_CAP - budgetSpent) * 10) / 10;

  const totalLivePoints = useMemo(() => {
    return selectedPlayers.reduce((sum, p) => {
      const pts = Number(p.gw_points || 0);
      return sum + (p.id === captainId ? pts * 2 : pts);
    }, 0);
  }, [selectedPlayers, captainId]);

  const posCounts = useMemo(() => {
    const c = { GK: 0, DEF: 0, MID: 0, FWD: 0 };
    for (const p of selectedPlayers) c[p.position]++;
    return c;
  }, [selectedPlayers]);

  const clubCounts = useMemo(() => {
    const m = new Map<number, number>();
    for (const p of selectedPlayers) m.set(p.club_id, (m.get(p.club_id) || 0) + 1);
    return m;
  }, [selectedPlayers]);

  const req = FORMATIONS[formation] || FORMATIONS['1-2-2-2'];

  const handleTogglePlayer = (p: FantasyPlayer) => {
    if (selectedIds.includes(p.id)) {
      const next = selectedIds.filter((id) => id !== p.id);
      setSelectedIds(next);
      if (captainId === p.id) setCaptainId(next[0] ?? null);
      return;
    }

    if (selectedIds.length >= 7) {
      showToast('Player 7 a kim tawh — pakhat paih hmasa rawh.');
      return;
    }
    if (posCounts[p.position] >= req[p.position]) {
      showToast(`${formation} ah ${p.position} (${req[p.position]}) a kim tawh.`);
      return;
    }
    if ((clubCounts.get(p.club_id) || 0) >= MAX_PER_CLUB) {
      showToast(`${p.club_short} aṭangin max ${MAX_PER_CLUB} players chiah thlan theih.`);
      return;
    }
    if (budgetSpent + p.price > BUDGET_CAP + 0.001) {
      showToast(`Budget a daih lo (£${budgetRemaining.toFixed(1)}M chiah a bang).`);
      return;
    }

    const next = [...selectedIds, p.id];
    setSelectedIds(next);
    if (!captainId) setCaptainId(p.id);
    showToast(`${p.name} belh a ni (${next.length}/7)`);
  };

  const handleSaveSquad = async () => {
    if (selectedIds.length !== 7) {
      showToast(`Player 7 thlang kim hmasa rawh (${selectedIds.length}/7).`);
      return;
    }
    setSavingSquad(true);
    setError(null);
    try {
      const res = await fetch('/api/fantasy/squad', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: currentUsername,
          team_name: teamName,
          formation,
          player_ids: selectedIds,
          captain_id: captainId || selectedIds[0],
        }),
      });
      const json = (await res.json()) as any;
      if (!res.ok || !json.success) {
        setError(json.error || 'Squad save theih loh');
      } else {
        showToast('Squad save fel a ni e!');
        await loadAll();
      }
    } catch (err: any) {
      setError(err?.message || 'Save error');
    } finally {
      setSavingSquad(false);
    }
  };

  const handleSyncAllClubs = async () => {
    if (syncingSquads) return;
    setSyncingSquads(true);
    setError(null);
    const list = clubs.length > 0 ? clubs : [];
    let totalSynced = 0;

    try {
      for (let i = 0; i < list.length; i++) {
        const c = list[i];
        setSyncProgress(`Syncing ${i + 1}/${list.length}: ${c.shortName}...`);
        const res = await fetch('/api/fantasy/players', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ club_id: c.id }),
        });
        const json = (await res.json()) as any;
        if (json.success) totalSynced += Number(json.syncedCount || 0);
      }
      setSyncProgress(null);
      showToast(`Club ${list.length} aṭangin player ${totalSynced} sync fel a ni!`);
      await loadAll();
    } catch (err: any) {
      setError(err?.message || 'Sync error');
    } finally {
      setSyncingSquads(false);
      setSyncProgress(null);
    }
  };

  const handleSyncScores = async () => {
    if (syncingScores) return;
    setSyncingScores(true);
    setError(null);
    let okCount = 0;
    try {
      for (let i = 0; i < clubs.length; i++) {
        const c = clubs[i];
        setSyncProgress(`Scoring ${i + 1}/${clubs.length}: ${c.shortName}...`);
        const res = await fetch('/api/fantasy/score', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ club_id: c.id }),
        });
        const json = (await res.json()) as any;
        if (json.success) okCount++;
      }
      setSyncProgress(null);
      showToast(`Club ${okCount}/${clubs.length} match points update fel a ni!`);
      await loadAll();
    } catch (err: any) {
      setError(err?.message || 'Score sync error');
    } finally {
      setSyncingScores(false);
      setSyncProgress(null);
    }
  };

  const handleAutoPick = () => {
    if (players.length < 7) {
      showToast('Player sync hmasa rawh ("Sync 15 Clubs" button hmet la).');
      return;
    }
    const picked: FantasyPlayer[] = [];
    const usedClubs = new Map<number, number>();
    let spend = 0;
    const order: Array<'GK' | 'DEF' | 'MID' | 'FWD'> = ['GK', 'DEF', 'MID', 'FWD'];

    for (const pos of order) {
      const need = req[pos];
      const candidates = players
        .filter((p) => p.position === pos)
        .sort((a, b) => (b.rating || 6.5) / b.price - (a.rating || 6.5) / a.price);

      let added = 0;
      for (const p of candidates) {
        if (added >= need) break;
        if (picked.some((x) => x.id === p.id)) continue;
        if ((usedClubs.get(p.club_id) || 0) >= MAX_PER_CLUB) continue;
        if (spend + p.price > BUDGET_CAP - (7 - picked.length - 1) * 4.5) continue;
        picked.push(p);
        usedClubs.set(p.club_id, (usedClubs.get(p.club_id) || 0) + 1);
        spend += p.price;
        added++;
      }
    }

    if (picked.length === 7) {
      setSelectedIds(picked.map((p) => p.id));
      const bestFwd = [...picked].sort((a, b) => b.price - a.price)[0];
      setCaptainId(bestFwd?.id || picked[0].id);
      showToast('Auto-Pick 7 players thlan fel a ni!');
    } else {
      showToast('Auto-Pick budget balance remchang lo, manual-in thlang mai rawh.');
    }
  };

  const filteredPlayers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return players.filter((p) => {
      if (clubFilter !== 'ALL' && p.club_id !== clubFilter) return false;
      if (posFilter !== 'ALL' && p.position !== posFilter) return false;
      if (q && !p.name.toLowerCase().includes(q) && !p.club_short.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [players, clubFilter, posFilter, search]);

  const byPos = (pos: 'GK' | 'DEF' | 'MID' | 'FWD') => {
    const arr = selectedPlayers.filter((p) => p.position === pos);
    const total = req[pos];
    return Array.from({ length: total }, (_, idx) => arr[idx] || null);
  };

  const openMarketFor = (pos: 'GK' | 'DEF' | 'MID' | 'FWD') => {
    setPosFilter(pos);
    setSubTab('market');
  };

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <div className="bg-gradient-to-br from-[#062E6F] via-[#06398A] to-[#0B4FB8] text-white rounded-2xl p-4 sm:p-5 shadow-md border border-blue-900/40">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="inline-flex items-center gap-1 bg-amber-400 text-stone-950 text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full">
                <Trophy className="w-3 h-3" />
                Prototype
              </span>
              <span className="text-[11px] font-semibold text-blue-100/90">
                15 Big Clubs • 7-a-side • £70M Budget
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black tracking-tight">
              Inkhel Xtra Fantasy League
            </h2>
            <p className="text-xs text-blue-100/80 mt-0.5">
              Xtra dev chhunga enchhinna — nakinah <span className="font-bold text-white">league.inkhel.com</span> ah sawn chhuah theih.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="bg-white/10 backdrop-blur-sm border border-white/20 rounded-xl px-3 py-2 text-center min-w-[78px]">
              <div className="text-[10px] uppercase tracking-wider text-blue-100">Players</div>
              <div className="text-lg font-black">{players.length}</div>
            </div>
            <div className="bg-white/10 backdrop-blur-sm border border-white/20 rounded-xl px-3 py-2 text-center min-w-[78px]">
              <div className="text-[10px] uppercase tracking-wider text-blue-100">GW Pts</div>
              <div className="text-lg font-black text-amber-300">{totalLivePoints}</div>
            </div>
          </div>
        </div>

        {/* Sub-tabs */}
        <div className="flex items-center gap-1.5 mt-4 bg-black/20 p-1 rounded-xl">
          {[
            { id: 'pitch', label: 'My Squad (7)', icon: Shield },
            { id: 'market', label: 'Player Market', icon: Users },
            { id: 'points', label: 'Points & Table', icon: Trophy },
          ].map((t) => {
            const Icon = t.icon;
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setSubTab(t.id as any)}
                className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  active
                    ? 'bg-white text-[#06398A] shadow-sm'
                    : 'text-blue-100 hover:bg-white/10'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Toast / Error / Progress */}
      {toast && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold px-3.5 py-2.5 rounded-xl flex items-center justify-between">
          <span>{toast}</span>
          <button onClick={() => setToast(null)} className="text-emerald-700 hover:text-emerald-950">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {error && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold px-3.5 py-2.5 rounded-xl flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {syncProgress && (
        <div className="bg-amber-50 border border-amber-200 text-amber-900 text-xs font-bold px-3.5 py-2.5 rounded-xl flex items-center gap-2">
          <RefreshCw className="w-3.5 h-3.5 animate-spin text-amber-600" />
          <span>{syncProgress}</span>
        </div>
      )}

      {/* First-time Empty State */}
      {!loading && players.length === 0 && (
        <div className="bg-white border border-stone-200 rounded-2xl p-6 text-center space-y-3 shadow-xs">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center">
            <Zap className="w-6 h-6" />
          </div>
          <h3 className="text-base font-extrabold text-stone-900">
            Club 15 players sync hmasa rawh le
          </h3>
          <p className="text-xs text-stone-600 max-w-md mx-auto">
            Man Utd, Man City, Arsenal, Liverpool, Chelsea, Spurs, Newcastle, Real Madrid, Barcelona, Atletico, PSG, Bayern, Inter, AC Milan leh Napoli squad FotMob aṭangin a la lut nghal ang.
          </p>
          <button
            onClick={handleSyncAllClubs}
            disabled={syncingSquads}
            className="inline-flex items-center gap-2 bg-[#06398A] hover:bg-[#052C6C] text-white text-xs font-bold px-5 py-2.5 rounded-xl shadow-sm transition-all cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${syncingSquads ? 'animate-spin' : ''}`} />
            <span>{syncingSquads ? 'Syncing...' : 'Sync 15 Clubs from FotMob'}</span>
          </button>
        </div>
      )}

      {/* TAB 1: MY SQUAD (7-A-SIDE PITCH) */}
      {subTab === 'pitch' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Pitch */}
          <div className="lg:col-span-2 bg-gradient-to-b from-[#0A4DA2] via-[#06398A] to-[#0A4DA2] rounded-2xl p-4 sm:p-5 border border-blue-900/50 shadow-md relative overflow-hidden">
            {/* Subtle Pitch Lines */}
            <div className="absolute inset-3 border border-white/20 rounded-xl pointer-events-none" />
            <div className="absolute left-3 right-3 top-1/2 border-t border-white/20 pointer-events-none" />
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-24 h-24 rounded-full border border-white/20 pointer-events-none" />

            <div className="relative z-10 flex flex-col justify-between gap-6 min-h-[430px] py-2">
              {(['FWD', 'MID', 'DEF', 'GK'] as const).map((pos) => (
                <div key={pos} className="flex items-center justify-center gap-3 sm:gap-6">
                  {byPos(pos).map((p, i) =>
                    p ? (
                      <div key={p.id} className="flex flex-col items-center w-24 sm:w-28 group relative">
                        <button
                          onClick={() => handleTogglePlayer(p)}
                          title="Remove player"
                          className="absolute -top-1 right-1 z-20 w-5 h-5 rounded-full bg-rose-600 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-sm cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                        <button
                          onClick={() => setCaptainId(p.id)}
                          title="Set Captain (2x Points)"
                          className={`absolute -top-1 left-1 z-20 w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-black shadow-sm cursor-pointer transition-transform ${
                            captainId === p.id
                              ? 'bg-amber-400 text-stone-950 scale-110 ring-2 ring-white'
                              : 'bg-stone-900/70 text-white hover:bg-amber-400 hover:text-stone-950'
                          }`}
                        >
                          C
                        </button>
                        <div className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-white/95 border-2 border-white shadow-md overflow-hidden">
                          <img
                            src={p.image_url}
                            alt={p.name}
                            className="w-full h-full object-cover object-top"
                            onError={(e) => {
                              (e.currentTarget as HTMLImageElement).src = p.club_logo;
                            }}
                          />
                        </div>
                        <div className="mt-1 bg-stone-950/90 text-white text-[10px] font-bold px-2 py-0.5 rounded-md max-w-full truncate shadow-sm">
                          {shortName(p.name)}
                        </div>
                        <div className="mt-0.5 flex items-center gap-1">
                          <span className="bg-white/95 text-stone-900 text-[9px] font-black px-1.5 py-0.2 rounded">
                            £{p.price.toFixed(1)}M
                          </span>
                          {p.gw_points !== null && p.gw_points !== undefined && (
                            <span className="bg-amber-400 text-stone-950 text-[9px] font-black px-1.5 py-0.2 rounded">
                              {captainId === p.id ? p.gw_points * 2 : p.gw_points}pt
                            </span>
                          )}
                        </div>
                      </div>
                    ) : (
                      <button
                        key={`${pos}-${i}`}
                        onClick={() => openMarketFor(pos)}
                        className="w-20 sm:w-24 h-24 rounded-xl border-2 border-dashed border-white/40 hover:border-amber-300 bg-white/5 hover:bg-white/15 flex flex-col items-center justify-center gap-1 text-white/80 hover:text-amber-200 transition-all cursor-pointer"
                      >
                        <Plus className="w-5 h-5" />
                        <span className="text-[10px] font-black tracking-wider">{pos}</span>
                      </button>
                    )
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Squad Controls */}
          <div className="bg-white border border-stone-200 rounded-2xl p-4 space-y-4 shadow-xs h-fit">
            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-stone-500">
                Team Name
              </label>
              <input
                type="text"
                value={teamName}
                onChange={(e) => setTeamName(e.target.value)}
                className="w-full mt-1 px-3 py-2 text-sm font-bold border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-stone-500">
                Formation
              </label>
              <div className="grid grid-cols-3 gap-1.5 mt-1">
                {Object.keys(FORMATIONS).map((f) => (
                  <button
                    key={f}
                    onClick={() => {
                      setFormation(f);
                      setSelectedIds([]);
                      setCaptainId(null);
                    }}
                    className={`py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                      formation === f
                        ? 'bg-[#06398A] text-white border-[#06398A]'
                        : 'bg-stone-50 text-stone-700 border-stone-200 hover:border-stone-400'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            {/* Budget Bar */}
            <div className="bg-stone-50 border border-stone-200 rounded-xl p-3 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-stone-600">Budget Spent</span>
                <span className="font-black text-stone-900">
                  £{budgetSpent.toFixed(1)}M / £{BUDGET_CAP.toFixed(1)}M
                </span>
              </div>
              <div className="h-2 bg-stone-200 rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all ${
                    budgetRemaining < 0 ? 'bg-rose-500' : 'bg-emerald-500'
                  }`}
                  style={{ width: `${Math.min(100, (budgetSpent / BUDGET_CAP) * 100)}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-stone-500">
                <span>Remaining: <strong className="text-emerald-700">£{budgetRemaining.toFixed(1)}M</strong></span>
                <span>{selectedIds.length}/7 picked</span>
              </div>
            </div>

            <div className="text-[11px] text-stone-600 bg-amber-50 border border-amber-200 rounded-xl p-2.5 flex items-start gap-2">
              <Crown className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
              <span>
                Player chungah <strong className="text-stone-900">C</strong> button hmet la Captain (2x points) thlang rawh. Club 1 aṭangin max <strong>{MAX_PER_CLUB}</strong>.
              </span>
            </div>

            <div className="flex flex-col gap-2">
              <button
                onClick={handleSaveSquad}
                disabled={savingSquad || selectedIds.length !== 7}
                className="w-full flex items-center justify-center gap-2 bg-[#06398A] hover:bg-[#052C6C] text-white text-xs font-bold py-2.5 rounded-xl transition-all cursor-pointer disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                <span>{savingSquad ? 'Saving...' : 'Save My Squad'}</span>
              </button>

              <button
                onClick={handleAutoPick}
                disabled={players.length < 7}
                className="w-full flex items-center justify-center gap-2 bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-bold py-2 rounded-xl transition-all cursor-pointer disabled:opacity-50"
              >
                <Zap className="w-3.5 h-3.5 text-amber-600" />
                <span>Auto-Pick Test Squad</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: PLAYER MARKET */}
      {subTab === 'market' && (
        <div className="bg-white border border-stone-200 rounded-2xl p-4 space-y-3 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2 flex-1">
              <div className="relative flex-1 max-w-xs">
                <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Player emaw club hming..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <select
                value={clubFilter}
                onChange={(e) => setClubFilter(e.target.value === 'ALL' ? 'ALL' : Number(e.target.value))}
                className="text-xs font-semibold border border-stone-300 rounded-xl px-2.5 py-1.5 bg-white"
              >
                <option value="ALL">All 15 Clubs</option>
                {clubs.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.shortName} ({c.playerCount})
                  </option>
                ))}
              </select>
            </div>

            <button
              onClick={handleSyncAllClubs}
              disabled={syncingSquads}
              className="inline-flex items-center justify-center gap-1.5 bg-amber-500 hover:bg-amber-600 text-stone-950 text-xs font-bold px-3.5 py-1.5 rounded-xl cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncingSquads ? 'animate-spin' : ''}`} />
              <span>{syncingSquads ? 'Syncing...' : 'Sync 15 Clubs'}</span>
            </button>
          </div>

          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-1">
              {(['ALL', 'GK', 'DEF', 'MID', 'FWD'] as const).map((pos) => (
                <button
                  key={pos}
                  onClick={() => setPosFilter(pos)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                    posFilter === pos
                      ? 'bg-stone-900 text-white border-stone-900'
                      : 'bg-stone-50 text-stone-600 border-stone-200 hover:border-stone-400'
                  }`}
                >
                  {pos}
                </button>
              ))}
            </div>
            <div className="text-[11px] font-semibold text-stone-500">
              Budget left: <strong className="text-emerald-700">£{budgetRemaining.toFixed(1)}M</strong> • {selectedIds.length}/7 selected
            </div>
          </div>

          <div className="max-h-[460px] overflow-y-auto divide-y divide-stone-100 border border-stone-200 rounded-xl">
            {filteredPlayers.slice(0, 120).map((p) => {
              const isSelected = selectedIds.includes(p.id);
              return (
                <div
                  key={p.id}
                  className={`flex items-center justify-between gap-2 px-3 py-2 hover:bg-stone-50 transition-colors ${
                    isSelected ? 'bg-blue-50/70' : ''
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={p.image_url}
                      alt={p.name}
                      className="w-9 h-9 rounded-full object-cover object-top bg-stone-100 border border-stone-200 flex-shrink-0"
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).src = p.club_logo;
                      }}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-extrabold text-stone-900 truncate">{p.name}</span>
                        <span className={`text-[9px] font-black px-1.5 py-0.2 rounded border ${POS_COLOR[p.position]}`}>
                          {p.position}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 text-[10px] text-stone-500 mt-0.5">
                        <img src={p.club_logo} alt={p.club_short} className="w-3.5 h-3.5 object-contain" />
                        <span className="font-semibold">{p.club_short}</span>
                        {p.rating && <span>• R {p.rating.toFixed(2)}</span>}
                        {(p.goals || 0) > 0 && <span>• {p.goals}G</span>}
                        {(p.assists || 0) > 0 && <span>• {p.assists}A</span>}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-shrink-0">
                    <div className="text-right">
                      <div className="text-xs font-black text-stone-900">£{p.price.toFixed(1)}M</div>
                      {p.gw_points !== null && p.gw_points !== undefined && (
                        <div className="text-[10px] font-bold text-emerald-700">{p.gw_points} pts</div>
                      )}
                    </div>
                    <button
                      onClick={() => handleTogglePlayer(p)}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-emerald-600 text-white hover:bg-rose-600'
                          : 'bg-[#06398A] text-white hover:bg-[#052C6C]'
                      }`}
                    >
                      {isSelected ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
              );
            })}
            {filteredPlayers.length === 0 && (
              <div className="py-8 text-center text-xs text-stone-500">
                Player hmuh a awm lo.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: POINTS & LEADERBOARD */}
      {subTab === 'points' && (
        <div className="space-y-4">
          <div className="bg-white border border-stone-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
            <div>
              <h3 className="text-sm font-extrabold text-stone-900 flex items-center gap-2">
                <span>Weekend Match Scoring (FotMob)</span>
                <span className="text-[10px] font-bold bg-blue-50 text-[#06398A] border border-blue-200 px-2 py-0.5 rounded-full">
                  {windowLabel}
                </span>
              </h3>
              <p className="text-[11px] text-stone-500">
                Goal (GK/DEF +6, MID +5, FWD +4) • Assist +3 • Clean sheet +4 • Rating 8.0+ (+3) • YC -1 / RC -3
              </p>
            </div>
            <button
              onClick={handleSyncScores}
              disabled={syncingScores || clubs.length === 0}
              className="inline-flex items-center justify-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-4 py-2 rounded-xl cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncingScores ? 'animate-spin' : ''}`} />
              <span>{syncingScores ? 'Calculating...' : 'Sync Latest Match Points'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Leaderboard */}
            <div className="bg-white border border-stone-200 rounded-2xl p-4 shadow-xs">
              <h4 className="text-xs font-black uppercase tracking-wider text-stone-500 mb-3 flex items-center gap-1.5">
                <Trophy className="w-3.5 h-3.5 text-amber-500" />
                Leaderboard (Prototype)
              </h4>
              {leaderboard.length === 0 ? (
                <div className="text-xs text-stone-500 py-6 text-center">
                  Squad save la, hetah ranking a lang nghal ang.
                </div>
              ) : (
                <div className="divide-y divide-stone-100">
                  {leaderboard.map((row, idx) => (
                    <div key={row.username} className="py-2 flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2.5">
                        <span className={`w-6 h-6 rounded-full flex items-center justify-center font-black text-[11px] ${
                          idx === 0 ? 'bg-amber-400 text-stone-950' : 'bg-stone-100 text-stone-700'
                        }`}>
                          {idx + 1}
                        </span>
                        <div>
                          <div className="font-extrabold text-stone-900">{row.team_name}</div>
                          <div className="text-[10px] text-stone-500">
                            @{row.username} • {row.formation} • £{row.budget_spent.toFixed(1)}M
                          </div>
                        </div>
                      </div>
                      <span className="font-black text-sm text-[#06398A]">{row.total_points} pts</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Top Scorers */}
            <div className="bg-white border border-stone-200 rounded-2xl p-4 shadow-xs">
              <h4 className="text-xs font-black uppercase tracking-wider text-stone-500 mb-3">
                Top Gameweek Performers ({syncedMatches.length} matches)
              </h4>
              {topPlayers.length === 0 ? (
                <div className="text-xs text-stone-500 py-6 text-center">
                  &quot;Sync Latest Match Points&quot; button hmet la scores a rawn lang ang.
                </div>
              ) : (
                <div className="max-h-[340px] overflow-y-auto divide-y divide-stone-100">
                  {topPlayers.slice(0, 15).map((p) => (
                    <div key={p.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <img src={p.image_url} alt={p.name} className="w-8 h-8 rounded-full object-cover object-top bg-stone-100 flex-shrink-0" />
                        <div className="min-w-0">
                          <div className="font-bold text-stone-900 truncate">{p.name}</div>
                          <div className="text-[10px] text-stone-500 truncate">
                            {p.club_short} {p.gw_opponent} ({p.gw_score}) • {p.gw_breakdown}
                          </div>
                        </div>
                      </div>
                      <span className="font-black text-emerald-700 flex-shrink-0">{p.gw_points} pt</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
