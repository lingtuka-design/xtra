export interface FantasyClubDef {
  id: number; // FotMob team ID
  name: string;
  shortName: string;
  slug: string;
  league: string;
  leagueCode: string;
  logo: string;
}

export const FANTASY_CLUBS: FantasyClubDef[] = [
  // Premier League (7)
  {
    id: 10260,
    name: 'Manchester United',
    shortName: 'Man Utd',
    slug: 'manchester-united',
    league: 'Premier League',
    leagueCode: 'PL',
    logo: 'https://images.fotmob.com/image_resources/logo/teamlogo/10260.png',
  },
  {
    id: 8456,
    name: 'Manchester City',
    shortName: 'Man City',
    slug: 'manchester-city',
    league: 'Premier League',
    leagueCode: 'PL',
    logo: 'https://images.fotmob.com/image_resources/logo/teamlogo/8456.png',
  },
  {
    id: 9825,
    name: 'Arsenal',
    shortName: 'Arsenal',
    slug: 'arsenal',
    league: 'Premier League',
    leagueCode: 'PL',
    logo: 'https://images.fotmob.com/image_resources/logo/teamlogo/9825.png',
  },
  {
    id: 8650,
    name: 'Liverpool',
    shortName: 'Liverpool',
    slug: 'liverpool',
    league: 'Premier League',
    leagueCode: 'PL',
    logo: 'https://images.fotmob.com/image_resources/logo/teamlogo/8650.png',
  },
  {
    id: 8455,
    name: 'Chelsea',
    shortName: 'Chelsea',
    slug: 'chelsea',
    league: 'Premier League',
    leagueCode: 'PL',
    logo: 'https://images.fotmob.com/image_resources/logo/teamlogo/8455.png',
  },
  {
    id: 8586,
    name: 'Tottenham Hotspur',
    shortName: 'Spurs',
    slug: 'tottenham-hotspur',
    league: 'Premier League',
    leagueCode: 'PL',
    logo: 'https://images.fotmob.com/image_resources/logo/teamlogo/8586.png',
  },
  {
    id: 10261,
    name: 'Newcastle United',
    shortName: 'Newcastle',
    slug: 'newcastle-united',
    league: 'Premier League',
    leagueCode: 'PL',
    logo: 'https://images.fotmob.com/image_resources/logo/teamlogo/10261.png',
  },
  // La Liga (3)
  {
    id: 8633,
    name: 'Real Madrid',
    shortName: 'Real Madrid',
    slug: 'real-madrid',
    league: 'La Liga',
    leagueCode: 'LL',
    logo: 'https://images.fotmob.com/image_resources/logo/teamlogo/8633.png',
  },
  {
    id: 8634,
    name: 'Barcelona',
    shortName: 'Barcelona',
    slug: 'barcelona',
    league: 'La Liga',
    leagueCode: 'LL',
    logo: 'https://images.fotmob.com/image_resources/logo/teamlogo/8634.png',
  },
  {
    id: 9906,
    name: 'Atletico Madrid',
    shortName: 'Atletico',
    slug: 'atletico-madrid',
    league: 'La Liga',
    leagueCode: 'LL',
    logo: 'https://images.fotmob.com/image_resources/logo/teamlogo/9906.png',
  },
  // Ligue 1 (1)
  {
    id: 9847,
    name: 'Paris Saint-Germain',
    shortName: 'PSG',
    slug: 'paris-saint-germain',
    league: 'Ligue 1',
    leagueCode: 'L1',
    logo: 'https://images.fotmob.com/image_resources/logo/teamlogo/9847.png',
  },
  // Bundesliga (1)
  {
    id: 9823,
    name: 'Bayern Munich',
    shortName: 'Bayern',
    slug: 'bayern-munich',
    league: 'Bundesliga',
    leagueCode: 'BL',
    logo: 'https://images.fotmob.com/image_resources/logo/teamlogo/9823.png',
  },
  // Serie A (3)
  {
    id: 8636,
    name: 'Inter',
    shortName: 'Inter',
    slug: 'inter',
    league: 'Serie A',
    leagueCode: 'SA',
    logo: 'https://images.fotmob.com/image_resources/logo/teamlogo/8636.png',
  },
  {
    id: 8564,
    name: 'AC Milan',
    shortName: 'AC Milan',
    slug: 'milan',
    league: 'Serie A',
    leagueCode: 'SA',
    logo: 'https://images.fotmob.com/image_resources/logo/teamlogo/8564.png',
  },
  {
    id: 9875,
    name: 'Napoli',
    shortName: 'Napoli',
    slug: 'napoli',
    league: 'Serie A',
    leagueCode: 'SA',
    logo: 'https://images.fotmob.com/image_resources/logo/teamlogo/9875.png',
  },
];

export const CLUB_MAP = new Map<number, FantasyClubDef>(
  FANTASY_CLUBS.map((c) => [c.id, c])
);

export const FANTASY_CONFIG = {
  BUDGET: 70.0, // £70.0M virtual budget
  SQUAD_SIZE: 7,
  MAX_PER_CLUB: 2,
  FORMATIONS: {
    '1-2-2-2': { GK: 1, DEF: 2, MID: 2, FWD: 2 },
    '1-2-3-1': { GK: 1, DEF: 2, MID: 3, FWD: 1 },
    '1-3-2-1': { GK: 1, DEF: 3, MID: 2, FWD: 1 },
  } as Record<string, { GK: number; DEF: number; MID: number; FWD: number }>,
};
