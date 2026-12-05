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

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const url = new URL(context.request.url);
  const league = (url.searchParams.get('league') || 'eng.1').trim();
  const stat = (url.searchParams.get('stat') || 'goals').toLowerCase();
  const limit = Math.min(Math.max(parseInt(url.searchParams.get('limit') || '10', 10) || 10, 1), 15);

  try {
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
