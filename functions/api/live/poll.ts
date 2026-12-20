import { Env } from '../../types';
import { espnService } from '../../services/espnService';
import { fotmobService } from '../../services/fotmobService';
import { clubPhotoService } from '../../services/clubPhotoService';
import { facebookPoster } from '../../services/facebookPoster';
import { whatsappPoster } from '../../services/whatsappPoster';
import { telegramPoster } from '../../services/telegramPoster';
import { instagramPoster } from '../../services/instagramPoster';
import { resolveTeamLogo } from '../../services/clubCrests';

// Helper to convert WhatsApp formatted footer to Telegram
function toTelegramCaption(text: string): string {
  return text.replace(/👉 _Inkhel WhatsApp Channel_/g, '👉 _Inkhel Telegram Channel_')
             .replace(/📲 _Inkhel WhatsApp Channel_/g, '📲 _Inkhel Telegram Channel_');
}

// Dynamic hashtag generator based on match competition
function getLeagueHashtag(leagueName: string): string {
  const l = (leagueName || '').toLowerCase();
  if (l.includes('nations league') || l.includes('unl')) {
    return '#UEFANationsLeague #NationsLeague';
  }
  if (l.includes('premier')) {
    return '#PremierLeague';
  }
  if (l.includes('champions') || l.includes('ucl')) {
    return '#ChampionsLeague #UCL';
  }
  if (l.includes('indian football league') || l.includes('ifl') || l.includes('chanmari') || l.includes('i-league')) {
    return '#IndianFootballLeague #IFL #ChanmariFC #IndianFootball';
  }
  if (l.includes('indian super league') || l.includes('isl')) {
    return '#IndianSuperLeague #ISL';
  }
  if (l.includes('liga') || l.includes('la liga')) {
    return '#LaLiga #ElClasico';
  }
  if (l.includes('bundesliga') || l.includes('bl')) {
    return '#Bundesliga #FCBayern';
  }
  if (l.includes('carabao') || l.includes('league cup') || l.includes('efl')) {
    return '#CarabaoCup #EFLCup #LeagueCup';
  }
  return '#Football';
}

// Helper to format Mizo Goal Alert
function formatGoalPost(
  homeTeam: string,
  awayTeam: string,
  homeScore: string,
  awayScore: string,
  scorer: string | undefined,
  minute: string,
  leagueName: string
): string {
  const scorerLine = scorer ? `⚽ Scorer: ${scorer} (${minute})\n` : `⚽ Minute: ${minute}\n`;

  return `🚨 GOAAALLL!! ⚽ (${minute})

${homeTeam} ${homeScore} - ${awayScore} ${awayTeam}

${scorerLine}🏆 ${leagueName}

#InkhelxtraLive ${getLeagueHashtag(leagueName)} #FootballUpdate`;
}

// Helper to format WhatsApp Goal Alert
function formatWhatsAppGoal(
  homeTeam: string,
  awayTeam: string,
  homeScore: string,
  awayScore: string,
  scorer: string | undefined,
  minute: string,
  leagueName: string
): string {
  const scorerLine = scorer ? `*Scorer:* ${scorer} (${minute})\n` : `*Time:* ${minute}\n`;

  return `⚽ *GOAAALLL!!* (${minute})
${homeTeam} ${homeScore} - ${awayScore} ${awayTeam}

${scorerLine}🏆 *${leagueName}*

👉 _Inkhel WhatsApp Channel_`;
}

// Helper to format Mizo Lineup Alert for Facebook
function formatLineupPost(
  homeTeam: string,
  awayTeam: string,
  homeFormation: string | undefined,
  awayFormation: string | undefined,
  homeStarters: string[],
  awayStarters: string[],
  leagueName: string
): string {
  const homeHeader = homeFormation ? `${homeTeam} XI (${homeFormation})` : `${homeTeam} XI`;
  const awayHeader = awayFormation ? `${awayTeam} XI (${awayFormation})` : `${awayTeam} XI`;

  return `📋 CONFIRMED LINEUPS! ⚽

${homeTeam} vs ${awayTeam}

${homeHeader}:
${homeStarters.join(', ')}

${awayHeader}:
${awayStarters.join(', ')}

🏆 ${leagueName}

#InkhelxtraLive ${getLeagueHashtag(leagueName)} #Lineup`;
}

// Helper to format WhatsApp Lineup Alert
function formatWhatsAppLineup(
  homeTeam: string,
  awayTeam: string,
  homeFormation: string | undefined,
  awayFormation: string | undefined,
  homeStarters: string[],
  awayStarters: string[],
  leagueName: string
): string {
  const homeHeader = homeFormation ? `${homeTeam} XI (${homeFormation})` : `${homeTeam} XI`;
  const awayHeader = awayFormation ? `${awayTeam} XI (${awayFormation})` : `${awayTeam} XI`;

  return `📋 *CONFIRMED LINEUPS!* ⚽

*${homeTeam} vs ${awayTeam}*

*${homeHeader}:*
${homeStarters.join(', ')}

*${awayHeader}:*
${awayStarters.join(', ')}

🏆 *${leagueName}*

👉 _Inkhel WhatsApp Channel_`;
}

// Helper to format Scorer Name with (OG) or (Pen)
function formatScorerDisplay(ev: any): string {
  let name = ev.athleteName || 'Goal';
  const isOg =
    ev.isOwnGoal ||
    (ev.text || '').toLowerCase().includes('own goal') ||
    (ev.type || '').toLowerCase().includes('own-goal');
  if (isOg && !name.toLowerCase().includes('(og)')) {
    name = `${name} (OG)`;
  }
  return name;
}

// Helper to format grouped match scorers: e.g. "(Nicolas Jackson 6', 60')  (Erling Haaland 52')"
function formatMatchScorersDisplay(goalEvents: any[], homeTeamId?: string, awayTeamId?: string): string {
  if (!goalEvents || goalEvents.length === 0) return '';

  const formatTeam = (teamId?: string) => {
    const teamGoals = goalEvents.filter((ev: any) => (teamId && ev.teamId ? ev.teamId === teamId : true));
    if (teamGoals.length === 0) return '';
    const playerMap = new Map<string, string[]>();
    for (const ev of teamGoals) {
      const name = (ev.athleteName || 'Goal').replace(/\s*\((?:OG|Pen)\)/gi, '').trim();
      const isOg =
        ev.isOwnGoal ||
        (ev.text || '').toLowerCase().includes('own goal') ||
        (ev.type || '').toLowerCase().includes('own-goal');
      const isPen =
        ev.isPenalty ||
        (ev.text || '').toLowerCase().includes('penalty');

      const tag = isOg ? ' OG' : isPen ? ' Pen' : '';
      const m = ev.minute ? `${ev.minute.replace(/'/g, '')}'${tag}` : (tag ? tag.trim() : '');
      if (!playerMap.has(name)) playerMap.set(name, []);
      if (m) playerMap.get(name)!.push(m);
    }
    const parts: string[] = [];
    for (const [name, mins] of playerMap.entries()) {
      if (mins.length > 0) {
        parts.push(`${name} ${mins.join(', ')}`);
      } else {
        parts.push(name);
      }
    }
    return parts.length > 0 ? `(${parts.join(', ')})` : '';
  };

  const homeGrouped = homeTeamId ? formatTeam(homeTeamId) : '';
  const awayGrouped = awayTeamId ? formatTeam(awayTeamId) : '';

  if (homeGrouped && awayGrouped) {
    return `${homeGrouped}  ${awayGrouped}`;
  } else if (homeGrouped) {
    return homeGrouped;
  } else if (awayGrouped) {
    return awayGrouped;
  }
  return '';
}

// Helper to format grouped match red cards: e.g. "(Lisandro Martínez 63')"
function formatMatchRedCardsDisplay(redEvents: any[], homeTeamId?: string, awayTeamId?: string): string {
  if (!redEvents || redEvents.length === 0) return '';

  const formatTeam = (teamId?: string) => {
    const teamCards = redEvents.filter((ev: any) => (teamId && ev.teamId ? String(ev.teamId) === String(teamId) : true));
    if (teamCards.length === 0) return '';
    const parts: string[] = [];
    for (const ev of teamCards) {
      let name = (ev.athleteName || ev.player || ev.athlete?.displayName || '').trim();
      if (!name && ev.text) {
        const m1 = ev.text.match(/(?:card to|card:)\s*([^(,]+)/i);
        const m2 = ev.text.match(/^([^,(]+)\s+(?:red card|sent off)/i);
        if (m1) name = m1[1].trim();
        else if (m2) name = m2[1].trim();
      }
      if (!name) name = 'Player';
      const m = ev.minute ? `${String(ev.minute).replace(/'/g, '').trim()}'` : '';
      parts.push(m ? `${name} ${m}` : name);
    }
    return parts.length > 0 ? `(${parts.join(', ')})` : '';
  };

  const homeGrouped = homeTeamId ? formatTeam(homeTeamId) : '';
  const awayGrouped = awayTeamId ? formatTeam(awayTeamId) : '';

  if (homeGrouped && awayGrouped) {
    return `${homeGrouped}  ${awayGrouped}`;
  } else if (homeGrouped) {
    return homeGrouped;
  } else if (awayGrouped) {
    return awayGrouped;
  }
  return formatTeam();
}

// Helper to verify if match statistics are actually tracked and meaningful
function hasMeaningfulStats(stats: any, leagueName?: string): boolean {
  if (!stats || !stats.home || !stats.away) return false;
  if (leagueName) {
    const l = leagueName.toLowerCase();
    if (l.includes('indian football league') || l.includes('ifl') || l.includes('chanmari') || l.includes('i-league')) {
      return false;
    }
  }
  const hShots = parseInt(stats.home.shots || '0', 10);
  const aShots = parseInt(stats.away.shots || '0', 10);
  const hCorners = parseInt(stats.home.corners || '0', 10);
  const aCorners = parseInt(stats.away.corners || '0', 10);
  const hFouls = parseInt(stats.home.fouls || '0', 10);
  const aFouls = parseInt(stats.away.fouls || '0', 10);

  return (hShots + aShots + hCorners + aCorners + hFouls + aFouls) > 0;
}

function formatHalfTimePost(
  homeTeam: string,
  awayTeam: string,
  homeScore: string,
  awayScore: string,
  scorersText: string,
  stats: any,
  leagueName: string,
  redCardsText?: string,
  includeStatsText: boolean = true
): string {
  const header = `⏰${homeTeam} ${homeScore} - ${awayScore} ${awayTeam} (HT)`;
  const scorersSection = scorersText ? `⚽ ${scorersText}\n` : '';
  const redCardsSection = redCardsText ? `🟥 ${redCardsText}\n` : '';
  const eventsBlock = (scorersSection || redCardsSection) ? `${scorersSection}${redCardsSection}\n` : '\n';
  const statsSection = includeStatsText && hasMeaningfulStats(stats, leagueName)
    ? `📊 Match Stats (HT):
Possession: ${stats.home.possession} - ${stats.away.possession}
Shots: ${stats.home.shots} (Target: ${stats.home.shotsOnTarget}\u200B) - ${stats.away.shots} (Target: ${stats.away.shotsOnTarget}\u200B)
Corners: ${stats.home.corners} - ${stats.away.corners}
Fouls: ${stats.home.fouls} - ${stats.away.fouls}
`
    : '';

  return `${header}
${eventsBlock}${statsSection}🏆 ${leagueName}
#InkhelxtraLive ${getLeagueHashtag(leagueName)} #HalfTime`;
}

// Helper to format WhatsApp Half Time post
function formatWhatsAppHalfTime(
  homeTeam: string,
  awayTeam: string,
  homeScore: string,
  awayScore: string,
  scorersText: string,
  stats: any,
  leagueName: string,
  redCardsText?: string,
  includeStatsText: boolean = true
): string {
  const header = `⏰ *${homeTeam} ${homeScore} - ${awayScore} ${awayTeam} (HT)*`;
  const scorersSection = scorersText ? `⚽ ${scorersText}\n` : '';
  const redCardsSection = redCardsText ? `🟥 ${redCardsText}\n` : '';
  const eventsBlock = (scorersSection || redCardsSection) ? `${scorersSection}${redCardsSection}\n` : '\n';
  const statsSection = includeStatsText && hasMeaningfulStats(stats, leagueName)
    ? `📊 *Match Stats (HT):*
Possession: ${stats.home.possession} - ${stats.away.possession}
Shots: ${stats.home.shots} (Target: ${stats.home.shotsOnTarget}\u200B) - ${stats.away.shots} (Target: ${stats.away.shotsOnTarget}\u200B)
Corners: ${stats.home.corners} - ${stats.away.corners}
Fouls: ${stats.home.fouls} - ${stats.away.fouls}
`
    : '';

  return `${header}
${eventsBlock}${statsSection}🏆 *${leagueName}*

👉 _Inkhel WhatsApp Channel_`;
}

// Helper to format Full Time post for Facebook
function formatFullTimePost(
  homeTeam: string,
  awayTeam: string,
  homeScore: string,
  awayScore: string,
  scorersText: string,
  stats: any,
  leagueName: string,
  shootout?: { home: string; away: string; homeWinner: boolean; awayWinner: boolean },
  redCardsText?: string,
  includeStatsText: boolean = true
): string {
  let header = `🚨 ${homeTeam} ${homeScore} - ${awayScore} ${awayTeam} (FT)`;
  if (shootout) {
    const winnerTeam = shootout.homeWinner
      ? homeTeam
      : shootout.awayWinner
      ? awayTeam
      : parseInt(shootout.home, 10) > parseInt(shootout.away, 10)
      ? homeTeam
      : awayTeam;
    header += `\n🎯 (Penalties: ${homeTeam} ${shootout.home} - ${shootout.away} ${awayTeam})`;
    if (winnerTeam) {
      header += `\n🎯 ${winnerTeam}-te chuan penalty shootout-ah hnehna an chang!`;
    }
  }
  const scorersSection = scorersText ? `⚽ ${scorersText}\n` : '';
  const redCardsSection = redCardsText ? `🟥 ${redCardsText}\n` : '';
  const eventsBlock = (scorersSection || redCardsSection) ? `\n${scorersSection}${redCardsSection}\n` : '\n';
  const statsSection = includeStatsText && hasMeaningfulStats(stats, leagueName)
    ? `📊 Final Match Stats:
Possession: ${stats.home.possession} - ${stats.away.possession}
Shots: ${stats.home.shots} (Target: ${stats.home.shotsOnTarget}\u200B) - ${stats.away.shots} (Target: ${stats.away.shotsOnTarget}\u200B)
Corners: ${stats.home.corners} - ${stats.away.corners}
Fouls: ${stats.home.fouls} - ${stats.away.fouls}
`
    : '';

  return `${header}
${eventsBlock}${statsSection}🏆 ${leagueName}
#InkhelxtraLive ${getLeagueHashtag(leagueName)} #FullTime`;
}

// Helper to format WhatsApp Full Time post
function formatWhatsAppFullTime(
  homeTeam: string,
  awayTeam: string,
  homeScore: string,
  awayScore: string,
  scorersText: string,
  stats: any,
  leagueName: string,
  shootout?: { home: string; away: string; homeWinner: boolean; awayWinner: boolean },
  redCardsText?: string,
  includeStatsText: boolean = true
): string {
  let header = `🚨 *${homeTeam} ${homeScore} - ${awayScore} ${awayTeam} (FT)*`;
  if (shootout) {
    const winnerTeam = shootout.homeWinner
      ? homeTeam
      : shootout.awayWinner
      ? awayTeam
      : parseInt(shootout.home, 10) > parseInt(shootout.away, 10)
      ? homeTeam
      : awayTeam;
    header += `\n🎯 *(Penalties: ${homeTeam} ${shootout.home} - ${shootout.away} ${awayTeam})*`;
    if (winnerTeam) {
      header += `\n🎯 *${winnerTeam}-te chuan penalty shootout-ah hnehna an chang!*`;
    }
  }
  const scorersSection = scorersText ? `⚽ ${scorersText}\n` : '';
  const redCardsSection = redCardsText ? `🟥 ${redCardsText}\n` : '';
  const eventsBlock = (scorersSection || redCardsSection) ? `\n${scorersSection}${redCardsSection}\n` : '\n';
  const statsSection = includeStatsText && hasMeaningfulStats(stats, leagueName)
    ? `📊 *Final Match Stats:*
Possession: ${stats.home.possession} - ${stats.away.possession}
Shots: ${stats.home.shots} (Target: ${stats.home.shotsOnTarget}\u200B) - ${stats.away.shots} (Target: ${stats.away.shotsOnTarget}\u200B)
Corners: ${stats.home.corners} - ${stats.away.corners}
Fouls: ${stats.home.fouls} - ${stats.away.fouls}
`
    : '';

  return `${header}
${eventsBlock}${statsSection}🏆 *${leagueName}*

👉 _Inkhel WhatsApp Channel_`;
}

function formatStatsPost(
  homeTeam: string,
  awayTeam: string,
  homeScore: string,
  awayScore: string,
  leagueName: string,
  phase: 'HT' | 'FT' = 'FT'
): string {
  const title = phase === 'HT' ? 'Half Time Stats' : 'Full Time Stats';
  const tag = phase === 'HT' ? '#HalfTimeStats' : '#FullTimeStats';
  return `📊 ${title}: ${homeTeam} ${homeScore} - ${awayScore} ${awayTeam}

🏆 ${leagueName}
#InkhelxtraLive ${getLeagueHashtag(leagueName)} ${tag}`;
}

function formatWhatsAppStats(
  homeTeam: string,
  awayTeam: string,
  homeScore: string,
  awayScore: string,
  leagueName: string,
  phase: 'HT' | 'FT' = 'FT'
): string {
  const title = phase === 'HT' ? 'Half Time Stats' : 'Full Time Stats';
  return `📊 *${title}:* ${homeTeam} ${homeScore} - ${awayScore} ${awayTeam}

🏆 *${leagueName}*

👉 _Inkhel WhatsApp Channel_`;
}

// Helper to format VAR Disallowed Goal Alert for Facebook
function formatVarDisallowedPost(
  homeTeam: string,
  awayTeam: string,
  homeScore: string,
  awayScore: string,
  minute: string,
  reason: string | undefined,
  leagueName: string
): string {
  const reasonText = reason ? ` (${reason})` : '';
  return `❌ GOAL DISALLOWED! (VAR) 🖥️

${homeTeam} ${homeScore} - ${awayScore} ${awayTeam} (${minute})

VAR-in endik a nih hnuah goal hi pawm a ni ta lo${reasonText}. Score a ngai: ${homeTeam} ${homeScore} - ${awayScore} ${awayTeam}.

🏆 ${leagueName}

#InkhelxtraLive #VAR ${getLeagueHashtag(leagueName)}`;
}

// Helper to format WhatsApp VAR Disallowed Goal Alert
function formatWhatsAppVarDisallowed(
  homeTeam: string,
  awayTeam: string,
  homeScore: string,
  awayScore: string,
  minute: string,
  reason: string | undefined,
  leagueName: string
): string {
  const reasonText = reason ? ` _(${reason})_` : '';
  return `❌ *GOAL DISALLOWED! (VAR)* 🖥️

*${homeTeam} ${homeScore} - ${awayScore} ${awayTeam}* (${minute})

VAR-in endik a nih hnuah goal hi pawm a ni ta lo${reasonText}. Score a ngai: *${homeTeam} ${homeScore} - ${awayScore} ${awayTeam}*.

🏆 *${leagueName}*

👉 _Inkhel WhatsApp Channel_`;
}

// Helper to format Mizo Player Ratings Post for Facebook
function formatPlayerRatingsPost(
  homeTeam: string,
  awayTeam: string,
  homeStarters: { name: string; rating?: string }[],
  homeSubs: { name: string; rating?: string }[],
  awayStarters: { name: string; rating?: string }[],
  awaySubs: { name: string; rating?: string }[],
  leagueName: string
): string {
  const fmtList = (list: { name: string; rating?: string }[]) =>
    list
      .map((p) => {
        if (!p.rating) return p.name;
        // Prevent Facebook from auto-converting "8)" into sunglasses smiley 😎
        const safeRating = p.rating.endsWith('8') ? `${p.rating}\u200B` : p.rating;
        return `${p.name} (${safeRating})`;
      })
      .join(', ');

  const homeStartersText = fmtList(homeStarters);
  const homeSubsText = homeSubs.length > 0 ? `\n\nSubs : ${fmtList(homeSubs)}` : '';

  const awayStartersText = fmtList(awayStarters);
  const awaySubsText = awaySubs.length > 0 ? `\n\nSubs : ${fmtList(awaySubs)}` : '';

  return `${homeTeam} vs ${awayTeam} inkhel Player ratings :

${homeTeam} : ${homeStartersText}${homeSubsText}

${awayTeam} : ${awayStartersText}${awaySubsText}

🏆 ${leagueName}

#InkhelxtraLive #PlayerRatings ${getLeagueHashtag(leagueName)}`;
}

// Helper to format WhatsApp Player Ratings Post
function formatWhatsAppRatings(
  homeTeam: string,
  awayTeam: string,
  homeStarters: { name: string; rating?: string }[],
  homeSubs: { name: string; rating?: string }[],
  awayStarters: { name: string; rating?: string }[],
  awaySubs: { name: string; rating?: string }[],
  leagueName: string
): string {
  const fmtList = (list: { name: string; rating?: string }[]) =>
    list.map((p) => (p.rating ? `${p.name} (${p.rating})` : p.name)).join(', ');

  const homeStartersText = fmtList(homeStarters);
  const homeSubsText = homeSubs.length > 0 ? `\n\n*Subs :* ${fmtList(homeSubs)}` : '';

  const awayStartersText = fmtList(awayStarters);
  const awaySubsText = awaySubs.length > 0 ? `\n\n*Subs :* ${fmtList(awaySubs)}` : '';

  return `⭐ *${homeTeam} vs ${awayTeam} inkhel Player ratings :*

*${homeTeam} :* ${homeStartersText}${homeSubsText}

*${awayTeam} :* ${awayStartersText}${awaySubsText}

🏆 *${leagueName}*

👉 _Inkhel WhatsApp Channel_`;
}

// Helper to format Red Card Alert for Facebook
function formatRedCardPost(
  homeTeam: string,
  awayTeam: string,
  homeScore: string,
  awayScore: string,
  player: string | undefined,
  teamName: string | undefined,
  minute: string,
  leagueName: string
): string {
  const playerLine = player
    ? `🟥 Red Card: ${player}${teamName ? ` (${teamName})` : ''} - ${minute}\n`
    : `🟥 Red Card (${minute})\n`;

  return `🚨 RED CARD!! 🟥 (${minute})

${homeTeam} ${homeScore} - ${awayScore} ${awayTeam}

${playerLine}🏆 ${leagueName}

#InkhelxtraLive #RedCard ${getLeagueHashtag(leagueName)} #FootballUpdate`;
}

// Helper to format WhatsApp Red Card Alert
function formatWhatsAppRedCard(
  homeTeam: string,
  awayTeam: string,
  homeScore: string,
  awayScore: string,
  player: string | undefined,
  teamName: string | undefined,
  minute: string,
  leagueName: string
): string {
  const playerLine = player
    ? `*Red Card:* ${player}${teamName ? ` (${teamName})` : ''} - ${minute}\n`
    : `*Red Card:* ${minute}\n`;

  return `🟥 *RED CARD!!* (${minute})
${homeTeam} ${homeScore} - ${awayScore} ${awayTeam}

${playerLine}🏆 *${leagueName}*

👉 _Inkhel WhatsApp Channel_`;
}

// Helper to generate Square 1:1 Match Scorecard Graphic using user's custom design
function buildCardImageUrl(options: {
  type?: 'lineup' | 'score' | 'goal' | 'no_goal' | 'red_card' | 'ratings' | 'stats';
  home: string;
  away: string;
  homeScore?: string;
  awayScore?: string;
  pen?: string;
  homeLogo?: string;
  awayLogo?: string;
  status: 'HT' | 'FT' | 'LINEUP' | 'GOAL' | 'RED_CARD' | 'RATINGS' | 'STATS' | string;
  scorer?: string;
  minute?: string;
  leagueName: string;
  homeScorers?: string;
  awayScorers?: string;
  homeRedCards?: string;
  awayRedCards?: string;
  homeXI?: string[];
  awayXI?: string[];
  homeRatings?: string;
  homeSubsRatings?: string;
  awayRatings?: string;
  awaySubsRatings?: string;
  potm?: string;
  matchTime?: string;
  venue?: string;
  stats?: any;
  channel: 'fb' | 'wa';
  bgImage?: string;
}): string {
  const q = new URLSearchParams();
  if (options.type) q.set('type', options.type);
  q.set('home', options.home);
  q.set('away', options.away);
  if (options.homeScore !== undefined) q.set('homeScore', options.homeScore);
  if (options.awayScore !== undefined) q.set('awayScore', options.awayScore);
  if (options.pen) q.set('pen', options.pen);
  const homeLogo = resolveTeamLogo(options.home, options.homeLogo);
  const awayLogo = resolveTeamLogo(options.away, options.awayLogo);
  if (homeLogo) q.set('homeLogo', homeLogo);
  if (awayLogo) q.set('awayLogo', awayLogo);
  q.set('status', options.status);
  if (options.scorer) q.set('scorer', options.scorer);
  if (options.minute) q.set('minute', options.minute);
  const displayLeague =
    /indian\s+super\s+league/i.test(options.leagueName) || options.leagueName.toUpperCase() === 'ISL'
      ? 'ISL'
      : /i-league|indian\s+football\s+league/i.test(options.leagueName) || options.leagueName.toUpperCase() === 'IL' || options.leagueName.toUpperCase() === 'IFL'
      ? 'Indian Football League'
      : options.leagueName;
  q.set('league', displayLeague);
  if (options.homeScorers) q.set('homeScorers', options.homeScorers);
  if (options.awayScorers) q.set('awayScorers', options.awayScorers);
  if (options.homeRedCards && options.homeRedCards.trim() !== '0') q.set('homeRedCardScorers', options.homeRedCards);
  if (options.awayRedCards && options.awayRedCards.trim() !== '0') q.set('awayRedCardScorers', options.awayRedCards);
  if (options.homeXI && options.homeXI.length > 0) q.set('homeXI', options.homeXI.join(';'));
  if (options.awayXI && options.awayXI.length > 0) q.set('awayXI', options.awayXI.join(';'));
  if (options.homeRatings) q.set('homeRatings', options.homeRatings);
  if (options.homeSubsRatings) q.set('homeSubsRatings', options.homeSubsRatings);
  if (options.awayRatings) q.set('awayRatings', options.awayRatings);
  if (options.awaySubsRatings) q.set('awaySubsRatings', options.awaySubsRatings);
  if (options.potm) q.set('potm', options.potm);
  if (options.matchTime) q.set('matchTime', options.matchTime);
  if (options.venue) q.set('venue', options.venue);
  q.set('channel', options.channel);
  if (options.bgImage) q.set('bgImage', options.bgImage);

  if (options.stats) {
    q.set('homePossession', options.stats.home.possession || '50%');
    q.set('awayPossession', options.stats.away.possession || '50%');
    q.set('homeShots', options.stats.home.shots || '0');
    q.set('awayShots', options.stats.away.shots || '0');
    q.set('homeShotsOnTarget', options.stats.home.shotsOnTarget || '0');
    q.set('awayShotsOnTarget', options.stats.away.shotsOnTarget || '0');
    if (options.stats.home.passes !== undefined && options.stats.home.passes !== '') q.set('homePasses', options.stats.home.passes);
    if (options.stats.away.passes !== undefined && options.stats.away.passes !== '') q.set('awayPasses', options.stats.away.passes);
    q.set('homeCorners', options.stats.home.corners || '0');
    q.set('awayCorners', options.stats.away.corners || '0');
    q.set('homeFouls', options.stats.home.fouls || '0');
    q.set('awayFouls', options.stats.away.fouls || '0');
    if (options.stats.home.saves !== undefined && options.stats.home.saves !== '') q.set('homeSaves', options.stats.home.saves);
    if (options.stats.away.saves !== undefined && options.stats.away.saves !== '') q.set('awaySaves', options.stats.away.saves);
    if (options.stats.home.yellowCards) q.set('homeYellowCards', options.stats.home.yellowCards);
    if (options.stats.away.yellowCards) q.set('awayYellowCards', options.stats.away.yellowCards);
    if (options.stats.home.redCards && options.stats.home.redCards.trim() !== '0' && parseInt(options.stats.home.redCards, 10) > 0) {
      q.set('homeRedCards', options.stats.home.redCards);
    }
    if (options.stats.away.redCards && options.stats.away.redCards.trim() !== '0' && parseInt(options.stats.away.redCards, 10) > 0) {
      q.set('awayRedCards', options.stats.away.redCards);
    }
  }

  const cardEndpoint = `https://xtra-byd.pages.dev/api/live/card?${q.toString()}`;
  return `https://image.thum.io/get/width/1024/crop/1024/viewportWidth/1024/viewportHeight/1024/wait/3/noanimate/${cardEndpoint}`;
}

async function prewarmGraphicUrl(url: string | undefined): Promise<void> {
  if (!url || (!url.includes('image.thum.io') && !url.includes('/api/live/card'))) return;
  try {
    const res = await fetch(url);
    if (res.ok) {
      const b = await res.blob();
      if (b.size < 35000) {
        await new Promise((r) => setTimeout(r, 2500));
        await fetch(url).then((r) => r.blob()).catch(() => {});
      }
    }
  } catch {}
}

// POST or GET /api/live/poll -> checks all active tracked matches and auto-posts new goals to Xtra FB + WhatsApp
export const onRequestGet: PagesFunction<Env> = async (context) => {
  return handlePoll(context);
};

export const onRequestPost: PagesFunction<Env> = async (context) => {
  return handlePoll(context);
};

async function handlePoll(context: EventContext<Env, any, any>) {
  const { env } = context;

  try {
    // 1. Get all actively tracked matches
    const { results: activeMatches } = await env.DB.prepare(
      'SELECT * FROM live_tracked_matches WHERE is_active = 1'
    ).all<any>();

    if (!activeMatches || activeMatches.length === 0) {
      return Response.json({ success: true, message: 'No matches currently tracked', posted: 0 });
    }

    let totalPosted = 0;
    const logDetails: string[] = [];

    for (const match of activeMatches) {
      const leagueSlug =
        match.league === 'UCL'
          ? 'uefa.champions'
          : match.league === 'UNL'
          ? 'uefa.nations'
          : match.league === 'ISL'
          ? 'ind.1'
          : match.league === 'IFL' || match.league === 'IL'
          ? 'ind.2'
          : match.league === 'LL'
          ? 'esp.1'
          : match.league === 'BL'
          ? 'ger.1'
          : match.league === 'EFL'
          ? 'eng.league_cup'
          : 'eng.1';
      const leagueName =
        match.league === 'UCL'
          ? 'UEFA Champions League'
          : match.league === 'UNL'
          ? 'UEFA Nations League'
          : match.league === 'ISL'
          ? 'Indian Super League'
          : match.league === 'IFL' || match.league === 'IL'
          ? 'Indian Football League'
          : match.league === 'LL'
          ? 'La Liga'
          : match.league === 'BL'
          ? 'Bundesliga'
          : match.league === 'EFL'
          ? 'Carabao Cup'
          : 'Premier League';

      let summary;
      try {
        summary = await espnService.getMatchSummary(leagueSlug, match.event_id);
      } catch (err: any) {
        console.warn(`Summary error for ${match.event_id}:`, err.message);
        continue;
      }

      const shouldTrackLineup = Number(match.track_lineup) === 1 || match.track_mode === 'lineup_only' || match.track_mode === 'full';
      const shouldTrackGoals = match.track_mode === 'full';
      const shouldTrackResults = match.track_mode === 'full' || match.track_mode === 'results_only';
      const isOnlyLineup = shouldTrackLineup && !shouldTrackGoals && !shouldTrackResults;

      // 1. Check Confirmed Lineups: Auto-Post if announced before kickoff (or at match start)
      if (shouldTrackLineup && summary.lineups && (summary.status.state === 'pre' || match.status !== 'FT')) {
        const lineupEventId = `lineup_${match.event_id}`;
        
        if (summary.status.state === 'pre') {
          // Atomic claim: Try inserting lock into D1 first. If already inserted, skip immediately!
          let claimed = false;
          try {
            const insertLock = await env.DB.prepare(
              'INSERT INTO posted_match_events (event_id, match_event_id, event_type, minute, text) VALUES (?, ?, ?, ?, ?)'
            ).bind(match.event_id, lineupEventId, 'lineup', 'Pre-Match', 'Confirmed Lineups').run();
            claimed = Boolean(insertLock.success);
          } catch {
            claimed = false; // Duplicate blocked by unique index!
          }

          if (claimed) {
            const homeClub = summary.lineups.home.team || match.home_team;
            const awayClub = summary.lineups.away.team || match.away_team;
            const fbLineup = formatLineupPost(
              homeClub,
              awayClub,
              summary.lineups.home.formation,
              summary.lineups.away.formation,
              summary.lineups.home.starters,
              summary.lineups.away.starters,
              leagueName
            );

            const waLineup = formatWhatsAppLineup(
              homeClub,
              awayClub,
              summary.lineups.home.formation,
              summary.lineups.away.formation,
              summary.lineups.home.starters,
              summary.lineups.away.starters,
              leagueName
            );

            // Format Kickoff Time for Lineup Card (NO IST)
            let matchTime = '06:00 PM';
            if (match.match_time) {
              try {
                matchTime =
                  new Date(match.match_time).toLocaleTimeString('en-US', {
                    hour: 'numeric',
                    minute: '2-digit',
                    hour12: true,
                    timeZone: 'Asia/Kolkata',
                  });
              } catch {}
            }

            // Generate visual Starting XI Lineup Card
            const fbLineupImg = buildCardImageUrl({
              type: 'lineup',
              status: 'LINEUP',
              home: homeClub,
              away: awayClub,
              homeLogo: match.home_logo,
              awayLogo: match.away_logo,
              leagueName,
              homeXI: summary.lineups.home.starters,
              awayXI: summary.lineups.away.starters,
              matchTime,
              venue: summary.venue,
              channel: 'fb',
            });

            const waLineupImg = buildCardImageUrl({
              type: 'lineup',
              status: 'LINEUP',
              home: homeClub,
              away: awayClub,
              homeLogo: match.home_logo,
              awayLogo: match.away_logo,
              leagueName,
              homeXI: summary.lineups.home.starters,
              awayXI: summary.lineups.away.starters,
              matchTime,
              venue: summary.venue,
              channel: 'wa',
            });

            // Pre-warm card images so thum.io renders and caches them immediately before posters download
            await Promise.allSettled([
              fbLineupImg ? fetch(fbLineupImg).then((r) => r.blob()).catch(() => {}) : Promise.resolve(),
              waLineupImg ? fetch(waLineupImg).then((r) => r.blob()).catch(() => {}) : Promise.resolve(),
            ]);

            // 1. Post to Facebook Page
            if (env.FB_PAGE_ID && env.FB_PAGE_ACCESS_TOKEN) {
              try {
                await facebookPoster.postNews(
                  fbLineup,
                  fbLineupImg,
                  env.FB_PAGE_ID,
                  env.FB_PAGE_ACCESS_TOKEN
                );
              } catch (fbErr: any) {
                console.error('FB Lineup Post error:', fbErr.message);
              }
            }

            // 2. Post to WhatsApp Channel
            try {
              await whatsappPoster.postNews(
                waLineup,
                waLineupImg,
                env.WHATSAPP_API_TOKEN,
                env.WHATSAPP_CHANNEL_ID,
                env.WHATSAPP_API_URL
              );
            } catch (waErr: any) {
              console.error('WhatsApp Lineup Post error:', waErr.message);
            }

            // 3. Post to Telegram Channel
            try {
              await telegramPoster.postNews(
                toTelegramCaption(waLineup),
                waLineupImg,
                env.TELEGRAM_BOT_TOKEN,
                env.TELEGRAM_CHANNEL_ID
              );
            } catch (tgErr: any) {
              console.error('Telegram Lineup Post error:', tgErr.message);
            }

            totalPosted++;
            logDetails.push(`Lineup posted: ${match.home_team} vs ${match.away_team}`);

            // If match was ONLY tracking lineup (neither goals nor results), deactivate it now
            if (isOnlyLineup) {
              try {
                await env.DB.prepare(
                  'UPDATE live_tracked_matches SET is_active = 0, status = "LINEUP_DONE", updated_at = CURRENT_TIMESTAMP WHERE event_id = ?'
                ).bind(match.event_id).run();
                console.log(`[Poll Lineup] Deactivated lineup_only match ${match.event_id} after posting lineup.`);
              } catch (deactErr: any) {
                console.warn(`[Poll Lineup] Error deactivating lineup_only match:`, deactErr.message);
              }
            }
          }
        }
      }

      // 2. Check all events in this match (Goals) - Only if full live tracking
      if (shouldTrackGoals) {
        for (let i = 0; i < summary.events.length; i++) {
          const ev = summary.events[i];
          if (!ev.isShootout && (ev.type.toLowerCase().includes('goal') || ev.scoringPlay)) {
            // Atomic claim: Try inserting lock into D1 first.
            let claimed = false;
            try {
              const insertLock = await env.DB.prepare(
                'INSERT INTO posted_match_events (event_id, match_event_id, event_type, minute, text) VALUES (?, ?, ?, ?, ?)'
              ).bind(match.event_id, ev.id, 'goal', ev.minute, ev.text).run();
              claimed = Boolean(insertLock.success);
            } catch {
              claimed = false; // Duplicate blocked!
            }

            if (claimed) {
              // Calculate accurate running score up to this goal:
              // ESPN scoreboard header score often lags 30-60s behind live event feed.
              // We compute score from:
              // 1) Timeline goal count up to this event
              const goalsUpToNow = summary.events
                .slice(0, i + 1)
                .filter((e) => e.type.toLowerCase().includes('goal') || e.scoringPlay);

              let homeGoalsCount = 0;
              let awayGoalsCount = 0;

              if (summary.homeTeamId && summary.awayTeamId) {
                homeGoalsCount = goalsUpToNow.filter((e) => e.teamId === summary.homeTeamId).length;
                awayGoalsCount = goalsUpToNow.filter((e) => e.teamId === summary.awayTeamId).length;
              }

              // 2) Parse score from event text if present (e.g. "Goal! Como 4, Manchester United 0...")
              let parsedHome: number | null = null;
              let parsedAway: number | null = null;
              const textMatch = ev.text.match(/Goal!\s+(.+?)\s+(\d+),\s+(.+?)\s+(\d+)/i);
              if (textMatch) {
                const team1 = textMatch[1].trim().toLowerCase();
                const score1 = parseInt(textMatch[2], 10);
                const score2 = parseInt(textMatch[4], 10);
                const homeName = (match.home_team || '').toLowerCase();
                if (homeName.includes(team1) || team1.includes(homeName)) {
                  parsedHome = score1;
                  parsedAway = score2;
                } else {
                  parsedHome = score2;
                  parsedAway = score1;
                }
              }

              // 3) Resolve the most accurate non-lagging score
              let finalHomeScore = Math.max(
                parseInt(summary.score.home || '0', 10),
                homeGoalsCount,
                parsedHome !== null ? parsedHome : 0
              );
              let finalAwayScore = Math.max(
                parseInt(summary.score.away || '0', 10),
                awayGoalsCount,
                parsedAway !== null ? parsedAway : 0
              );

              if (ev.teamId === summary.homeTeamId && finalHomeScore === 0) {
                finalHomeScore = 1;
              }
              if (ev.teamId === summary.awayTeamId && finalAwayScore === 0) {
                finalAwayScore = 1;
              }

              const scorerName = formatScorerDisplay(ev);

              // Build dynamic 1:1 Goal Scorecard Graphic (same automated system as HT / FT)
              const goalEvents = summary.events.filter(
                (e: any) => (e.type || '').toLowerCase().includes('goal') || e.scoringPlay
              );
              const hasCurrentEv = goalEvents.some((e: any) => e.id === ev.id);
              const allGoalEvents = hasCurrentEv ? goalEvents : [...goalEvents, ev];

              const homeScorers = allGoalEvents
                .filter((e: any) => (summary.homeTeamId && e.teamId ? e.teamId === summary.homeTeamId : true))
                .map((e: any) => `${formatScorerDisplay(e)} (${e.minute})`)
                .join(',');
              const awayScorers = allGoalEvents
                .filter((e: any) => (summary.awayTeamId && e.teamId ? e.teamId === summary.awayTeamId : true))
                .map((e: any) => `${formatScorerDisplay(e)} (${e.minute})`)
                .join(',');

              const redEvents = summary.events.filter((e: any) => {
                const typeLower = (e.type || '').toLowerCase();
                const textLower = (e.text || '').toLowerCase();
                return (
                  (typeLower.includes('red') && typeLower.includes('card')) ||
                  textLower.includes('red card') ||
                  textLower.includes('sent off') ||
                  textLower.includes('second yellow')
                );
              });
              const homeRedCards = redEvents
                .filter((e: any) => (summary.homeTeamId && e.teamId ? e.teamId === summary.homeTeamId : false))
                .map((e: any) => `${e.player || e.athlete?.displayName || 'Player'} ${e.minute}`)
                .join(',');
              const awayRedCards = redEvents
                .filter((e: any) => (summary.awayTeamId && e.teamId ? e.teamId === summary.awayTeamId : false))
                .map((e: any) => `${e.player || e.athlete?.displayName || 'Player'} ${e.minute}`)
                .join(',');

              const goalCardFb = buildCardImageUrl({
                type: 'goal',
                home: match.home_team,
                away: match.away_team,
                homeScore: String(finalHomeScore),
                awayScore: String(finalAwayScore),
                homeLogo: match.home_logo,
                awayLogo: match.away_logo,
                status: 'GOAL',
                scorer: scorerName,
                minute: ev.minute ? String(ev.minute) : '',
                leagueName,
                homeScorers,
                awayScorers,
                homeRedCards,
                awayRedCards,
                channel: 'fb',
              });

              const goalCardWa = buildCardImageUrl({
                type: 'goal',
                home: match.home_team,
                away: match.away_team,
                homeScore: String(finalHomeScore),
                awayScore: String(finalAwayScore),
                homeLogo: match.home_logo,
                awayLogo: match.away_logo,
                status: 'GOAL',
                scorer: scorerName,
                minute: ev.minute ? String(ev.minute) : '',
                leagueName,
                homeScorers,
                awayScorers,
                homeRedCards,
                awayRedCards,
                channel: 'wa',
              });

              // New Goal! Auto-Post to Inkhel Xtra Facebook + WhatsApp Channel!
              const fbCaption = formatGoalPost(
                match.home_team,
                match.away_team,
                String(finalHomeScore),
                String(finalAwayScore),
                scorerName,
                ev.minute || 'Goal',
                leagueName
              );

              const waCaption = formatWhatsAppGoal(
                match.home_team,
                match.away_team,
                String(finalHomeScore),
                String(finalAwayScore),
                scorerName,
                ev.minute || 'Goal',
                leagueName
              );

              // Pre-warm goal cards sequentially so thum.io doesn't throttle concurrent cold renders
              await prewarmGraphicUrl(goalCardFb);
              await prewarmGraphicUrl(goalCardWa);

              // 1. Post to Inkhel Xtra Facebook Page with HD Goal Graphic!
              if (env.FB_PAGE_ID && env.FB_PAGE_ACCESS_TOKEN) {
                try {
                  await facebookPoster.postNews(
                    fbCaption,
                    goalCardFb,
                    env.FB_PAGE_ID,
                    env.FB_PAGE_ACCESS_TOKEN
                  );
                } catch (fbErr: any) {
                  console.error('FB Live Goal Post error:', fbErr.message);
                }
              }

              // 2. Post to WhatsApp Channel with HD Goal Graphic!
              try {
                await whatsappPoster.postNews(
                  waCaption,
                  goalCardWa,
                  env.WHATSAPP_API_TOKEN,
                  env.WHATSAPP_CHANNEL_ID,
                  env.WHATSAPP_API_URL
                );
              } catch (waErr: any) {
                console.error('WhatsApp Live Goal Post error:', waErr.message);
              }

              // 3. Post to Telegram Channel with HD Goal Graphic!
              try {
                await telegramPoster.postNews(
                  toTelegramCaption(waCaption),
                  goalCardWa,
                  env.TELEGRAM_BOT_TOKEN,
                  env.TELEGRAM_CHANNEL_ID
                );
              } catch (tgErr: any) {
                console.error('Telegram Live Goal Post error:', tgErr.message);
              }

              totalPosted++;
              logDetails.push(`Goal posted: ${ev.athleteName || 'Goal'} (${ev.minute}) - ${match.home_team} vs ${match.away_team}`);
            }
          }
        }

        const hasVar = ['PL', 'UCL', 'LL', 'BL', 'UNL'].includes(match.league);

        // 2b. Check VAR Disallowed Goal Events (Only for competitions with VAR)
        if (hasVar) {
          for (const ev of summary.events) {
            const textLower = (ev.text || '').toLowerCase();
            const typeLower = (ev.type || '').toLowerCase();
            const isVarDisallowed =
              (typeLower.includes('var') && (textLower.includes('no goal') || textLower.includes('disallowed') || textLower.includes('overturned'))) ||
              textLower.includes('goal disallowed') ||
              textLower.includes('disallowed goal') ||
              textLower.includes('var decision: no goal') ||
              textLower.includes('decision: no goal');

            if (isVarDisallowed) {
              const varEventId = `var_${match.event_id}_${ev.id}`;
              let claimed = false;
              try {
                const insertLock = await env.DB.prepare(
                  'INSERT INTO posted_match_events (event_id, match_event_id, event_type, minute, text) VALUES (?, ?, ?, ?, ?)'
                ).bind(match.event_id, varEventId, 'var_disallowed', ev.minute, ev.text).run();
                claimed = Boolean(insertLock.success);
              } catch {
                claimed = false; // Duplicate blocked!
              }

              if (claimed) {
                let reason = 'Offside/Foul';
                if (textLower.includes('offside')) reason = 'Offside';
                else if (textLower.includes('handball')) reason = 'Handball';
                else if (textLower.includes('foul')) reason = 'Foul';

                const fbVar = formatVarDisallowedPost(
                  match.home_team,
                  match.away_team,
                  summary.score.home,
                  summary.score.away,
                  ev.minute || 'VAR',
                  reason,
                  leagueName
                );

                const waVar = formatWhatsAppVarDisallowed(
                  match.home_team,
                  match.away_team,
                  summary.score.home,
                  summary.score.away,
                  ev.minute || 'VAR',
                  reason,
                  leagueName
                );

                const noGoalCardFb = buildCardImageUrl({
                  type: 'no_goal',
                  status: 'NO_GOAL',
                  home: match.home_team,
                  away: match.away_team,
                  homeLogo: match.home_logo,
                  awayLogo: match.away_logo,
                  leagueName,
                  channel: 'fb',
                });

                const noGoalCardWa = buildCardImageUrl({
                  type: 'no_goal',
                  status: 'NO_GOAL',
                  home: match.home_team,
                  away: match.away_team,
                  homeLogo: match.home_logo,
                  awayLogo: match.away_logo,
                  leagueName,
                  channel: 'wa',
                });

                if (env.FB_PAGE_ID && env.FB_PAGE_ACCESS_TOKEN) {
                  try {
                    await facebookPoster.postNews(fbVar, noGoalCardFb, env.FB_PAGE_ID, env.FB_PAGE_ACCESS_TOKEN);
                  } catch (fbErr: any) {
                    console.error('FB VAR Alert error:', fbErr.message);
                  }
                }

                try {
                  await whatsappPoster.postNews(
                    waVar,
                    noGoalCardWa,
                    env.WHATSAPP_API_TOKEN,
                    env.WHATSAPP_CHANNEL_ID,
                    env.WHATSAPP_API_URL
                  );
                } catch (waErr: any) {
                  console.error('WhatsApp VAR Alert error:', waErr.message);
                }

                try {
                  await telegramPoster.postNews(
                    toTelegramCaption(waVar),
                    noGoalCardWa,
                    env.TELEGRAM_BOT_TOKEN,
                    env.TELEGRAM_CHANNEL_ID
                  );
                } catch (tgErr: any) {
                  console.error('Telegram VAR Alert error:', tgErr.message);
                }

                totalPosted++;
                logDetails.push(`VAR Disallowed Goal posted: ${match.home_team} vs ${match.away_team} (${ev.minute})`);
              }
            }
          }
        }

        // 2c. Check Score Decrement (Score dropped after a previously posted goal was overturned by VAR)
        if (hasVar && match.last_score && match.last_score.includes('-')) {
          const [prevHStr, prevAStr] = match.last_score.split('-');
          const prevH = parseInt(prevHStr, 10) || 0;
          const prevA = parseInt(prevAStr, 10) || 0;
          const curH = parseInt(summary.score.home, 10) || 0;
          const curA = parseInt(summary.score.away, 10) || 0;

          if ((curH < prevH || curA < prevA) && (prevH > 0 || prevA > 0)) {
            const varDropEventId = `var_drop_${match.event_id}_${curH}_${curA}`;
            let claimed = false;
            try {
              const insertLock = await env.DB.prepare(
                'INSERT INTO posted_match_events (event_id, match_event_id, event_type, minute, text) VALUES (?, ?, ?, ?, ?)'
              ).bind(match.event_id, varDropEventId, 'var_disallowed', summary.status.clock, `Score drop from ${match.last_score} to ${curH}-${curA}`).run();
              claimed = Boolean(insertLock.success);
            } catch {
              claimed = false;
            }

            if (claimed) {
              const fbVar = formatVarDisallowedPost(
                match.home_team,
                match.away_team,
                summary.score.home,
                summary.score.away,
                summary.status.clock || 'VAR',
                'Overturned by VAR',
                leagueName
              );

              const waVar = formatWhatsAppVarDisallowed(
                match.home_team,
                match.away_team,
                summary.score.home,
                summary.score.away,
                summary.status.clock || 'VAR',
                'Overturned by VAR',
                leagueName
              );

              const noGoalCardFb = buildCardImageUrl({
                type: 'no_goal',
                status: 'NO_GOAL',
                home: match.home_team,
                away: match.away_team,
                homeLogo: match.home_logo,
                awayLogo: match.away_logo,
                leagueName,
                channel: 'fb',
              });

              const noGoalCardWa = buildCardImageUrl({
                type: 'no_goal',
                status: 'NO_GOAL',
                home: match.home_team,
                away: match.away_team,
                homeLogo: match.home_logo,
                awayLogo: match.away_logo,
                leagueName,
                channel: 'wa',
              });

              if (env.FB_PAGE_ID && env.FB_PAGE_ACCESS_TOKEN) {
                try {
                  await facebookPoster.postNews(fbVar, noGoalCardFb, env.FB_PAGE_ID, env.FB_PAGE_ACCESS_TOKEN);
                } catch (fbErr: any) {
                  console.error('FB Score Drop VAR Alert error:', fbErr.message);
                }
              }

              try {
                await whatsappPoster.postNews(
                  waVar,
                  noGoalCardWa,
                  env.WHATSAPP_API_TOKEN,
                  env.WHATSAPP_CHANNEL_ID,
                  env.WHATSAPP_API_URL
                );
              } catch (waErr: any) {
                console.error('WA Score Drop VAR Alert error:', waErr.message);
              }

              try {
                await telegramPoster.postNews(
                  toTelegramCaption(waVar),
                  noGoalCardWa,
                  env.TELEGRAM_BOT_TOKEN,
                  env.TELEGRAM_CHANNEL_ID
                );
              } catch (tgErr: any) {
                console.error('Telegram Score Drop VAR Alert error:', tgErr.message);
              }

              totalPosted++;
              logDetails.push(`VAR Score Decrement posted: ${match.home_team} vs ${match.away_team}`);
            }
          }
        }

        // 2d. Check Red Card Events (Skipped if results_only)
        for (const ev of summary.events) {
          const textLower = (ev.text || '').toLowerCase();
          const typeLower = (ev.type || '').toLowerCase();
          const isRedCard =
            (typeLower.includes('red') && typeLower.includes('card')) ||
            textLower.includes('red card') ||
            textLower.includes('shown the red card') ||
            typeLower.includes('second-yellow');

          if (isRedCard) {
            const redCardEventId = `red_${match.event_id}_${ev.id}`;
            let claimed = false;
            try {
              const insertLock = await env.DB.prepare(
                'INSERT INTO posted_match_events (event_id, match_event_id, event_type, minute, text) VALUES (?, ?, ?, ?, ?)'
              ).bind(match.event_id, redCardEventId, 'red_card', ev.minute, ev.text).run();
              claimed = Boolean(insertLock.success);
            } catch {
              claimed = false; // Duplicate blocked!
            }

            if (claimed) {
              const teamName =
                ev.teamId === summary.homeTeamId
                  ? match.home_team
                  : ev.teamId === summary.awayTeamId
                  ? match.away_team
                  : undefined;

              const fbRed = formatRedCardPost(
                match.home_team,
                match.away_team,
                summary.score.home,
                summary.score.away,
                ev.athleteName,
                teamName,
                ev.minute || 'Card',
                leagueName
              );

              const waRed = formatWhatsAppRedCard(
                match.home_team,
                match.away_team,
                summary.score.home,
                summary.score.away,
                ev.athleteName,
                teamName,
                ev.minute || 'Card',
                leagueName
              );

              const redCardFb = buildCardImageUrl({
                type: 'red_card',
                home: match.home_team,
                away: match.away_team,
                homeScore: summary.score.home,
                awayScore: summary.score.away,
                homeLogo: match.home_logo,
                awayLogo: match.away_logo,
                status: 'RED_CARD',
                scorer: ev.athleteName || 'RED CARD',
                minute: ev.minute ? String(ev.minute) : '',
                leagueName,
                channel: 'fb',
              });

              const redCardWa = buildCardImageUrl({
                type: 'red_card',
                home: match.home_team,
                away: match.away_team,
                homeScore: summary.score.home,
                awayScore: summary.score.away,
                homeLogo: match.home_logo,
                awayLogo: match.away_logo,
                status: 'RED_CARD',
                scorer: ev.athleteName || 'RED CARD',
                minute: ev.minute ? String(ev.minute) : '',
                leagueName,
                channel: 'wa',
              });

              await prewarmGraphicUrl(redCardFb);
              await prewarmGraphicUrl(redCardWa);

              if (env.FB_PAGE_ID && env.FB_PAGE_ACCESS_TOKEN) {
                try {
                  await facebookPoster.postNews(fbRed, redCardFb, env.FB_PAGE_ID, env.FB_PAGE_ACCESS_TOKEN);
                } catch (fbErr: any) {
                  console.error('FB Red Card Alert error:', fbErr.message);
                }
              }

              try {
                await whatsappPoster.postNews(
                  waRed,
                  redCardWa,
                  env.WHATSAPP_API_TOKEN,
                  env.WHATSAPP_CHANNEL_ID,
                  env.WHATSAPP_API_URL
                );
              } catch (waErr: any) {
                console.error('WhatsApp Red Card Alert error:', waErr.message);
              }

              try {
                await telegramPoster.postNews(
                  toTelegramCaption(waRed),
                  redCardWa,
                  env.TELEGRAM_BOT_TOKEN,
                  env.TELEGRAM_CHANNEL_ID
                );
              } catch (tgErr: any) {
                console.error('Telegram Red Card Alert error:', tgErr.message);
              }

              totalPosted++;
              logDetails.push(`Red Card posted: ${ev.athleteName || 'Player'} (${ev.minute}) - ${match.home_team} vs ${match.away_team}`);
            }
          }
        }
      }

      // Always update last_score in live_tracked_matches
      await env.DB.prepare(
        'UPDATE live_tracked_matches SET last_score = ? WHERE event_id = ?'
      ).bind(`${summary.score.home}-${summary.score.away}`, match.event_id).run();

      // 3. Check Half Time Stats
      if (summary.status.isHalftime && shouldTrackResults) {
        const htEventId = `ht_${match.event_id}`;
        let claimed = false;

        // Guard against ESPN keyEvents lagging behind HT status whistle (e.g. 45+4' goal):
        // If total header score > goal events found so far, wait up to 120s for ESPN keyEvents to catch up.
        const headerTotalGoals =
          (parseInt(summary.score?.home ?? '0', 10) || 0) +
          (parseInt(summary.score?.away ?? '0', 10) || 0);
        const currentGoalEvents = (summary.events || []).filter(
          (ev: any) => !ev.isShootout && (ev.type?.toLowerCase().includes('goal') || ev.scoringPlay)
        );
        let htReadyToPost = currentGoalEvents.length >= headerTotalGoals;
        if (!htReadyToPost) {
          const alreadyPostedHt = await env.DB.prepare(
            'SELECT 1 FROM posted_match_events WHERE match_event_id = ?'
          ).bind(htEventId).first();
          if (!alreadyPostedHt) {
            const waitKey = `ht_wait_${match.event_id}`;
            const waitRow = await env.DB.prepare(
              'SELECT text FROM posted_match_events WHERE match_event_id = ?'
            ).bind(waitKey).first<{ text: string }>();
            const nowMs = Date.now();
            if (!waitRow) {
              await env.DB.prepare(
                'INSERT OR IGNORE INTO posted_match_events (event_id, match_event_id, event_type, minute, text) VALUES (?, ?, ?, ?, ?)'
              ).bind(match.event_id, waitKey, 'ht_wait', 'HT', String(nowMs)).run();
              console.log(`[HT Guard] ${match.home_team} vs ${match.away_team}: Header goals (${headerTotalGoals}) > events (${currentGoalEvents.length}). Waiting up to 120s for ESPN keyEvents...`);
            } else {
              const firstSeenMs = parseInt(waitRow.text || '0', 10) || nowMs;
              if (nowMs - firstSeenMs >= 120_000) {
                console.log(`[HT Guard] Timeout (120s) reached for ${match.home_team} vs ${match.away_team}. Proceeding with HT post.`);
                htReadyToPost = true;
              } else {
                console.log(`[HT Guard] Still waiting (${Math.round((nowMs - firstSeenMs) / 1000)}s/120s) for ESPN keyEvents...`);
              }
            }
          }
        }

        if (!htReadyToPost) {
          continue;
        }

        // Photo Selection Hierarchy:
        // Priority 1: User Manual HT Photo (uploaded / pasted by user) ALWAYS takes 1st priority, even if graphic mode is enabled!
        let htPhotoToUse = '';
        const hasManualHtPhoto = Boolean(match.manual_ht_photo && match.manual_ht_photo.trim().length > 0);
        const isGraphicMode = Number(match.use_graphic) === 1 && !hasManualHtPhoto;

        if (hasManualHtPhoto) {
          htPhotoToUse = match.manual_ht_photo.trim();
          console.log(`[HT Photo] Priority 1: Using User Manual HT Photo: ${htPhotoToUse} (overrides graphic/external)`);
        } else if (Number(match.use_graphic) === 1) {
          console.log(`[HT Photo] Graphic mode enabled for ${match.home_team} vs ${match.away_team}: Skipping external photo search.`);
        }

        // Priority 2: Check verified Club Official Twitter for clean on-pitch celebration/action photo
        if (!isGraphicMode && !htPhotoToUse) {
          try {
            const curHomeScore = parseInt(summary.score?.home ?? String(match.home_score ?? 0), 10) || 0;
            const curAwayScore = parseInt(summary.score?.away ?? String(match.away_score ?? 0), 10) || 0;
            const isHomeLeading = curHomeScore > curAwayScore;
            const isAwayLeading = curAwayScore > curHomeScore;
            const leadingTeam = isHomeLeading ? match.home_team : isAwayLeading ? match.away_team : undefined;
            const trailingTeam = isHomeLeading ? match.away_team : isAwayLeading ? match.home_team : undefined;
            const isHtDraw = curHomeScore === curAwayScore;
            const htGoalEvents = (summary.events || []).filter((ev: any) => ev.type?.toLowerCase().includes('goal') || ev.scoringPlay);
            const htWinningScorers = isHomeLeading
              ? htGoalEvents.filter((g: any) => g.teamId === summary.homeTeamId).map((g: any) => g.athleteName).filter(Boolean)
              : isAwayLeading
              ? htGoalEvents.filter((g: any) => g.teamId === summary.awayTeamId).map((g: any) => g.athleteName).filter(Boolean)
              : [];

            const clubPhoto = await clubPhotoService.getMatchActionPhoto({
              homeTeam: match.home_team,
              awayTeam: match.away_team,
              winningTeam: leadingTeam,
              losingTeam: trailingTeam,
              winningScorers: htWinningScorers,
              isDraw: isHtDraw,
              isHalftime: true,
              matchTime: match.match_time,
              env,
            });

            if (clubPhoto) {
              htPhotoToUse = clubPhoto;
              console.log(`[HT Photo] Priority 2: Selected clean Club Twitter photo: ${htPhotoToUse}`);
            }
          } catch (e: any) {
            console.warn('[HT Photo] Club Twitter lookup error:', e.message);
          }
        }

        // Priority 3: Fallback to FotMob (all leagues including ISL)
        if (!isGraphicMode && !htPhotoToUse) {
          try {
            const curHomeScore = parseInt(summary.score?.home ?? String(match.home_score ?? 0), 10) || 0;
            const curAwayScore = parseInt(summary.score?.away ?? String(match.away_score ?? 0), 10) || 0;
            const isHomeLeading = curHomeScore > curAwayScore;
            const isAwayLeading = curAwayScore > curHomeScore;
            const leadingTeam = isHomeLeading ? match.home_team : isAwayLeading ? match.away_team : undefined;
            const trailingTeam = isHomeLeading ? match.away_team : isAwayLeading ? match.home_team : undefined;
            const isHtDraw = curHomeScore === curAwayScore;

            const fotmobRes = await fotmobService.getMatchPhotos({
              homeTeam: match.home_team,
              awayTeam: match.away_team,
              winningTeam: leadingTeam,
              losingTeam: trailingTeam,
              isDraw: isHtDraw,
            });
            if (fotmobRes.bestPhoto) {
              htPhotoToUse = fotmobRes.bestPhoto;
              console.log(`[HT Photo] Priority 3: Selected FotMob photo: ${htPhotoToUse}`);
            }
          } catch (e: any) {
            console.warn('[HT Photo] FotMob lookup error:', e.message);
          }
        }
        // Priority 4: Generated Scorecard Graphic (fbImage/waImage via buildCardImageUrl)

        try {
          const insertLock = await env.DB.prepare(
            'INSERT INTO posted_match_events (event_id, match_event_id, event_type, minute, text) VALUES (?, ?, ?, ?, ?)'
          ).bind(match.event_id, htEventId, 'half_time', 'HT', htPhotoToUse).run();
          claimed = Boolean(insertLock.success);
        } catch {
          claimed = false; // Duplicate blocked!
        }

        if (claimed) {
          const goalEvents = summary.events.filter((ev: any) => ev.type.toLowerCase().includes('goal') || ev.scoringPlay);
          const scorersText = formatMatchScorersDisplay(goalEvents, summary.homeTeamId, summary.awayTeamId);

          const homeScorers = goalEvents
            .filter((ev: any) => (summary.homeTeamId && ev.teamId ? ev.teamId === summary.homeTeamId : true))
            .map((ev: any) => `${formatScorerDisplay(ev)} (${ev.minute})`)
            .join(',');

          const awayScorers = goalEvents
            .filter((ev: any) => (summary.awayTeamId && ev.teamId ? ev.teamId === summary.awayTeamId : false))
            .map((ev: any) => `${formatScorerDisplay(ev)} (${ev.minute})`)
            .join(',');

          const htRedEvents = (summary.events || []).filter((ev: any) => {
            const typeLower = (ev.type || '').toLowerCase();
            const textLower = (ev.text || '').toLowerCase();
            return (
              (typeLower.includes('red') && typeLower.includes('card')) ||
              textLower.includes('red card') ||
              typeLower.includes('second-yellow') ||
              textLower.includes('second yellow')
            );
          });
          const redCardsText = formatMatchRedCardsDisplay(htRedEvents, summary.homeTeamId, summary.awayTeamId);
          const homeRedCards = htRedEvents
            .filter((ev: any) => (summary.homeTeamId && ev.teamId ? ev.teamId === summary.homeTeamId : false))
            .map((ev: any) => `${ev.player || ev.athlete?.displayName || 'Player'} ${ev.minute}`)
            .join(',');
          const awayRedCards = htRedEvents
            .filter((ev: any) => (summary.awayTeamId && ev.teamId ? ev.teamId === summary.awayTeamId : false))
            .map((ev: any) => `${ev.player || ev.athlete?.displayName || 'Player'} ${ev.minute}`)
            .join(',');

          const fbHT = formatHalfTimePost(
            match.home_team,
            match.away_team,
            summary.score.home,
            summary.score.away,
            scorersText,
            summary.stats,
            leagueName,
            redCardsText,
            !shouldTrackGoals
          );

          const waHT = formatWhatsAppHalfTime(
            match.home_team,
            match.away_team,
            summary.score.home,
            summary.score.away,
            scorersText,
            summary.stats,
            leagueName,
            redCardsText,
            !shouldTrackGoals
          );

          const statsSummary = summary.stats
            ? `Possession: ${summary.stats.home.possession} - ${summary.stats.away.possession}  •  Shots (Target): ${summary.stats.home.shots}(${summary.stats.home.shotsOnTarget}) - ${summary.stats.away.shots}(${summary.stats.away.shotsOnTarget})`
            : '';

          // Facebook Image: Priority #1 Match press photo; fallback to dynamic graphic
          const fbImage =
            (!isGraphicMode && htPhotoToUse)
              ? htPhotoToUse
              : buildCardImageUrl({
                  home: match.home_team,
                  away: match.away_team,
                  homeScore: summary.score.home,
                  awayScore: summary.score.away,
                  homeLogo: match.home_logo,
                  awayLogo: match.away_logo,
                  status: 'HT',
                  leagueName,
                  homeScorers,
                  awayScorers,
                  homeRedCards,
                  awayRedCards,
                  stats: summary.stats,
                  channel: 'fb',
                  bgImage: isGraphicMode ? undefined : htPhotoToUse,
                });

          // WhatsApp Image: Priority #1 Match press photo; fallback to dynamic graphic
          const waImage =
            (!isGraphicMode && htPhotoToUse)
              ? htPhotoToUse
              : buildCardImageUrl({
                  home: match.home_team,
                  away: match.away_team,
                  homeScore: summary.score.home,
                  awayScore: summary.score.away,
                  homeLogo: match.home_logo,
                  awayLogo: match.away_logo,
                  status: 'HT',
                  leagueName,
                  homeScorers,
                  awayScorers,
                  homeRedCards,
                  awayRedCards,
                  stats: summary.stats,
                  channel: 'wa',
                  bgImage: isGraphicMode ? undefined : htPhotoToUse,
                });

          // Pre-warm card images sequentially so thum.io doesn't throttle concurrent cold renders
          await prewarmGraphicUrl(fbImage);
          await prewarmGraphicUrl(waImage);

          if (env.FB_PAGE_ID && env.FB_PAGE_ACCESS_TOKEN) {
            try {
              await facebookPoster.postNews(fbHT, fbImage, env.FB_PAGE_ID, env.FB_PAGE_ACCESS_TOKEN);
            } catch (fbErr: any) {
              console.error('FB HT Stats error:', fbErr.message);
            }
          }

          try {
            const waRes = await whatsappPoster.postNews(
              waHT,
              waImage,
              env.WHATSAPP_API_TOKEN,
              env.WHATSAPP_CHANNEL_ID,
              env.WHATSAPP_API_URL
            );
            if (!waRes.success) {
              console.warn('[Poll HT] WhatsApp post warning:', waRes.error);
            }
          } catch (waErr: any) {
            console.error('WA HT Stats error:', waErr.message);
          }

          try {
            await telegramPoster.postNews(
              toTelegramCaption(waHT),
              waImage,
              env.TELEGRAM_BOT_TOKEN,
              env.TELEGRAM_CHANNEL_ID
            );
          } catch (tgErr: any) {
            console.error('Telegram HT Stats error:', tgErr.message);
          }

          if (fbImage) {
            try {
              await instagramPoster.postNews(fbHT, fbImage, env);
            } catch (igErr: any) {
              console.error('Instagram HT error:', igErr.message);
            }
          }

          totalPosted++;
          logDetails.push(`Half Time stats posted: ${match.home_team} vs ${match.away_team}`);
        }
      }

      // 3b. Check Half Time Stats Graphic (~15 seconds after Half Time post, Live mode only)
      if (shouldTrackGoals && !summary.status.isFullTime && hasMeaningfulStats(summary.stats, match.league_name)) {
        try {
          const htRecord = await env.DB.prepare(
            'SELECT created_at FROM posted_match_events WHERE event_id = ? AND match_event_id = ?'
          ).bind(match.event_id, `ht_${match.event_id}`).first<{ created_at: string }>();

          if (htRecord?.created_at) {
            const htTime = new Date(htRecord.created_at).getTime();
            const elapsedSec = (Date.now() - htTime) / 1000;

            if (elapsedSec >= 15) {
              const htStatsEventId = `ht_stats_${match.event_id}`;
              const htHomeScore = summary.score.home;
              const htAwayScore = summary.score.away;
              let claimedHtStats = false;
              try {
                const insertLock = await env.DB.prepare(
                  'INSERT INTO posted_match_events (event_id, match_event_id, event_type, minute, text) VALUES (?, ?, ?, ?, ?)'
                ).bind(match.event_id, htStatsEventId, 'ht_stats', 'HT+15s', `${match.home_team} ${htHomeScore}-${htAwayScore} ${match.away_team}`).run();
                claimedHtStats = Boolean(insertLock.success);
              } catch {
                claimedHtStats = false;
              }

              if (claimedHtStats) {
                const fbHtStats = formatStatsPost(
                  match.home_team,
                  match.away_team,
                  htHomeScore,
                  htAwayScore,
                  leagueName,
                  'HT'
                );
                const waHtStats = formatWhatsAppStats(
                  match.home_team,
                  match.away_team,
                  htHomeScore,
                  htAwayScore,
                  leagueName,
                  'HT'
                );

                const fbHtStatsPhoto = buildCardImageUrl({
                  type: 'stats',
                  home: match.home_team,
                  away: match.away_team,
                  homeScore: htHomeScore,
                  awayScore: htAwayScore,
                  homeLogo: match.home_logo,
                  awayLogo: match.away_logo,
                  status: 'HT_STATS',
                  leagueName,
                  stats: summary.stats,
                  channel: 'fb',
                });
                const waHtStatsPhoto = buildCardImageUrl({
                  type: 'stats',
                  home: match.home_team,
                  away: match.away_team,
                  homeScore: htHomeScore,
                  awayScore: htAwayScore,
                  homeLogo: match.home_logo,
                  awayLogo: match.away_logo,
                  status: 'HT_STATS',
                  leagueName,
                  stats: summary.stats,
                  channel: 'wa',
                });

                if (env.FB_PAGE_ID && env.FB_PAGE_ACCESS_TOKEN) {
                  try {
                    await facebookPoster.postNews(fbHtStats, fbHtStatsPhoto, env.FB_PAGE_ID, env.FB_PAGE_ACCESS_TOKEN);
                  } catch (fbErr: any) {
                    console.error('FB HT Stats graphic error:', fbErr.message);
                  }
                }

                try {
                  await whatsappPoster.postNews(
                    waHtStats,
                    waHtStatsPhoto,
                    env.WHATSAPP_API_TOKEN,
                    env.WHATSAPP_CHANNEL_ID,
                    env.WHATSAPP_API_URL
                  );
                } catch (waErr: any) {
                  console.error('WA HT Stats graphic error:', waErr.message);
                }

                try {
                  await telegramPoster.postNews(
                    toTelegramCaption(waHtStats),
                    waHtStatsPhoto,
                    env.TELEGRAM_BOT_TOKEN,
                    env.TELEGRAM_CHANNEL_ID
                  );
                } catch (tgErr: any) {
                  console.error('Telegram HT Stats graphic error:', tgErr.message);
                }

                if (fbHtStatsPhoto) {
                  try {
                    await instagramPoster.postNews(fbHtStats, fbHtStatsPhoto, env);
                  } catch (igErr: any) {
                    console.error('Instagram HT Stats graphic error:', igErr.message);
                  }
                }

                totalPosted++;
                logDetails.push(`Half Time Stats graphic posted: ${match.home_team} ${htHomeScore}-${htAwayScore} ${match.away_team}`);
              }
            }
          }
        } catch (htStatsErr: any) {
          console.error('HT Stats posting error:', htStatsErr.message);
        }
      }

      // 4. Check Full Time Stats & Final Result
      if (summary.status.isFullTime && shouldTrackResults) {
        const ftEventId = `ft_${match.event_id}`;
        let claimed = false;
        try {
          const insertLock = await env.DB.prepare(
            'INSERT INTO posted_match_events (event_id, match_event_id, event_type, minute, text) VALUES (?, ?, ?, ?, ?)'
          ).bind(match.event_id, ftEventId, 'full_time', 'FT', 'Full Time Result & Stats').run();
          claimed = Boolean(insertLock.success);
        } catch {
          claimed = false; // Duplicate blocked!
        }

        if (claimed) {
          const goalEvents = summary.events.filter((ev: any) => ev.type.toLowerCase().includes('goal') || ev.scoringPlay);
          const scorersText = formatMatchScorersDisplay(goalEvents, summary.homeTeamId, summary.awayTeamId);

          const homeScorers = goalEvents
            .filter((ev: any) => (summary.homeTeamId && ev.teamId ? ev.teamId === summary.homeTeamId : true))
            .map((ev: any) => `${formatScorerDisplay(ev)} (${ev.minute})`)
            .join(',');

          const awayScorers = goalEvents
            .filter((ev: any) => (summary.awayTeamId && ev.teamId ? ev.teamId === summary.awayTeamId : false))
            .map((ev: any) => `${formatScorerDisplay(ev)} (${ev.minute})`)
            .join(',');

          const ftRedEvents = (summary.events || []).filter((ev: any) => {
            const typeLower = (ev.type || '').toLowerCase();
            const textLower = (ev.text || '').toLowerCase();
            return (
              (typeLower.includes('red') && typeLower.includes('card')) ||
              textLower.includes('red card') ||
              typeLower.includes('second-yellow') ||
              textLower.includes('second yellow')
            );
          });
          const redCardsText = formatMatchRedCardsDisplay(ftRedEvents, summary.homeTeamId, summary.awayTeamId);
          const homeRedCards = ftRedEvents
            .filter((ev: any) => (summary.homeTeamId && ev.teamId ? ev.teamId === summary.homeTeamId : false))
            .map((ev: any) => `${ev.player || ev.athlete?.displayName || 'Player'} ${ev.minute}`)
            .join(',');
          const awayRedCards = ftRedEvents
            .filter((ev: any) => (summary.awayTeamId && ev.teamId ? ev.teamId === summary.awayTeamId : false))
            .map((ev: any) => `${ev.player || ev.athlete?.displayName || 'Player'} ${ev.minute}`)
            .join(',');

          const isShootoutConcluded = Boolean(summary.shootout?.hasShootout && summary.shootout.isFinal);

          const fbFT = formatFullTimePost(
            match.home_team,
            match.away_team,
            summary.score.home,
            summary.score.away,
            scorersText,
            summary.stats,
            leagueName,
            isShootoutConcluded ? summary.shootout : undefined,
            redCardsText,
            !shouldTrackGoals
          );

          const waFT = formatWhatsAppFullTime(
            match.home_team,
            match.away_team,
            summary.score.home,
            summary.score.away,
            scorersText,
            summary.stats,
            leagueName,
            isShootoutConcluded ? summary.shootout : undefined,
            redCardsText,
            !shouldTrackGoals
          );

          // If shootout was already included with FT, mark pen event as posted
          if (isShootoutConcluded) {
            try {
              await env.DB.prepare(
                'INSERT INTO posted_match_events (event_id, match_event_id, event_type, minute, text) VALUES (?, ?, ?, ?, ?)'
              ).bind(
                match.event_id,
                `pen_${match.event_id}`,
                'shootout',
                'Pens',
                `Shootout: ${summary.shootout!.home}-${summary.shootout!.away}`
              ).run();
            } catch {}
          }

          const statsSummary = summary.stats
            ? `Possession: ${summary.stats.home.possession} - ${summary.stats.away.possession}  •  Shots (Target): ${summary.stats.home.shots}(${summary.stats.home.shotsOnTarget}) - ${summary.stats.away.shots}(${summary.stats.away.shotsOnTarget})`
            : '';

          // Determine FT Photo:
          // Check if Half Time had a photo stored in D1
          let htPhoto = '';
          try {
            const htRow = await env.DB.prepare(
              'SELECT text FROM posted_match_events WHERE match_event_id = ?'
            ).bind(`ht_${match.event_id}`).first<{ text: string }>();
            if (htRow?.text && htRow.text.startsWith('http')) {
              htPhoto = htRow.text;
            }
          } catch {}

          // Determine FT Photo smartly based on match outcome:
          // 1) If Draw: Any match action photo is fine.
          // 2) If Winner: Strictly prioritize photos of the WINNING team and filter out photos celebrating the losing team!
          const homeScoreNum = parseInt(summary.score.home || '0', 10);
          const awayScoreNum = parseInt(summary.score.away || '0', 10);
          const isDraw = homeScoreNum === awayScoreNum;

          const winningTeamName = homeScoreNum > awayScoreNum ? match.home_team : (awayScoreNum > homeScoreNum ? match.away_team : '');
          const losingTeamName = homeScoreNum > awayScoreNum ? match.away_team : (awayScoreNum > homeScoreNum ? match.home_team : '');

          const winningScorers = goalEvents
            .filter((ev: any) => {
              if (homeScoreNum > awayScoreNum) return summary.homeTeamId && ev.teamId ? ev.teamId === summary.homeTeamId : true;
              if (awayScoreNum > homeScoreNum) return summary.awayTeamId && ev.teamId ? ev.teamId === summary.awayTeamId : true;
              return false;
            })
            .map((ev: any) => ev.athleteName)
            .filter(Boolean);

          const photoCandidates = summary.matchPhotos || (summary.matchImages || []).map((u: string) => ({ url: u, caption: '' }));

          let chosenPhoto = '';
          const hasManualFtPhoto = Boolean(match.manual_ft_photo && match.manual_ft_photo.trim().length > 0);
          const isGraphicMode = Number(match.use_graphic) === 1 && !hasManualFtPhoto;

          if (hasManualFtPhoto) {
            chosenPhoto = match.manual_ft_photo.trim();
            console.log(`[FT Photo] Priority 1: Using User Manual FT Photo: ${chosenPhoto} (overrides graphic/external)`);
          } else if (Number(match.use_graphic) === 1) {
            console.log(`[FT Photo] Graphic mode enabled for ${match.home_team} vs ${match.away_team}: Skipping external photo search.`);
          }

          // Priority 2: Check verified Club Official Twitter for clean on-pitch celebration/action photo
          if (!isGraphicMode && !chosenPhoto) {
            try {
              const clubPhoto = await clubPhotoService.getMatchActionPhoto({
                homeTeam: match.home_team,
                awayTeam: match.away_team,
                winningTeam: isDraw ? undefined : winningTeamName,
                losingTeam: isDraw ? undefined : losingTeamName,
                winningScorers,
                isDraw,
                isHalftime: false,
                avoidPhotoUrl: htPhoto,
                matchTime: match.match_time,
                env,
              });

              if (clubPhoto) {
                chosenPhoto = clubPhoto;
                console.log(`[FT Photo] Priority 2: Selected clean Club Twitter photo: ${chosenPhoto}`);
              }
            } catch (clubErr: any) {
              console.warn('[FT Photo] Club Twitter lookup error:', clubErr.message);
            }
          }

          // Priority 3: Fallback to FotMob (all leagues including ISL)
          if (!isGraphicMode && !chosenPhoto) {
            try {
              const fotmobRes = await fotmobService.getMatchPhotos({
                homeTeam: match.home_team,
                awayTeam: match.away_team,
                winningTeam: isDraw ? undefined : winningTeamName,
                losingTeam: isDraw ? undefined : losingTeamName,
                winningScorers,
                isDraw,
              });
              // Pick best photo strictly avoiding Half Time photo!
              if (fotmobRes.bestPhoto && fotmobRes.bestPhoto !== htPhoto) {
                chosenPhoto = fotmobRes.bestPhoto;
                console.log(`[FT Photo] Priority 3: Selected FotMob best photo: ${chosenPhoto}`);
              } else if (fotmobRes.allPhotos && fotmobRes.allPhotos.length > 0) {
                const runnerUp = fotmobRes.allPhotos.find((p) => p !== htPhoto);
                if (runnerUp) {
                  chosenPhoto = runnerUp;
                  console.log(`[FT Photo] Priority 3: Selected FotMob runner-up photo: ${chosenPhoto}`);
                }
              }
            } catch (fotmobErr: any) {
              console.warn('[FT Photo] FotMob lookup error:', fotmobErr.message);
            }
          }

          // Strict: NO ESPN archive photo fallback (prevents old away jersey file photos). If no fresh FotMob photo, fallback directly to Scorecard Graphic!

          // Facebook Image: Priority #1 Match press photo; fallback to dynamic graphic
          const fbImage =
            (!isGraphicMode && chosenPhoto)
              ? chosenPhoto
              : buildCardImageUrl({
                  home: match.home_team,
                  away: match.away_team,
                  homeScore: summary.score.home,
                  awayScore: summary.score.away,
                  pen: isShootoutConcluded && summary.shootout ? `${summary.shootout.home}-${summary.shootout.away}` : undefined,
                  homeLogo: match.home_logo,
                  awayLogo: match.away_logo,
                  status: 'FT',
                  leagueName,
                  homeScorers,
                  awayScorers,
                  homeRedCards,
                  awayRedCards,
                  stats: summary.stats,
                  channel: 'fb',
                  bgImage: isGraphicMode ? undefined : chosenPhoto,
                });

          // WhatsApp Image: Priority #1 Match press photo; fallback to dynamic graphic
          const waImage =
            (!isGraphicMode && chosenPhoto)
              ? chosenPhoto
              : buildCardImageUrl({
                  home: match.home_team,
                  away: match.away_team,
                  homeScore: summary.score.home,
                  awayScore: summary.score.away,
                  pen: isShootoutConcluded && summary.shootout ? `${summary.shootout.home}-${summary.shootout.away}` : undefined,
                  homeLogo: match.home_logo,
                  awayLogo: match.away_logo,
                  status: 'FT',
                  leagueName,
                  homeScorers,
                  awayScorers,
                  homeRedCards,
                  awayRedCards,
                  stats: summary.stats,
                  channel: 'wa',
                  bgImage: isGraphicMode ? undefined : chosenPhoto,
                });

          // Pre-warm card images sequentially so thum.io doesn't throttle concurrent cold renders
          await prewarmGraphicUrl(fbImage);
          await prewarmGraphicUrl(waImage);

          if (env.FB_PAGE_ID && env.FB_PAGE_ACCESS_TOKEN) {
            try {
              await facebookPoster.postNews(fbFT, fbImage, env.FB_PAGE_ID, env.FB_PAGE_ACCESS_TOKEN);
            } catch (fbErr: any) {
              console.error('FB FT Stats error:', fbErr.message);
            }
          }

          try {
            const waRes = await whatsappPoster.postNews(
              waFT,
              waImage,
              env.WHATSAPP_API_TOKEN,
              env.WHATSAPP_CHANNEL_ID,
              env.WHATSAPP_API_URL
            );
            if (!waRes.success) {
              console.warn('[Poll FT] WhatsApp post warning:', waRes.error);
            }
          } catch (waErr: any) {
            console.error('WA FT Stats error:', waErr.message);
          }

          try {
            await telegramPoster.postNews(
              toTelegramCaption(waFT),
              waImage,
              env.TELEGRAM_BOT_TOKEN,
              env.TELEGRAM_CHANNEL_ID
            );
          } catch (tgErr: any) {
            console.error('Telegram FT Stats error:', tgErr.message);
          }

          if (fbImage) {
            try {
              await instagramPoster.postNews(fbFT, fbImage, env);
            } catch (igErr: any) {
              console.error('Instagram FT error:', igErr.message);
            }
          }

          totalPosted++;
          logDetails.push(`Full Time stats posted: ${match.home_team} vs ${match.away_team}`);

          // Save chosenPhoto to D1 so Ratings post knows which photo to avoid duplicating
          if (chosenPhoto) {
            try {
              await env.DB.prepare(
                'UPDATE posted_match_events SET text = ? WHERE match_event_id = ?'
              ).bind(chosenPhoto, ftEventId).run();
            } catch {}
          }
        }

        // Auto untrack completed match (or wait for Shootout if cup match drew at 90m, or wait for Ratings)
        const homeScoreNum = parseInt(summary.score.home || '0', 10);
        const awayScoreNum = parseInt(summary.score.away || '0', 10);
        const isDraw = homeScoreNum === awayScoreNum;
        const isCupMatch =
          match.league === 'EFL' ||
          match.league === 'UCL' ||
          match.league === 'UEL' ||
          match.league === 'FA' ||
          match.league === 'CDR';

        const isShootoutConcluded = Boolean(summary.shootout?.hasShootout && summary.shootout.isFinal);

        if (isCupMatch && isDraw && !isShootoutConcluded) {
          // Keep active to poll for upcoming penalty shootout
          await env.DB.prepare(
            'UPDATE live_tracked_matches SET status = "WAIT_SHOOTOUT", updated_at = CURRENT_TIMESTAMP WHERE event_id = ?'
          ).bind(match.event_id).run();
        } else if (shouldTrackGoals && hasMeaningfulStats(summary.stats, match.league_name)) {
          await env.DB.prepare(
            'UPDATE live_tracked_matches SET status = "FT_WAIT_STATS", updated_at = CURRENT_TIMESTAMP WHERE event_id = ?'
          ).bind(match.event_id).run();
        } else if (Number(match.track_ratings) === 1) {
          await env.DB.prepare(
            'UPDATE live_tracked_matches SET status = "FT_WAIT_RATINGS", updated_at = CURRENT_TIMESTAMP WHERE event_id = ?'
          ).bind(match.event_id).run();
        } else {
          await env.DB.prepare(
            'UPDATE live_tracked_matches SET is_active = 0, status = "FT", updated_at = CURRENT_TIMESTAMP WHERE event_id = ?'
          ).bind(match.event_id).run();
        }
      }

      // If match is finished and was isOnlyLineup, clean it up
      if (isOnlyLineup && (summary.status.isFullTime || summary.status.state === 'post')) {
        await env.DB.prepare(
          'UPDATE live_tracked_matches SET is_active = 0, status = "LINEUP_DONE", updated_at = CURRENT_TIMESTAMP WHERE event_id = ?'
        ).bind(match.event_id).run();
      }

      // 4b. Check Dedicated Penalty Shootout Result (for matches that went to penalties after 90m FT)
      // Strictly ONLY post when the shootout has completely concluded (isFinal === true)!
      if (summary.shootout?.hasShootout && summary.shootout.isFinal) {
        const penEventId = `pen_${match.event_id}`;
        let penClaimed = false;
        try {
          const insertLock = await env.DB.prepare(
            'INSERT INTO posted_match_events (event_id, match_event_id, event_type, minute, text) VALUES (?, ?, ?, ?, ?)'
          ).bind(
            match.event_id,
            penEventId,
            'shootout',
            'Pens',
            `Shootout: ${match.home_team} ${summary.shootout.home} - ${summary.shootout.away} ${match.away_team}`
          ).run();
          penClaimed = Boolean(insertLock.success);
        } catch {
          penClaimed = false;
        }

        if (penClaimed) {
          const winnerTeam = summary.shootout.homeWinner
            ? match.home_team
            : summary.shootout.awayWinner
            ? match.away_team
            : parseInt(summary.shootout.home, 10) > parseInt(summary.shootout.away, 10)
            ? match.home_team
            : match.away_team;
          const loserTeam = winnerTeam === match.home_team ? match.away_team : match.home_team;
          const winnerPens = winnerTeam === match.home_team ? summary.shootout.home : summary.shootout.away;
          const loserPens = winnerTeam === match.home_team ? summary.shootout.away : summary.shootout.home;

          const fbShootout = `🎯 PENALTY SHOOTOUT RESULT! ⚽

🚨 ${match.home_team} ${summary.score.home} - ${summary.score.away} ${match.away_team} (FT)
🎯 Penalties: ${match.home_team} ${summary.shootout.home} - ${summary.shootout.away} ${match.away_team}

${winnerTeam}-te chuan penalty shootout-ah ${winnerPens}-${loserPens} in hnehna an chang ta!

🏆 ${leagueName}
#InkhelxtraLive ${getLeagueHashtag(leagueName)} #PenaltyShootout #CarabaoCup #FullTime`;

          const waShootout = `🎯 *PENALTY SHOOTOUT RESULT!* ⚽

🚨 *${match.home_team} ${summary.score.home} - ${summary.score.away} ${match.away_team} (FT)*
🎯 *Penalties: ${match.home_team} ${summary.shootout.home} - ${summary.shootout.away} ${match.away_team}*

*${winnerTeam}*-te chuan penalty shootout-ah ${winnerPens}-${loserPens} in hnehna an chang ta!

🏆 *${leagueName}*

👉 _Inkhel WhatsApp Channel_`;

          const photoCandidates = summary.matchPhotos || (summary.matchImages || []).map((u: string) => ({ url: u, caption: '' }));
          const manualShootoutPhoto = match.manual_ft_photo && match.manual_ft_photo.trim().length > 0 ? match.manual_ft_photo.trim() : null;
          const shootoutPhoto =
            manualShootoutPhoto ||
            photoCandidates[0]?.url ||
            buildCardImageUrl({
              home: match.home_team,
              away: match.away_team,
              homeScore: summary.score.home,
              awayScore: summary.score.away,
              homeLogo: match.home_logo,
              awayLogo: match.away_logo,
              status: 'FT',
              leagueName,
              homeScorers: '',
              awayScorers: '',
              stats: summary.stats,
              channel: 'fb',
            });

          if (env.FB_PAGE_ID && env.FB_PAGE_ACCESS_TOKEN) {
            try {
              await facebookPoster.postNews(fbShootout, shootoutPhoto, env.FB_PAGE_ID, env.FB_PAGE_ACCESS_TOKEN);
            } catch (fbErr: any) {
              console.error('FB Shootout error:', fbErr.message);
            }
          }

          try {
            await whatsappPoster.postNews(
              waShootout,
              shootoutPhoto,
              env.WHATSAPP_API_TOKEN,
              env.WHATSAPP_CHANNEL_ID,
              env.WHATSAPP_API_URL
            );
          } catch (waErr: any) {
            console.error('WA Shootout error:', waErr.message);
          }

          try {
            await telegramPoster.postNews(
              toTelegramCaption(waShootout),
              shootoutPhoto,
              env.TELEGRAM_BOT_TOKEN,
              env.TELEGRAM_CHANNEL_ID
            );
          } catch (tgErr: any) {
            console.error('Telegram Shootout error:', tgErr.message);
          }

          totalPosted++;
          logDetails.push(`Penalty Shootout result posted: ${match.home_team} vs ${match.away_team}`);

          // Now deactivate or transition to FT_WAIT_STATS / FT_WAIT_RATINGS
          if (shouldTrackGoals && hasMeaningfulStats(summary.stats, match.league_name)) {
            await env.DB.prepare(
              'UPDATE live_tracked_matches SET status = "FT_WAIT_STATS", updated_at = CURRENT_TIMESTAMP WHERE event_id = ?'
            ).bind(match.event_id).run();
          } else if (Number(match.track_ratings) === 1) {
            await env.DB.prepare(
              'UPDATE live_tracked_matches SET status = "FT_WAIT_RATINGS", updated_at = CURRENT_TIMESTAMP WHERE event_id = ?'
            ).bind(match.event_id).run();
          } else {
            await env.DB.prepare(
              'UPDATE live_tracked_matches SET is_active = 0, status = "FT", updated_at = CURRENT_TIMESTAMP WHERE event_id = ?'
            ).bind(match.event_id).run();
          }
        }
      }

      // 4c. Safety guard for matches waiting for Shootout or Ratings
      if (match.status === 'WAIT_SHOOTOUT' && (!summary.shootout?.hasShootout || !summary.shootout.isFinal)) {
        try {
          const ftRow = await env.DB.prepare(
            'SELECT created_at FROM posted_match_events WHERE event_id = ? AND match_event_id = ?'
          ).bind(match.event_id, `ft_${match.event_id}`).first<{ created_at: string }>();
          if (ftRow?.created_at) {
            const ftTime = new Date(ftRow.created_at).getTime();
            const elapsedMins = (Date.now() - ftTime) / 60000;
            if (elapsedMins > 45) {
              await env.DB.prepare(
                'UPDATE live_tracked_matches SET is_active = 0, status = "FT", updated_at = CURRENT_TIMESTAMP WHERE event_id = ?'
              ).bind(match.event_id).run();
            }
          }
        } catch {}
      }

      if (match.status === 'FT_WAIT_RATINGS' || match.status === 'FT_WAIT_STATS') {
        try {
          const ftRow = await env.DB.prepare(
            'SELECT created_at FROM posted_match_events WHERE event_id = ? AND match_event_id = ?'
          ).bind(match.event_id, `ft_${match.event_id}`).first<{ created_at: string }>();
          if (ftRow?.created_at) {
            const ftTime = new Date(ftRow.created_at).getTime();
            const elapsedMins = (Date.now() - ftTime) / 60000;
            if (elapsedMins > 15) {
              await env.DB.prepare(
                'UPDATE live_tracked_matches SET is_active = 0, status = "FT", updated_at = CURRENT_TIMESTAMP WHERE event_id = ?'
              ).bind(match.event_id).run();
            }
          }
        } catch {}
      }

      // 4d. Check Full Time Stats Graphic (~15 seconds after Full Time post, Live mode only)
      if (shouldTrackGoals && hasMeaningfulStats(summary.stats, match.league_name)) {
        try {
          const ftRecord = await env.DB.prepare(
            'SELECT created_at FROM posted_match_events WHERE event_id = ? AND match_event_id = ?'
          ).bind(match.event_id, `ft_${match.event_id}`).first<{ created_at: string }>();

          if (ftRecord?.created_at) {
            const ftTime = new Date(ftRecord.created_at).getTime();
            const elapsedSec = (Date.now() - ftTime) / 1000;

            if (elapsedSec >= 15) {
              const statsEventId = `stats_${match.event_id}`;
              const homeScore = summary.score.home;
              const awayScore = summary.score.away;
              let claimedStats = false;
              try {
                const insertLock = await env.DB.prepare(
                  'INSERT INTO posted_match_events (event_id, match_event_id, event_type, minute, text) VALUES (?, ?, ?, ?, ?)'
                ).bind(match.event_id, statsEventId, 'stats', 'FT+15s', `${match.home_team} ${homeScore}-${awayScore} ${match.away_team}`).run();
                claimedStats = Boolean(insertLock.success);
              } catch {
                claimedStats = false;
              }

              if (claimedStats) {
                const fbStats = formatStatsPost(
                  match.home_team,
                  match.away_team,
                  homeScore,
                  awayScore,
                  leagueName
                );
                const waStats = formatWhatsAppStats(
                  match.home_team,
                  match.away_team,
                  homeScore,
                  awayScore,
                  leagueName
                );

                const fbStatsPhoto = buildCardImageUrl({
                  type: 'stats',
                  home: match.home_team,
                  away: match.away_team,
                  homeScore,
                  awayScore,
                  homeLogo: match.home_logo,
                  awayLogo: match.away_logo,
                  status: 'STATS',
                  leagueName,
                  stats: summary.stats,
                  channel: 'fb',
                });
                const waStatsPhoto = buildCardImageUrl({
                  type: 'stats',
                  home: match.home_team,
                  away: match.away_team,
                  homeScore,
                  awayScore,
                  homeLogo: match.home_logo,
                  awayLogo: match.away_logo,
                  status: 'STATS',
                  leagueName,
                  stats: summary.stats,
                  channel: 'wa',
                });

                if (env.FB_PAGE_ID && env.FB_PAGE_ACCESS_TOKEN) {
                  try {
                    await facebookPoster.postNews(fbStats, fbStatsPhoto, env.FB_PAGE_ID, env.FB_PAGE_ACCESS_TOKEN);
                  } catch (fbErr: any) {
                    console.error('FB Stats error:', fbErr.message);
                  }
                }

                try {
                  await whatsappPoster.postNews(
                    waStats,
                    waStatsPhoto,
                    env.WHATSAPP_API_TOKEN,
                    env.WHATSAPP_CHANNEL_ID,
                    env.WHATSAPP_API_URL
                  );
                } catch (waErr: any) {
                  console.error('WA Stats error:', waErr.message);
                }

                try {
                  await telegramPoster.postNews(
                    toTelegramCaption(waStats),
                    waStatsPhoto,
                    env.TELEGRAM_BOT_TOKEN,
                    env.TELEGRAM_CHANNEL_ID
                  );
                } catch (tgErr: any) {
                  console.error('Telegram Stats error:', tgErr.message);
                }

                if (fbStatsPhoto) {
                  try {
                    await instagramPoster.postNews(fbStats, fbStatsPhoto, env);
                  } catch (igErr: any) {
                    console.error('Instagram FT Stats error:', igErr.message);
                  }
                }

                totalPosted++;
                logDetails.push(`Full Time Stats posted: ${match.home_team} ${homeScore}-${awayScore} ${match.away_team}`);

                if (match.status === 'FT_WAIT_STATS') {
                  if (Number(match.track_ratings) === 1) {
                    await env.DB.prepare(
                      'UPDATE live_tracked_matches SET status = "FT_WAIT_RATINGS", updated_at = CURRENT_TIMESTAMP WHERE event_id = ?'
                    ).bind(match.event_id).run();
                  } else {
                    await env.DB.prepare(
                      'UPDATE live_tracked_matches SET is_active = 0, status = "FT", updated_at = CURRENT_TIMESTAMP WHERE event_id = ?'
                    ).bind(match.event_id).run();
                  }
                }
              }
            }
          }
        } catch (statsErr: any) {
          console.error('Stats posting error:', statsErr.message);
        }
      }

      // 5. Check Player Ratings (if match.track_ratings === 1 and at least 5 minutes have passed since Full Time)
      if (Number(match.track_ratings) === 1) {
        try {
          const ftRecord = await env.DB.prepare(
            'SELECT created_at, text FROM posted_match_events WHERE event_id = ? AND match_event_id = ?'
          ).bind(match.event_id, `ft_${match.event_id}`).first<{ created_at: string; text?: string }>();

          if (ftRecord?.created_at) {
            const ftTime = new Date(ftRecord.created_at).getTime();
            const elapsedSec = (Date.now() - ftTime) / 1000;

            // At least 300 seconds (5 minutes) delay after FT so FotMob finalizes POTM & ratings
            if (elapsedSec >= 300) {
              const ratingsEventId = `ratings_${match.event_id}`;
              const alreadyRatings = await env.DB.prepare(
                'SELECT 1 FROM posted_match_events WHERE event_id = ? AND match_event_id = ?'
              ).bind(match.event_id, ratingsEventId).first();

              if (!alreadyRatings) {
                const ftPhoto = ftRecord.text || '';
                const ratingsRes = await fotmobService.getMatchRatings({
                  homeTeam: match.home_team,
                  awayTeam: match.away_team,
                  excludePhoto: ftPhoto,
                });

                const hasValidRatings =
                  ratingsRes.matchFound &&
                  ratingsRes.homeStarters.length > 0 &&
                  (ratingsRes.homeStarters.some((p) => p.rating && p.rating !== '-') ||
                    ratingsRes.awayStarters.some((p) => p.rating && p.rating !== '-'));

                if (hasValidRatings) {
                  let ratingsClaimed = false;
                  try {
                    const insertLock = await env.DB.prepare(
                      'INSERT INTO posted_match_events (event_id, match_event_id, event_type, minute, text) VALUES (?, ?, ?, ?, ?)'
                    ).bind(match.event_id, ratingsEventId, 'ratings', 'FT+5m', 'Player Ratings').run();
                    ratingsClaimed = Boolean(insertLock.success);
                  } catch {
                    ratingsClaimed = false;
                  }

                  if (ratingsClaimed) {
                  const fbRatings = formatPlayerRatingsPost(
                    match.home_team,
                    match.away_team,
                    ratingsRes.homeStarters,
                    ratingsRes.homeSubs,
                    ratingsRes.awayStarters,
                    ratingsRes.awaySubs,
                    leagueName
                  );

                  const waRatings = formatWhatsAppRatings(
                    match.home_team,
                    match.away_team,
                    ratingsRes.homeStarters,
                    ratingsRes.homeSubs,
                    ratingsRes.awayStarters,
                    ratingsRes.awaySubs,
                    leagueName
                  );

                  const formatRatingsParam = (list: { name: string; rating?: string }[]) =>
                    list.map((p) => `${p.name}:${p.rating || '-'}`).join(';');

                  const potmStr = ratingsRes.potm?.name
                    ? `${ratingsRes.potm.name}${ratingsRes.potm.rating ? ` ${ratingsRes.potm.rating}` : ''}`
                    : undefined;

                  const ratingsCardFb = buildCardImageUrl({
                    type: 'ratings',
                    home: match.home_team,
                    away: match.away_team,
                    homeScore: summary.score?.home || '0',
                    awayScore: summary.score?.away || '0',
                    homeLogo: match.home_logo,
                    awayLogo: match.away_logo,
                    status: 'RATINGS',
                    leagueName,
                    homeRatings: formatRatingsParam(ratingsRes.homeStarters),
                    homeSubsRatings: formatRatingsParam(ratingsRes.homeSubs),
                    awayRatings: formatRatingsParam(ratingsRes.awayStarters),
                    awaySubsRatings: formatRatingsParam(ratingsRes.awaySubs),
                    potm: potmStr,
                    channel: 'fb',
                  });

                  const ratingsCardWa = buildCardImageUrl({
                    type: 'ratings',
                    home: match.home_team,
                    away: match.away_team,
                    homeScore: summary.score?.home || '0',
                    awayScore: summary.score?.away || '0',
                    homeLogo: match.home_logo,
                    awayLogo: match.away_logo,
                    status: 'RATINGS',
                    leagueName,
                    homeRatings: formatRatingsParam(ratingsRes.homeStarters),
                    homeSubsRatings: formatRatingsParam(ratingsRes.homeSubs),
                    awayRatings: formatRatingsParam(ratingsRes.awayStarters),
                    awaySubsRatings: formatRatingsParam(ratingsRes.awaySubs),
                    potm: potmStr,
                    channel: 'wa',
                  });

                  await prewarmGraphicUrl(ratingsCardFb);
                  await prewarmGraphicUrl(ratingsCardWa);

                  if (env.FB_PAGE_ID && env.FB_PAGE_ACCESS_TOKEN) {
                    try {
                      await facebookPoster.postNews(
                        fbRatings,
                        ratingsCardFb,
                        env.FB_PAGE_ID,
                        env.FB_PAGE_ACCESS_TOKEN
                      );
                    } catch (e: any) {
                      console.error('FB Ratings post error:', e.message);
                    }
                  }

                  try {
                    await whatsappPoster.postNews(
                      waRatings,
                      ratingsCardWa,
                      env.WHATSAPP_API_TOKEN,
                      env.WHATSAPP_CHANNEL_ID,
                      env.WHATSAPP_API_URL
                    );
                  } catch (e: any) {
                    console.error('WA Ratings post error:', e.message);
                  }

                  try {
                    await telegramPoster.postNews(
                      toTelegramCaption(waRatings),
                      ratingsCardWa,
                      env.TELEGRAM_BOT_TOKEN,
                      env.TELEGRAM_CHANNEL_ID
                    );
                  } catch (e: any) {
                    console.error('Telegram Ratings post error:', e.message);
                  }

                  totalPosted++;
                  logDetails.push(`Player Ratings posted: ${match.home_team} vs ${match.away_team}`);

                  // Deactivate tracked match once ratings are posted
                  await env.DB.prepare(
                    'UPDATE live_tracked_matches SET is_active = 0, status = "FT", updated_at = CURRENT_TIMESTAMP WHERE event_id = ?'
                  ).bind(match.event_id).run();
                  }
                } else if (elapsedSec >= 900) {
                  // Stop waiting after 15 minutes if FotMob has no ratings for this match
                  await env.DB.prepare(
                    'UPDATE live_tracked_matches SET is_active = 0, status = "FT", updated_at = CURRENT_TIMESTAMP WHERE event_id = ?'
                  ).bind(match.event_id).run();
                }
              } else if (match.status === 'FT_WAIT_RATINGS') {
                await env.DB.prepare(
                  'UPDATE live_tracked_matches SET is_active = 0, status = "FT", updated_at = CURRENT_TIMESTAMP WHERE event_id = ?'
                ).bind(match.event_id).run();
              }
            }
          }
        } catch (ratingsErr: any) {
          console.error('[Ratings Post Error]:', ratingsErr.message);
        }
      }
    }

    return Response.json({
      success: true,
      posted: totalPosted,
      details: logDetails,
    });
  } catch (err: any) {
    return Response.json({ success: false, error: err.message }, { status: 500 });
  }
}
