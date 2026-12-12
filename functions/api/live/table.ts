import { Env } from '../../types';
import { resolveTeamLogo } from '../../services/clubCrests';

const FOTMOB_TABLE_MAP: Record<string, { id: number; slug: string }> = {
  'eng.1': { id: 47, slug: 'premier-league' },
  'esp.1': { id: 87, slug: 'laliga' },
  'ger.1': { id: 54, slug: 'bundesliga' },
  'ita.1': { id: 55, slug: 'serie-a' },
  'uefa.champions': { id: 42, slug: 'champions-league' },
  'ind.1': { id: 9478, slug: 'super-league' },
  'ind.2': { id: 8982, slug: 'i-league' },
};

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const url = new URL(context.request.url);
  const league = (url.searchParams.get('league') || 'eng.1').trim();
  const mapped = FOTMOB_TABLE_MAP[league];

  if (!mapped) {
    return Response.json(
      { success: false, error: `Unsupported FotMob league: ${league}` },
      { status: 404 }
    );
  }

  try {
    const res = await fetch(
      `https://www.fotmob.com/leagues/${mapped.id}/table/${mapped.slug}`,
      {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        },
      }
    );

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
        { success: false, error: 'FotMob __NEXT_DATA__ not found' },
        { status: 502 }
      );
    }

    const nextData = JSON.parse(nextDataMatch[1]) as any;
    const tableBlocks: any[] = nextData?.props?.pageProps?.table || [];
    const allRows: any[] = tableBlocks?.[0]?.data?.table?.all || [];

    if (!Array.isArray(allRows) || allRows.length === 0) {
      return Response.json(
        { success: false, error: 'FotMob standings empty' },
        { status: 404 }
      );
    }

    const rows = allRows.map((r: any, idx: number) => {
      const teamName = String(r.name || r.shortName || 'Club');
      const shortName = String(r.shortName || teamName);
      const teamId = String(r.id || idx);
      const fallbackLogo = r.id
        ? `https://images.fotmob.com/image_resources/logo/teamlogo/${r.id}.png`
        : '';
      const scoresStr = String(r.scoresStr || '');
      const [gfStr, gaStr] = scoresStr.split('-');

      return {
        rank: Number(r.idx) || idx + 1,
        teamId,
        name: teamName,
        shortName,
        logo: resolveTeamLogo(teamName, fallbackLogo),
        p: Number(r.played) || 0,
        w: Number(r.wins) || 0,
        d: Number(r.draws) || 0,
        l: Number(r.losses) || 0,
        gf: Number(gfStr) || 0,
        ga: Number(gaStr) || 0,
        gd: Number(r.goalConDiff) || 0,
        pts: Number(r.pts) || 0,
        qualColor: r.qualColor || undefined,
      };
    });

    return Response.json(
      {
        success: true,
        source: 'fotmob',
        league,
        rows,
      },
      {
        headers: {
          'Cache-Control': 'public, max-age=60',
        },
      }
    );
  } catch (err: any) {
    return Response.json(
      { success: false, error: err?.message || 'Failed to fetch FotMob standings' },
      { status: 500 }
    );
  }
};
