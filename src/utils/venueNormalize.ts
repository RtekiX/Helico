export interface NormalizedVenue {
  key: string;
  displayName: string;
}

interface CanonicalVenueEntry {
  key: string;
  displayName: string;
  aliases: string[];
}

const CANONICAL_VENUES: CanonicalVenueEntry[] = [
  {
    key: 'tokyo_garden_theater',
    displayName: '東京ガーデンシアター',
    aliases: ['東京ガーデンシアター', '东京花园剧场', 'tokyo garden theater', 'ガーデンシアター'],
  },
  {
    key: 'k_arena_yokohama',
    displayName: 'Kアリーナ横浜',
    aliases: ['kアリーナ横浜', 'k-arena yokohama', 'k arena yokohama', 'k-arena', 'kアリーナ'],
  },
  {
    key: 'sgc_hall_ariake',
    displayName: 'SGCホール有明',
    aliases: ['sgcホール有明', 'sgc hall ariake', 'sgc有明'],
  },
  {
    key: 'osaka_int_conv',
    displayName: '大阪国際会議場 メインホール',
    aliases: ['大阪国際会議場メインホール', '大阪国際会議場', 'グランキューブ大阪', 'grand cube osaka'],
  },
  {
    key: 'garden_shinkiba_factory',
    displayName: 'GARDEN 新木場FACTORY',
    aliases: ['garden新木場factory', '新木場factory', 'garden shinkiba factory'],
  },
  {
    key: 'duo_music_exchange',
    displayName: 'duo MUSIC EXCHANGE',
    aliases: ['duomusicexchange', 'shibuyaduo', '渋谷duo'],
  },
  {
    key: 'bigcat_osaka',
    displayName: 'BIGCAT',
    aliases: ['bigcat', '心斎橋bigcat', '大阪bigcat'],
  },
  {
    key: 'asiaworld_expo',
    displayName: '香港亚洲国际博览馆',
    aliases: ['香港亚洲国际博览馆', '亚洲国际博览馆', 'asiaworldexpo', 'asiaworld-expo', 'asiaworld expo'],
  },
  {
    key: 'budokan',
    displayName: '日本武道館',
    aliases: ['日本武道館', '日本武道馆', '武道館', '武道馆', 'nippon budokan'],
  },
  {
    key: 'tokyo_dome',
    displayName: '東京ドーム',
    aliases: ['東京ドーム', '东京巨蛋', 'tokyo dome'],
  },
  {
    key: 'tokyo_big_sight',
    displayName: '東京ビッグサイト',
    aliases: ['東京ビッグサイト', '东京国际展示场', 'big sight', 'ビッグサイト'],
  },
  {
    key: 'ariake_arena',
    displayName: '有明アリーナ',
    aliases: ['有明アリーナ', '有明体育馆', 'ariake arena'],
  },
  {
    key: 'ssa',
    displayName: 'さいたまスーパーアリーナ',
    aliases: ['さいたまスーパーアリーナ', '埼玉超级竞技场', 'saitama super arena', 'ssa'],
  },
  {
    key: 'makuhari_messe',
    displayName: '幕張メッセ',
    aliases: ['幕張メッセ', '幕张展览馆', 'makuhari messe'],
  },
  {
    key: 'yokohama_arena',
    displayName: '横浜アリーナ',
    aliases: ['横浜アリーナ', '横滨体育馆', 'yokohama arena'],
  },
  {
    key: 'pia_arena_mm',
    displayName: 'ぴあアリーナMM',
    aliases: ['ぴあアリーナmm', 'pia arena mm', 'pia arena'],
  },
  {
    key: 'kyocera_dome',
    displayName: '京セラドーム大阪',
    aliases: ['京セラドーム大阪', '京セラドーム', '京瓷巨蛋', 'kyocera dome'],
  },
  {
    key: 'osaka_jo_hall',
    displayName: '大阪城ホール',
    aliases: ['大阪城ホール', '大阪城hall', 'osaka-jo hall'],
  },
  {
    key: 'nact',
    displayName: '国立新美術館',
    aliases: ['国立新美術館', '国立新美术馆'],
  },
  {
    key: 'kyoto_kyocera_museum',
    displayName: '京都市京セラ美術館',
    aliases: ['京都市京セラ美術館', '京瓷美术馆'],
  },
  {
    key: 'red_brick_yokohama',
    displayName: '横浜赤レンガ倉庫',
    aliases: ['横浜赤レンガ倉庫', '红砖仓库'],
  },
  {
    key: 'toyosu_pit',
    displayName: '豊洲PIT',
    aliases: ['豊洲pit', 'toyosu pit'],
  },
  {
    key: 'namba_hatch',
    displayName: 'なんばHatch',
    aliases: ['なんばhatch', 'namba hatch'],
  },
];

function compactVenueKey(raw: string): string {
  return raw
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[（(][^）)]*[）)]/g, '')
    .replace(/[\s・\-_/—–.,，、]/g, '')
    .trim();
}

export function normalizeVenueName(raw?: string): NormalizedVenue | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const compact = compactVenueKey(trimmed);
  if (!compact) return null;

  for (const entry of CANONICAL_VENUES) {
    if (
      entry.aliases.some((alias) => {
        const a = compactVenueKey(alias);
        return a && (compact === a || compact.includes(a));
      })
    ) {
      return { key: entry.key, displayName: entry.displayName };
    }
  }

  return { key: compact, displayName: trimmed };
}

interface SeriesRule {
  label: string;
  patterns: RegExp[];
}

const SERIES_RULES: SeriesRule[] = [
  {
    label: '夢限大みゅーたいぷ',
    patterns: [/夢限大みゅーたいぷ/i, /ゆめみた/i],
  },
  {
    label: 'BanG Dream!',
    patterns: [/bang\s*dream/i, /バンドリ/i],
  },
  {
    label: 'RAISE A SUILEN',
    patterns: [/raise\s*a\s*suilen/i, /\bras\b/i],
  },
  {
    label: 'Ave Mujica',
    patterns: [/ave\s*mujica/i],
  },
  {
    label: "Poppin'Party",
    patterns: [/poppin['’`]?party/i],
  },
  {
    label: 'MyGO!!!!!',
    patterns: [/mygo!/i],
  },
  {
    label: 'Roselia',
    patterns: [/roselia/i],
  },
  {
    label: 'Morfonica',
    patterns: [/morfonica/i],
  },
  {
    label: 'HEAVEN BURNS RED',
    patterns: [/heaven\s*burns\s*red/i, /she\s*is\s*legend/i, /ヘブバン/i],
  },
  {
    label: 'SHINY COLORS',
    patterns: [/shiny\s*colors/i, /シャニマス/i],
  },
  {
    label: 'Bushiroad Expo',
    patterns: [/bushiroad\s*expo/i],
  },
  {
    label: 'ラブライブ!',
    patterns: [/love\s*live/i, /ラブライブ/i],
  },
];

/**
 * Extracts all distinct recurring franchise/band tags from a title so both
 * umbrella festivals (e.g. "BanG Dream!") and featured bands (e.g. "夢限大みゅーたいぷ")
 * surface honestly in Annual Chronicle insights.
 */
export function extractSeriesTags(title: string): string[] {
  const normalized = title.normalize('NFKC');
  const tags: string[] = [];
  for (const rule of SERIES_RULES) {
    if (rule.patterns.some((re) => re.test(normalized))) {
      tags.push(rule.label);
    }
  }
  return tags;
}

export function extractSeriesName(title: string): string | null {
  const tags = extractSeriesTags(title);
  return tags[0] ?? null;
}

const CITY_ALIAS_GROUPS: string[][] = [
  ['东京', '東京', 'tokyo'],
  ['横滨', '横浜', 'yokohama'],
  ['大阪', 'osaka'],
  ['香港', 'hong kong', 'hk'],
  ['首尔', '首爾', 'ソウル', 'seoul'],
  ['名古屋', 'nagoya'],
  ['福冈', '福岡', 'fukuoka'],
  ['札幌', 'sapporo'],
  ['千叶', '千葉', 'chiba'],
  ['埼玉', 'さいたま', 'saitama'],
  ['神户', '神戸', 'kobe'],
  ['京都', 'kyoto'],
  ['奈良', 'nara'],
  ['仙台', 'sendai'],
];

function containsCityAlias(text: string, city: string): boolean {
  const normText = text.normalize('NFKC').toLowerCase();
  const normCity = city.normalize('NFKC').toLowerCase().trim();
  if (!normCity) return false;
  if (normText.includes(normCity)) return true;
  for (const group of CITY_ALIAS_GROUPS) {
    if (group.some((a) => normCity.includes(a))) {
      if (group.some((a) => normText.includes(a))) return true;
    }
  }
  return false;
}

/**
 * Smart venue + city display formatter (zero redundancy, zero missing context):
 * - Avoids duplicating city when venue or title/context already names it (e.g. "香港亚洲国际博览馆", "東京ガーデンシアター")
 * - Appends lightweight " · {city}" suffix only when city is absent (e.g. "BIGCAT · 大阪", "duo MUSIC EXCHANGE · 东京")
 */
export function formatVenueWithSmartCity(
  venue?: string,
  city?: string,
  contextText?: string
): string {
  const cleanVenue = (venue || '').trim();
  const cleanCity = (city || '').trim();
  if (!cleanVenue) return cleanCity;
  if (!cleanCity) return cleanVenue;
  if (containsCityAlias(cleanVenue, cleanCity)) return cleanVenue;
  if (contextText && containsCityAlias(contextText, cleanCity)) return cleanVenue;
  return `${cleanVenue} · ${cleanCity}`;
}
