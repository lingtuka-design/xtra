import { CLUB_MAP, FANTASY_CLUBS } from './_clubs';
import {
  computePlayerPrice,
  ensureFantasySchema,
  extractNextData,
  FantasyEnv,
  mapFotmobPosition,
} from './_db';

export const onRequestGet: PagesFunction<FantasyEnv> = async ({ request, env }) => {
  try {
    await ensureFantasySchema(env.DB);
    const url = new URL(request.url);
    const clubId = url.searchParams.get('club_id');
    const pos = url.searchParams.get('position');
    const search = (url.searchParams.get('search') || '').trim().toLowerCase();

    const clauses: string[] = [];
    const binds: any[] = [];

    if (clubId && Number(clubId) > 0) {
      clauses.push('p.club_id = ?');
      binds.push(Number(clubId));
    }
    if (pos && ['GK', 'DEF', 'MID', 'FWD'].includes(pos.toUpperCase())) {
      clauses.push('p.position = ?');
      binds.push(pos.toUpperCase());
    }
    if (search) {
      clauses.push('(LOWER(p.name) LIKE ? OR LOWER(p.club_name) LIKE ? OR LOWER(p.club_short) LIKE ?)');
      const like = `%${search}%`;
      binds.push(like, like, like);
    }

    const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const sql = `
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
      ${where}
      ORDER BY p.price DESC, COALESCE(p.rating, 0) DESC, p.name ASC
    `;

    const res = await env.DB.prepare(sql).bind(...binds).all<any>();
    const countsRes = await env.DB.prepare(
      `SELECT club_id, COUNT(*) AS cnt FROM fantasy_players GROUP BY club_id`
    ).all<{ club_id: number; cnt: number }>();

    const countMap = new Map<number, number>();
    for (const row of countsRes.results || []) {
      countMap.set(row.club_id, row.cnt);
    }

    const clubs = FANTASY_CLUBS.map((c) => ({
      ...c,
      playerCount: countMap.get(c.id) || 0,
    }));

    return Response.json({
      success: true,
      clubs,
      players: res.results || [],
      totalPlayers: (res.results || []).length,
    });
  } catch (err: any) {
    return Response.json({ success: false, error: err?.message || 'Failed to load players' }, { status: 500 });
  }
};

export const onRequestPost: PagesFunction<FantasyEnv> = async ({ request, env }) => {
  try {
    await ensureFantasySchema(env.DB);
    const body = (await request.json().catch(() => ({}))) as { club_id?: number };
    const clubId = Number(body.club_id);

    const club = CLUB_MAP.get(clubId);
    if (!club) {
      return Response.json({ success: false, error: 'Invalid club_id' }, { status: 400 });
    }

    const url = `https://www.fotmob.com/teams/${club.id}/squad/${club.slug}`;
    const resp = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml',
      },
    });

    if (!resp.ok) {
      return Response.json({ success: false, error: `FotMob returned HTTP ${resp.status} for ${club.shortName}` }, { status: 502 });
    }

    const html = await resp.text();
    const nextData = extractNextData(html);
    const fallback = nextData?.props?.pageProps?.fallback?.[`team-${club.id}`];
    const groups: any[] = fallback?.squad?.squad || [];

    if (!Array.isArray(groups) || groups.length === 0) {
      return Response.json({ success: false, error: `No squad data found for ${club.shortName}` }, { status: 502 });
    }

    const stmts: D1PreparedStatement[] = [];
    let count = 0;

    for (const group of groups) {
      const title = String(group?.title || '').toLowerCase();
      if (title === 'coach' || title.includes('manager')) continue;
      const members: any[] = Array.isArray(group?.members) ? group.members : [];

      for (const m of members) {
        const pid = Number(m?.id);
        const name = String(m?.name || '').trim();
        if (!pid || !name) continue;

        const pos = mapFotmobPosition(title, m?.role?.key || m?.role?.fallback);
        const rating = typeof m?.rating === 'number' ? Math.round(m.rating * 100) / 100 : null;
        const goals = Number(m?.goals || 0);
        const assists = Number(m?.assists || 0);
        const transferValue = typeof m?.transferValue === 'number' ? m.transferValue : null;
        const price = computePlayerPrice(pos, rating, goals, assists, transferValue);
        const imageUrl = `https://images.fotmob.com/image_resources/playerimages/${pid}.png`;
        const shirtNumber = Number.isFinite(Number(m?.shirtNumber)) ? Number(m.shirtNumber) : null;
        const role = String(m?.positionIdsDesc || m?.role?.fallback || pos).slice(0, 24);

        stmts.push(
          env.DB.prepare(`
            INSERT INTO fantasy_players (
              id, club_id, club_name, club_short, club_logo, league_code,
              name, position, role, shirt_number, rating, goals, assists, price, image_url, updated_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
            ON CONFLICT(id) DO UPDATE SET
              club_id = excluded.club_id,
              club_name = excluded.club_name,
              club_short = excluded.club_short,
              club_logo = excluded.club_logo,
              league_code = excluded.league_code,
              name = excluded.name,
              position = excluded.position,
              role = excluded.role,
              shirt_number = excluded.shirt_number,
              rating = excluded.rating,
              goals = excluded.goals,
              assists = excluded.assists,
              price = excluded.price,
              image_url = excluded.image_url,
              updated_at = CURRENT_TIMESTAMP
          `).bind(
            pid,
            club.id,
            club.name,
            club.shortName,
            club.logo,
            club.leagueCode,
            name,
            pos,
            role,
            shirtNumber,
            rating,
            goals,
            assists,
            price,
            imageUrl
          )
        );
        count++;
      }
    }

    // D1 batch limit is generous, split into chunks of 50 to be safe
    for (let i = 0; i < stmts.length; i += 50) {
      await env.DB.batch(stmts.slice(i, i + 50));
    }

    return Response.json({
      success: true,
      club: club.shortName,
      syncedCount: count,
    });
  } catch (err: any) {
    return Response.json({ success: false, error: err?.message || 'Failed to sync squad' }, { status: 500 });
  }
};
