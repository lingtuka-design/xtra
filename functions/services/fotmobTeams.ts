export interface KnownTeam {
  id: string;
  name: string;
  slug: string;
  aliases: string[];
}

export const KNOWN_TEAMS: KnownTeam[] = [
  // Premier League
  { id: '9825', name: 'Arsenal', slug: 'arsenal', aliases: ['arsenal', 'gunners', 'afc'] },
  { id: '10260', name: 'Manchester United', slug: 'manchester-united', aliases: ['manchester united', 'man utd', 'man united', 'mufc', 'united'] },
  { id: '8456', name: 'Manchester City', slug: 'manchester-city', aliases: ['manchester city', 'man city', 'mcfc', 'city'] },
  { id: '8650', name: 'Liverpool', slug: 'liverpool', aliases: ['liverpool', 'lfc', 'reds'] },
  { id: '8455', name: 'Chelsea', slug: 'chelsea', aliases: ['chelsea', 'cfc', 'blues'] },
  { id: '8586', name: 'Tottenham Hotspur', slug: 'tottenham-hotspur', aliases: ['tottenham', 'tottenham hotspur', 'spurs', 'thfc'] },
  { id: '10261', name: 'Newcastle United', slug: 'newcastle-united', aliases: ['newcastle', 'newcastle united', 'nufc'] },
  { id: '10252', name: 'Aston Villa', slug: 'aston-villa', aliases: ['aston villa', 'villa', 'avfc'] },
  { id: '10204', name: 'Brighton & Hove Albion', slug: 'brighton-hove-albion', aliases: ['brighton', 'brighton and hove albion', 'brighton & hove albion'] },
  { id: '8654', name: 'West Ham United', slug: 'west-ham-united', aliases: ['west ham', 'west ham united', 'hammers'] },
  { id: '8602', name: 'Wolverhampton Wanderers', slug: 'wolverhampton-wanderers', aliases: ['wolves', 'wolverhampton', 'wolverhampton wanderers'] },
  { id: '9879', name: 'Fulham', slug: 'fulham', aliases: ['fulham'] },
  { id: '9937', name: 'Brentford', slug: 'brentford', aliases: ['brentford'] },
  { id: '9826', name: 'Crystal Palace', slug: 'crystal-palace', aliases: ['crystal palace', 'palace'] },
  { id: '8668', name: 'Everton', slug: 'everton', aliases: ['everton'] },
  { id: '10203', name: 'Nottingham Forest', slug: 'nottingham-forest', aliases: ['nottingham forest', 'nottm forest', 'forest'] },
  { id: '8678', name: 'AFC Bournemouth', slug: 'afc-bournemouth', aliases: ['bournemouth', 'afc bournemouth'] },
  { id: '8463', name: 'Leeds United', slug: 'leeds-united', aliases: ['leeds', 'leeds united'] },
  { id: '8191', name: 'Burnley', slug: 'burnley', aliases: ['burnley'] },
  { id: '8472', name: 'Sunderland', slug: 'sunderland', aliases: ['sunderland'] },
  { id: '8197', name: 'Leicester City', slug: 'leicester-city', aliases: ['leicester', 'leicester city'] },
  { id: '8466', name: 'Southampton', slug: 'southampton', aliases: ['southampton'] },
  { id: '9902', name: 'Ipswich Town', slug: 'ipswich-town', aliases: ['ipswich', 'ipswich town'] },
  { id: '8669', name: 'Coventry City', slug: 'coventry-city', aliases: ['coventry', 'coventry city'] },
  // La Liga
  { id: '8633', name: 'Real Madrid', slug: 'real-madrid', aliases: ['real madrid', 'madrid', 'rma'] },
  { id: '8634', name: 'Barcelona', slug: 'barcelona', aliases: ['barcelona', 'barca', 'fcb', 'fc barcelona'] },
  { id: '9906', name: 'Atletico Madrid', slug: 'atletico-madrid', aliases: ['atletico madrid', 'atletico', 'atleti', 'atletico de madrid'] },
  { id: '8302', name: 'Sevilla', slug: 'sevilla', aliases: ['sevilla'] },
  { id: '8315', name: 'Athletic Club', slug: 'athletic-club', aliases: ['athletic club', 'athletic bilbao', 'bilbao'] },
  { id: '8560', name: 'Real Sociedad', slug: 'real-sociedad', aliases: ['real sociedad', 'sociedad'] },
  { id: '8603', name: 'Real Betis', slug: 'real-betis', aliases: ['real betis', 'betis'] },
  { id: '10205', name: 'Villarreal', slug: 'villarreal', aliases: ['villarreal'] },
  { id: '10267', name: 'Valencia', slug: 'valencia', aliases: ['valencia'] },
  // Serie A
  { id: '8636', name: 'Inter', slug: 'inter', aliases: ['inter', 'inter milan', 'internazionale', 'fc internazionale'] },
  { id: '8564', name: 'AC Milan', slug: 'milan', aliases: ['ac milan', 'milan'] },
  { id: '9875', name: 'Napoli', slug: 'napoli', aliases: ['napoli', 'ssc napoli'] },
  { id: '9885', name: 'Juventus', slug: 'juventus', aliases: ['juventus', 'juve'] },
  { id: '8686', name: 'Roma', slug: 'roma', aliases: ['roma', 'as roma'] },
  { id: '8543', name: 'Lazio', slug: 'lazio', aliases: ['lazio', 'ss lazio'] },
  { id: '8524', name: 'Atalanta', slug: 'atalanta', aliases: ['atalanta'] },
  // Bundesliga
  { id: '9823', name: 'Bayern Munich', slug: 'bayern-munich', aliases: ['bayern', 'bayern munich', 'fc bayern', 'fc bayern munich'] },
  { id: '9789', name: 'Borussia Dortmund', slug: 'borussia-dortmund', aliases: ['dortmund', 'borussia dortmund', 'bvb'] },
  { id: '8178', name: 'Bayer Leverkusen', slug: 'bayer-leverkusen', aliases: ['leverkusen', 'bayer leverkusen'] },
  { id: '178475', name: 'RB Leipzig', slug: 'rb-leipzig', aliases: ['leipzig', 'rb leipzig'] },
  { id: '9810', name: 'Eintracht Frankfurt', slug: 'eintracht-frankfurt', aliases: ['frankfurt', 'eintracht', 'eintracht frankfurt'] },
  { id: '10269', name: 'VfB Stuttgart', slug: 'vfb-stuttgart', aliases: ['stuttgart', 'vfb stuttgart'] },
  // Ligue 1 & Europe
  { id: '9847', name: 'Paris Saint-Germain', slug: 'paris-saint-germain', aliases: ['psg', 'paris', 'paris saint-germain', 'paris saint germain'] },
  { id: '8592', name: 'Marseille', slug: 'marseille', aliases: ['marseille', 'om', 'olympique marseille'] },
  { id: '9829', name: 'Monaco', slug: 'monaco', aliases: ['monaco', 'as monaco'] },
  { id: '9748', name: 'Lyon', slug: 'lyon', aliases: ['lyon', 'olympique lyonnais'] },
  { id: '8593', name: 'Ajax', slug: 'ajax', aliases: ['ajax'] },
  { id: '9772', name: 'Benfica', slug: 'benfica', aliases: ['benfica'] },
  { id: '9773', name: 'FC Porto', slug: 'fc-porto', aliases: ['porto', 'fc porto'] },
  { id: '9768', name: 'Sporting CP', slug: 'sporting-cp', aliases: ['sporting', 'sporting cp'] },
  { id: '9925', name: 'Celtic', slug: 'celtic', aliases: ['celtic'] },
  { id: '8548', name: 'Rangers', slug: 'rangers', aliases: ['rangers'] },
  // Global Stars
  { id: '101918', name: 'Al Nassr', slug: 'al-nassr', aliases: ['al nassr', 'al-nassr', 'nassr'] },
  { id: '2529', name: 'Al Hilal', slug: 'al-hilal', aliases: ['al hilal', 'al-hilal', 'hilal'] },
  { id: '960720', name: 'Inter Miami', slug: 'inter-miami-cf', aliases: ['inter miami', 'miami', 'inter miami cf'] },
  // ISL / Indian Football
  { id: '165180', name: 'Churchill Brothers', slug: 'churchill-brothers', aliases: ['churchill', 'churchill brothers'] },
  { id: '578353', name: 'Mohun Bagan SG', slug: 'mohun-bagan-sg', aliases: ['mohun bagan', 'mbsg', 'mohun bagan super giant'] },
  { id: '578350', name: 'East Bengal', slug: 'east-bengal', aliases: ['east bengal', 'east bengal fc'] },
  { id: '578349', name: 'Bengaluru FC', slug: 'bengaluru-fc', aliases: ['bengaluru', 'bengaluru fc'] },
  { id: '578352', name: 'FC Goa', slug: 'fc-goa', aliases: ['fc goa', 'goa'] },
  { id: '578355', name: 'Kerala Blasters', slug: 'kerala-blasters', aliases: ['kerala blasters', 'kerala', 'kbfc'] },
  { id: '578354', name: 'Mumbai City', slug: 'mumbai-city', aliases: ['mumbai city', 'mumbai', 'mumbai city fc'] },
  { id: '578357', name: 'NorthEast United', slug: 'northeast-united', aliases: ['northeast', 'northeast united', 'neufc'] },
  { id: '1013426', name: 'Odisha FC', slug: 'odisha-fc', aliases: ['odisha', 'odisha fc'] },
  { id: '856625', name: 'Jamshedpur FC', slug: 'jamshedpur-fc', aliases: ['jamshedpur', 'jamshedpur fc'] },
  { id: '578351', name: 'Chennaiyin FC', slug: 'chennaiyin-fc', aliases: ['chennaiyin', 'chennaiyin fc'] },
];

export function findKnownTeam(raw: string): KnownTeam | null {
  const q = raw.trim().toLowerCase();
  if (!q) return null;
  for (const t of KNOWN_TEAMS) {
    if (t.name.toLowerCase() === q || t.aliases.includes(q)) return t;
  }
  for (const t of KNOWN_TEAMS) {
    if (
      t.name.toLowerCase().includes(q) ||
      t.aliases.some((a) => a.includes(q) || (q.length >= 4 && q.includes(a)))
    ) {
      return t;
    }
  }
  return null;
}

export async function fetchTeamFixturesSSR(team: KnownTeam): Promise<any[]> {
  const teamRes = await fetch(`https://www.fotmob.com/teams/${team.id}/overview/${team.slug}`, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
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
  const allFixtures: any[] = teamKey ? fbObj[teamKey]?.fixtures?.allFixtures?.fixtures || [] : [];
  return allFixtures.map((m) => ({
    id: String(m.id),
    homeTeamName: String(m.home?.name || 'Home'),
    awayTeamName: String(m.away?.name || 'Away'),
    matchDate: String(m.status?.utcTime || ''),
    finished: Boolean(m.status?.finished),
    started: Boolean(m.status?.started),
  }));
}
