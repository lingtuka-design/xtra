import { Env } from '../../types';
import { MATCH_CARD_BG_FB, MATCH_CARD_BG_WA } from './card-bg';
import { INKHEL_LOGO_B64, INKHEL_XTRA_LIGHT_B64 } from './inkhel-logo-b64';
import { INKHEL_I_LOGO_B64 } from './inkhel-i-logo-b64';
import { SOCCER_BALL_SVG } from './soccer-ball-svg';
import { resolveTeamLogo } from '../../services/clubCrests';
import { resolveLeagueLogo } from '../../services/leagueLogos';
import { ANTON_WOFF2_B64 } from './anton-font-b64';
import { INKHEL_XTRA_GOAL_B64, INKHEL_WA_GOAL_B64 } from './brand-logos-b64';

const antonFontCss = `@font-face { font-family: 'Anton'; font-style: normal; font-weight: 400; font-display: block; src: url('${ANTON_WOFF2_B64}') format('woff2'); }`;

async function inlineImageUrl(rawUrl: string): Promise<string> {
  if (!rawUrl || rawUrl.startsWith('data:')) return rawUrl;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2200);
    const res = await fetch(rawUrl, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return rawUrl;
    const ct = res.headers.get('content-type') || 'image/png';
    if (!ct.startsWith('image/')) return rawUrl;
    const buf = await res.arrayBuffer();
    if (buf.byteLength === 0 || buf.byteLength > 500_000) return rawUrl;
    const bytes = new Uint8Array(buf);
    let binary = '';
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
    }
    return `data:${ct.split(';')[0]};base64,${btoa(binary)}`;
  } catch {
    return rawUrl;
  }
}

const SURNAME_PREFIXES = new Set([
  'van', 'von', 'de', 'del', 'della', 'di', 'da', 'do', 'dos', 'das',
  'den', 'der', 'ter', 'ten', 'mac', 'mc', 'el', 'al', 'ben', 'bin', 'st.', 'saint', 'le', 'la'
]);

function shortenPlayerName(fullName: string): string {
  const cleaned = (fullName || '').replace(/\s*\([^)]*\)\s*/g, '').trim();
  if (!cleaned) return '';
  if (/^k\.?\s*hriata$/i.test(cleaned) || /vanlalhriatzuala\s+k\b/i.test(cleaned)) {
    return 'K. HRIATA';
  }
  const parts = cleaned.split(/\s+/);
  if (parts.length === 1) return parts[0].toUpperCase();
  const last = parts[parts.length - 1];
  // Never return a bare single-letter initial (e.g. "Vanlalhriatzuala K" -> "K")
  if (last.replace(/\./g, '').length <= 1 && parts.length >= 2) {
    return `${parts[parts.length - 2]} ${last}`.toUpperCase();
  }
  // Handle double prefixes like "van den Berg" or "de la Cruz"
  if (parts.length >= 3 && SURNAME_PREFIXES.has(parts[parts.length - 3].toLowerCase()) && SURNAME_PREFIXES.has(parts[parts.length - 2].toLowerCase())) {
    return `${parts[parts.length - 3]} ${parts[parts.length - 2]} ${last}`.toUpperCase();
  }
  const prev = parts[parts.length - 2].toLowerCase();
  if (parts.length >= 2 && SURNAME_PREFIXES.has(prev)) {
    return `${parts[parts.length - 2]} ${last}`.toUpperCase();
  }
  return last.toUpperCase();
}

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const url = new URL(context.request.url);
  const type = (url.searchParams.get('type') || '').toLowerCase();
  const rawStatus = (url.searchParams.get('status') || 'FT').toUpperCase();
  const isRatings = type === 'ratings' || rawStatus === 'RATINGS' || rawStatus.includes('RATING');
  const isStats = type === 'stats' || rawStatus === 'STATS' || rawStatus.includes('STAT');
  const isLineup = type === 'lineup' || rawStatus === 'LINEUP' || rawStatus === 'XI' || rawStatus.includes('STARTING');
  const isGoal = type === 'goal' || rawStatus === 'GOAL';
  const isRedCard = type === 'red_card' || rawStatus === 'RED_CARD' || rawStatus === 'RED CARD';
  const isNoGoal = type === 'no_goal' || rawStatus === 'NO_GOAL' || rawStatus === 'NO GOAL' || type === 'disallowed';

  const home = url.searchParams.get('home') || 'Home Team';
  const away = url.searchParams.get('away') || 'Away Team';
  const rawHomeLogo = resolveTeamLogo(home, url.searchParams.get('homeLogo') || '');
  const rawAwayLogo = resolveTeamLogo(away, url.searchParams.get('awayLogo') || '');
  let league = (url.searchParams.get('league') || 'PREMIER LEAGUE').trim();
  if (/indian\s+super\s+league/i.test(league) || league.toUpperCase() === 'ISL') {
    league = 'ISL';
  } else if (/i-league|indian\s+football\s+league/i.test(league) || league.toUpperCase() === 'IL' || league.toUpperCase() === 'IFL') {
    league = 'INDIAN FOOTBALL LEAGUE';
  }
  const rawLeagueLogoUrl = resolveLeagueLogo(league);
  const [homeLogo, awayLogo, leagueLogoUrl] = await Promise.all([
    inlineImageUrl(rawHomeLogo),
    inlineImageUrl(rawAwayLogo),
    inlineImageUrl(rawLeagueLogoUrl),
  ]);
  const bgImage = url.searchParams.get('bgImage') || '';
  const channel = (url.searchParams.get('channel') || 'fb').toLowerCase();
  const isFb = channel === 'fb' || channel === 'facebook' || channel === 'xtra';
  const scorer = (url.searchParams.get('scorer') || '').trim();
  const minute = (url.searchParams.get('minute') || '').trim();

  const waPillCss = '';

  const brandFooterHtml = isFb
    ? `<div class="footer-brand"><img src="${INKHEL_XTRA_GOAL_B64}" alt="Inkhel Xtra" /></div>`
    : `<div class="footer-brand"><img src="${INKHEL_WA_GOAL_B64}" alt="Inkhel" /></div>`;

  // EXACT MINIMAL NO GOAL CARD (VAR Disallowed - Red #A80A24)
  if (isNoGoal) {
    const noGoalHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>${home} vs ${away} - NO GOAL</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="preload" as="style" href="https://fonts.googleapis.com/css2?family=Montserrat:wght@900&display=swap" onload="this.onload=null;this.rel='stylesheet'">
  <noscript><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Montserrat:wght@900&display=swap"></noscript>
  <style>
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }
    body {
      width: 1000px;
      height: 1000px;
      overflow: hidden;
      background-color: #A80A24;
      position: relative;
      font-family: Impact, "Arial Black", -apple-system, sans-serif;
      -webkit-font-smoothing: antialiased;
    }
    .crests-top-right {
      position: absolute;
      top: 44px;
      right: 88px;
      display: flex;
      align-items: center;
      gap: 18px;
    }
    .crest-circle {
      width: 112px;
      height: 112px;
      border-radius: 50%;
      background-color: #FFFFFF;
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
      box-shadow: 0 4px 14px rgba(0, 0, 0, 0.15);
    }
    .crest-img {
      max-width: 82px;
      max-height: 82px;
      object-fit: contain;
    }
    .goal-center {
      position: absolute;
      z-index: 2;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .goal-text {
      font-family: Impact, "Arial Black", "Montserrat", sans-serif;
      font-weight: 900;
      font-size: 185px;
      letter-spacing: 2px;
      color: #FFFFFF;
      text-transform: uppercase;
      line-height: 1;
      text-align: center;
    }
    ${waPillCss}
  </style>
</head>
<body>
  <div class="bg-ball-watermark">
    ${SOCCER_BALL_SVG}
  </div>

  <div class="crests-top-right">
    <div class="crest-circle">
      ${homeLogo ? `<img src="${homeLogo}" alt="${home}" class="crest-img" />` : '<span style="font-size:48px;">⚽</span>'}
    </div>
    <div class="crest-circle">
      ${awayLogo ? `<img src="${awayLogo}" alt="${away}" class="crest-img" />` : '<span style="font-size:48px;">⚽</span>'}
    </div>
  </div>

  <div class="goal-center">
    <div class="goal-text">NO GOAL</div>
  </div>
</body>
</html>`;

    return new Response(noGoalHtml, {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'public, max-age=3600',
      },
    });
  }

  // NEW GOAL & RED CARD DESIGN (Royal Blue + Auto-Expanding Red Bar + Scoreboard + Inkhel Xtra)
  if (isGoal || isRedCard) {
    const homeScore = url.searchParams.get('homeScore') || '0';
    const awayScore = url.searchParams.get('awayScore') || '0';
    const penScore = (url.searchParams.get('pen') || '').trim();
    const fallbackWord = isRedCard ? 'RED CARD' : 'GOAL';
    const scorerText = (scorer || fallbackWord).toUpperCase();
    const minuteText = minute ? (minute.includes("'") ? minute : `${minute}'`) : '';
    const scorerFontSize = scorerText.length > 20 ? 44 : scorerText.length > 15 ? 52 : 62;

    const goalHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>${home} vs ${away} - ${fallbackWord}</title>
  <style>
    ${antonFontCss}
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }
    html, body {
      width: 1024px;
      height: 1024px;
      overflow: hidden;
      background-color: #06398A;
      font-family: 'Anton', Impact, "Arial Black", sans-serif;
      color: #FFFFFF;
      -webkit-font-smoothing: antialiased;
    }
    .canvas {
      position: relative;
      width: 1024px;
      height: 1024px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: space-between;
      padding: 58px 48px 44px 48px;
      background-color: #06398A;
      overflow: hidden;
    }
    .bg-shapes {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      z-index: 1;
      pointer-events: none;
    }
    .top-xxxx {
      position: relative;
      z-index: 2;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .top-xxxx svg {
      height: 24px;
      width: auto;
    }
    .center-stack {
      position: relative;
      z-index: 2;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      width: 100%;
      margin-top: -8px;
    }
    .goal-word {
      font-family: 'Anton', Impact, "Arial Black", sans-serif;
      font-size: ${isRedCard ? '195px' : '300px'};
      line-height: 0.88;
      letter-spacing: 2px;
      color: #FFFFFF;
      text-transform: uppercase;
      text-align: center;
      margin-bottom: 34px;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 24px;
    }
    .red-card-icon {
      width: 76px;
      height: 108px;
      background-color: #F32729;
      border: 4px solid #FFFFFF;
      border-radius: 14px;
      transform: rotate(-8deg);
      box-shadow: 0 10px 26px rgba(0, 0, 0, 0.35);
      flex-shrink: 0;
    }
    .scorer-red-bar {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: fit-content;
      min-width: 440px;
      max-width: 928px;
      background-color: #F32729;
      padding: 12px 44px;
      gap: 48px;
      margin-bottom: 58px;
    }
    .scorer-name {
      font-family: 'Anton', Impact, "Arial Black", sans-serif;
      font-size: ${scorerFontSize}px;
      line-height: 1.05;
      letter-spacing: 1.5px;
      color: #FFFFFF;
      text-transform: uppercase;
      white-space: nowrap;
    }
    .scorer-minute {
      font-family: 'Anton', Impact, "Arial Black", sans-serif;
      font-size: ${scorerFontSize}px;
      line-height: 1.05;
      letter-spacing: 1.5px;
      color: #FFFFFF;
      white-space: nowrap;
    }
    .score-row {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 48px;
    }
    .crest-card {
      width: 124px;
      height: 124px;
      background: #FFFFFF;
      border-radius: 26px;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 14px;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.18);
    }
    .crest-card img {
      max-width: 94px;
      max-height: 94px;
      object-fit: contain;
    }
    .score-text {
      font-family: 'Anton', Impact, "Arial Black", sans-serif;
      font-size: 102px;
      line-height: 1;
      letter-spacing: 4px;
      color: #FFFFFF;
      text-align: center;
      min-width: 150px;
    }
    .footer-brand {
      position: relative;
      z-index: 2;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .footer-brand img {
      height: 82px;
      width: auto;
      display: block;
    }
    ${waPillCss}
  </style>
</head>
<body>
  <div class="canvas">
    <svg class="bg-shapes" viewBox="0 0 1024 1024" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M460 30 L1080 -70" stroke="#0C4DA8" stroke-width="145" stroke-linecap="round" />
      <path d="M-20 315 L1080 140" stroke="#0C4DA8" stroke-width="145" stroke-linecap="round" />
      <path d="M180 575 L1080 430" stroke="#0C4DA8" stroke-width="145" stroke-linecap="round" />
      <path d="M-40 940 L1080 760" stroke="#0C4DA8" stroke-width="145" stroke-linecap="round" />
      <path d="M120 1060 L920 620" stroke="#0C4DA8" stroke-width="115" stroke-linecap="round" />
    </svg>

    <div class="top-xxxx">
      <svg viewBox="0 0 130 28" fill="none" xmlns="http://www.w3.org/2000/svg">
        <g stroke="#FFFFFF" stroke-width="6.5" stroke-linecap="round">
          <line x1="8" y1="6" x2="22" y2="20" /><line x1="22" y1="6" x2="8" y2="20" />
          <line x1="38" y1="6" x2="52" y2="20" /><line x1="52" y1="6" x2="38" y2="20" />
          <line x1="68" y1="6" x2="82" y2="20" /><line x1="82" y1="6" x2="68" y2="20" />
          <line x1="98" y1="6" x2="112" y2="20" /><line x1="112" y1="6" x2="98" y2="20" />
        </g>
      </svg>
    </div>

    <div class="center-stack">
      <div class="goal-word">${isRedCard ? '<span class="red-card-icon"></span><span>RED CARD</span>' : 'GOAL'}</div>

      ${(scorer || minute) ? `
      <div class="scorer-red-bar">
        ${scorer ? `<span class="scorer-name">${scorerText}</span>` : ''}
        ${minuteText ? `<span class="scorer-minute">${minuteText}</span>` : ''}
      </div>` : ''}

      <div class="score-row">
        <div class="crest-card">
          ${homeLogo ? `<img src="${homeLogo}" alt="${home}" />` : '<span style="font-size:48px;">⚽</span>'}
        </div>
        <div class="score-center">
          <div class="score-text">${homeScore}-${awayScore}</div>
          ${penScore ? `<div class="pen-badge">PEN ${penScore}</div>` : ''}
        </div>
        <div class="crest-card">
          ${awayLogo ? `<img src="${awayLogo}" alt="${away}" />` : '<span style="font-size:48px;">⚽</span>'}
        </div>
      </div>
    </div>

    ${brandFooterHtml}
  </div>
</body>
</html>`;

    return new Response(goalHtml, {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'public, max-age=3600',
      },
    });
  }

  // Helper to parse lists
  const parseList = (raw: string): string[] => {
    if (!raw || !raw.trim()) return [];
    const lines = raw.includes('\n') ? raw.split('\n') : raw.includes(';') ? raw.split(';') : raw.split(',');
    return lines.map((s) => s.trim()).filter(Boolean);
  };

  if (isRatings) {
    const homeScore = url.searchParams.get('homeScore') || '0';
    const awayScore = url.searchParams.get('awayScore') || '0';
    const penScore = (url.searchParams.get('pen') || '').trim();
    const potmRaw = (url.searchParams.get('potm') || '').trim();

    const parseRatingItems = (raw: string): { name: string; rating: string }[] => {
      if (!raw || !raw.trim()) return [];
      return raw
        .split(';')
        .map((item) => item.trim())
        .filter(Boolean)
        .map((item) => {
          const idx = item.lastIndexOf(':');
          if (idx === -1) return { name: shortenPlayerName(item), rating: '-' };
          return {
            name: shortenPlayerName(item.slice(0, idx)),
            rating: item.slice(idx + 1).trim() || '-',
          };
        });
    };

    const homeStarters = parseRatingItems(url.searchParams.get('homeRatings') || '');
    const homeSubs = parseRatingItems(url.searchParams.get('homeSubsRatings') || '');
    const awayStarters = parseRatingItems(url.searchParams.get('awayRatings') || '');
    const awaySubs = parseRatingItems(url.searchParams.get('awaySubsRatings') || '');

    // Determine highest rating / POTM
    let potmName = '';
    let potmRating = '';
    if (potmRaw) {
      const m = potmRaw.match(/^(.*?)\s+(\d+(?:\.\d+)?)$/);
      if (m) {
        potmName = shortenPlayerName(m[1]);
        potmRating = m[2];
      } else {
        potmName = potmRaw.toUpperCase();
      }
    } else {
      let bestVal = -1;
      for (const p of [...homeStarters, ...homeSubs, ...awayStarters, ...awaySubs]) {
        const v = parseFloat(p.rating);
        if (!isNaN(v) && v > bestVal) {
          bestVal = v;
          potmName = p.name;
          potmRating = p.rating;
        }
      }
    }

    const getRatingClass = (ratingStr: string, name: string): string => {
      if (potmName && name === potmName && (!potmRating || ratingStr === potmRating)) return 'r-potm';
      const val = parseFloat(ratingStr);
      if (isNaN(val)) return 'r-ok';
      if (val >= 8.0) return 'r-elite';
      if (val >= 7.0) return 'r-great';
      if (val >= 6.0) return 'r-ok';
      return 'r-poor';
    };

    const renderPlayerRow = (p: { name: string; rating: string }, isSub = false) => {
      const rClass = getRatingClass(p.rating, p.name);
      const isPotm = rClass === 'r-potm';
      return `<div class="player-row${isSub ? ' sub-row' : ''}${isPotm ? ' is-potm' : ''}"><span class="player-name">${isPotm ? '<span class="potm-star">★</span> ' : ''}${p.name}</span><span class="rating-pill ${rClass}">${p.rating}</span></div>`;
    };

    const ratingsHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>${home} vs ${away} - Player Ratings</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <style>
    ${antonFontCss}
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      width: 1024px;
      height: 1024px;
      overflow: hidden;
      background-color: #06398A;
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
      color: #FFFFFF;
      -webkit-font-smoothing: antialiased;
    }
    .canvas {
      position: relative;
      width: 1024px;
      height: 1024px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: space-between;
      padding: 22px 32px 20px 32px;
      background-color: #06398A;
      overflow: hidden;
    }
    .bg-shapes {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      z-index: 1;
      pointer-events: none;
    }
    .top-header {
      position: relative;
      z-index: 2;
      width: 100%;
      max-width: 960px;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6px;
    }
    .top-xxxx svg { height: 14px; width: auto; display: block; }
    .top-bar {
      position: relative;
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .league-pill {
      position: absolute;
      right: 0;
      top: 50%;
      transform: translateY(-50%);
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 6px 16px;
      background: rgba(4, 28, 72, 0.72);
      border: 1.5px solid rgba(255, 255, 255, 0.22);
      border-radius: 999px;
      box-shadow: 0 4px 14px rgba(0, 0, 0, 0.2);
      max-width: 280px;
    }
    .league-pill img { height: 20px; width: auto; object-fit: contain; flex-shrink: 0; }
    .league-pill span {
      font-size: 13px;
      font-weight: 800;
      letter-spacing: 1.2px;
      color: #FFFFFF;
      text-transform: uppercase;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .potm-pill {
      position: absolute;
      left: 0;
      top: 50%;
      transform: translateY(-50%);
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 7px 16px;
      background: linear-gradient(135deg, #FBBF24 0%, #D97706 100%);
      border-radius: 999px;
      color: #090D16;
      font-size: 14px;
      font-weight: 900;
      letter-spacing: 0.7px;
      text-transform: uppercase;
      box-shadow: 0 6px 18px rgba(245, 158, 11, 0.35);
      max-width: 310px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .ratings-title {
      position: relative;
      z-index: 2;
      font-family: 'Anton', Impact, "Arial Black", sans-serif;
      font-size: 58px;
      line-height: 0.94;
      letter-spacing: 2.5px;
      color: #FFFFFF;
      text-transform: uppercase;
      text-align: center;
    }
    .mini-scoreboard {
      display: inline-flex;
      align-items: center;
      gap: 14px;
      padding: 8px 20px;
      background: rgba(4, 28, 72, 0.72);
      border: 1.5px solid rgba(255, 255, 255, 0.16);
      border-radius: 18px;
      box-shadow: 0 8px 22px rgba(0, 0, 0, 0.22);
    }
    .mini-crest {
      width: 56px;
      height: 56px;
      background: #FFFFFF;
      border-radius: 14px;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 6px;
    }
    .mini-crest img { max-width: 42px; max-height: 42px; object-fit: contain; }
    .mini-score {
      font-family: 'Anton', Impact, "Arial Black", sans-serif;
      font-size: 50px;
      line-height: 1;
      letter-spacing: 2px;
      color: #FFFFFF;
    }
    .ratings-grid {
      position: relative;
      z-index: 2;
      width: 100%;
      max-width: 960px;
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 16px;
    }
    .team-card {
      background: rgba(4, 28, 72, 0.62);
      border: 1.5px solid rgba(255, 255, 255, 0.14);
      border-radius: 22px;
      padding: 14px 20px;
      box-shadow: 0 10px 28px rgba(0, 0, 0, 0.24);
      display: flex;
      flex-direction: column;
      gap: 5px;
    }
    .team-card-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding-bottom: 8px;
      margin-bottom: 3px;
      border-bottom: 1.5px solid rgba(255, 255, 255, 0.14);
    }
    .team-card-title {
      font-size: 18px;
      font-weight: 900;
      letter-spacing: 1.6px;
      text-transform: uppercase;
      color: #FCD34D;
    }
    .team-card-tag {
      font-size: 12px;
      font-weight: 800;
      letter-spacing: 1.2px;
      text-transform: uppercase;
      color: rgba(255, 255, 255, 0.65);
    }
    .player-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      height: 34px;
      padding: 0 4px;
      border-radius: 8px;
    }
    .player-row.is-potm {
      background: rgba(251, 191, 36, 0.16);
      padding: 0 8px;
      margin: 0 -4px;
    }
    .player-name {
      font-size: 21px;
      font-weight: 800;
      letter-spacing: 0.6px;
      text-transform: uppercase;
      color: #FFFFFF;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    .potm-star { color: #FBBF24; font-size: 16px; }
    .rating-pill {
      min-width: 56px;
      height: 28px;
      padding: 0 9px;
      border-radius: 8px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 17px;
      font-weight: 900;
      color: #FFFFFF;
      letter-spacing: 0.3px;
      flex-shrink: 0;
    }
    .r-potm { background: linear-gradient(135deg, #FBBF24 0%, #D97706 100%); color: #090D16; }
    .r-elite { background-color: #0EA5E9; }
    .r-great { background-color: #16A34A; }
    .r-ok { background-color: #D97706; }
    .r-poor { background-color: #DC2626; }
    .subs-divider {
      display: flex;
      align-items: center;
      gap: 10px;
      margin-top: 5px;
      margin-bottom: 2px;
    }
    .subs-divider span {
      font-size: 13px;
      font-weight: 900;
      letter-spacing: 1.8px;
      text-transform: uppercase;
      color: #93C5FD;
    }
    .subs-divider::after {
      content: '';
      flex: 1;
      height: 1px;
      background: rgba(255, 255, 255, 0.16);
    }
    .player-row.sub-row { height: 31px; }
    .player-row.sub-row .player-name { font-size: 19px; font-weight: 800; color: #E2E8F0; }
    .player-row.sub-row .rating-pill { height: 26px; min-width: 52px; font-size: 16px; }
    .footer-brand {
      position: relative;
      z-index: 2;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .footer-brand img { height: 54px; width: auto; display: block; }
    ${waPillCss}
  </style>
</head>
<body>
  <div class="canvas">
    <svg class="bg-shapes" viewBox="0 0 1024 1024" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M460 30 L1080 -70" stroke="#0C4DA8" stroke-width="145" stroke-linecap="round" />
      <path d="M-20 315 L1080 140" stroke="#0C4DA8" stroke-width="145" stroke-linecap="round" />
      <path d="M180 575 L1080 430" stroke="#0C4DA8" stroke-width="145" stroke-linecap="round" />
      <path d="M-40 940 L1080 760" stroke="#0C4DA8" stroke-width="145" stroke-linecap="round" />
      <path d="M120 1060 L920 620" stroke="#0C4DA8" stroke-width="115" stroke-linecap="round" />
    </svg>

    <div class="top-header">
      <div class="top-xxxx">
        <svg viewBox="0 0 130 28" fill="none" xmlns="http://www.w3.org/2000/svg">
          <g stroke="#FFFFFF" stroke-width="6.5" stroke-linecap="round">
            <line x1="8" y1="6" x2="22" y2="20" /><line x1="22" y1="6" x2="8" y2="20" />
            <line x1="38" y1="6" x2="52" y2="20" /><line x1="52" y1="6" x2="38" y2="20" />
            <line x1="68" y1="6" x2="82" y2="20" /><line x1="82" y1="6" x2="68" y2="20" />
            <line x1="98" y1="6" x2="112" y2="20" /><line x1="112" y1="6" x2="98" y2="20" />
          </g>
        </svg>
      </div>

      <div class="top-bar">
        ${potmName ? `<div class="potm-pill"><span>⭐ POTM: ${potmName}${potmRating ? ' ' + potmRating : ''}</span></div>` : ''}

        <div class="mini-scoreboard">
          <div class="mini-crest">
            ${homeLogo ? `<img src="${homeLogo}" alt="${home}" />` : '<span style="font-size:28px;">⚽</span>'}
          </div>
          <div class="mini-score">${homeScore}-${awayScore}</div>
          <div class="mini-crest">
            ${awayLogo ? `<img src="${awayLogo}" alt="${away}" />` : '<span style="font-size:28px;">⚽</span>'}
          </div>
        </div>

        <div class="league-pill">
          ${leagueLogoUrl ? `<img src="${leagueLogoUrl}" alt="${league}" />` : ''}
          <span>${league}</span>
        </div>
      </div>
    </div>

    <div class="ratings-title">PLAYER RATINGS</div>

    <div class="ratings-grid">
      <div class="team-card">
        <div class="team-card-header">
          <span class="team-card-title">${home}</span>
          <span class="team-card-tag">STARTING XI</span>
        </div>
        ${homeStarters.map((p) => renderPlayerRow(p, false)).join('')}
        ${homeSubs.length > 0 ? `<div class="subs-divider"><span>SUBSTITUTES</span></div>${homeSubs.map((p) => renderPlayerRow(p, true)).join('')}` : ''}
      </div>

      <div class="team-card">
        <div class="team-card-header">
          <span class="team-card-title">${away}</span>
          <span class="team-card-tag">STARTING XI</span>
        </div>
        ${awayStarters.map((p) => renderPlayerRow(p, false)).join('')}
        ${awaySubs.length > 0 ? `<div class="subs-divider"><span>SUBSTITUTES</span></div>${awaySubs.map((p) => renderPlayerRow(p, true)).join('')}` : ''}
      </div>
    </div>

    ${brandFooterHtml}
  </div>
</body>
</html>`;

    return new Response(ratingsHtml, {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'public, max-age=3600',
      },
    });
  }

  if (isStats) {
    const isHtStats = rawStatus === 'HT_STATS' || rawStatus === 'HALF TIME STATS' || rawStatus.startsWith('HT');
    const statsTitle = isHtStats ? 'HALF TIME STATS' : 'FULL TIME STATS';
    const statsShortLabel = isHtStats ? 'Half Time Stats' : 'Full Time Stats';
    const homeScore = url.searchParams.get('homeScore') || '0';
    const awayScore = url.searchParams.get('awayScore') || '0';
    const penScore = (url.searchParams.get('pen') || '').trim();

    const homePossession = url.searchParams.get('homePossession') || '50%';
    const awayPossession = url.searchParams.get('awayPossession') || '50%';
    const homeShots = url.searchParams.get('homeShots') || '0';
    const awayShots = url.searchParams.get('awayShots') || '0';
    const homeShotsOnTarget = url.searchParams.get('homeShotsOnTarget') || '0';
    const awayShotsOnTarget = url.searchParams.get('awayShotsOnTarget') || '0';
    const homePasses = (url.searchParams.get('homePasses') || '').trim();
    const awayPasses = (url.searchParams.get('awayPasses') || '').trim();
    const homeCorners = url.searchParams.get('homeCorners') || '0';
    const awayCorners = url.searchParams.get('awayCorners') || '0';
    const homeFouls = url.searchParams.get('homeFouls') || '0';
    const awayFouls = url.searchParams.get('awayFouls') || '0';
    const homeSaves = (url.searchParams.get('homeSaves') || '').trim();
    const awaySaves = (url.searchParams.get('awaySaves') || '').trim();
    const homeYellowCards = url.searchParams.get('homeYellowCards') || '0';
    const awayYellowCards = url.searchParams.get('awayYellowCards') || '0';
    const homeRedCards = (url.searchParams.get('homeRedCards') || '0').trim();
    const awayRedCards = (url.searchParams.get('awayRedCards') || '0').trim();

    const buildStatRow = (label: string, leftDisplay: string, rightDisplay: string) => {
      const leftNum = parseFloat(leftDisplay.replace('%', '')) || 0;
      const rightNum = parseFloat(rightDisplay.replace('%', '')) || 0;
      const total = leftNum + rightNum;
      const leftPct = total > 0 ? ((leftNum / total) * 100).toFixed(1) : '50.0';
      const rightPct = total > 0 ? ((rightNum / total) * 100).toFixed(1) : '50.0';
      const leftClass = leftNum > rightNum ? ' leader-home' : '';
      const rightClass = rightNum > leftNum ? ' leader-away' : '';

      return `
      <div class="stat-row">
        <div class="stat-label">${label}</div>
        <div class="stat-bar-row">
          <span class="stat-val left${leftClass}">${leftDisplay}</span>
          <div class="bar-track">
            <div class="bar-home" style="width: ${leftPct}%;"></div>
            <div class="bar-away" style="width: ${rightPct}%;"></div>
          </div>
          <span class="stat-val right${rightClass}">${rightDisplay}</span>
        </div>
      </div>`;
    };

    const rows: string[] = [
      buildStatRow('POSSESSION', homePossession, awayPossession),
      buildStatRow('TOTAL SHOTS', homeShots, awayShots),
      buildStatRow('SHOTS ON TARGET', homeShotsOnTarget, awayShotsOnTarget),
    ];

    if (homePasses !== '' || awayPasses !== '') {
      rows.push(buildStatRow('ACCURATE PASSES', homePasses || '0', awayPasses || '0'));
    }
    rows.push(buildStatRow('CORNERS', homeCorners, awayCorners));
    rows.push(buildStatRow('FOULS', homeFouls, awayFouls));
    if (homeSaves !== '' || awaySaves !== '') {
      rows.push(buildStatRow('SAVES', homeSaves || '0', awaySaves || '0'));
    }
    rows.push(buildStatRow('YELLOW CARDS', homeYellowCards, awayYellowCards));
    if ((parseInt(homeRedCards, 10) || 0) > 0 || (parseInt(awayRedCards, 10) || 0) > 0) {
      rows.push(buildStatRow('RED CARDS', homeRedCards || '0', awayRedCards || '0'));
    }

    const statsHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${home} ${homeScore}-${awayScore} ${away} - ${statsShortLabel}</title>
  <style>
    ${antonFontCss}
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }
    html, body {
      width: 1024px;
      height: 1024px;
      overflow: hidden;
      background-color: #06398A;
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
      color: #FFFFFF;
      -webkit-font-smoothing: antialiased;
    }
    .canvas {
      position: relative;
      width: 1024px;
      height: 1024px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: space-between;
      padding: 26px 46px 24px 46px;
      background-color: #06398A;
      overflow: hidden;
    }
    .bg-shapes {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      z-index: 1;
      pointer-events: none;
    }
    .top-header {
      position: relative;
      z-index: 2;
      width: 100%;
      max-width: 924px;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 8px;
    }
    .top-xxxx svg {
      height: 15px;
      width: auto;
      display: block;
    }
    .top-bar {
      position: relative;
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .league-pill {
      position: absolute;
      right: 0;
      top: 50%;
      transform: translateY(-50%);
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 6px 16px;
      background: rgba(4, 28, 72, 0.72);
      border: 1.5px solid rgba(255, 255, 255, 0.22);
      border-radius: 999px;
      box-shadow: 0 4px 14px rgba(0, 0, 0, 0.2);
      max-width: 280px;
    }
    .league-pill img {
      height: 20px;
      width: auto;
      object-fit: contain;
      flex-shrink: 0;
    }
    .league-pill span {
      font-size: 13px;
      font-weight: 800;
      letter-spacing: 1.2px;
      color: #FFFFFF;
      text-transform: uppercase;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .stats-title {
      position: relative;
      z-index: 2;
      font-family: 'Anton', Impact, "Arial Black", sans-serif;
      font-size: 62px;
      line-height: 0.95;
      letter-spacing: 2.5px;
      color: #FFFFFF;
      text-transform: uppercase;
      text-align: center;
    }
    .mini-scoreboard {
      display: inline-flex;
      align-items: center;
      gap: 16px;
      padding: 9px 22px;
      background: rgba(4, 28, 72, 0.72);
      border: 1.5px solid rgba(255, 255, 255, 0.16);
      border-radius: 20px;
      box-shadow: 0 8px 22px rgba(0, 0, 0, 0.22);
    }
    .mini-crest {
      width: 60px;
      height: 60px;
      background: #FFFFFF;
      border-radius: 15px;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 7px;
    }
    .mini-crest img {
      max-width: 44px;
      max-height: 44px;
      object-fit: contain;
    }
    .mini-score {
      font-family: 'Anton', Impact, "Arial Black", sans-serif;
      font-size: 54px;
      line-height: 1;
      letter-spacing: 2px;
      color: #FFFFFF;
    }
    .stats-card {
      position: relative;
      z-index: 2;
      width: 100%;
      max-width: 900px;
      background: rgba(4, 28, 72, 0.62);
      border: 1.5px solid rgba(255, 255, 255, 0.14);
      border-radius: 24px;
      padding: ${rows.length >= 9 ? '18px 34px' : '20px 34px'};
      box-shadow: 0 12px 32px rgba(0, 0, 0, 0.26);
      display: flex;
      flex-direction: column;
      gap: ${rows.length >= 9 ? '10px' : '13px'};
    }
    .team-legend {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding-bottom: 10px;
      border-bottom: 1.5px solid rgba(255, 255, 255, 0.14);
    }
    .legend-item {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      font-size: 17px;
      font-weight: 900;
      letter-spacing: 1.6px;
      text-transform: uppercase;
    }
    .dot-home {
      width: 13px;
      height: 13px;
      border-radius: 50%;
      background: #38BDF8;
    }
    .dot-away {
      width: 13px;
      height: 13px;
      border-radius: 50%;
      background: #FBBF24;
    }
    .stat-row {
      display: flex;
      flex-direction: column;
      gap: 5px;
    }
    .stat-label {
      text-align: center;
      font-size: ${rows.length >= 9 ? '15px' : '16px'};
      font-weight: 900;
      letter-spacing: 2px;
      text-transform: uppercase;
      color: #E2E8F0;
      line-height: 1.1;
    }
    .stat-bar-row {
      display: grid;
      grid-template-columns: 96px 1fr 96px;
      align-items: center;
      gap: 18px;
    }
    .stat-val {
      font-size: ${rows.length >= 9 ? '28px' : '31px'};
      font-weight: 900;
      color: #FFFFFF;
      letter-spacing: 0.5px;
      line-height: 1;
    }
    .stat-val.left {
      text-align: right;
    }
    .stat-val.right {
      text-align: left;
    }
    .stat-val.leader-home {
      color: #7DD3FC;
    }
    .stat-val.leader-away {
      color: #FCD34D;
    }
    .bar-track {
      width: 100%;
      height: ${rows.length >= 9 ? '12px' : '14px'};
      background: rgba(255, 255, 255, 0.12);
      border-radius: 999px;
      overflow: hidden;
      display: flex;
      gap: 3px;
    }
    .bar-home {
      height: 100%;
      background: linear-gradient(90deg, #0284C7, #38BDF8);
      border-radius: 999px 0 0 999px;
    }
    .bar-away {
      height: 100%;
      background: linear-gradient(90deg, #F59E0B, #FBBF24);
      border-radius: 0 999px 999px 0;
    }
    .footer-brand {
      position: relative;
      z-index: 2;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .footer-brand img {
      height: 58px;
      width: auto;
      display: block;
    }
    ${waPillCss}
  </style>
</head>
<body>
  <div class="canvas">
    <svg class="bg-shapes" viewBox="0 0 1024 1024" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M460 30 L1080 -70" stroke="#0C4DA8" stroke-width="145" stroke-linecap="round" />
      <path d="M-20 315 L1080 140" stroke="#0C4DA8" stroke-width="145" stroke-linecap="round" />
      <path d="M180 575 L1080 430" stroke="#0C4DA8" stroke-width="145" stroke-linecap="round" />
      <path d="M-40 940 L1080 760" stroke="#0C4DA8" stroke-width="145" stroke-linecap="round" />
      <path d="M120 1060 L920 620" stroke="#0C4DA8" stroke-width="115" stroke-linecap="round" />
    </svg>

    <div class="top-header">
      <div class="top-xxxx">
        <svg viewBox="0 0 130 28" fill="none" xmlns="http://www.w3.org/2000/svg">
          <g stroke="#FFFFFF" stroke-width="6.5" stroke-linecap="round">
            <line x1="8" y1="6" x2="22" y2="20" /><line x1="22" y1="6" x2="8" y2="20" />
            <line x1="38" y1="6" x2="52" y2="20" /><line x1="52" y1="6" x2="38" y2="20" />
            <line x1="68" y1="6" x2="82" y2="20" /><line x1="82" y1="6" x2="68" y2="20" />
            <line x1="98" y1="6" x2="112" y2="20" /><line x1="112" y1="6" x2="98" y2="20" />
          </g>
        </svg>
      </div>

      <div class="top-bar">
        <div class="mini-scoreboard">
          <div class="mini-crest">
            ${homeLogo ? `<img src="${homeLogo}" alt="${home}" />` : ''}
          </div>
          <div class="mini-score">${homeScore}-${awayScore}</div>
          <div class="mini-crest">
            ${awayLogo ? `<img src="${awayLogo}" alt="${away}" />` : ''}
          </div>
        </div>

        <div class="league-pill">
          ${leagueLogoUrl ? `<img src="${leagueLogoUrl}" alt="${league}" />` : ''}
          <span>${league}</span>
        </div>
      </div>
    </div>

    <div class="stats-title">${statsTitle}</div>

    <div class="stats-card">
      <div class="team-legend">
        <div class="legend-item"><span class="dot-home"></span><span>${home.toUpperCase()}</span></div>
        <div class="legend-item"><span>${away.toUpperCase()}</span><span class="dot-away"></span></div>
      </div>
      ${rows.join('\n')}
    </div>

    <div class="footer-brand">
      ${brandFooterHtml}
    </div>
  </div>
</body>
</html>`;

    return new Response(statsHtml, {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'public, max-age=3600',
      },
    });
  }

  if (isLineup) {
    // NEW ROYAL BLUE STARTING XI DESIGN (Unified with Goal & HT/FT Theme)
    const rawHomeXI = parseList(url.searchParams.get('homeXI') || url.searchParams.get('homeStarters') || '');
    const rawAwayXI = parseList(url.searchParams.get('awayXI') || url.searchParams.get('awayStarters') || '');
    let matchTime = url.searchParams.get('matchTime') || url.searchParams.get('time') || '06:00 PM';
    matchTime = matchTime.replace(/\s*IST\s*/gi, '').trim();
    const venue = (url.searchParams.get('venue') || url.searchParams.get('stadium') || '').trim();

    const homeXI = rawHomeXI.map(shortenPlayerName);
    const awayXI = rawAwayXI.map(shortenPlayerName);

    const lineupHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>${home} vs ${away} - Starting XI</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <style>
    ${antonFontCss}
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }
    html, body {
      width: 1024px;
      height: 1024px;
      overflow: hidden;
      background-color: #06398A;
      font-family: 'Anton', Impact, "Arial Black", sans-serif;
      color: #FFFFFF;
      -webkit-font-smoothing: antialiased;
    }
    .canvas {
      position: relative;
      width: 1024px;
      height: 1024px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: space-between;
      padding: 34px 52px 30px 52px;
      background-color: #06398A;
      overflow: hidden;
    }
    .bg-shapes {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      z-index: 1;
      pointer-events: none;
    }
    .top-header {
      position: relative;
      z-index: 2;
      width: 100%;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 10px;
    }
    .top-xxxx svg {
      height: 18px;
      width: auto;
      display: block;
    }
    .league-pill {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      padding: 6px 20px;
      background: rgba(4, 28, 72, 0.72);
      border: 1.5px solid rgba(255, 255, 255, 0.22);
      border-radius: 999px;
      box-shadow: 0 4px 16px rgba(0, 0, 0, 0.22);
    }
    .league-pill img {
      height: 24px;
      width: auto;
      object-fit: contain;
    }
    .league-pill span {
      font-family: 'Inter', -apple-system, sans-serif;
      font-size: 15px;
      font-weight: 800;
      letter-spacing: 1.5px;
      color: #FFFFFF;
      text-transform: uppercase;
    }
    .main-stack {
      position: relative;
      z-index: 2;
      width: 100%;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 16px;
    }
    .lineup-heading {
      font-family: 'Anton', Impact, "Arial Black", sans-serif;
      font-size: 94px;
      line-height: 0.88;
      letter-spacing: 3px;
      color: #FFFFFF;
      text-transform: uppercase;
      text-align: center;
    }
    .match-row {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 42px;
    }
    .crest-card {
      width: 126px;
      height: 126px;
      background: #FFFFFF;
      border-radius: 26px;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 13px;
      box-shadow: 0 10px 26px rgba(0, 0, 0, 0.24);
    }
    .crest-card img {
      max-width: 98px;
      max-height: 98px;
      object-fit: contain;
    }
    .vs-badge {
      font-family: 'Anton', Impact, "Arial Black", sans-serif;
      font-size: 54px;
      line-height: 1;
      letter-spacing: 2px;
      color: #FCD34D;
      text-shadow: 0 4px 14px rgba(0, 0, 0, 0.35);
    }
    .info-bar {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 24px;
      padding: 10px 28px;
      background: rgba(4, 28, 72, 0.72);
      border: 1.5px solid rgba(252, 211, 77, 0.35);
      border-radius: 999px;
      box-shadow: 0 6px 18px rgba(0, 0, 0, 0.22);
      max-width: 900px;
    }
    .info-item {
      display: inline-flex;
      align-items: center;
      gap: 9px;
      font-family: 'Inter', -apple-system, sans-serif;
      font-size: 16px;
      font-weight: 800;
      letter-spacing: 0.6px;
      color: #FFFFFF;
      text-transform: uppercase;
      white-space: nowrap;
    }
    .info-item .label {
      color: #FCD34D;
    }
    .info-divider {
      width: 1.5px;
      height: 18px;
      background: rgba(255, 255, 255, 0.25);
    }
    .xi-grid {
      width: 100%;
      max-width: 860px;
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 22px;
    }
    .xi-card {
      background: rgba(4, 28, 72, 0.58);
      border: 1.5px solid rgba(255, 255, 255, 0.14);
      border-radius: 22px;
      padding: 18px 34px;
      box-shadow: 0 10px 28px rgba(0, 0, 0, 0.22);
      display: flex;
      flex-direction: column;
      gap: 5px;
    }
    .xi-card.home {
      text-align: right;
      align-items: flex-end;
    }
    .xi-card.away {
      text-align: left;
      align-items: flex-start;
    }
    .xi-team-label {
      font-family: 'Inter', -apple-system, sans-serif;
      font-size: 14px;
      font-weight: 900;
      letter-spacing: 2px;
      text-transform: uppercase;
      color: #FCD34D;
      margin-bottom: 4px;
    }
    .player-row {
      font-family: 'Inter', -apple-system, sans-serif;
      font-size: 22px;
      font-weight: 800;
      letter-spacing: 0.8px;
      color: #FFFFFF;
      text-transform: uppercase;
      line-height: 1.36;
      white-space: nowrap;
    }
    .footer-brand {
      position: relative;
      z-index: 2;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .footer-brand img {
      height: 66px;
      width: auto;
      display: block;
    }
    ${waPillCss}
  </style>
</head>
<body>
  <div class="canvas">
    <svg class="bg-shapes" viewBox="0 0 1024 1024" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M460 30 L1080 -70" stroke="#0C4DA8" stroke-width="145" stroke-linecap="round" />
      <path d="M-20 315 L1080 140" stroke="#0C4DA8" stroke-width="145" stroke-linecap="round" />
      <path d="M180 575 L1080 430" stroke="#0C4DA8" stroke-width="145" stroke-linecap="round" />
      <path d="M-40 940 L1080 760" stroke="#0C4DA8" stroke-width="145" stroke-linecap="round" />
      <path d="M120 1060 L920 620" stroke="#0C4DA8" stroke-width="115" stroke-linecap="round" />
    </svg>

    <div class="top-header">
      <div class="top-xxxx">
        <svg viewBox="0 0 130 28" fill="none" xmlns="http://www.w3.org/2000/svg">
          <g stroke="#FFFFFF" stroke-width="6.5" stroke-linecap="round">
            <line x1="8" y1="6" x2="22" y2="20" /><line x1="22" y1="6" x2="8" y2="20" />
            <line x1="38" y1="6" x2="52" y2="20" /><line x1="52" y1="6" x2="38" y2="20" />
            <line x1="68" y1="6" x2="82" y2="20" /><line x1="82" y1="6" x2="68" y2="20" />
            <line x1="98" y1="6" x2="112" y2="20" /><line x1="112" y1="6" x2="98" y2="20" />
          </g>
        </svg>
      </div>

      <div class="league-pill">
        ${leagueLogoUrl ? `<img src="${leagueLogoUrl}" alt="${league}" />` : ''}
        <span>${league}</span>
      </div>
    </div>

    <div class="main-stack">
      <div class="lineup-heading">STARTING XI</div>

      <div class="match-row">
        <div class="crest-card">
          ${homeLogo ? `<img src="${homeLogo}" alt="${home}" />` : '<span style="font-size:48px;">⚽</span>'}
        </div>
        <div class="vs-badge">VS</div>
        <div class="crest-card">
          ${awayLogo ? `<img src="${awayLogo}" alt="${away}" />` : '<span style="font-size:48px;">⚽</span>'}
        </div>
      </div>

      <div class="info-bar">
        ${venue ? `
        <div class="info-item">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#FCD34D" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
            <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
            <circle cx="12" cy="10" r="3"></circle>
          </svg>
          <span class="label">VENUE :</span>
          <span>${venue}</span>
        </div>
        <div class="info-divider"></div>` : ''}
        <div class="info-item">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#FCD34D" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="10"></circle>
            <polyline points="12 6 12 12 16 14"></polyline>
          </svg>
          <span class="label">TIME :</span>
          <span>${matchTime}</span>
        </div>
      </div>

      <div class="xi-grid">
        <div class="xi-card home">
          <div class="xi-team-label">${home}</div>
          ${homeXI.map((p) => `<div class="player-row">${p}</div>`).join('')}
        </div>

        <div class="xi-card away">
          <div class="xi-team-label">${away}</div>
          ${awayXI.map((p) => `<div class="player-row">${p}</div>`).join('')}
        </div>
      </div>
    </div>

    ${brandFooterHtml}
  </div>
</body>
</html>`;

    return new Response(lineupHtml, {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'public, max-age=3600',
      },
    });
  }

  // SCORECARD MODE (GOAL / HT / FT) - 1:1 Square Modern Template
    const homeScore = url.searchParams.get('homeScore') || '0';
    const awayScore = url.searchParams.get('awayScore') || '0';
    const penScore = (url.searchParams.get('pen') || '').trim();
    const isHT = rawStatus === 'HT' || rawStatus.includes('HALF');
    const isFT = rawStatus === 'FT' || rawStatus.includes('FULL');
    const isStatusGoal = rawStatus === 'GOAL' || rawStatus.startsWith('GOAL');
    const statusText = isHT
      ? 'HALF TIME'
      : isFT
      ? 'FULL TIME'
      : isStatusGoal
      ? (rawStatus === 'GOAL' ? 'GOAL!' : rawStatus)
      : rawStatus;

    // Helper to parse scorers into list of lines
    const parseScorers = (raw: string): string[] => {
      if (!raw || !raw.trim()) return [];
      const lines = raw.includes('\n') ? raw.split('\n') : raw.includes(';') ? raw.split(';') : [raw];
      const results: string[] = [];

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        const segments = trimmed.split(',').map((s) => s.trim()).filter(Boolean);
        let currentPlayer = '';

        for (const seg of segments) {
          const hasLetters = /[a-zA-Z]{2,}/.test(seg);
          if (!hasLetters && currentPlayer) {
            currentPlayer += `, ${seg}`;
          } else {
            if (currentPlayer) results.push(currentPlayer);
            currentPlayer = seg;
          }
        }
        if (currentPlayer) results.push(currentPlayer);
      }
      return results;
    };

    const groupScorersByPlayer = (items: string[]): string[] => {
      const order: string[] = [];
      const map = new Map<string, { name: string; minutes: string[] }>();

      for (const item of items) {
        const parenMatch = item.match(/^(.*?)\s*\(([^)]+)\)\s*$/);
        const spaceMatch = !parenMatch ? item.match(/^(.*?)\s+(\d+(?:\+\d+)?'?.*)$/) : null;
        const rawName = (parenMatch?.[1] || spaceMatch?.[1] || item).trim();
        const rawMin = (parenMatch?.[2] || spaceMatch?.[2] || '').trim();
        const key = rawName.toLowerCase();

        if (!map.has(key)) {
          order.push(key);
          map.set(key, { name: rawName, minutes: rawMin ? [rawMin] : [] });
        } else if (rawMin) {
          map.get(key)!.minutes.push(rawMin);
        }
      }

      return order.map((k) => {
        const entry = map.get(k)!;
        if (entry.minutes.length === 0) return entry.name;
        return `${entry.name} (${entry.minutes.join(', ')})`;
      });
    };

    const homeScorersList = groupScorersByPlayer(parseScorers(url.searchParams.get('homeScorers') || url.searchParams.get('scorers') || ''));
    const awayScorersList = groupScorersByPlayer(parseScorers(url.searchParams.get('awayScorers') || ''));
    const cleanRedCards = (raw: string): string[] => {
      const parsed = parseScorers(raw);
      return parsed.filter((item) => {
        const trimmed = item.trim();
        if (!trimmed || trimmed === '0') return false;
        const num = parseInt(trimmed, 10);
        if (!isNaN(num) && num === 0 && !/[a-zA-Z]/.test(trimmed)) return false;
        return true;
      });
    };

    const homeRedCardList = cleanRedCards(
      url.searchParams.get('homeRedCardScorers') ||
      url.searchParams.get('homeRedCards') ||
      url.searchParams.get('homeRedCardsList') ||
      ''
    );
    const awayRedCardList = cleanRedCards(
      url.searchParams.get('awayRedCardScorers') ||
      url.searchParams.get('awayRedCards') ||
      url.searchParams.get('awayRedCardsList') ||
      ''
    );

    const hasEvents =
      homeScorersList.length > 0 ||
      awayScorersList.length > 0 ||
      homeRedCardList.length > 0 ||
      awayRedCardList.length > 0;

    const formatScorerLine = (s: string) => {
      const m = s.match(/^(.*?)(\([^)]+\)|(?:\s+\d+(?:\+\d+)?'?.*))$/);
      if (m && m[1] && m[2]) {
        return `${m[1].trim()} <span class="scorer-minute">${m[2].trim()}</span>`;
      }
      return s;
    };

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>${home} vs ${away} - ${statusText}</title>
  <style>
    ${antonFontCss}
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }
    html, body {
      width: 1024px;
      height: 1024px;
      overflow: hidden;
      background-color: #06398A;
      font-family: 'Anton', Impact, "Arial Black", sans-serif;
      color: #FFFFFF;
      -webkit-font-smoothing: antialiased;
      user-select: none;
    }
    .canvas {
      position: relative;
      width: 1024px;
      height: 1024px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: space-between;
      padding: 46px 52px 38px 52px;
      background-color: #06398A;
      overflow: hidden;
    }
    .bg-shapes {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      z-index: 1;
      pointer-events: none;
    }
    .top-header {
      position: relative;
      z-index: 2;
      width: 100%;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 14px;
    }
    .top-xxxx svg {
      height: 20px;
      width: auto;
      display: block;
    }
    .league-pill {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      padding: 7px 22px;
      background: rgba(4, 28, 72, 0.72);
      border: 1.5px solid rgba(255, 255, 255, 0.22);
      border-radius: 999px;
      box-shadow: 0 4px 16px rgba(0, 0, 0, 0.22);
    }
    .league-pill img {
      height: 28px;
      width: auto;
      object-fit: contain;
    }
    .league-pill span {
      font-family: 'Inter', -apple-system, sans-serif;
      font-size: 16px;
      font-weight: 800;
      letter-spacing: 1.5px;
      color: #FFFFFF;
      text-transform: uppercase;
    }
    .center-stack {
      position: relative;
      z-index: 2;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      width: 100%;
      gap: 28px;
    }
    .ft-heading {
      font-family: 'Anton', Impact, "Arial Black", sans-serif;
      font-size: 176px;
      line-height: 0.88;
      letter-spacing: 3px;
      color: #FFFFFF;
      text-transform: uppercase;
      text-align: center;
      margin-bottom: 10px;
    }
    .score-row {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 54px;
      margin-top: 4px;
    }
    .crest-card {
      width: 168px;
      height: 168px;
      background: #FFFFFF;
      border-radius: 32px;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 16px;
      box-shadow: 0 12px 30px rgba(0, 0, 0, 0.24);
    }
    .crest-card img {
      max-width: 132px;
      max-height: 132px;
      object-fit: contain;
    }
    .score-center {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6px;
    }
    .score-text {
      font-family: 'Anton', Impact, "Arial Black", sans-serif;
      font-size: 134px;
      line-height: 1;
      letter-spacing: 4px;
      color: #FFFFFF;
      text-align: center;
      min-width: 185px;
    }
    .pen-badge {
      background: #FACC15;
      color: #041C48;
      font-family: 'Inter', -apple-system, sans-serif;
      font-weight: 900;
      font-size: 20px;
      letter-spacing: 1.5px;
      padding: 6px 18px;
      border-radius: 999px;
      box-shadow: 0 6px 16px rgba(0, 0, 0, 0.28);
      text-transform: uppercase;
      white-space: nowrap;
    }
    .events-panel {
      width: 100%;
      max-width: 840px;
      background: rgba(4, 28, 72, 0.55);
      border: 1.5px solid rgba(255, 255, 255, 0.14);
      border-radius: 22px;
      padding: 20px 30px;
      box-shadow: 0 10px 30px rgba(0, 0, 0, 0.22);
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .events-grid {
      display: grid;
      grid-template-columns: 1fr 48px 1fr;
      align-items: start;
    }
    .scorer-col-left {
      text-align: right;
      padding-right: 18px;
      font-family: 'Inter', -apple-system, sans-serif;
      font-size: 22px;
      font-weight: 700;
      color: #FFFFFF;
      line-height: 1.55;
    }
    .scorer-col-right {
      text-align: left;
      padding-left: 18px;
      font-family: 'Inter', -apple-system, sans-serif;
      font-size: 22px;
      font-weight: 700;
      color: #FFFFFF;
      line-height: 1.55;
    }
    .scorer-minute {
      color: #FCD34D;
      font-weight: 800;
    }
    .center-icon-col {
      display: flex;
      align-items: center;
      justify-content: center;
      padding-top: 4px;
      font-size: 26px;
    }
    .red-card-icon {
      width: 22px;
      height: 32px;
      background-color: #F32729;
      border-radius: 3px;
      transform: rotate(12deg);
      box-shadow: 0 2px 6px rgba(0, 0, 0, 0.25);
    }
    .footer-brand {
      position: relative;
      z-index: 2;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .footer-brand img {
      height: 74px;
      width: auto;
      display: block;
    }
    ${waPillCss}
  </style>
</head>
<body>
  <div class="canvas">
    <svg class="bg-shapes" viewBox="0 0 1024 1024" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M460 30 L1080 -70" stroke="#0C4DA8" stroke-width="145" stroke-linecap="round" />
      <path d="M-20 315 L1080 140" stroke="#0C4DA8" stroke-width="145" stroke-linecap="round" />
      <path d="M180 575 L1080 430" stroke="#0C4DA8" stroke-width="145" stroke-linecap="round" />
      <path d="M-40 940 L1080 760" stroke="#0C4DA8" stroke-width="145" stroke-linecap="round" />
      <path d="M120 1060 L920 620" stroke="#0C4DA8" stroke-width="115" stroke-linecap="round" />
    </svg>

    <div class="top-header">
      <div class="top-xxxx">
        <svg viewBox="0 0 130 28" fill="none" xmlns="http://www.w3.org/2000/svg">
          <g stroke="#FFFFFF" stroke-width="6.5" stroke-linecap="round">
            <line x1="8" y1="6" x2="22" y2="20" /><line x1="22" y1="6" x2="8" y2="20" />
            <line x1="38" y1="6" x2="52" y2="20" /><line x1="52" y1="6" x2="38" y2="20" />
            <line x1="68" y1="6" x2="82" y2="20" /><line x1="82" y1="6" x2="68" y2="20" />
            <line x1="98" y1="6" x2="112" y2="20" /><line x1="112" y1="6" x2="98" y2="20" />
          </g>
        </svg>
      </div>

      <div class="league-pill">
        ${leagueLogoUrl ? `<img src="${leagueLogoUrl}" alt="${league}" />` : ''}
        <span>${league}</span>
      </div>
    </div>

    <div class="center-stack">
      <div class="ft-heading">${statusText}</div>

      <div class="score-row">
        <div class="crest-card">
          ${homeLogo ? `<img src="${homeLogo}" alt="${home}" />` : '<span style="font-size:48px;">⚽</span>'}
        </div>
        <div class="score-center">
          <div class="score-text">${homeScore}-${awayScore}</div>
          ${penScore ? `<div class="pen-badge">PEN ${penScore}</div>` : ''}
        </div>
        <div class="crest-card">
          ${awayLogo ? `<img src="${awayLogo}" alt="${away}" />` : '<span style="font-size:48px;">⚽</span>'}
        </div>
      </div>

      ${hasEvents ? `
      <div class="events-panel">
        ${(homeScorersList.length > 0 || awayScorersList.length > 0) ? `
        <div class="events-grid">
          <div class="scorer-col-left">
            ${homeScorersList.map((s) => `<div>${formatScorerLine(s)}</div>`).join('')}
          </div>
          <div class="center-icon-col">⚽</div>
          <div class="scorer-col-right">
            ${awayScorersList.map((s) => `<div>${formatScorerLine(s)}</div>`).join('')}
          </div>
        </div>` : ''}

        ${(homeRedCardList.length > 0 || awayRedCardList.length > 0) ? `
        <div class="events-grid">
          <div class="scorer-col-left">
            ${homeRedCardList.map((s) => `<div>${formatScorerLine(s)}</div>`).join('')}
          </div>
          <div class="center-icon-col"><div class="red-card-icon"></div></div>
          <div class="scorer-col-right">
            ${awayRedCardList.map((s) => `<div>${formatScorerLine(s)}</div>`).join('')}
          </div>
        </div>` : ''}
      </div>` : ''}
    </div>

    ${brandFooterHtml}
  </div>
</body>
</html>`;

  return new Response(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
};
