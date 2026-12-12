export interface FantasyEnv {
  DB: D1Database;
}

let schemaReady = false;

export async function ensureFantasySchema(db: D1Database): Promise<void> {
  if (schemaReady) return;

  await db.batch([
    db.prepare(`
      CREATE TABLE IF NOT EXISTS fantasy_players (
        id INTEGER PRIMARY KEY,
        club_id INTEGER NOT NULL,
        club_name TEXT NOT NULL,
        club_short TEXT NOT NULL,
        club_logo TEXT NOT NULL,
        league_code TEXT NOT NULL,
        name TEXT NOT NULL,
        position TEXT NOT NULL,
        role TEXT,
        shirt_number INTEGER,
        rating REAL,
        goals INTEGER DEFAULT 0,
        assists INTEGER DEFAULT 0,
        price REAL NOT NULL,
        image_url TEXT NOT NULL,
        updated_at TEXT DEFAULT CURRENT_TIMESTAMP
      )
    `),
    db.prepare(`
      CREATE TABLE IF NOT EXISTS fantasy_squads (
        username TEXT PRIMARY KEY,
        team_name TEXT NOT NULL,
        formation TEXT NOT NULL DEFAULT '1-2-2-2',
        player_ids TEXT NOT NULL,
        captain_id INTEGER NOT NULL,
        budget_spent REAL NOT NULL DEFAULT 0,
        total_points REAL NOT NULL DEFAULT 0,
        updated_at TEXT DEFAULT CURRENT_TIMESTAMP
      )
    `),
    db.prepare(`
      CREATE TABLE IF NOT EXISTS fantasy_scores (
        player_id INTEGER PRIMARY KEY,
        club_id INTEGER NOT NULL,
        match_id TEXT NOT NULL,
        opponent TEXT NOT NULL,
        score_str TEXT NOT NULL,
        match_date TEXT,
        minutes INTEGER DEFAULT 0,
        rating REAL,
        goals INTEGER DEFAULT 0,
        assists INTEGER DEFAULT 0,
        clean_sheet INTEGER DEFAULT 0,
        yellow_cards INTEGER DEFAULT 0,
        red_cards INTEGER DEFAULT 0,
        points REAL NOT NULL DEFAULT 0,
        breakdown TEXT,
        updated_at TEXT DEFAULT CURRENT_TIMESTAMP
      )
    `),
    db.prepare(`CREATE INDEX IF NOT EXISTS idx_fp_club ON fantasy_players(club_id)`),
    db.prepare(`CREATE INDEX IF NOT EXISTS idx_fp_pos ON fantasy_players(position)`),
  ]);

  schemaReady = true;
}

export function extractNextData(html: string): any | null {
  const m = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  if (!m) return null;
  try {
    return JSON.parse(m[1]);
  } catch {
    return null;
  }
}

export function mapFotmobPosition(groupTitle?: string, roleKey?: string): 'GK' | 'DEF' | 'MID' | 'FWD' {
  const t = (groupTitle || '').toLowerCase();
  const r = (roleKey || '').toLowerCase();
  if (t.includes('keep') || r.includes('keep')) return 'GK';
  if (t.includes('def') || r.includes('def') || r.includes('back')) return 'DEF';
  if (t.includes('attack') || t.includes('forw') || r.includes('strik') || r.includes('wing') || r.includes('forw')) return 'FWD';
  return 'MID';
}

export function computePlayerPrice(pos: 'GK' | 'DEF' | 'MID' | 'FWD', rating?: number | null, goals?: number, assists?: number, transferValue?: number | null): number {
  let base = pos === 'FWD' ? 7.5 : pos === 'MID' ? 7.0 : pos === 'DEF' ? 5.5 : 5.0;

  if (transferValue && transferValue > 0) {
    // FotMob transferValue is in EUR (e.g. 150000000 = €150M)
    const m = transferValue / 1_000_000;
    if (m >= 120) base = pos === 'FWD' ? 13.0 : 12.0;
    else if (m >= 80) base = pos === 'FWD' ? 11.5 : 10.5;
    else if (m >= 50) base = pos === 'FWD' ? 10.0 : pos === 'MID' ? 9.5 : 8.0;
    else if (m >= 30) base = pos === 'FWD' ? 8.5 : pos === 'MID' ? 8.0 : 6.5;
    else if (m >= 15) base = pos === 'GK' ? 5.5 : pos === 'DEF' ? 5.8 : 7.0;
    else base = 5.0;
  }

  if (rating && rating > 0) {
    if (rating >= 7.8) base += 1.0;
    else if (rating >= 7.4) base += 0.6;
    else if (rating >= 7.0) base += 0.3;
    else if (rating < 6.4) base -= 0.4;
  }

  const ga = (goals || 0) + (assists || 0);
  if (ga >= 12) base += 0.8;
  else if (ga >= 6) base += 0.4;

  const clamped = Math.max(4.5, Math.min(13.5, base));
  return Math.round(clamped * 2) / 2; // round to nearest 0.5
}

export function calculateMatchPoints(input: {
  position: 'GK' | 'DEF' | 'MID' | 'FWD';
  minutes: number;
  goals: number;
  assists: number;
  cleanSheet: boolean;
  yellowCards: number;
  redCards: number;
  rating: number | null;
}): { points: number; breakdown: string[] } {
  const parts: string[] = [];
  let pts = 0;

  if (input.minutes >= 60) {
    pts += 2;
    parts.push('60+m (+2)');
  } else if (input.minutes > 0) {
    pts += 1;
    parts.push(`${input.minutes}m (+1)`);
  }

  if (input.goals > 0) {
    const perGoal = input.position === 'FWD' ? 4 : input.position === 'MID' ? 5 : 6;
    const gPts = input.goals * perGoal;
    pts += gPts;
    parts.push(`${input.goals}G (+${gPts})`);
  }

  if (input.assists > 0) {
    const aPts = input.assists * 3;
    pts += aPts;
    parts.push(`${input.assists}A (+${aPts})`);
  }

  if (input.cleanSheet && input.minutes >= 60) {
    if (input.position === 'GK' || input.position === 'DEF') {
      pts += 4;
      parts.push('CS (+4)');
    } else if (input.position === 'MID') {
      pts += 1;
      parts.push('CS (+1)');
    }
  }

  if (input.yellowCards > 0) {
    pts -= input.yellowCards;
    parts.push(`YC (-${input.yellowCards})`);
  }
  if (input.redCards > 0) {
    const rPts = input.redCards * 3;
    pts -= rPts;
    parts.push(`RC (-${rPts})`);
  }

  if (input.rating !== null && input.minutes >= 20) {
    if (input.rating >= 8.0) {
      pts += 3;
      parts.push(`R${input.rating.toFixed(1)} (+3)`);
    } else if (input.rating >= 7.5) {
      pts += 2;
      parts.push(`R${input.rating.toFixed(1)} (+2)`);
    } else if (input.rating >= 7.0) {
      pts += 1;
      parts.push(`R${input.rating.toFixed(1)} (+1)`);
    }
  }

  return { points: pts, breakdown: parts };
}
