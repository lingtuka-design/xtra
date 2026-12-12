import { CLUB_MAP } from './_clubs';
import {
  calculateMatchPoints,
  ensureFantasySchema,
  extractNextData,
  FantasyEnv,
  mapFotmobPosition,
} from './_db';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

function extractPlayerStat(statsArr: any[] | undefined, keys: string[]): number {
  if (!Array.isArray(statsArr)) return 0;
  for (const section of statsArr) {
    const statsObj = section?.stats;
    if (!statsObj || typeof statsObj !== 'object') continue;
    for (const key of keys) {
      for (const [label, val] of Object.entries(statsObj)) {
        if (label.toLowerCase() === key.toLowerCase()) {
          const raw = (val as any)?.stat?.value ?? (val as any)?.value ?? val;
          const n = Number(raw);
          if (Number.isFinite(n)) return n;
        }
      }
    }
  }
  return 0;
}

export const onRequestGet: PagesFunction<FantasyEnv> = async ({ env }) => {
  try {
    await ensureFantasySchema(env.DB);

    const [topRes, leaderboardRes, matchesRes] = await Promise.all([
      env.DB.prepare(`
        SELECT p.id, p.name, p.club_short, p.club_logo, p.position, p.price, p.image_url,
               s.opponent, s.score_str, s.match_date, s.minutes, s.rating, s.goals, s.assists,
               s.clean_sheet, s.yellow_cards, s.red_cards, s.points, s.breakdown
        FROM fantasy_scores s
        JOIN fantasy_players p ON p.id = s.player_id
        ORDER BY s.points DESC, COALESCE(s.rating, 0) DESC
        LIMIT 30
      `).all(),
      env.DB.prepare(`
        SELECT username, team_name, formation, budget_spent, total_points, updated_at
        FROM fantasy_squads
        ORDER BY total_points DESC, updated_at ASC
        LIMIT 50
      `).all(),
      env.DB.prepare(`
        SELECT club_id, MAX(match_id) AS match_id, opponent, score_str, match_date, COUNT(*) AS players_scored
        FROM fantasy_scores
        GROUP BY club_id
        ORDER BY match_date DESC
      `).all(),
    ]);

    return Response.json({
      success: true,
      topPlayers: topRes.results || [],
      leaderboard: leaderboardRes.results || [],
      syncedMatches: matchesRes.results || [],
    });
  } catch (err: any) {
    return Response.json({ success: false, error: err?.message || 'Failed to load scores' }, { status: 500 });
  }
};

export const onRequestPost: PagesFunction<FantasyEnv> = async ({ request, env }) => {
  try {
    await ensureFantasySchema(env.DB);
    const body = (await request.json().catch(() => ({}))) as { club_id?: number };
    const club = CLUB_MAP.get(Number(body.club_id));
    if (!club) {
      return Response.json({ success: false, error: 'Invalid club_id' }, { status: 400 });
    }

    // 1. Fetch team overview SSR to find latest finished match
    const teamUrl = `https://www.fotmob.com/teams/${club.id}/overview/${club.slug}`;
    const teamResp = await fetch(teamUrl, { headers: { 'User-Agent': UA } });
    if (!teamResp.ok) {
      return Response.json({ success: false, error: `Team page HTTP ${teamResp.status}` }, { status: 502 });
    }

    const teamData = extractNextData(await teamResp.text());
    const teamFb = teamData?.props?.pageProps?.fallback?.[`team-${club.id}`];
    const allFixtures: any[] = teamFb?.fixtures?.allFixtures?.fixtures || [];

    const now = Date.now();
    const finished = allFixtures
      .filter((f) => f?.status?.finished && new Date(f?.status?.utcTime || 0).getTime() <= now + 3600_000)
      .sort((a, b) => new Date(b.status.utcTime).getTime() - new Date(a.status.utcTime).getTime());

    const latest = finished[0];
    if (!latest?.id) {
      return Response.json({ success: false, error: `No finished match found for ${club.shortName}` }, { status: 404 });
    }

    const matchPageUrl = latest.pageUrl
      ? `https://www.fotmob.com${latest.pageUrl}`
      : `https://www.fotmob.com/match/${latest.id}`;

    // 2. Fetch match SSR for player stats & ratings
    const matchResp = await fetch(matchPageUrl, { headers: { 'User-Agent': UA } });
    if (!matchResp.ok) {
      return Response.json({ success: false, error: `Match page HTTP ${matchResp.status}` }, { status: 502 });
    }

    const matchData = extractNextData(await matchResp.text());
    const pageProps = matchData?.props?.pageProps || {};
    const header = pageProps?.header || {};
    const content = pageProps?.content || {};
    const lineup = content?.lineup || {};

    const homeTeam = header?.teams?.[0];
    const awayTeam = header?.teams?.[1];
    const isHome = Number(homeTeam?.id) === club.id;
    const teamSide = isHome ? lineup?.homeTeam : lineup?.awayTeam;
    const goalsConceded = Number(isHome ? awayTeam?.score : homeTeam?.score) || 0;
    const cleanSheet = goalsConceded === 0;
    const opponentName = String(isHome ? awayTeam?.name : homeTeam?.name) || 'Opponent';
    const scoreStr = `${homeTeam?.score ?? 0}-${awayTeam?.score ?? 0}`;
    const matchDate = String(latest?.status?.utcTime || header?.status?.utcTime || '');

    // Gather playerStats map from FotMob content.playerStats
    const playerStatsMap: Record<string, any> = content?.playerStats || {};

    // Collect starters + subs who appeared
    const allPlayers: any[] = [
      ...(Array.isArray(teamSide?.starters) ? teamSide.starters : []),
      ...(Array.isArray(teamSide?.subs) ? teamSide.subs : []),
    ];

    // Load known positions from fantasy_players for accuracy
    const dbPlayers = await env.DB.prepare(
      `SELECT id, position FROM fantasy_players WHERE club_id = ?`
    )
      .bind(club.id)
      .all<{ id: number; position: 'GK' | 'DEF' | 'MID' | 'FWD' }>();
    const posMap = new Map<number, 'GK' | 'DEF' | 'MID' | 'FWD'>();
    for (const r of dbPlayers.results || []) {
      posMap.set(r.id, r.position);
    }

    const stmts: D1PreparedStatement[] = [];
    let scoredCount = 0;

    for (const pl of allPlayers) {
      const pid = Number(pl?.id);
      if (!pid) continue;

      const pStat = playerStatsMap[String(pid)];
      const minutes =
        Number(pl?.performance?.minutesPlayed) ||
        extractPlayerStat(pStat?.stats, ['Minutes played']) ||
        (pl?.performance?.events?.length ? 15 : 0);

      // If starter with no explicit minutes listed, check subbed out or default 90
      const isStarter = Array.isArray(teamSide?.starters) && teamSide.starters.some((s: any) => Number(s?.id) === pid);
      const effectiveMins = minutes > 0 ? minutes : isStarter ? 90 : 0;
      if (effectiveMins <= 0) continue;

      // Goals, assists, cards from both performance.events and playerStats
      const events: any[] = Array.isArray(pl?.performance?.events) ? pl.performance.events : [];
      let goals = events.filter((e) => e?.type === 'goal').length;
      let assists = events.filter((e) => e?.type === 'assist').length;
      let yellowCards = events.filter((e) => e?.type === 'yellowCard').length;
      let redCards = events.filter((e) => e?.type === 'redCard' || e?.type === 'yellowRedCard').length;

      if (pStat?.stats) {
        if (goals === 0) goals = extractPlayerStat(pStat.stats, ['Goals']);
        if (assists === 0) assists = extractPlayerStat(pStat.stats, ['Assists']);
        if (yellowCards === 0) yellowCards = extractPlayerStat(pStat.stats, ['Yellow cards']);
        if (redCards === 0) redCards = extractPlayerStat(pStat.stats, ['Red cards']);
      }

      const ratingNum =
        Number(pl?.performance?.rating) ||
        extractPlayerStat(pStat?.stats, ['FotMob rating']) ||
        0;
      const rating = ratingNum > 0 ? Math.round(ratingNum * 10) / 10 : null;

      const position = posMap.get(pid) || mapFotmobPosition('', pl?.role || pl?.positionIdsDesc);
      const { points, breakdown } = calculateMatchPoints({
        position,
        minutes: effectiveMins,
        goals,
        assists,
        cleanSheet,
        yellowCards,
        redCards,
        rating,
      });

      stmts.push(
        env.DB.prepare(`
          INSERT INTO fantasy_scores (
            player_id, club_id, match_id, opponent, score_str, match_date,
            minutes, rating, goals, assists, clean_sheet, yellow_cards, red_cards,
            points, breakdown, updated_at
          )
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
          ON CONFLICT(player_id) DO UPDATE SET
            club_id = excluded.club_id,
            match_id = excluded.match_id,
            opponent = excluded.opponent,
            score_str = excluded.score_str,
            match_date = excluded.match_date,
            minutes = excluded.minutes,
            rating = excluded.rating,
            goals = excluded.goals,
            assists = excluded.assists,
            clean_sheet = excluded.clean_sheet,
            yellow_cards = excluded.yellow_cards,
            red_cards = excluded.red_cards,
            points = excluded.points,
            breakdown = excluded.breakdown,
            updated_at = CURRENT_TIMESTAMP
        `).bind(
          pid,
          club.id,
          String(latest.id),
          `${isHome ? 'vs' : '@'} ${opponentName}`,
          scoreStr,
          matchDate,
          effectiveMins,
          rating,
          goals,
          assists,
          cleanSheet ? 1 : 0,
          yellowCards,
          redCards,
          points,
          breakdown.join(', ')
        )
      );
      scoredCount++;
    }

    for (let i = 0; i < stmts.length; i += 50) {
      await env.DB.batch(stmts.slice(i, i + 50));
    }

    // Recalculate total_points for all saved squads
    const squadsRes = await env.DB.prepare(`SELECT username, player_ids, captain_id FROM fantasy_squads`).all<any>();
    const squadUpdates: D1PreparedStatement[] = [];
    for (const sq of squadsRes.results || []) {
      let pids: number[] = [];
      try {
        pids = JSON.parse(sq.player_ids || '[]');
      } catch {
        pids = [];
      }
      if (pids.length === 0) continue;
      const ph = pids.map(() => '?').join(',');
      const ptsRes = await env.DB.prepare(
        `SELECT player_id, points FROM fantasy_scores WHERE player_id IN (${ph})`
      )
        .bind(...pids)
        .all<{ player_id: number; points: number }>();

      const total = (ptsRes.results || []).reduce((acc, r) => {
        return acc + (r.player_id === sq.captain_id ? r.points * 2 : r.points);
      }, 0);

      squadUpdates.push(
        env.DB.prepare(`UPDATE fantasy_squads SET total_points = ?, updated_at = CURRENT_TIMESTAMP WHERE username = ?`).bind(
          total,
          sq.username
        )
      );
    }
    if (squadUpdates.length > 0) {
      await env.DB.batch(squadUpdates);
    }

    return Response.json({
      success: true,
      club: club.shortName,
      match: `${homeTeam?.name} ${scoreStr} ${awayTeam?.name}`,
      scoredPlayers: scoredCount,
    });
  } catch (err: any) {
    return Response.json({ success: false, error: err?.message || 'Failed to sync scores' }, { status: 500 });
  }
};
