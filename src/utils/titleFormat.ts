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
