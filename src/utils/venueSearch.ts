import { resolveCityGeo } from '../data/japanGeo';

export interface VenueSuggestion {
  venue: string;
  city: string;
  area?: string;
  lat?: number;
  lon?: number;
  source: 'curated' | 'photon' | 'recent';
  aliases?: string[];
}

/**
 * Curated offline 0ms JP / HK / KR live-venue index (zero API key, Expo Go native).
 */
export const CURATED_VENUES: VenueSuggestion[] = [
  {
    venue: 'Zepp Haneda (TOKYO)',
    city: '东京',
    area: '大田区羽田空港',
    lat: 35.5453,
    lon: 139.7548,
    source: 'curated',
    aliases: ['zepp haneda', '羽田', 'haneda', 'zepp羽田', '东京羽田'],
  },
  {
    venue: 'Zepp DiverCity (TOKYO)',
    city: '东京',
    area: '江东区台场',
    lat: 35.625,
    lon: 139.7755,
    source: 'curated',
    aliases: ['zepp divercity', '台场', 'お台場'],
  },
  {
    venue: 'Zepp Shinjuku (TOKYO)',
    city: '东京',
    area: '新宿区歌舞伎町',
    lat: 35.6956,
    lon: 139.7006,
    source: 'curated',
    aliases: ['zepp shinjuku', '新宿'],
  },
  {
    venue: 'Zepp Osaka Bayside',
    city: '大阪',
    area: '此花区桜島',
    lat: 34.6634,
    lon: 135.4293,
    source: 'curated',
    aliases: ['zepp osaka', '大阪'],
  },
  {
    venue: 'Zepp Namba (OSAKA)',
    city: '大阪',
    area: '浪速区敷津東',
    lat: 34.6562,
    lon: 135.4981,
    source: 'curated',
    aliases: ['zepp namba', '难波', '難波'],
  },
  {
    venue: 'Zepp Nagoya',
    city: '名古屋',
    area: '中村区平池町',
    lat: 35.1636,
    lon: 136.8837,
    source: 'curated',
    aliases: ['zepp nagoya', '名古屋'],
  },
  {
    venue: 'Zepp Fukuoka',
    city: '福冈',
    area: '中央区地行浜',
    lat: 33.5919,
    lon: 130.3635,
    source: 'curated',
    aliases: ['zepp fukuoka', '福冈', '福岡', '博多', '唐人町'],
  },
  {
    venue: 'Zepp Sapporo',
    city: '札幌',
    area: '中央区南9条西',
    lat: 43.0475,
    lon: 141.3519,
    source: 'curated',
    aliases: ['zepp sapporo', '札幌', '中岛公园'],
  },
  {
    venue: 'KT Zepp Yokohama',
    city: '横滨',
    area: '西区みなとみらい',
    lat: 35.4623,
    lon: 139.6263,
    source: 'curated',
    aliases: ['kt zepp', 'zepp yokohama', '横滨', '横浜'],
  },
  {
    venue: 'DRUM LOGOS',
    city: '福冈',
    area: '中央区舞鶴',
    lat: 33.5924,
    lon: 130.3917,
    source: 'curated',
    aliases: ['drum logos', '福冈', '福岡', '天神'],
  },
  {
    venue: 'みずほPayPayドーム福岡',
    city: '福冈',
    area: '中央区地行浜',
    lat: 33.5954,
    lon: 130.3621,
    source: 'curated',
    aliases: ['paypay dome', 'fukuoka dome', '福冈巨蛋', '福岡ドーム'],
  },
  {
    venue: '札幌ドーム',
    city: '札幌',
    area: '豊平区羊ケ丘',
    lat: 43.0151,
    lon: 141.4097,
    source: 'curated',
    aliases: ['sapporo dome', '札幌巨蛋', '大和ハウス プレミストドーム'],
  },
  {
    venue: '仙台PIT',
    city: '仙台',
    area: '太白区あすと長町',
    lat: 38.2279,
    lon: 140.8861,
    source: 'curated',
    aliases: ['sendai pit', '仙台'],
  },
  {
    venue: '仙台GIGS',
    city: '仙台',
    area: '若林区荒井東',
    lat: 38.2455,
    lon: 140.9469,
    source: 'curated',
    aliases: ['sendai gigs', '仙台'],
  },
  {
    venue: '広島CLUB QUATTRO',
    city: '广岛',
    area: '中区本通',
    lat: 34.3924,
    lon: 132.4565,
    source: 'curated',
    aliases: ['hiroshima club quattro', 'hiroshima quattro', '广岛', '広島'],
  },
  {
    venue: 'バンテリンドーム ナゴヤ',
    city: '名古屋',
    area: '東区大幸南',
    lat: 35.186,
    lon: 136.9474,
    source: 'curated',
    aliases: ['vantelin dome', 'nagoya dome', '名古屋巨蛋', 'ナゴヤドーム'],
  },
  {
    venue: 'ダイアモンドホール',
    city: '名古屋',
    area: '中区新栄',
    lat: 35.1695,
    lon: 136.9206,
    source: 'curated',
    aliases: ['diamond hall', '名古屋'],
  },
  {
    venue: '横浜アリーナ',
    city: '横滨',
    area: '港北区新横浜',
    lat: 35.5122,
    lon: 139.6203,
    source: 'curated',
    aliases: ['yokohama arena', '横滨体育馆', '横アリ'],
  },
  {
    venue: 'LaLa arena TOKYO-BAY',
    city: '千叶',
    area: '船橋市浜町',
    lat: 35.6851,
    lon: 139.9927,
    source: 'curated',
    aliases: ['lala arena', '南船桥', '船桥'],
  },
  {
    venue: '豊洲PIT',
    city: '东京',
    area: '江东区豊洲',
    lat: 35.6499,
    lon: 139.7908,
    source: 'curated',
    aliases: ['toyosu pit', '丰洲pit', '豊洲'],
  },
  {
    venue: 'EX THEATER ROPPONGI',
    city: '东京',
    area: '港区西麻布',
    lat: 35.6612,
    lon: 139.7276,
    source: 'curated',
    aliases: ['ex theater', '六本木'],
  },
  {
    venue: 'LIQUIDROOM',
    city: '东京',
    area: '涩谷区東',
    lat: 35.6486,
    lon: 139.7107,
    source: 'curated',
    aliases: ['liquidroom', '恵比寿', '惠比寿'],
  },
  {
    venue: 'LINE CUBE SHIBUYA',
    city: '东京',
    area: '涩谷区宇田川町',
    lat: 35.6634,
    lon: 139.6989,
    source: 'curated',
    aliases: ['line cube', '涩谷公会堂', '渋谷公会堂'],
  },
  {
    venue: 'TACHIKAWA STAGE GARDEN',
    city: '东京',
    area: '立川市緑町',
    lat: 35.7026,
    lon: 139.4136,
    source: 'curated',
    aliases: ['tachikawa', '立川'],
  },
  {
    venue: 'NHKホール',
    city: '东京',
    area: '涩谷区神南',
    lat: 35.6656,
    lon: 139.6959,
    source: 'curated',
    aliases: ['nhk hall', 'nhk大厅'],
  },
  {
    venue: '東京ガーデンシアター',
    city: '东京',
    area: '江东区有明',
    lat: 35.6378,
    lon: 139.7924,
    source: 'curated',
    aliases: ['tokyo garden theater', '有明', '花园剧场', 'ガーデンシアター', 'tgt'],
  },
  {
    venue: 'SGCホール有明',
    city: '东京',
    area: '江东区有明',
    lat: 35.6365,
    lon: 139.7918,
    source: 'curated',
    aliases: ['sgc hall ariake', 'ariake', 'sgc', '有明'],
  },
  {
    venue: '有明アリーナ',
    city: '东京',
    area: '江东区有明',
    lat: 35.6435,
    lon: 139.7844,
    source: 'curated',
    aliases: ['ariake arena', '有明'],
  },
  {
    venue: 'Kアリーナ横浜',
    city: '横滨',
    area: '西区みなとみらい',
    lat: 35.4628,
    lon: 139.6319,
    source: 'curated',
    aliases: ['k-arena', 'k arena yokohama', 'karena', '横滨', '横浜'],
  },
  {
    venue: 'ぴあアリーナMM',
    city: '横滨',
    area: '西区みなとみらい',
    lat: 35.4559,
    lon: 139.6305,
    source: 'curated',
    aliases: ['pia arena', '横滨', 'みなとみらい'],
  },
  {
    venue: 'パシフィコ横浜 国立大ホール',
    city: '横滨',
    area: '西区みなとみらい',
    lat: 35.4581,
    lon: 139.6357,
    source: 'curated',
    aliases: ['pacifico yokohama', '横滨'],
  },
  {
    venue: '日本武道館',
    city: '东京',
    area: '千代田区北の丸公園',
    lat: 35.6933,
    lon: 139.7499,
    source: 'curated',
    aliases: ['nippon budokan', 'budokan', '武道馆', '武道館'],
  },
  {
    venue: '東京ドーム',
    city: '东京',
    area: '文京区後楽',
    lat: 35.7056,
    lon: 139.7519,
    source: 'curated',
    aliases: ['tokyo dome', '东京巨蛋', '巨蛋'],
  },
  {
    venue: '東京国際フォーラム ホールA',
    city: '东京',
    area: '千代田区丸の内',
    lat: 35.6769,
    lon: 139.7639,
    source: 'curated',
    aliases: ['tokyo international forum', '国际论坛', '有乐町'],
  },
  {
    venue: 'GARDEN 新木場FACTORY',
    city: '东京',
    area: '江东区新木場',
    lat: 35.6448,
    lon: 139.8256,
    source: 'curated',
    aliases: ['garden', 'shinkiba', '新木场', '新木場'],
  },
  {
    venue: 'duo MUSIC EXCHANGE',
    city: '东京',
    area: '涩谷区道玄坂',
    lat: 35.6584,
    lon: 139.6962,
    source: 'curated',
    aliases: ['duo', 'shibuya', '涩谷', '渋谷'],
  },
  {
    venue: 'Spotify O-EAST',
    city: '东京',
    area: '涩谷区道玄坂',
    lat: 35.6586,
    lon: 139.6959,
    source: 'curated',
    aliases: ['o-east', 'shibuya', '涩谷'],
  },
  {
    venue: 'TOKYO DOME CITY HALL',
    city: '东京',
    area: '文京区後楽',
    lat: 35.7048,
    lon: 139.7536,
    source: 'curated',
    aliases: ['tdch', 'kanadevia', '水道桥'],
  },
  {
    venue: '東京ビッグサイト',
    city: '东京',
    area: '江东区有明',
    lat: 35.6298,
    lon: 139.7942,
    source: 'curated',
    aliases: ['tokyo big sight', 'comiket', 'c105', 'c106', '大展场'],
  },
  {
    venue: '国立代々木競技場 第一体育館',
    city: '东京',
    area: '涩谷区神南',
    lat: 35.6673,
    lon: 139.7001,
    source: 'curated',
    aliases: ['yoyogi', '代代木', '代々木'],
  },
  {
    venue: '武蔵野の森総合スポーツプラザ',
    city: '东京',
    area: '调布市西町',
    lat: 35.6648,
    lon: 139.5262,
    source: 'curated',
    aliases: ['musashino', '武藏野', '调布'],
  },
  {
    venue: '幕張メッセ',
    city: '千叶',
    area: '美浜区中瀬',
    lat: 35.6484,
    lon: 140.0347,
    source: 'curated',
    aliases: ['makuhari messe', '幕张', '幕張', '海滨幕张'],
  },
  {
    venue: 'さいたまスーパーアリーナ',
    city: '埼玉',
    area: '中央区新都心',
    lat: 35.8949,
    lon: 139.6309,
    source: 'curated',
    aliases: ['ssa', 'saitama super arena', '埼玉', '超蛋'],
  },
  {
    venue: 'ベルーナドーム',
    city: '埼玉',
    area: '所沢市上山口',
    lat: 35.7685,
    lon: 139.4205,
    source: 'curated',
    aliases: ['belluna dome', 'metlife dome', '西武巨蛋', '所沢'],
  },
  {
    venue: '大阪国際会議場 メインホール',
    city: '大阪',
    area: '北区中之島',
    lat: 34.6915,
    lon: 135.4858,
    source: 'curated',
    aliases: ['grand cube osaka', '中之岛', '大阪国际会议场'],
  },
  {
    venue: 'BIGCAT',
    city: '大阪',
    area: '中央区西心斎橋',
    lat: 34.6722,
    lon: 135.4981,
    source: 'curated',
    aliases: ['big cat', '心斋桥', '心斎橋', 'アメ村'],
  },
  {
    venue: '大阪城ホール',
    city: '大阪',
    area: '中央区大阪城',
    lat: 34.6897,
    lon: 135.5303,
    source: 'curated',
    aliases: ['osaka-jo hall', '大阪城'],
  },
  {
    venue: '京セラドーム大阪',
    city: '大阪',
    area: '西区千代崎',
    lat: 34.6693,
    lon: 135.4761,
    source: 'curated',
    aliases: ['kyocera dome', '京瓷巨蛋'],
  },
  {
    venue: 'なんばHatch',
    city: '大阪',
    area: '浪速区湊町',
    lat: 34.6669,
    lon: 135.4963,
    source: 'curated',
    aliases: ['namba hatch', '难波'],
  },
  {
    venue: 'インテックス大阪',
    city: '大阪',
    area: '住之江区南港北',
    lat: 34.637,
    lon: 135.4184,
    source: 'curated',
    aliases: ['intex osaka', '南港'],
  },
  {
    venue: 'ロームシアター京都',
    city: '京都',
    area: '左京区岡崎',
    lat: 35.0138,
    lon: 135.7801,
    source: 'curated',
    aliases: ['rohm theatre kyoto', '京都'],
  },
  {
    venue: 'みやこめっせ',
    city: '京都',
    area: '左京区岡崎',
    lat: 35.0124,
    lon: 135.781,
    source: 'curated',
    aliases: ['miyakomesse', '京都'],
  },
  {
    venue: '神戸ワールド記念ホール',
    city: '神户',
    area: '中央区港島中町',
    lat: 34.6626,
    lon: 135.2116,
    source: 'curated',
    aliases: ['kobe world', '神户', '神戸'],
  },
  {
    venue: 'Aichi Sky Expo',
    city: '名古屋',
    area: '常滑市セントレア',
    lat: 34.8634,
    lon: 136.8174,
    source: 'curated',
    aliases: ['中部机场', '名古屋', '常滑'],
  },
  {
    venue: 'マリンメッセ福岡',
    city: '福冈',
    area: '博多区沖浜町',
    lat: 33.6061,
    lon: 130.402,
    source: 'curated',
    aliases: ['marine messe fukuoka', '福冈', '博多'],
  },
  {
    venue: '香港亚洲国际博览馆',
    city: '香港',
    area: '赤鱲角 · AsiaWorld-Expo',
    lat: 22.3216,
    lon: 113.9415,
    source: 'curated',
    aliases: ['asiaworld-expo', 'awe', 'hong kong', '香港', '亚博'],
  },
  {
    venue: 'COEX Hall',
    city: '首尔',
    area: '江南区 · Seoul',
    lat: 37.512,
    lon: 127.0588,
    source: 'curated',
    aliases: ['coex', 'seoul', '首尔', 'korea', 'bushiroad expo'],
  },
  {
    venue: 'KINTEX',
    city: '首尔',
    area: '高阳市 · Gyeonggi',
    lat: 37.6691,
    lon: 126.7458,
    source: 'curated',
    aliases: ['kintex', 'seoul', '首尔', 'korea'],
  },
  {
    venue: '台北小巨蛋',
    city: '台北',
    area: '松山区 · Taipei Arena',
    lat: 25.0511,
    lon: 121.55,
    source: 'curated',
    aliases: ['taipei arena', '台北'],
  },
];

export function searchCuratedVenues(query: string, limit = 5): VenueSuggestion[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const scored: { item: VenueSuggestion; score: number }[] = [];
  for (const item of CURATED_VENUES) {
    const v = item.venue.toLowerCase();
    const c = item.city.toLowerCase();
    const a = (item.area ?? '').toLowerCase();
    const al = (item.aliases ?? []).map((x) => x.toLowerCase());
    let score = 0;
    if (v === q) score = 100;
    else if (v.startsWith(q)) score = 85;
    else if (v.includes(q)) score = 70;
    else if (al.some((x) => x === q || x.startsWith(q))) score = 65;
    else if (al.some((x) => x.includes(q))) score = 55;
    else if (c.includes(q) || a.includes(q)) score = 40;
    if (score > 0) scored.push({ item, score });
  }
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => x.item);
}

interface PhotonResponse {
  features?: {
    properties?: {
      name?: string;
      city?: string;
      state?: string;
      county?: string;
      country?: string;
      countrycode?: string;
    };
    geometry?: {
      coordinates?: [number, number];
    };
  }[];
}

const EXTRA_WARD_CITY_HINTS: { city: string; tokens: string[] }[] = [
  {
    city: '东京',
    tokens: ['羽田', '品川', '豊洲', '丰洲', '新木場', '新木场', '下北沢', '下北泽', '代々木', '代代木', '六本木', '恵比寿', '惠比寿', '立川', '有楽町', '有乐町', '舞浜', '台場', '台场', 'お台場', '調布', '调布'],
  },
  {
    city: '大阪',
    tokens: ['難波', '难波', '心斎橋', '心斋桥', '梅田', '中之島', '中之岛', '桜島', '南港', 'アメ村'],
  },
  {
    city: '福冈',
    tokens: ['天神', '地行浜', '唐人町'],
  },
];

/**
 * Infers city honestly from free-typed venue text (e.g. "Zepp Fukuoka" -> "福冈").
 * Returns null if unknown — NEVER silently lies and returns "东京".
 */
export function inferCityFromVenueText(text: string): string | null {
  const q = text.trim().toLowerCase();
  if (!q) return null;

  for (const item of CURATED_VENUES) {
    const v = item.venue.toLowerCase();
    if (v === q || (q.length >= 4 && v.includes(q)) || (v.length >= 4 && q.includes(v))) {
      return item.city;
    }
    for (const al of item.aliases ?? []) {
      const a = al.toLowerCase();
      if (a.length >= 4 && (q === a || q.includes(a))) {
        return item.city;
      }
    }
  }

  const geo = resolveCityGeo(q);
  if (geo) return geo.label;

  for (const hint of EXTRA_WARD_CITY_HINTS) {
    if (hint.tokens.some((tok) => q.includes(tok.toLowerCase()))) {
      return hint.city;
    }
  }

  return null;
}

function normalizePhotonCity(p: NonNullable<NonNullable<PhotonResponse['features']>[number]['properties']>): string {
  const raw = p.city || p.county || p.state || '';
  if (/tokyo|東京/i.test(raw)) return '东京';
  if (/osaka|大阪/i.test(raw)) return '大阪';
  if (/yokohama|横浜/i.test(raw)) return '横滨';
  if (/kyoto|京都/i.test(raw)) return '京都';
  if (/nara|奈良/i.test(raw)) return '奈良';
  if (/nagoya|aichi|愛知/i.test(raw)) return '名古屋';
  if (/fukuoka|福岡/i.test(raw)) return '福冈';
  if (/sapporo|hokkaido|北海道/i.test(raw)) return '札幌';
  if (/kobe|神戸/i.test(raw)) return '神户';
  if (/chiba|千葉/i.test(raw)) return '千叶';
  if (/saitama|埼玉/i.test(raw)) return '埼玉';
  if (/sendai|miyagi|宮城/i.test(raw)) return '仙台';
  if (/hiroshima|広島/i.test(raw)) return '广岛';
  if (/okinawa|naha|沖縄|那覇/i.test(raw)) return '冲绳';
  if (/kumamoto|熊本/i.test(raw)) return '熊本';
  if (/kagoshima|鹿児島/i.test(raw)) return '鹿儿岛';
  if (/kanazawa|ishikawa|金沢|石川/i.test(raw)) return '金泽';
  if (/shizuoka|静岡/i.test(raw)) return '静冈';
  if (/takamatsu|kagawa|高松|香川/i.test(raw)) return '高松';
  if (/nagano|長野/i.test(raw)) return '长野';
  if (/niigata|新潟/i.test(raw)) return '新潟';
  if (/hong kong|香港/i.test(raw)) return '香港';
  if (/seoul|首尔|서울/i.test(raw)) return '首尔';
  if (/busan|釜山|부산/i.test(raw)) return '釜山';
  if (/taipei|台北|臺北/i.test(raw)) return '台北';
  if (/shanghai|上海/i.test(raw)) return '上海';
  if (/beijing|北京/i.test(raw)) return '北京';
  if (/macau|macao|澳门|澳門/i.test(raw)) return '澳门';
  if (/singapore|新加坡/i.test(raw)) return '新加坡';
  if (/bangkok|曼谷/i.test(raw)) return '曼谷';
  return raw;
}

/**
 * Free zero-key OpenStreetMap Photon autocomplete fallback (Expo Go compatible).
 */
export async function searchPhotonVenues(
  query: string,
  signal?: AbortSignal
): Promise<VenueSuggestion[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  try {
    const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=5`;
    const res = await fetch(url, { signal });
    if (!res.ok) return [];
    const data = (await res.json()) as PhotonResponse;
    const out: VenueSuggestion[] = [];
    for (const f of data.features ?? []) {
      const p = f.properties;
      if (!p?.name) continue;
      const coords = f.geometry?.coordinates;
      out.push({
        venue: p.name,
        city: normalizePhotonCity(p),
        area: [p.state, p.country].filter(Boolean).join(' · ') || undefined,
        lon: coords?.[0],
        lat: coords?.[1],
        source: 'photon',
      });
    }
    return out;
  } catch {
    return [];
  }
}

export function formatCoordMicro(lat?: number, lon?: number): string | null {
  if (typeof lat !== 'number' || typeof lon !== 'number') return null;
  const ns = lat >= 0 ? 'N' : 'S';
  return `${Math.abs(lat).toFixed(2)}°${ns}`;
}
