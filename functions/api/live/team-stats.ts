import { Env } from '../../types';

const BROWSER_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  Accept: 'application/json, text/plain, */*',
};

function shortPlayerLabel(p: any): string {
  const name = String(p?.name || p?.lastName || '').trim();
  const last = String(p?.lastName || '').trim();
  if (!name) return 'Player';
  // Match FotMob style: usually lastName, or firstName if single word
  if (last && last.length >= 2) {
    // Special case: Brazilian/single-name players like Alisson Becker -> Alisson
    if (/^(alisson|ederson|fabinho|casemiro|rodrygo|vinicius|raphinha|richarlison|gabriel|marquinhos|militao|danilo|joelinton|savinho|endrick|estevão|estevao)$/i.test(String(p?.firstName || ''))) {
      return String(p.firstName);
    }
    return last;
  }
  const parts = name.split(/\s+/);
  return parts[parts.length - 1] || name;
}

function parseTeamBlock(t: any, isAway: boolean) {
  const parsePlayer = (p: any) => {
    const ratingRaw = p?.performance?.rating;
    const rating =
      ratingRaw !== undefined && ratingRaw !== null && Number(ratingRaw) > 0
        ? Number(ratingRaw).toFixed(1)
        : '';

    const events: any[] = Array.isArray(p?.performance?.events) ? p.performance.events : [];
    const goals = events.filter((e) => String(e?.type || '').toLowerCase().includes('goal') && !String(e?.type || '').toLowerCase().includes('own')).length;
    const yellowCard = events.some((e) => String(e?.type || '').toLowerCase() === 'yellowcard');
    const redCard = events.some((e) => String(e?.type || '').toLowerCase().includes('redcard'));

    const subOutMin =
      p?.performance?.substitutionEvents?.find((e: any) => e?.type === 'subOut')?.time ||
      p?.substitutionEvents?.find((e: any) => e?.type === 'subOut')?.time ||
      null;

    // FotMob provides horizontalLayout x in [0.1 .. 0.87] independently for EACH team (GK=0.1, ST=0.87).
    // Map Home into LEFT half [0.02 .. 0.48] and Away (mirrored X & Y) into RIGHT half [0.52 .. 0.98].
    const hl = p?.horizontalLayout || {};
    const vl = p?.verticalLayout || {};

    const rawX = typeof hl.x === 'number' ? hl.x : 0.5;
    const rawY = typeof hl.y === 'number' ? hl.y : 0.5;

    const hx = isAway ? 0.98 - rawX * 0.46 : 0.02 + rawX * 0.46;
    const hy = isAway ? 0.06 + (1 - rawY) * 0.88 : 0.06 + rawY * 0.88;

    return {
      id: p?.id ? String(p.id) : '',
      name: String(p?.name || 'Player'),
      shortName: shortPlayerLabel(p),
      shirtNumber: p?.shirtNumber ? String(p.shirtNumber) : '',
      rating,
      isCaptain: Boolean(p?.isCaptain || p?.role === 'captain'),
      goals,
      yellowCard,
      redCard,
      subOutMin: subOutMin ? String(subOutMin) : null,
      photoUrl: p?.id ? `https://images.fotmob.com/image_resources/playerimages/${p.id}.png` : '',
      hx,
      hy,
      vx: typeof vl.x === 'number' ? vl.x : 0.5,
      vy: typeof vl.y === 'number' ? vl.y : 0.5,
    };
  };

  const coach = t?.coach || null;
  return {
    id: t?.id ? String(t.id) : '',
    name: String(t?.name || 'Team'),
    logo: t?.id ? `https://images.fotmob.com/image_resources/logo/teamlogo/${t.id}.png` : '',
    formation: String(t?.formation || ''),
    rating: t?.rating !== undefined && t?.rating !== null ? Number(t.rating).toFixed(1) : '',
    coach: coach
      ? {
          id: coach.id ? String(coach.id) : '',
          name: String(coach.name || ''),
          photoUrl: coach.id
            ? `https://images.fotmob.com/image_resources/playerimages/${coach.id}.png`
            : '',
        }
      : null,
    starters: (t?.starters || []).map(parsePlayer),
    subs: (t?.subs || [])
      .filter((p: any) => p?.performance?.rating)
      .map(parsePlayer),
  };
}

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const url = new URL(context.request.url);
  const matchId = (url.searchParams.get('matchId') || '').trim();
  const search = (url.searchParams.get('search') || '').trim();

  try {
    // Mode 1: Fetch full pitch lineup + ratings for a specific FotMob matchId
    if (matchId) {
      const res = await fetch(`https://www.fotmob.com/match/${encodeURIComponent(matchId)}`, {
        headers: {
          'User-Agent': BROWSER_HEADERS['User-Agent'],
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9',
        },
      });

      if (!res.ok) {
        return Response.json(
          { success: false, error: `FotMob returned HTTP ${res.status}` },
          { status: res.status }
        );
      }

      const html = await res.text();
      const nextDataMatch = html.match(/<script\s+id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/i);
      if (!nextDataMatch?.[1]) {
        return Response.json(
          { success: false, error: 'FotMob match data not found' },
          { status: 502 }
        );
      }

      const nd = JSON.parse(nextDataMatch[1]) as any;
      const pp = nd?.props?.pageProps || {};
      const content = pp?.content || {};
      const header = pp?.header || {};
      const general = pp?.general || {};
      const lineup = content?.lineup || {};

      if (!lineup?.homeTeam?.starters?.length && !lineup?.awayTeam?.starters?.length) {
        return Response.json(
          { success: false, error: 'He match atan hian FotMob lineup/ratings a la awm lo.' },
          { status: 404 }
        );
      }

      const headerTeams: any[] = header?.teams || [];
      const homeScore =
        headerTeams[0]?.score !== undefined && headerTeams[0]?.score !== null
          ? String(headerTeams[0].score)
          : '';
      const awayScore =
        headerTeams[1]?.score !== undefined && headerTeams[1]?.score !== null
          ? String(headerTeams[1].score)
          : '';

      const statusText =
        header?.status?.reason?.short ||
        (header?.status?.finished ? 'FT' : header?.status?.started ? 'LIVE' : 'VS');

      const potmRaw = content?.matchFacts?.playerOfTheMatch;
      const potm = potmRaw?.name?.fullName
        ? {
            name: String(potmRaw.name.fullName),
            rating: potmRaw?.rating?.num ? Number(potmRaw.rating.num).toFixed(1) : '',
            teamName: String(potmRaw.teamName || ''),
          }
        : null;

      return Response.json(
        {
          success: true,
          matchId,
          leagueName: String(general?.leagueName || ''),
          matchDate: String(general?.matchTimeUTCDate || ''),
          statusText,
          homeScore,
          awayScore,
          potm,
          homeTeam: parseTeamBlock(lineup.homeTeam, false),
          awayTeam: parseTeamBlock(lineup.awayTeam, true),
        },
        {
          headers: {
            'Cache-Control': 'public, max-age=30',
          },
        }
      );
    }

    // Mode 2: Search FotMob matches (single team -> last 3 matches; "A vs B" -> exact match)
    if (search) {
      const isVsQuery = /\bvs\.?\b|\bv\b|\s-\s/i.test(search);
      const cleanedQuery = search
        .replace(/\bvs\.?\b/gi, ' ')
        .replace(/\s+-\s+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

      const suggestRes = await fetch(
        `https://www.fotmob.com/api/data/search/suggest?term=${encodeURIComponent(cleanedQuery)}&lang=en`,
        { headers: BROWSER_HEADERS }
      );
      if (!suggestRes.ok) {
        return Response.json(
          { success: false, error: `FotMob search returned HTTP ${suggestRes.status}` },
          { status: suggestRes.status }
        );
      }

      const groups = (await suggestRes.json()) as any[];
      let topTeam: { id: string; name: string } | null = null;
      const seen = new Set<string>();
      const matches: any[] = [];

      if (Array.isArray(groups)) {
        for (const g of groups) {
          for (const s of g?.suggestions || []) {
            if (!topTeam && s?.type === 'team' && s?.id) {
              topTeam = { id: String(s.id), name: String(s.name || 'team') };
            }
            if (s?.type !== 'match' || !s?.id) continue;
            const id = String(s.id);
            if (seen.has(id)) continue;
            seen.add(id);
            matches.push({
              id,
              homeTeam: String(s.homeTeamName || 'Home'),
              awayTeam: String(s.awayTeamName || 'Away'),
              homeLogo: s.homeTeamId
                ? `https://images.fotmob.com/image_resources/logo/teamlogo/${s.homeTeamId}.png`
                : '',
              awayLogo: s.awayTeamId
                ? `https://images.fotmob.com/image_resources/logo/teamlogo/${s.awayTeamId}.png`
                : '',
              leagueName: String(s.leagueName || ''),
              matchDate: String(s.matchDate || ''),
              scoreStr: s.status?.scoreStr ? String(s.status.scoreStr) : '',
              finished: Boolean(s.status?.finished),
              started: Boolean(s.status?.started),
              statusShort: String(s.status?.reason?.short || (s.status?.finished ? 'FT' : s.status?.started ? 'LIVE' : '')),
            });
          }
        }
      }

      // If single team search (not "A vs B"), fetch team's last 3 started/finished matches
      if (!isVsQuery && topTeam) {
        try {
          const slug = topTeam.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'team';
          const teamRes = await fetch(`https://www.fotmob.com/teams/${topTeam.id}/overview/${slug}`, {
            headers: {
              'User-Agent': BROWSER_HEADERS['User-Agent'],
              Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
              'Accept-Language': 'en-US,en;q=0.9',
            },
          });
          if (teamRes.ok) {
            const teamHtml = await teamRes.text();
            const ndMatch = teamHtml.match(/<script\s+id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/i);
            if (ndMatch?.[1]) {
              const teamNd = JSON.parse(ndMatch[1]) as any;
              const fbObj = teamNd?.props?.pageProps?.fallback || {};
              const teamKey = fbObj[`team-${topTeam.id}`] ? `team-${topTeam.id}` : Object.keys(fbObj).find((k) => k.startsWith('team-'));
              const allFixtures: any[] = teamKey ? (fbObj[teamKey]?.fixtures?.allFixtures?.fixtures || []) : [];
              const played = allFixtures
                .filter((m) => m?.id && (m?.status?.finished || m?.status?.started))
                .sort((a, b) => new Date(b?.status?.utcTime || 0).getTime() - new Date(a?.status?.utcTime || 0).getTime())
                .slice(0, 3);

              if (played.length > 0) {
                const recent = played.map((m) => ({
                  id: String(m.id),
                  homeTeam: String(m.home?.name || 'Home'),
                  awayTeam: String(m.away?.name || 'Away'),
                  homeLogo: m.home?.id ? `https://images.fotmob.com/image_resources/logo/teamlogo/${m.home.id}.png` : '',
                  awayLogo: m.away?.id ? `https://images.fotmob.com/image_resources/logo/teamlogo/${m.away.id}.png` : '',
                  leagueName: String(m.tournament?.name || ''),
                  matchDate: String(m.status?.utcTime || ''),
                  scoreStr: m.status?.scoreStr ? String(m.status.scoreStr) : '',
                  finished: Boolean(m.status?.finished),
                  started: Boolean(m.status?.started),
                  statusShort: String(m.status?.reason?.short || (m.status?.finished ? 'FT' : m.status?.started ? 'LIVE' : '')),
                }));
                return Response.json({ success: true, mode: 'team_recent', team: topTeam.name, matches: recent });
              }
            }
          }
        } catch {}
      }

      // Sort "A vs B" / fallback results: started/finished closest to now first
      const nowMs = Date.now();
      matches.sort((a, b) => {
        const aPlayed = a.finished || a.started ? 1 : 0;
        const bPlayed = b.finished || b.started ? 1 : 0;
        if (aPlayed !== bPlayed) return bPlayed - aPlayed;
        const aDiff = a.matchDate ? Math.abs(nowMs - new Date(a.matchDate).getTime()) : Number.MAX_SAFE_INTEGER;
        const bDiff = b.matchDate ? Math.abs(nowMs - new Date(b.matchDate).getTime()) : Number.MAX_SAFE_INTEGER;
        return aDiff - bDiff;
      });

      return Response.json({ success: true, matches: matches.slice(0, 6) });
    }

    return Response.json(
      { success: false, error: 'Provide ?search=... or ?matchId=...' },
      { status: 400 }
    );
  } catch (err: any) {
    return Response.json(
      { success: false, error: err?.message || 'Failed to fetch FotMob team stats' },
      { status: 500 }
    );
  }
};
