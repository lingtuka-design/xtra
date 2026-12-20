import { Env } from '../../types';

const BROWSER_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  Accept: 'application/json, text/plain, */*',
};

interface KnownTeam {
  id: string;
  name: string;
  slug: string;
  aliases: string[];
}

const KNOWN_TEAMS: KnownTeam[] = [
  // Premier League
  { id: '9825', name: 'Arsenal', slug: 'arsenal', aliases: ['arsenal', 'gunners', 'afc'] },
  { id: '10260', name: 'Manchester United', slug: 'manchester-united', aliases: ['manchester united', 'man utd', 'man united', 'mufc', 'united'] },
  { id: '8456', name: 'Manchester City', slug: 'manchester-city', aliases: ['manchester city', 'man city', 'mcfc', 'city'] },
  { id: '8650', name: 'Liverpool', slug: 'liverpool', aliases: ['liverpool', 'lfc', 'reds'] },
  { id: '8455', name: 'Chelsea', slug: 'chelsea', aliases: ['chelsea', 'cfc', 'blues'] },
  { id: '8586', name: 'Tottenham Hotspur', slug: 'tottenham-hotspur', aliases: ['tottenham', 'tottenham hotspur', 'spurs', 'thfc'] },
  { id: '10261', name: 'Newcastle United', slug: 'newcastle-united', aliases: ['newcastle', 'newcastle united', 'nufc'] },
  { id: '10252', name: 'Aston Villa', slug: 'aston-villa', aliases: ['aston villa', 'villa', 'avfc'] },
  { id: '10204', name: 'Brighton & Hove Albion', slug: 'brighton-hove-albion', aliases: ['brighton'] },
  { id: '8654', name: 'West Ham United', slug: 'west-ham-united', aliases: ['west ham', 'west ham united', 'hammers'] },
  { id: '8602', name: 'Wolverhampton Wanderers', slug: 'wolverhampton-wanderers', aliases: ['wolves', 'wolverhampton'] },
  { id: '9879', name: 'Fulham', slug: 'fulham', aliases: ['fulham'] },
  { id: '9937', name: 'Brentford', slug: 'brentford', aliases: ['brentford'] },
  { id: '9826', name: 'Crystal Palace', slug: 'crystal-palace', aliases: ['crystal palace', 'palace'] },
  { id: '8668', name: 'Everton', slug: 'everton', aliases: ['everton'] },
  { id: '10203', name: 'Nottingham Forest', slug: 'nottingham-forest', aliases: ['nottingham forest', 'nottm forest', 'forest'] },
  { id: '8678', name: 'AFC Bournemouth', slug: 'afc-bournemouth', aliases: ['bournemouth'] },
  { id: '8463', name: 'Leeds United', slug: 'leeds-united', aliases: ['leeds', 'leeds united'] },
  { id: '8191', name: 'Burnley', slug: 'burnley', aliases: ['burnley'] },
  { id: '8472', name: 'Sunderland', slug: 'sunderland', aliases: ['sunderland'] },
  { id: '8197', name: 'Leicester City', slug: 'leicester-city', aliases: ['leicester'] },
  { id: '8466', name: 'Southampton', slug: 'southampton', aliases: ['southampton'] },
  { id: '9902', name: 'Ipswich Town', slug: 'ipswich-town', aliases: ['ipswich'] },
  { id: '8669', name: 'Coventry City', slug: 'coventry-city', aliases: ['coventry'] },
  // La Liga
  { id: '8633', name: 'Real Madrid', slug: 'real-madrid', aliases: ['real madrid', 'madrid', 'rma'] },
  { id: '8634', name: 'Barcelona', slug: 'barcelona', aliases: ['barcelona', 'barca', 'fcb'] },
  { id: '9906', name: 'Atletico Madrid', slug: 'atletico-madrid', aliases: ['atletico madrid', 'atletico', 'atleti'] },
  { id: '8302', name: 'Sevilla', slug: 'sevilla', aliases: ['sevilla'] },
  { id: '8315', name: 'Athletic Club', slug: 'athletic-club', aliases: ['athletic club', 'athletic bilbao', 'bilbao'] },
  { id: '8560', name: 'Real Sociedad', slug: 'real-sociedad', aliases: ['real sociedad', 'sociedad'] },
  { id: '8603', name: 'Real Betis', slug: 'real-betis', aliases: ['real betis', 'betis'] },
  { id: '10205', name: 'Villarreal', slug: 'villarreal', aliases: ['villarreal'] },
  { id: '10267', name: 'Valencia', slug: 'valencia', aliases: ['valencia'] },
  // Serie A
  { id: '8636', name: 'Inter', slug: 'inter', aliases: ['inter', 'inter milan', 'internazionale'] },
  { id: '8564', name: 'AC Milan', slug: 'milan', aliases: ['ac milan', 'milan'] },
  { id: '9875', name: 'Napoli', slug: 'napoli', aliases: ['napoli'] },
  { id: '9885', name: 'Juventus', slug: 'juventus', aliases: ['juventus', 'juve'] },
  { id: '8686', name: 'Roma', slug: 'roma', aliases: ['roma', 'as roma'] },
  { id: '8543', name: 'Lazio', slug: 'lazio', aliases: ['lazio'] },
  { id: '8524', name: 'Atalanta', slug: 'atalanta', aliases: ['atalanta'] },
  // Bundesliga
  { id: '9823', name: 'Bayern Munich', slug: 'bayern-munich', aliases: ['bayern', 'bayern munich', 'fc bayern'] },
  { id: '9789', name: 'Borussia Dortmund', slug: 'borussia-dortmund', aliases: ['dortmund', 'borussia dortmund', 'bvb'] },
  { id: '8178', name: 'Bayer Leverkusen', slug: 'bayer-leverkusen', aliases: ['leverkusen', 'bayer leverkusen'] },
  { id: '178475', name: 'RB Leipzig', slug: 'rb-leipzig', aliases: ['leipzig', 'rb leipzig'] },
  { id: '9810', name: 'Eintracht Frankfurt', slug: 'eintracht-frankfurt', aliases: ['frankfurt', 'eintracht'] },
  { id: '10269', name: 'VfB Stuttgart', slug: 'vfb-stuttgart', aliases: ['stuttgart'] },
  // Ligue 1 & Europe
  { id: '9847', name: 'Paris Saint-Germain', slug: 'paris-saint-germain', aliases: ['psg', 'paris', 'paris saint-germain'] },
  { id: '8592', name: 'Marseille', slug: 'marseille', aliases: ['marseille', 'om'] },
  { id: '9829', name: 'Monaco', slug: 'monaco', aliases: ['monaco'] },
  { id: '9748', name: 'Lyon', slug: 'lyon', aliases: ['lyon'] },
  { id: '8593', name: 'Ajax', slug: 'ajax', aliases: ['ajax'] },
  { id: '9772', name: 'Benfica', slug: 'benfica', aliases: ['benfica'] },
  { id: '9773', name: 'FC Porto', slug: 'fc-porto', aliases: ['porto', 'fc porto'] },
  { id: '9768', name: 'Sporting CP', slug: 'sporting-cp', aliases: ['sporting'] },
  { id: '9925', name: 'Celtic', slug: 'celtic', aliases: ['celtic'] },
  { id: '8548', name: 'Rangers', slug: 'rangers', aliases: ['rangers'] },
  // Global Stars
  { id: '101918', name: 'Al Nassr', slug: 'al-nassr', aliases: ['al nassr', 'al-nassr', 'nassr'] },
  { id: '2529', name: 'Al Hilal', slug: 'al-hilal', aliases: ['al hilal', 'al-hilal', 'hilal'] },
  { id: '960720', name: 'Inter Miami', slug: 'inter-miami-cf', aliases: ['inter miami', 'miami'] },
  // ISL / Indian Football
  { id: '165180', name: 'Churchill Brothers', slug: 'churchill-brothers', aliases: ['churchill', 'churchill brothers'] },
  { id: '578353', name: 'Mohun Bagan SG', slug: 'mohun-bagan-sg', aliases: ['mohun bagan', 'mbsg'] },
  { id: '578350', name: 'East Bengal', slug: 'east-bengal', aliases: ['east bengal'] },
  { id: '578349', name: 'Bengaluru FC', slug: 'bengaluru-fc', aliases: ['bengaluru'] },
  { id: '578352', name: 'FC Goa', slug: 'fc-goa', aliases: ['fc goa', 'goa'] },
  { id: '578355', name: 'Kerala Blasters', slug: 'kerala-blasters', aliases: ['kerala blasters', 'kerala', 'kbfc'] },
  { id: '578354', name: 'Mumbai City', slug: 'mumbai-city', aliases: ['mumbai city', 'mumbai'] },
  { id: '578357', name: 'NorthEast United', slug: 'northeast-united', aliases: ['northeast', 'northeast united', 'neufc'] },
  { id: '1013426', name: 'Odisha FC', slug: 'odisha-fc', aliases: ['odisha'] },
  { id: '856625', name: 'Jamshedpur FC', slug: 'jamshedpur-fc', aliases: ['jamshedpur'] },
  { id: '578351', name: 'Chennaiyin FC', slug: 'chennaiyin-fc', aliases: ['chennaiyin'] },
];

function findKnownTeam(raw: string): KnownTeam | null {
  const q = raw.trim().toLowerCase();
  if (!q) return null;
  // Exact alias match first
  for (const t of KNOWN_TEAMS) {
    if (t.name.toLowerCase() === q || t.aliases.includes(q)) return t;
  }
  // Substring match
  for (const t of KNOWN_TEAMS) {
    if (t.name.toLowerCase().includes(q) || t.aliases.some((a) => a.includes(q) || (q.length >= 4 && q.includes(a)))) {
      return t;
    }
  }
  return null;
}

async function fetchTeamFixtures(team: KnownTeam): Promise<any[]> {
  const teamRes = await fetch(`https://www.fotmob.com/teams/${team.id}/overview/${team.slug}`, {
    headers: {
      'User-Agent': BROWSER_HEADERS['User-Agent'],
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'en-US,en;q=0.9',
    },
  });
  if (!teamRes.ok) return [];
  const teamHtml = await teamRes.text();
  const ndMatch = teamHtml.match(/<script\s+id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/i);
  if (!ndMatch?.[1]) return [];
  const teamNd = JSON.parse(ndMatch[1]) as any;
  const fbObj = teamNd?.props?.pageProps?.fallback || {};
  const teamKey = fbObj[`team-${team.id}`]
    ? `team-${team.id}`
    : Object.keys(fbObj).find((k) => k.startsWith('team-'));
  const allFixtures: any[] = teamKey ? (fbObj[teamKey]?.fixtures?.allFixtures?.fixtures || []) : [];
  return allFixtures.map((m) => ({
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
}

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

      // Avoid Turnstile-gated FotMob /api/data/search/suggest by resolving teams locally
      // and fetching FotMob SSR /teams/{id}/overview/{slug} pages (HTTP 200 OK).
      const vsParts = search.split(/\s+(?:vs\.?|v)\s+|\s*-\s*/i).map((p) => p.trim()).filter(Boolean);

      if (isVsQuery && vsParts.length >= 2) {
        const teamA = findKnownTeam(vsParts[0]);
        const teamB = findKnownTeam(vsParts[1]);
        const oppQuery = vsParts[1].toLowerCase();
        const primaryTeam = teamA || teamB;
        const targetQuery = teamA ? (teamB ? teamB.name.toLowerCase() : oppQuery) : vsParts[0].toLowerCase();

        if (!primaryTeam) {
          return Response.json(
            {
              success: false,
              error: `"${search}" team hming hriat loh a ni. Club lian hming (e.g. Arsenal, Real Madrid, Liverpool) type la.`,
            },
            { status: 404 }
          );
        }

        const fixtures = await fetchTeamFixtures(primaryTeam);
        const nowMs = Date.now();
        const matched = fixtures
          .filter((m) => {
            const h = m.homeTeam.toLowerCase();
            const a = m.awayTeam.toLowerCase();
            return (
              h.includes(targetQuery) ||
              a.includes(targetQuery) ||
              (teamB && (h.includes(teamB.name.toLowerCase().split(' ')[0]) || a.includes(teamB.name.toLowerCase().split(' ')[0])))
            );
          })
          .sort((a, b) => {
            const aPlayed = a.finished || a.started ? 1 : 0;
            const bPlayed = b.finished || b.started ? 1 : 0;
            if (aPlayed !== bPlayed) return bPlayed - aPlayed;
            const aDiff = a.matchDate ? Math.abs(nowMs - new Date(a.matchDate).getTime()) : Number.MAX_SAFE_INTEGER;
            const bDiff = b.matchDate ? Math.abs(nowMs - new Date(b.matchDate).getTime()) : Number.MAX_SAFE_INTEGER;
            return aDiff - bDiff;
          });

        return Response.json({ success: true, mode: 'vs', matches: matched.slice(0, 6) });
      }

      // Single team search (e.g. "Arsenal") -> return last 3 started/finished matches
      const topTeam = findKnownTeam(cleanedQuery);
      if (topTeam) {
        const fixtures = await fetchTeamFixtures(topTeam);
        const recent = fixtures
          .filter((m) => m.id && (m.finished || m.started))
          .sort((a, b) => new Date(b.matchDate || 0).getTime() - new Date(a.matchDate || 0).getTime())
          .slice(0, 3);

        if (recent.length > 0) {
          return Response.json({ success: true, mode: 'team_recent', team: topTeam.name, matches: recent });
        }
        return Response.json({ success: true, mode: 'team_recent', team: topTeam.name, matches: fixtures.slice(0, 3) });
      }

      return Response.json(
        {
          success: false,
          error: `"${search}" team hming hmuh a awm lo. Club lian hming (e.g. Arsenal, Man City, Real Madrid, Barcelona) type rawh.`,
        },
        { status: 404 }
      );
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
