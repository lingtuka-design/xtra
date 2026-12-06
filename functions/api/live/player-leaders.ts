import { Env } from '../../types';
import { resolveTeamLogo } from '../../services/clubCrests';

export interface PlayerLeaderItem {
  rank: number;
  name: string;
  teamName: string;
  teamLogo: string;
  matches: string;
  value: string;
  photoUrl: string;
}

function normalizeTeam(s: string): string {
  return (s || '')
    .toLowerCase()
    .replace(/\b(fc|afc|cf|sc|club|city|united|utd)\b/g, '')
    .replace(/[^a-z0-9]/g, '')
    .trim();
}

async function fetchFotmobPlayerPhoto(playerName: string, teamName: string): Promise<string> {
  if (!playerName) return '';
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(
      `https://www.fotmob.com/api/data/search/suggest?term=${encodeURIComponent(playerName)}&lang=en`,
      {
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          Accept: 'application/json, text/plain, */*',
        },
      }
    );
    clearTimeout(timer);
    if (!res.ok) return '';
    const groups = (await res.json()) as any[];
    if (!Array.isArray(groups)) return '';

    const candidates: any[] = [];
    for (const g of groups) {
      if (Array.isArray(g?.suggestions)) {
        for (const s of g.suggestions) {
          if (s?.type === 'player' && s?.id) {
            candidates.push(s);
          }
        }
      }
    }
    if (candidates.length === 0) return '';

    const targetTeam = normalizeTeam(teamName);
    const teamMatch = targetTeam
      ? candidates.find((c) => {
          const ct = normalizeTeam(c.teamName || '');
          return ct && (ct.includes(targetTeam) || targetTeam.includes(ct));
        })
      : null;

    const chosen = teamMatch || candidates[0];
    return `https://images.fotmob.com/image_resources/playerimages/${chosen.id}.png`;
  } catch {
    return '';
  }
}

const FOTMOB_LEAGUE_MAP: Record<string, { id: number; slug: string }> = {
  'eng.1': { id: 47, slug: 'premier-league' },
  'esp.1': { id: 87, slug: 'laliga' },
  'ger.1': { id: 54, slug: 'bundesliga' },
  'ita.1': { id: 55, slug: 'serie-a' },
  'uefa.champions': { id: 42, slug: 'champions-league' },
  'ind.1': { id: 9478, slug: 'super-league' },
  'ind.2': { id: 8984, slug: 'i-league' },
};

async function fetchFotmobLeagueLeaders(
  league: string,
  stat: string,
  limit: number
): Promise<PlayerLeaderItem[] | null> {
  const mapped = FOTMOB_LEAGUE_MAP[league];
  if (!mapped) return null;

  try {
    const browserHeaders = {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    };

    const pageRes = await fetch(
      `https://www.fotmob.com/leagues/${mapped.id}/stats/${mapped.slug}`,
      { headers: browserHeaders }
    );
    if (!pageRes.ok) return null;

    const html = await pageRes.text();
    const nextDataMatch = html.match(/<script\s+id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/i);
    if (!nextDataMatch?.[1]) return null;

    const nextData = JSON.parse(nextDataMatch[1]) as any;
    const playerStats: any[] = nextData?.props?.pageProps?.stats?.players || [];
    if (!Array.isArray(playerStats) || playerStats.length === 0) return null;

    const targetStatGroup =
      stat === 'assists'
        ? playerStats.find(
            (g) =>
              String(g?.fetchAllUrl || '').endsWith('/goal_assist.json') ||
              String(g?.header || '').toLowerCase() === 'assists'
          )
        : playerStats.find(
            (g) =>
              String(g?.fetchAllUrl || '').endsWith('/goals.json') ||
              String(g?.header || '').toLowerCase().includes('top scorer')
          );

    const fetchAllUrl = targetStatGroup?.fetchAllUrl;
    if (fetchAllUrl) {
      const statsRes = await fetch(fetchAllUrl, {
        headers: {
          'User-Agent': browserHeaders['User-Agent'],
          Accept: 'application/json, text/plain, */*',
        },
      });
      if (statsRes.ok) {
        const statsData = (await statsRes.json()) as any;
        const statList: any[] = statsData?.TopLists?.[0]?.StatList || [];
        if (Array.isArray(statList) && statList.length > 0) {
          return statList.slice(0, limit).map((item, idx) => {
            const playerId = item.ParticiantId ?? item.ParticipantId;
            const teamName = item.TeamName || '';
            const fallbackLogo = item.TeamId
              ? `https://images.fotmob.com/image_resources/logo/teamlogo/${item.TeamId}.png`
              : '';
            return {
              rank: idx + 1,
              name: item.ParticipantName || 'Player',
              teamName,
              teamLogo: resolveTeamLogo(teamName, fallbackLogo),
              matches: item.MatchesPlayed !== undefined && item.MatchesPlayed !== null ? String(item.MatchesPlayed) : '-',
              value: String(Math.round(Number(item.StatValue || 0))),
              photoUrl: playerId ? `https://images.fotmob.com/image_resources/playerimages/${playerId}.png` : '',
            };
          });
        }
      }
    }

    // Fallback to topThree from pageProps if fetchAllUrl failed
    const topThree: any[] = targetStatGroup?.topThree || [];
    if (Array.isArray(topThree) && topThree.length > 0) {
      return topThree.slice(0, limit).map((item, idx) => {
        const teamName = item.teamName || '';
        const fallbackLogo = item.teamId
          ? `https://images.fotmob.com/image_resources/logo/teamlogo/${item.teamId}.png`
          : '';
        return {
          rank: idx + 1,
          name: item.name || 'Player',
          teamName,
          teamLogo: resolveTeamLogo(teamName, fallbackLogo),
          matches: '-',
          value: String(Math.round(Number(item.value ?? item.stat?.value ?? 0))),
          photoUrl: item.id ? `https://images.fotmob.com/image_resources/playerimages/${item.id}.png` : '',
        };
      });
    }

    return null;
  } catch {
    return null;
  }
}

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const url = new URL(context.request.url);
  const league = (url.searchParams.get('league') || 'eng.1').trim();
  const stat = (url.searchParams.get('stat') || 'goals').toLowerCase();
  const limit = Math.min(Math.max(parseInt(url.searchParams.get('limit') || '10', 10) || 10, 1), 15);

  try {
    // Primary: FotMob live season stats (updates immediately after matches, unlike ESPN which lags)
    const fotmobPlayers = await fetchFotmobLeagueLeaders(league, stat, limit);
    if (fotmobPlayers && fotmobPlayers.length > 0) {
      return Response.json(
        {
          success: true,
          source: 'fotmob',
          league,
          stat,
          players: fotmobPlayers,
        },
        {
          headers: {
            'Cache-Control': 'public, max-age=60',
          },
        }
      );
    }

    // Fallback: ESPN statistics
    const res = await fetch(
      `https://site.api.espn.com/apis/site/v2/sports/soccer/${encodeURIComponent(league)}/statistics`,
      {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        },
      }
    );

    if (!res.ok) {
      return Response.json(
        { success: false, error: `ESPN statistics returned HTTP ${res.status}` },
        { status: res.status }
      );
    }

    const data = (await res.json()) as any;
    const categories: any[] = Array.isArray(data?.stats) ? data.stats : [];

    const targetCat =
      stat === 'assists'
        ? categories.find((c) => c.name === 'assistsLeaders' || (c.displayName || '').toLowerCase().includes('assist'))
        : categories.find((c) => c.name === 'goalsLeaders' || (c.displayName || '').toLowerCase().includes('goal'));

    const rawLeaders: any[] = Array.isArray(targetCat?.leaders) ? targetCat.leaders.slice(0, limit) : [];

    const players: PlayerLeaderItem[] = await Promise.all(
      rawLeaders.map(async (entry, idx) => {
        const ath = entry?.athlete || {};
        const name = ath.displayName || ath.fullName || ath.shortName || 'Player';
        const teamName = ath.team?.shortDisplayName || ath.team?.displayName || ath.team?.name || '';
        const rawLogo = ath.team?.logos?.[0]?.href || '';
        const teamLogo = resolveTeamLogo(ath.team?.displayName || teamName, rawLogo);

        // Parse displayValue like "Matches: 13, Goals: 11" or value
        const dv = String(entry?.displayValue || '');
        const matchesMatch = dv.match(/Matches:\s*(\d+)/i);
        const matches = matchesMatch ? matchesMatch[1] : '-';
        const value = entry?.value !== undefined && entry?.value !== null
          ? String(Math.round(Number(entry.value)))
          : (dv.match(/(?:Goals|Assists):\s*(\d+)/i)?.[1] || '0');

        const photoUrl = await fetchFotmobPlayerPhoto(name, teamName);

        return {
          rank: idx + 1,
          name,
          teamName,
          teamLogo,
          matches,
          value,
          photoUrl,
        };
      })
    );

    return Response.json(
      {
        success: true,
        league,
        stat,
        players,
      },
      {
        headers: {
          'Cache-Control': 'public, max-age=300',
        },
      }
    );
  } catch (err: any) {
    return Response.json(
      { success: false, error: err.message || 'Failed to fetch player leaders' },
      { status: 500 }
    );
  }
};
