export interface ParsedDisplayTitle {
  primary: string;
  secondary?: string;
  badge?: string;
}

/**
 * Zero-Guillotine Title Anatomy (render-layer only, never mutates stored event.title).
 * Preserves DAY1/DAY2/DAY3 and city edition suffixes as crisp badges and splits long
 * Japanese live titles at natural editorial separators so consecutive tour nights
 * are unmistakably distinct at a glance.
 */
export function parseDisplayTitle(raw: string): ParsedDisplayTitle {
  const normalized = raw
    .trim()
    .replace(/\u3000/g, ' ')
    .replace(/([A-Za-z0-9])！/g, '$1!')
    .replace(/\s+/g, ' ');
  if (!normalized) return { primary: '' };

  if (normalized.length <= 20) {
    return { primary: normalized };
  }

  let working = normalized;
  const badgeParts: string[] = [];

  // 1. Extract DAY1 / DAY2 / DAY3 (with optional surrounding separators)
  const dayMatch = /(?:^|[\s\-・/（(])(DAY\s*[1-9]|Day\s*[1-9])(?=[\s:：\-・/）)]|$)/i.exec(
    working
  );
  if (dayMatch) {
    badgeParts.push(dayMatch[1].replace(/\s+/g, '').toUpperCase());
    working = working.replace(dayMatch[1], ' ').replace(/\s+[-–—]\s*$/, '');
  }

  // 2. Extract trailing city/edition marker (e.g. 大阪公演 / 東京公演 / 香港公演（Day 2） / 昼公演 / 夜公演)
  const editionMatch =
    /\s*(大阪公演|東京公演|东京公演|香港公演|韓国公演|ソウル公演|横浜公演|名古屋公演|福岡公演|昼公演|夜公演|千秋楽)(?:[（(][^）)]*[）)])?$/.exec(
      working
    );
  if (editionMatch) {
    badgeParts.push(editionMatch[1]);
    working = working.slice(0, editionMatch.index).trim();
  }

  // Also strip empty trailing brackets left by Day removal e.g. （）
  working = working
    .replace(/[（(]\s*[）)]/g, '')
    .replace(/\s*[:：]\s*/g, '：')
    .replace(/([!！])\s{2,}/g, '$1 ')
    .replace(/^\s*|\s*$/g, '')
    .replace(/\s{2,}/g, ' ');

  const badge =
    badgeParts.length > 0 ? Array.from(new Set(badgeParts)).join(' · ') : undefined;

  // 3. Split at explicit Japanese/ASCII colon first (best for BanG Dream 13th DAY1：Poppin'Party...)
  const colonIdx = working.indexOf('：');
  if (colonIdx > 4 && colonIdx < working.length - 3) {
    const left = working.slice(0, colonIdx).replace(/\s*[-–—]\s*$/, '').trim();
    const right = working.slice(colonIdx + 1).trim();
    return {
      primary: left,
      secondary: right,
      badge,
    };
  }

  // 4. Split before Japanese corner quotes 「...」 or 『...』 when title is long
  const quoteMatch = /[「『]/.exec(working);
  if (quoteMatch && quoteMatch.index >= 6) {
    const left = working.slice(0, quoteMatch.index).trim();
    const right = working.slice(quoteMatch.index).trim();
    if (left.length >= 6 && right.length >= 3) {
      return {
        primary: left,
        secondary: right,
        badge,
      };
    }
  }

  // 5. Split before wave-dash subtitle ～...～
  const waveMatch = /[～~]/.exec(working);
  if (waveMatch && waveMatch.index >= 8) {
    const left = working.slice(0, waveMatch.index).trim();
    const right = working.slice(waveMatch.index).trim();
    if (left.length >= 8 && right.length >= 3) {
      return {
        primary: left,
        secondary: right,
        badge,
      };
    }
  }

  return {
    primary: working,
    badge,
  };
}

/**
 * Compact 2-line print distillation for 1080px Swiss Twin-Column annual posters.
 */
export function formatPosterTitle(raw: string): {
  line1: string;
  line2?: string;
  badge?: string;
} {
  const parsed = parseDisplayTitle(raw);
  if (parsed.secondary) {
    return {
      line1: parsed.primary,
      line2: parsed.secondary,
      badge: parsed.badge,
    };
  }
  return {
    line1: parsed.primary,
    badge: parsed.badge,
  };
}

/**
 * Single-line month-grouped poster display title that PRESERVES distinguishing band/tour identity!
 * e.g. "BanG Dream！ 13th☆LIVE DAY1：Poppin’Party「Now Roading♪♪」" -> "BanG Dream! 13th · Poppin'Party"
 *      "Ave Mujica LIVE TOUR 2026「Exitus」-FINAL- DAY2" -> "Ave Mujica「Exitus」-FINAL-"
 *      "RAISE A SUILEN LIVE 2026「Boot IGNITION」香港公演（Day 2）" -> "RAISE A SUILEN「Boot IGNITION」"
 */
export function formatPosterEntryTitle(raw: string): string {
  const clean = raw
    .trim()
    .replace(/\u3000/g, ' ')
    .replace(/！/g, '!')
    .replace(/\s{2,}/g, ' ');
  const parsed = parseDisplayTitle(clean);

  // BanG Dream! 13th☆LIVE DAY1:Poppin'Party「...」 -> keep band name!
  const bdMatch = /BanG Dream!\s*13th.*?(Poppin['’]Party|夢限大みゅーたいぷ|RAISE A SUILEN)/i.exec(clean);
  if (bdMatch) {
    return `BanG Dream! 13th · ${bdMatch[1].replace('’', "'")}`;
  }

  // Ave Mujica / RAS / quote-subtitle lives -> keep crisp Artist + 「Subtitle」
  const quoteMatch = /^([^\s「『]+(?:\s+[^\s「『]+){0,2})[^「『]*([「『][^」』]+[」』](?:\s*-\s*FINAL\s*-)?)/i.exec(
    clean.replace(/LIVE TOUR 2026|LIVE 2026/gi, '').trim()
  );
  if (quoteMatch && !/BanG Dream!/i.test(clean) && !/47都道府県/.test(clean)) {
    return `${quoteMatch[1].trim()}${quoteMatch[2].trim()}`.replace(/\s{2,}/g, ' ');
  }

  // SHINY COLORS -> compact with DAY2
  if (/SHINY COLORS/i.test(clean)) {
    const dayTag = /DAY\s*([1-9])/i.exec(clean)?.[1];
    return `SHINY COLORS ∞th LIVE${dayTag ? ` · DAY${dayTag}` : ''}`;
  }

  // BanG Dream! 10th Anniversary
  if (/BanG Dream!\s*10th/i.test(clean)) {
    return 'BanG Dream! 10th LIVE';
  }

  // Yumemita 47 tour
  if (/47都道府県/.test(clean) && /夢限大みゅーたいぷ/.test(clean)) {
    return '夢限大みゅーたいぷ 47都道府県ツアー';
  }

  // Yumemita muscle club
  if (/ゆめみた筋トレ部/.test(clean)) {
    return '夢限大みゅーたいぷ ゆめみた筋トレ部';
  }

  return parsed.primary.replace(/\s{2,}/g, ' ').trim();
}
