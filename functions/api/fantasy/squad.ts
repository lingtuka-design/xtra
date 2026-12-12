import { CLUB_MAP, FANTASY_CONFIG } from './_clubs';
import { ensureFantasySchema, FantasyEnv } from './_db';

export const onRequestGet: PagesFunction<FantasyEnv> = async ({ request, env }) => {
  try {
    await ensureFantasySchema(env.DB);
    const url = new URL(request.url);
    const username = (url.searchParams.get('username') || 'admin').trim().toLowerCase();

    const row = await env.DB.prepare(
      `SELECT * FROM fantasy_squads WHERE username = ?`
    )
      .bind(username)
      .first<any>();

    if (!row) {
      return Response.json({
        success: true,
        squad: null,
        config: FANTASY_CONFIG,
      });
    }

    let playerIds: number[] = [];
    try {
      playerIds = JSON.parse(row.player_ids || '[]');
    } catch {
      playerIds = [];
    }

    let players: any[] = [];
    if (playerIds.length > 0) {
      const placeholders = playerIds.map(() => '?').join(',');
      const res = await env.DB.prepare(`
        SELECT p.*,
               s.points AS gw_points,
               s.breakdown AS gw_breakdown,
               s.opponent AS gw_opponent,
               s.score_str AS gw_score,
               s.rating AS gw_rating,
               s.goals AS gw_goals,
               s.assists AS gw_assists,
               s.minutes AS gw_minutes
        FROM fantasy_players p
        LEFT JOIN fantasy_scores s ON s.player_id = p.id
        WHERE p.id IN (${placeholders})
      `)
        .bind(...playerIds)
        .all();
      players = res.results || [];
    }

    // Recompute live total points (Captain 2x)
    const totalPoints = players.reduce((acc, p) => {
      const pts = Number(p.gw_points || 0);
      return acc + (p.id === row.captain_id ? pts * 2 : pts);
    }, 0);

    return Response.json({
      success: true,
      config: FANTASY_CONFIG,
      squad: {
        username: row.username,
        team_name: row.team_name,
        formation: row.formation,
        player_ids: playerIds,
        captain_id: row.captain_id,
        budget_spent: row.budget_spent,
        total_points: totalPoints,
        players,
        updated_at: row.updated_at,
      },
    });
  } catch (err: any) {
    return Response.json({ success: false, error: err?.message || 'Failed to load squad' }, { status: 500 });
  }
};

export const onRequestPost: PagesFunction<FantasyEnv> = async ({ request, env }) => {
  try {
    await ensureFantasySchema(env.DB);
    const body = (await request.json()) as {
      username?: string;
      team_name?: string;
      formation?: string;
      player_ids?: number[];
      captain_id?: number;
    };

    const username = (body.username || 'admin').trim().toLowerCase();
    const teamName = (body.team_name || `${username}'s VII`).trim().slice(0, 40);
    const formation = body.formation && FANTASY_CONFIG.FORMATIONS[body.formation]
      ? body.formation
      : '1-2-2-2';
    const playerIds = Array.isArray(body.player_ids)
      ? Array.from(new Set(body.player_ids.map((n) => Number(n)).filter((n) => Number.isFinite(n) && n > 0)))
      : [];

    if (playerIds.length !== FANTASY_CONFIG.SQUAD_SIZE) {
      return Response.json(
        { success: false, error: `Player ${FANTASY_CONFIG.SQUAD_SIZE} chiah thlan a ngai (tunah ${playerIds.length}).` },
        { status: 400 }
      );
    }

    const placeholders = playerIds.map(() => '?').join(',');
    const { results } = await env.DB.prepare(
      `SELECT p.*, s.points AS gw_points
       FROM fantasy_players p
       LEFT JOIN fantasy_scores s ON s.player_id = p.id
       WHERE p.id IN (${placeholders})`
    )
      .bind(...playerIds)
      .all<any>();

    const players = results || [];
    if (players.length !== FANTASY_CONFIG.SQUAD_SIZE) {
      return Response.json(
        { success: false, error: 'Player ṭhenkhat database-ah hmuh zawh loh a awm.' },
        { status: 400 }
      );
    }

    // Validate formation counts
    const req = FANTASY_CONFIG.FORMATIONS[formation];
    const counts: Record<string, number> = { GK: 0, DEF: 0, MID: 0, FWD: 0 };
    const clubCounts: Record<number, number> = {};
    let budgetSpent = 0;

    for (const p of players) {
      counts[p.position] = (counts[p.position] || 0) + 1;
      clubCounts[p.club_id] = (clubCounts[p.club_id] || 0) + 1;
      budgetSpent += Number(p.price || 0);
    }

    budgetSpent = Math.round(budgetSpent * 10) / 10;

    if (
      counts.GK !== req.GK ||
      counts.DEF !== req.DEF ||
      counts.MID !== req.MID ||
      counts.FWD !== req.FWD
    ) {
      return Response.json(
        {
          success: false,
          error: `Formation ${formation} a dik lo: GK ${counts.GK}/${req.GK}, DEF ${counts.DEF}/${req.DEF}, MID ${counts.MID}/${req.MID}, FWD ${counts.FWD}/${req.FWD}`,
        },
        { status: 400 }
      );
    }

    if (budgetSpent > FANTASY_CONFIG.BUDGET) {
      return Response.json(
        { success: false, error: `Budget a pel (£${budgetSpent.toFixed(1)}M / £${FANTASY_CONFIG.BUDGET.toFixed(1)}M).` },
        { status: 400 }
      );
    }

    for (const [clubIdStr, count] of Object.entries(clubCounts)) {
      if (count > FANTASY_CONFIG.MAX_PER_CLUB) {
        const clubName = CLUB_MAP.get(Number(clubIdStr))?.shortName || clubIdStr;
        return Response.json(
          { success: false, error: `${clubName} aṭangin max ${FANTASY_CONFIG.MAX_PER_CLUB} players chiah thlan theih.` },
          { status: 400 }
        );
      }
    }

    const captainId = playerIds.includes(Number(body.captain_id))
      ? Number(body.captain_id)
      : playerIds[0];

    const totalPoints = players.reduce((acc, p) => {
      const pts = Number(p.gw_points || 0);
      return acc + (p.id === captainId ? pts * 2 : pts);
    }, 0);

    await env.DB.prepare(`
      INSERT INTO fantasy_squads (username, team_name, formation, player_ids, captain_id, budget_spent, total_points, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
      ON CONFLICT(username) DO UPDATE SET
        team_name = excluded.team_name,
        formation = excluded.formation,
        player_ids = excluded.player_ids,
        captain_id = excluded.captain_id,
        budget_spent = excluded.budget_spent,
        total_points = excluded.total_points,
        updated_at = CURRENT_TIMESTAMP
    `)
      .bind(username, teamName, formation, JSON.stringify(playerIds), captainId, budgetSpent, totalPoints)
      .run();

    return Response.json({
      success: true,
      message: 'Squad save fel a ni e!',
      budget_spent: budgetSpent,
      total_points: totalPoints,
      captain_id: captainId,
    });
  } catch (err: any) {
    return Response.json({ success: false, error: err?.message || 'Failed to save squad' }, { status: 500 });
  }
};
