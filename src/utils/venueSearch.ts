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
  if (/hong kong|香港/i.test(raw)) return '香港';
  if (/seoul|首尔|서울/i.test(raw)) return '首尔';
  if (/taipei|台北|臺北/i.test(raw)) return '台北';
  return raw || '东京';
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
