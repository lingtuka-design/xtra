import { Env } from '../../types';
import { MATCH_CARD_BG_FB, MATCH_CARD_BG_WA } from './card-bg';
import { INKHEL_LOGO_B64, INKHEL_XTRA_LIGHT_B64 } from './inkhel-logo-b64';
import { INKHEL_I_LOGO_B64 } from './inkhel-i-logo-b64';
import { SOCCER_BALL_SVG } from './soccer-ball-svg';
import { resolveTeamLogo } from '../../services/clubCrests';
import { resolveLeagueLogo } from '../../services/leagueLogos';

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const url = new URL(context.request.url);
  const type = (url.searchParams.get('type') || '').toLowerCase();
  const rawStatus = (url.searchParams.get('status') || 'FT').toUpperCase();
  const isLineup = type === 'lineup' || rawStatus === 'LINEUP' || rawStatus === 'XI' || rawStatus.includes('STARTING');
  const isGoal = type === 'goal' || rawStatus === 'GOAL';
  const isNoGoal = type === 'no_goal' || rawStatus === 'NO_GOAL' || rawStatus === 'NO GOAL' || type === 'disallowed';

  const home = url.searchParams.get('home') || 'Home Team';
  const away = url.searchParams.get('away') || 'Away Team';
  const homeLogo = resolveTeamLogo(home, url.searchParams.get('homeLogo') || '');
  const awayLogo = resolveTeamLogo(away, url.searchParams.get('awayLogo') || '');
  let league = (url.searchParams.get('league') || 'PREMIER LEAGUE').trim();
  if (/indian\s+super\s+league/i.test(league) || league.toUpperCase() === 'ISL') {
    league = 'ISL';
  } else if (/i-league|indian\s+football\s+league/i.test(league) || league.toUpperCase() === 'IL' || league.toUpperCase() === 'IFL') {
    league = 'INDIAN FOOTBALL LEAGUE';
  }
  const bgImage = url.searchParams.get('bgImage') || '';
  const channel = (url.searchParams.get('channel') || 'fb').toLowerCase();
  const isFb = channel === 'fb' || channel === 'facebook' || channel === 'xtra';
  const scorer = (url.searchParams.get('scorer') || '').trim();
  const minute = (url.searchParams.get('minute') || '').trim();

  // EXACT MINIMAL NO GOAL CARD (VAR Disallowed - Red #A80A24)
  if (isNoGoal) {
    const noGoalHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>${home} vs ${away} - NO GOAL</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@900&display=swap" rel="stylesheet">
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

  // NEW GOAL CARD DESIGN (Royal Blue + Auto-Expanding Red Scorer Bar + Scoreboard + Inkhel Xtra)
  if (isGoal) {
    const homeScore = url.searchParams.get('homeScore') || '0';
    const awayScore = url.searchParams.get('awayScore') || '0';
    const scorerText = (scorer || 'GOAL').toUpperCase();
    const minuteText = minute ? (minute.includes("'") ? minute : `${minute}'`) : '';
    const scorerFontSize = scorerText.length > 20 ? 44 : scorerText.length > 15 ? 52 : 62;

    const goalHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>${home} vs ${away} - GOAL</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Anton&display=swap" rel="stylesheet">
  <style>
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
      font-size: 300px;
      line-height: 0.88;
      letter-spacing: 2px;
      color: #FFFFFF;
      text-transform: uppercase;
      text-align: center;
      margin-bottom: 34px;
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
      <div class="goal-word">GOAL</div>

      ${(scorer || minute) ? `
      <div class="scorer-red-bar">
        ${scorer ? `<span class="scorer-name">${scorerText}</span>` : ''}
        ${minuteText ? `<span class="scorer-minute">${minuteText}</span>` : ''}
      </div>` : ''}

      <div class="score-row">
        <div class="crest-card">
          ${homeLogo ? `<img src="${homeLogo}" alt="${home}" />` : '<span style="font-size:48px;">⚽</span>'}
        </div>
        <div class="score-text">${homeScore}-${awayScore}</div>
        <div class="crest-card">
          ${awayLogo ? `<img src="${awayLogo}" alt="${away}" />` : '<span style="font-size:48px;">⚽</span>'}
        </div>
      </div>
    </div>

    <div class="footer-brand">
      <img src="https://xtra-byd.pages.dev/logos/inkhel-xtra-goal.png" alt="Inkhel Xtra" />
    </div>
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

  if (isLineup) {
    // EXACT LINEUP MODE - 100% faithful to user's uploaded design
    const homeXI = parseList(url.searchParams.get('homeXI') || url.searchParams.get('homeStarters') || '');
    const awayXI = parseList(url.searchParams.get('awayXI') || url.searchParams.get('awayStarters') || '');
    let matchTime = url.searchParams.get('matchTime') || url.searchParams.get('time') || '06:00 PM';
    matchTime = matchTime.replace(/\s*IST\s*/gi, '').trim();

    const lineupHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>${home} vs ${away} - Lineup</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@900&display=swap" rel="stylesheet">
  <style>
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }
    body {
      width: 1024px;
      height: 1024px;
      overflow: hidden;
      background-color: #FFFFFF;
      position: relative;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      -webkit-font-smoothing: antialiased;
    }
    /* 1. League Title: Top Left */
    .league-title {
      position: absolute;
      top: 60px;
      left: 62px;
      font-family: Impact, "Arial Black", sans-serif;
      font-style: italic;
      font-size: 32px;
      font-weight: 900;
      letter-spacing: 1px;
      color: #51565A;
      text-transform: uppercase;
    }
    /* 2. Header: LINEUP Centered with Underline */
    .header-box {
      position: absolute;
      top: 145px;
      left: 50%;
      transform: translateX(-50%);
      display: flex;
      flex-direction: column;
      align-items: center;
    }
    .header-text {
      font-family: Impact, "Arial Black", sans-serif;
      font-size: 58px;
      font-weight: 900;
      letter-spacing: 2px;
      color: #111111;
      text-transform: uppercase;
      line-height: 1;
      border-bottom: 5px solid #111111;
      padding-bottom: 2px;
    }
    /* 3. Crests and Match Time Row */
    .crests-row {
      position: absolute;
      top: 185px;
      left: 0;
      width: 1024px;
      height: 235px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 85px;
    }
    .crest-container {
      width: 230px;
      height: 230px;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .crest-img {
      max-width: 215px;
      max-height: 215px;
      object-fit: contain;
    }
    .match-time {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      font-size: 42px;
      font-weight: 800;
      letter-spacing: 0.5px;
      color: #AF0725;
      text-align: center;
      white-space: nowrap;
    }
    /* 4. Lineup Player Columns */
    .lineup-columns {
      position: absolute;
      top: 410px;
      left: 0;
      width: 1024px;
      display: flex;
      justify-content: center;
      gap: 190px;
    }
    .xi-column {
      width: 335px;
      display: flex;
      flex-direction: column;
      gap: 9px;
    }
    .xi-column.left {
      text-align: right;
      align-items: flex-end;
    }
    .xi-column.right {
      text-align: left;
      align-items: flex-start;
    }
    .player-row {
      font-size: 28px;
      font-weight: 650;
      color: #374151;
      line-height: 1.25;
      white-space: nowrap;
      letter-spacing: -0.2px;
    }
    /* 5. Bottom Center Logo */
    .bottom-logo-box {
      position: absolute;
      bottom: 35px;
      left: 50%;
      transform: translateX(-50%);
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .bottom-logo {
      height: 48px;
      object-fit: contain;
    }
    .bottom-logo-xtra {
      height: 56px;
      object-fit: contain;
    }
  </style>
</head>
<body>
  <div class="league-title">${league}</div>
  <div class="header-box">
    <div class="header-text">LINEUP</div>
  </div>
  <div class="crests-row">
    <div class="crest-container">
      ${homeLogo ? `<img src="${homeLogo}" alt="${home}" class="crest-img" />` : ''}
    </div>
    <div class="match-time">${matchTime}</div>
    <div class="crest-container">
      ${awayLogo ? `<img src="${awayLogo}" alt="${away}" class="crest-img" />` : ''}
    </div>
  </div>
  <div class="lineup-columns">
    <div class="xi-column left">
      ${homeXI.map((p) => `<div class="player-row">${p}</div>`).join('')}
    </div>
    <div class="xi-column right">
      ${awayXI.map((p) => `<div class="player-row">${p}</div>`).join('')}
    </div>
  </div>
  <div class="bottom-logo-box">
    <img src="${isFb ? INKHEL_XTRA_LIGHT_B64 : INKHEL_LOGO_B64}" class="${isFb ? 'bottom-logo-xtra' : 'bottom-logo'}" />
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

    const homeScorersList = parseScorers(url.searchParams.get('homeScorers') || url.searchParams.get('scorers') || '');
    const awayScorersList = parseScorers(url.searchParams.get('awayScorers') || '');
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

    const leagueLogoUrl = resolveLeagueLogo(league);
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
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Anton&family=Inter:wght@600;700;800&display=swap" rel="stylesheet">
  <style>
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
    .score-text {
      font-family: 'Anton', Impact, "Arial Black", sans-serif;
      font-size: 134px;
      line-height: 1;
      letter-spacing: 4px;
      color: #FFFFFF;
      text-align: center;
      min-width: 185px;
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
        <div class="score-text">${homeScore}-${awayScore}</div>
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

    <div class="footer-brand">
      <img src="https://xtra-byd.pages.dev/logos/inkhel-xtra-goal.png" alt="Inkhel Xtra" />
    </div>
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
