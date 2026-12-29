import { EventItem } from '../types/event';
import { formatShortDate, parseDateParts } from '../utils/date';
import { clusterEventsIntoTrips, formatCitiesLabel } from '../utils/trips';

export type MapFilterScope = 'all' | 'attended' | 'upcoming';
export type MapRegionKey = 'all' | 'kanto' | 'kansai';

export type JapanMacroRegion =
  | 'hokkaido'
  | 'tohoku'
  | 'kanto'
  | 'chubu'
  | 'kansai'
  | 'chugoku_shikoku'
  | 'kyushu_okinawa';

export const JAPAN_MACRO_REGION_META: Record<
  JapanMacroRegion,
  { label: string; shortLabel: string; order: number }
> = {
  hokkaido: { label: '北海道', shortLabel: '北海道', order: 1 },
  tohoku: { label: '东北', shortLabel: '东北', order: 2 },
  kanto: { label: '关东', shortLabel: '关东', order: 3 },
  chubu: { label: '中部', shortLabel: '中部', order: 4 },
  kansai: { label: '关西', shortLabel: '关西', order: 5 },
  chugoku_shikoku: { label: '中国・四国', shortLabel: '中四国', order: 6 },
  kyushu_okinawa: { label: '九州・冲绳', shortLabel: '九州冲绳', order: 7 },
};

export type CityScope = 'japan' | 'overseas';

export type MapPlacement = 'japan_canvas' | 'east_asia_canvas' | 'off_canvas';

export const EAST_ASIA_MAP_BOUNDS = {
  minLon: 108.0,
  maxLon: 148.0,
  minLat: 18.0,
  maxLat: 46.5,
} as const;

export const MAX_VIEWBOX_SPAN = 680;

export function isValidCoord(lat?: number, lon?: number): boolean {
  return (
    typeof lat === 'number' &&
    typeof lon === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    lat >= -90 &&
    lat <= 90 &&
    lon >= -180 &&
    lon <= 180 &&
    !(lat === 0 && lon === 0)
  );
}

function isWithinJapanBounds(lat: number, lon: number): boolean {
  const mainland = lat >= 30.0 && lat <= 45.8 && lon >= 128.5 && lon <= 146.5;
  const okinawa = lat >= 24.0 && lat <= 29.9 && lon >= 122.5 && lon <= 132.0;
  return mainland || okinawa;
}

function inferJapanMacroRegion(lat: number, lon: number): JapanMacroRegion {
  if (lat >= 41.3) return 'hokkaido';
  if (lat >= 37.0 && lon >= 139.0) return 'tohoku';
  if (lat >= 34.8 && lat <= 37.1 && lon >= 138.4 && lon <= 141.2) return 'kanto';
  if (lat >= 33.4 && lat <= 35.8 && lon >= 134.8 && lon <= 136.6) return 'kansai';
  if (lat >= 34.4 && lat <= 38.4 && lon >= 136.2 && lon <= 139.4) return 'chubu';
  if (lat <= 34.5 && lon <= 132.2) return 'kyushu_okinawa';
  return 'chugoku_shikoku';
}

export interface CityGeo {
  key: string;
  label: string;
  aliases: string[];
  scope: CityScope;
  countryCode: 'JP' | 'HK' | 'KR' | 'TW' | 'CN' | 'SG' | 'TH' | 'MO' | 'OTHER';
  /** True WGS-84 coordinates used for Haversine inter-city distance */
  lat: number;
  lon: number;
  /** Projected SVG coords inside 340×340 viewBox */
  x: number;
  y: number;
  region: 'kanto' | 'kansai' | 'other' | 'overseas';
  macroRegion: JapanMacroRegion | null;
  mapPlacement?: MapPlacement;
  labelDx: number;
  labelDy: number;
  labelAnchor: 'start' | 'middle' | 'end';
}

export interface MapViewBoxConfig {
  key: MapRegionKey;
  label: string;
  viewBox: string;
  zoom: number;
}

export const MAP_VIEW_BOXES: Record<MapRegionKey, MapViewBoxConfig> = {
  all: {
    key: 'all',
    label: '全日本',
    viewBox: '0 0 340 340',
    zoom: 1,
  },
  kanto: {
    key: 'kanto',
    label: '关东',
    viewBox: '164 178 78 78',
    zoom: 4.35,
  },
  kansai: {
    key: 'kansai',
    label: '关西',
    viewBox: '110 198 64 64',
    zoom: 5.3,
  },
};

function project(lon: number, lat: number): [number, number] {
  const x = Math.round((170 + (lon - 137.5) * 15.22) * 10) / 10;
  const y = Math.round((172 - (lat - 37.8) * 19.2) * 10) / 10;
  return [x, y];
}

function buildClosedPath(coords: [number, number][]): string {
  if (coords.length === 0) return '';
  const pts = coords.map(([lon, lat]) => project(lon, lat));
  const [firstX, firstY] = pts[0];
  let d = `M ${firstX} ${firstY}`;
  for (let i = 1; i < pts.length; i += 1) {
    const prev = pts[i - 1];
    const curr = pts[i];
    const next = pts[(i + 1) % pts.length];
    const midX = Math.round(((curr[0] + next[0]) / 2) * 10) / 10;
    const midY = Math.round(((curr[1] + next[1]) / 2) * 10) / 10;
    if (i === 1) {
      d += ` L ${Math.round(((prev[0] + curr[0]) / 2) * 10) / 10} ${Math.round(((prev[1] + curr[1]) / 2) * 10) / 10}`;
    }
    d += ` Q ${curr[0]} ${curr[1]} ${midX} ${midY}`;
  }
  return `${d} Z`;
}

function buildOpenPath(coords: [number, number][]): string {
  if (coords.length === 0) return '';
  const pts = coords.map(([lon, lat]) => project(lon, lat));
  if (pts.length === 1) return `M ${pts[0][0]} ${pts[0][1]}`;
  let d = `M ${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i < pts.length - 1; i += 1) {
    const curr = pts[i];
    const next = pts[i + 1];
    const midX = Math.round(((curr[0] + next[0]) / 2) * 10) / 10;
    const midY = Math.round(((curr[1] + next[1]) / 2) * 10) / 10;
    d += ` Q ${curr[0]} ${curr[1]} ${midX} ${midY}`;
  }
  const last = pts[pts.length - 1];
  return `${d} L ${last[0]} ${last[1]}`;
}

const HOKKAIDO_COORDS: [number, number][] = [
  [140.0, 41.5],
  [140.5, 42.1],
  [141.3, 42.5],
  [141.1, 43.3],
  [141.6, 44.3],
  [141.9, 45.4],
  [142.8, 44.8],
  [143.9, 44.1],
  [144.8, 44.0],
  [145.6, 43.3],
  [144.4, 42.9],
  [143.3, 42.3],
  [142.4, 42.3],
  [141.5, 42.6],
  [140.8, 41.8],
  [140.1, 41.4],
];

const HONSHU_COORDS: [number, number][] = [
  [140.2, 41.2],
  [141.4, 41.4],
  [141.9, 40.2],
  [141.9, 39.2],
  [141.3, 38.3],
  [141.0, 37.2],
  [140.6, 36.2],
  [140.9, 35.7],
  [140.3, 35.0],
  [139.8, 35.5],
  [139.1, 34.7],
  [138.3, 34.9],
  [137.1, 34.6],
  [136.8, 34.2],
  [135.8, 33.45],
  [135.1, 34.2],
  [135.5, 34.65],
  [134.8, 34.75],
  [133.5, 34.45],
  [132.2, 34.15],
  [131.0, 33.95],
  [131.5, 34.6],
  [132.8, 35.4],
  [134.2, 35.6],
  [135.4, 35.7],
  [136.1, 36.1],
  [136.7, 36.9],
  [137.3, 36.8],
  [138.3, 37.2],
  [139.2, 38.2],
  [139.8, 39.1],
  [139.9, 40.3],
  [139.9, 41.1],
];

const SHIKOKU_COORDS: [number, number][] = [
  [132.3, 33.1],
  [133.0, 33.9],
  [134.1, 34.35],
  [134.7, 34.0],
  [134.3, 33.6],
  [133.5, 33.4],
  [132.9, 32.8],
];

const KYUSHU_COORDS: [number, number][] = [
  [130.9, 33.9],
  [131.7, 33.2],
  [131.7, 32.1],
  [131.2, 31.3],
  [130.5, 31.2],
  [130.2, 32.2],
  [129.8, 32.8],
  [129.6, 33.3],
  [130.2, 33.7],
];

const OKINAWA_INSET_PATH =
  'M 42 74 Q 44 68 50 61 Q 54 55 59 47 Q 62 42 66 38 Q 68 41 64 47 Q 58 55 54 63 Q 50 71 45 76 Z';

const KOREA_COORDS: [number, number][] = [
  [124.5, 40.0],
  [126.2, 41.2],
  [128.6, 41.8],
  [130.5, 42.3],
  [129.8, 40.6],
  [128.2, 39.2],
  [129.4, 37.8],
  [129.5, 36.2],
  [129.1, 35.1],
  [127.8, 34.7],
  [126.4, 34.5],
  [126.2, 36.0],
  [126.7, 37.1],
  [125.7, 38.0],
  [125.0, 39.1],
];

const CHINA_OCEAN_COAST_COORDS: [number, number][] = [
  [125.2, 40.1],
  [123.3, 39.4],
  [121.5, 38.9],
  [120.2, 39.8],
  [118.0, 39.0],
  [117.7, 38.2],
  [119.5, 37.4],
  [122.4, 37.4],
  [121.6, 36.5],
  [120.2, 35.9],
  [119.3, 34.7],
  [120.6, 33.4],
  [121.9, 31.6],
  [121.8, 30.8],
  [121.0, 30.2],
  [122.0, 29.8],
  [121.6, 28.6],
  [120.6, 27.3],
  [119.7, 25.8],
  [118.7, 24.7],
  [116.8, 23.4],
  [114.8, 22.7],
  [114.1, 22.2],
  [113.3, 22.1],
  [111.5, 21.5],
  [109.7, 20.8],
  [108.0, 21.5],
];

const CHINA_COAST_COORDS: [number, number][] = [
  [88.0, 52.0],
  [130.0, 52.0],
  ...CHINA_OCEAN_COAST_COORDS,
  [88.0, 16.0],
];

const TAIWAN_COORDS: [number, number][] = [
  [121.5, 25.3],
  [121.9, 25.0],
  [121.7, 23.9],
  [121.2, 22.7],
  [120.8, 21.9],
  [120.2, 22.7],
  [120.1, 23.7],
  [120.6, 24.5],
];

export const JAPAN_ISLAND_PATHS = {
  hokkaido: buildClosedPath(HOKKAIDO_COORDS),
  honshu: buildClosedPath(HONSHU_COORDS),
  shikoku: buildClosedPath(SHIKOKU_COORDS),
  kyushu: buildClosedPath(KYUSHU_COORDS),
  okinawa: OKINAWA_INSET_PATH,
};

export const EAST_ASIA_PATHS = {
  korea: buildClosedPath(KOREA_COORDS),
  chinaCoast: buildClosedPath(CHINA_COAST_COORDS),
  chinaCoastLine: buildOpenPath(CHINA_OCEAN_COAST_COORDS),
  taiwan: buildClosedPath(TAIWAN_COORDS),
};

export function computeDynamicMapViewBox(
  pins: { geo: CityGeo | null }[]
): string {
  const geoPins = pins
    .map((p) => p.geo)
    .filter((g): g is CityGeo => g !== null && g.mapPlacement !== 'off_canvas');
  const hasOverseas = geoPins.some((g) => g.scope === 'overseas');
  if (!hasOverseas) {
    return '44 18 262 284';
  }
  let minX = 48;
  let maxX = 302;
  let minY = 20;
  let maxY = 306;
  for (const g of geoPins) {
    if (g.x < minX) minX = g.x;
    if (g.x > maxX) maxX = g.x;
    if (g.y < minY) minY = g.y;
    if (g.y > maxY) maxY = g.y;
  }
  const padX = 46;
  const padY = 38;
  let x0 = Math.round(minX - padX);
  let y0 = Math.round(minY - padY);
  let w = Math.round(maxX - minX + padX * 2);
  let h = Math.round(maxY - minY + padY * 2);
  if (w > MAX_VIEWBOX_SPAN) {
    x0 += Math.round((w - MAX_VIEWBOX_SPAN) / 2);
    w = MAX_VIEWBOX_SPAN;
  }
  if (h > MAX_VIEWBOX_SPAN) {
    y0 += Math.round((h - MAX_VIEWBOX_SPAN) / 2);
    h = MAX_VIEWBOX_SPAN;
  }
  return `${x0} ${y0} ${w} ${h}`;
}

export const OKINAWA_BRACKET_PATH = 'M 22 86 L 78 86 L 78 24';

export type IslandKey = 'hokkaido' | 'honshu' | 'shikoku' | 'kyushu' | 'okinawa';
export type IslandTintStatus = 'none' | 'upcoming' | 'attended' | 'attended_dense';

function resolveIslandForCity(city: CityGeo): IslandKey | null {
  if (city.scope === 'overseas' || city.macroRegion === null) return null;
  if (city.macroRegion === 'hokkaido') return 'hokkaido';
  if (city.key === 'okinawa') return 'okinawa';
  if (city.macroRegion === 'kyushu_okinawa') return 'kyushu';
  if (city.key === 'takamatsu') return 'shikoku';
  return 'honshu';
}

function makeCity(
  key: string,
  label: string,
  aliases: string[],
  lon: number,
  lat: number,
  region: 'kanto' | 'kansai' | 'other',
  macroRegion: JapanMacroRegion,
  labelDx = 0,
  labelDy = -8,
  labelAnchor: CityGeo['labelAnchor'] = 'middle',
  xOverride?: number,
  yOverride?: number
): CityGeo {
  const [px, py] = project(lon, lat);
  return {
    key,
    label,
    aliases,
    scope: 'japan',
    countryCode: 'JP',
    lat,
    lon,
    x: xOverride ?? px,
    y: yOverride ?? py,
    region,
    macroRegion,
    mapPlacement: 'japan_canvas',
    labelDx,
    labelDy,
    labelAnchor,
  };
}

function makeOverseasCity(
  key: string,
  label: string,
  countryCode: CityGeo['countryCode'],
  aliases: string[],
  lon: number,
  lat: number
): CityGeo {
  const [px, py] = project(lon, lat);
  const inEastAsia =
    lon >= EAST_ASIA_MAP_BOUNDS.minLon &&
    lon <= EAST_ASIA_MAP_BOUNDS.maxLon &&
    lat >= EAST_ASIA_MAP_BOUNDS.minLat &&
    lat <= EAST_ASIA_MAP_BOUNDS.maxLat;
  return {
    key,
    label,
    aliases,
    scope: 'overseas',
    countryCode,
    lat,
    lon,
    x: px,
    y: py,
    region: 'overseas',
    macroRegion: null,
    mapPlacement: inEastAsia ? 'east_asia_canvas' : 'off_canvas',
    labelDx: 0,
    labelDy: 0,
    labelAnchor: 'middle',
  };
}

export const JAPAN_CITIES: CityGeo[] = [
  makeCity('tokyo', '东京', ['东京', '東京', 'tokyo', '渋谷', '新宿', '池袋', '有明', 'お台場'], 139.6917, 35.6895, 'kanto', 'kanto', -8, -6, 'end', 202.5, 212.5),
  makeCity('yokohama', '横滨', ['横滨', '横浜', 'yokohama'], 139.638, 35.4437, 'kanto', 'kanto', -4, 11, 'middle', 199.5, 224.5),
  makeCity('chiba', '千叶', ['千叶', '千葉', '幕张', '幕張', 'chiba'], 140.1233, 35.6074, 'kanto', 'kanto', 8, 3, 'start', 214.5, 215.5),
  makeCity('saitama', '埼玉', ['埼玉', 'さいたま', 'saitama'], 139.6455, 35.8617, 'kanto', 'kanto', 0, -8, 'middle', 200.5, 200.5),

  makeCity('osaka', '大阪', ['大阪', 'osaka'], 135.5023, 34.6937, 'kansai', 'kansai', 8, 13, 'start', 141.5, 232.0),
  makeCity('kyoto', '京都', ['京都', 'kyoto'], 135.7681, 35.0116, 'kansai', 'kansai', 6, -7, 'start', 147.0, 220.0),
  makeCity('kobe', '神户', ['神户', '神戸', 'kobe'], 135.1955, 34.6901, 'kansai', 'kansai', -7, 8, 'end', 129.5, 231.5),
  makeCity('nara', '奈良', ['奈良', '奈良市', '奈良公園', '奈良公园', '东大寺', '兴福寺', 'nara'], 135.805, 34.6851, 'kansai', 'kansai', 8, 2, 'start', 152.5, 232.5),

  makeCity('nagoya', '名古屋', ['名古屋', '愛知', '爱知', 'nagoya'], 136.9066, 35.1815, 'other', 'chubu'),
  makeCity('shizuoka', '静冈', ['静冈', '静岡', 'shizuoka'], 138.3831, 34.9756, 'other', 'chubu'),
  makeCity('nagano', '长野', ['长野', '長野', 'nagano'], 138.181, 36.6513, 'other', 'chubu'),
  makeCity('kanazawa', '金泽', ['金泽', '金沢', '石川', 'kanazawa'], 136.6562, 36.5613, 'other', 'chubu'),
  makeCity('niigata', '新潟', ['新潟', 'niigata'], 139.0364, 37.9162, 'other', 'chubu'),
  makeCity('sendai', '仙台', ['仙台', '宮城', '宫城', 'sendai'], 140.8694, 38.2682, 'other', 'tohoku'),
  makeCity('sapporo', '札幌', ['札幌', '北海道', 'sapporo'], 141.3545, 43.0618, 'other', 'hokkaido'),
  makeCity('hiroshima', '广岛', ['广岛', '広島', 'hiroshima'], 132.4553, 34.3853, 'other', 'chugoku_shikoku'),
  makeCity('takamatsu', '高松', ['高松', '香川', 'takamatsu'], 134.0466, 34.3428, 'other', 'chugoku_shikoku'),
  makeCity('fukuoka', '福冈', ['福冈', '福岡', '博多', 'fukuoka'], 130.4017, 33.5902, 'other', 'kyushu_okinawa'),
  makeCity('kumamoto', '熊本', ['熊本', 'kumamoto'], 130.7079, 32.8031, 'other', 'kyushu_okinawa'),
  makeCity('kagoshima', '鹿儿岛', ['鹿儿岛', '鹿児島', 'kagoshima'], 130.5571, 31.5966, 'other', 'kyushu_okinawa'),
  {
    key: 'okinawa',
    label: '冲绳',
    aliases: ['冲绳', '沖繩', '沖縄', '那覇', '那霸', 'okinawa'],
    scope: 'japan',
    countryCode: 'JP',
    lat: 26.2124,
    lon: 127.6809,
    x: 54,
    y: 59,
    region: 'other',
    macroRegion: 'kyushu_okinawa',
    labelDx: 0,
    labelDy: -9,
    labelAnchor: 'middle',
  },
];

export const OVERSEAS_TOUR_CITIES: CityGeo[] = [
  makeOverseasCity('hong_kong', '香港', 'HK', ['香港', 'hk', 'hong kong', 'asiaworld', '九龙'], 114.1694, 22.3193),
  makeOverseasCity('seoul', '首尔', 'KR', ['首尔', '首爾', 'seoul', 'ソウル', '韩国', '韓國', 'south korea', 'korea', '仁川'], 126.978, 37.5665),
  makeOverseasCity('busan', '釜山', 'KR', ['釜山', 'busan'], 129.0756, 35.1796),
  makeOverseasCity('taipei', '台北', 'TW', ['台北', '臺北', 'taipei', '台湾', '台灣'], 121.5654, 25.033),
  makeOverseasCity('macau', '澳门', 'MO', ['澳门', '澳門', 'macau', 'macao'], 113.5439, 22.1987),
  makeOverseasCity('shanghai', '上海', 'CN', ['上海', 'shanghai'], 121.4737, 31.2304),
  makeOverseasCity('beijing', '北京', 'CN', ['北京', 'beijing'], 116.4074, 39.9042),
  makeOverseasCity('guangzhou', '广州', 'CN', ['广州', '廣州', 'guangzhou'], 113.2644, 23.1291),
  makeOverseasCity('shenzhen', '深圳', 'CN', ['深圳', 'shenzhen'], 114.0579, 22.5431),
  makeOverseasCity('singapore', '新加坡', 'SG', ['新加坡', 'singapore'], 103.8198, 1.3521),
  makeOverseasCity('bangkok', '曼谷', 'TH', ['曼谷', 'bangkok'], 100.5018, 13.7563),
];

const ALL_TOUR_CITIES: CityGeo[] = [...JAPAN_CITIES, ...OVERSEAS_TOUR_CITIES];

export function resolveCityGeo(rawCity: string): CityGeo | null {
  const normalized = rawCity.trim().toLowerCase();
  if (!normalized) return null;
  for (const city of ALL_TOUR_CITIES) {
    if (
      city.label.toLowerCase() === normalized ||
      city.aliases.some((alias) => {
        const a = alias.toLowerCase();
        if (/^[a-z0-9]+$/.test(a) && a.length <= 3) {
          return new RegExp(`\\b${a}\\b`, 'i').test(normalized);
        }
        return normalized.includes(a);
      })
    ) {
      return city;
    }
  }
  return null;
}

/**
 * Unified event-level geo resolver:
 * 1. Matches built-in 32 cities (preserves stable keys, dense metro visual offsets & 0 km same-city rule).
 * 2. Synthesizes dynamic CityGeo from real persisted WGS-84 (lat, lon) for ANY city worldwide (47 JP prefectures + global).
 *    - Within Japan bounds -> japan_canvas + inferred macroRegion (e.g. Mito -> kanto)
 *    - Within East-Asia bounds -> east_asia_canvas
 *    - Beyond East-Asia (e.g. London/NY/Bangkok) -> off_canvas (never breaks viewBox!)
 */
export function resolveEventGeo(
  event: Pick<EventItem, 'city' | 'venue' | 'lat' | 'lon'>
): CityGeo | null {
  const builtIn = resolveCityGeo(event.city);
  if (builtIn) return builtIn;

  if (!isValidCoord(event.lat, event.lon)) return null;
  const lat = event.lat!;
  const lon = event.lon!;
  const label = (event.city || event.venue || '').trim();
  const key = `custom:${label.toLowerCase() || `${lat.toFixed(2)},${lon.toFixed(2)}`}`;
  const [px, py] = project(lon, lat);

  if (isWithinJapanBounds(lat, lon)) {
    const macro = inferJapanMacroRegion(lat, lon);
    const isOkinawa = lat < 30.0 && lon < 132.0;
    const isTokyoMetroCore =
      lat >= 35.25 && lat <= 35.95 && lon >= 139.35 && lon <= 140.25;
    const isKansaiMetroCore =
      lat >= 34.45 && lat <= 35.15 && lon >= 135.05 && lon <= 135.95;
    return {
      key,
      label: label || '日本',
      aliases: label ? [label.toLowerCase()] : [],
      scope: 'japan',
      countryCode: 'JP',
      lat,
      lon,
      x: isOkinawa ? 54 : px,
      y: isOkinawa ? 59 : py,
      region: isTokyoMetroCore
        ? 'kanto'
        : isKansaiMetroCore
          ? 'kansai'
          : 'other',
      macroRegion: macro,
      mapPlacement: 'japan_canvas',
      labelDx: 0,
      labelDy: -8,
      labelAnchor: 'middle',
    };
  }

  const inEastAsia =
    lon >= EAST_ASIA_MAP_BOUNDS.minLon &&
    lon <= EAST_ASIA_MAP_BOUNDS.maxLon &&
    lat >= EAST_ASIA_MAP_BOUNDS.minLat &&
    lat <= EAST_ASIA_MAP_BOUNDS.maxLat;

  return {
    key,
    label: label || '海外',
    aliases: label ? [label.toLowerCase()] : [],
    scope: 'overseas',
    countryCode: 'OTHER',
    lat,
    lon,
    x: px,
    y: py,
    region: 'overseas',
    macroRegion: null,
    mapPlacement: inEastAsia ? 'east_asia_canvas' : 'off_canvas',
    labelDx: 0,
    labelDy: 0,
    labelAnchor: 'middle',
  };
}

const EARTH_RADIUS_KM = 6371.0088;

export function haversineDistanceKm(
  a: Pick<CityGeo, 'lat' | 'lon' | 'key'>,
  b: Pick<CityGeo, 'lat' | 'lon' | 'key'>
): number {
  if (a.key === b.key) return 0;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return (
    2 *
    EARTH_RADIUS_KM *
    Math.atan2(Math.sqrt(h), Math.sqrt(Math.max(0, 1 - h)))
  );
}

export type DistanceScope = 'none' | 'local_only' | 'cross_city';

export interface PilgrimageDistanceResult {
  totalDistanceKm: number;
  inTripDistanceKm: number;
  distanceScope: DistanceScope;
  crossCityLegs: number;
  unresolvedCityCount: number;
  regionsCovered: JapanMacroRegion[];
  totalJapanRegions: 7;
}

export function computePilgrimageDistance(
  events: EventItem[],
  trips: EventItem[][]
): PilgrimageDistanceResult {
  if (events.length === 0) {
    return {
      totalDistanceKm: 0,
      inTripDistanceKm: 0,
      distanceScope: 'none',
      crossCityLegs: 0,
      unresolvedCityCount: 0,
      regionsCovered: [],
      totalJapanRegions: 7,
    };
  }

  const sorted = [...events].sort((a, b) => {
    const ka = `${a.date} ${a.startTime || a.openTime || '23:59'}`;
    const kb = `${b.date} ${b.startTime || b.openTime || '23:59'}`;
    return ka.localeCompare(kb);
  });

  let rawTotalKm = 0;
  let crossCityLegs = 0;
  let unresolvedCityCount = 0;
  const regionSet = new Set<JapanMacroRegion>();
  let prevGeo: CityGeo | null = null;

  for (const ev of sorted) {
    const geo = resolveEventGeo(ev);
    if (!geo) {
      unresolvedCityCount += 1;
      continue;
    }
    if (geo.macroRegion !== null) {
      regionSet.add(geo.macroRegion);
    }
    if (prevGeo && prevGeo.key !== geo.key) {
      rawTotalKm += haversineDistanceKm(prevGeo, geo);
      crossCityLegs += 1;
    }
    prevGeo = geo;
  }

  let rawInTripKm = 0;
  for (const trip of trips) {
    let tripPrev: CityGeo | null = null;
    for (const ev of trip) {
      const geo = resolveEventGeo(ev);
      if (!geo) continue;
      if (tripPrev && tripPrev.key !== geo.key) {
        rawInTripKm += haversineDistanceKm(tripPrev, geo);
      }
      tripPrev = geo;
    }
  }

  const totalDistanceKm = Math.round(rawTotalKm);
  const inTripDistanceKm = Math.round(rawInTripKm);
  const regionsCovered = Array.from(regionSet).sort(
    (a, b) => JAPAN_MACRO_REGION_META[a].order - JAPAN_MACRO_REGION_META[b].order
  );

  return {
    totalDistanceKm,
    inTripDistanceKm,
    distanceScope: totalDistanceKm > 0 ? 'cross_city' : 'local_only',
    crossCityLegs,
    unresolvedCityCount,
    regionsCovered,
    totalJapanRegions: 7,
  };
}

export interface CityPinAggregate {
  key: string;
  label: string;
  geo: CityGeo | null;
  attendedCount: number;
  upcomingCount: number;
  totalCount: number;
  kind: 'attended' | 'upcoming' | 'mixed';
  events: EventItem[];
}

export interface MapTripArc {
  id: string;
  tripId: string;
  fromKey: string;
  toKey: string;
  pathD: string;
  kind: 'attended' | 'upcoming';
  midX: number;
  midY: number;
  distanceKm: number;
  orderInTrip: number;
}

export interface MapTripLensItem {
  id: string;
  kind: 'attended' | 'upcoming';
  label: string;
  dateRange: string;
  year: number | null;
  spanDays: number;
  eventCount: number;
  cityKeys: string[];
  cityLabels: string[];
  unmappedCities: string[];
  arcIds: string[];
  events: EventItem[];
  distanceKm: number;
  isMultiCity: boolean;
  isMultiEvent: boolean;
  recommendedRegion: MapRegionKey;
}

export interface MetroClusterBubble {
  region: 'kanto' | 'kansai';
  label: string;
  x: number;
  y: number;
  cityCount: number;
  totalEvents: number;
  kind: 'attended' | 'upcoming' | 'mixed';
}

export interface MapAggregateResult {
  pins: CityPinAggregate[];
  mappedPins: CityPinAggregate[];
  /** On-canvas East-Asia overseas pins (e.g. Seoul, Hong Kong, Taipei, Shanghai) */
  overseasPins: CityPinAggregate[];
  /** Cross-continent / off-canvas pins (e.g. London, New York, Bangkok) — kept off SVG to preserve East-Asia framing */
  distantOverseasPins: CityPinAggregate[];
  unmappedPins: CityPinAggregate[];
  clusters: MetroClusterBubble[];
  /** Deduplicated undirected arcs for calm overview mode */
  tripArcs: MapTripArc[];
  /** Full per-trip ordered arcs for Trip Lens spotlight mode */
  allTripArcs: MapTripArc[];
  allTrips: MapTripLensItem[];
  tripLensItems: MapTripLensItem[];
  islandStatus: Record<IslandKey, IslandTintStatus>;
  distance: PilgrimageDistanceResult;
  totalEvents: number;
  litCities: number;
  japanCityCount: number;
  overseasCityCount: number;
  kantoCityCount: number;
  kansaiCityCount: number;
}

function buildArcPath(
  x1: number,
  y1: number,
  x2: number,
  y2: number
): { pathD: string; midX: number; midY: number } {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy);
  const arch = Math.max(12, Math.min(34, dist * 0.24));
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const nx = dist > 0 ? -dy / dist : 0;
  const ny = dist > 0 ? dx / dist : 0;
  const sign = nx + ny >= 0 ? 1 : -1;
  const cx = Math.round((mx + nx * arch * sign) * 10) / 10;
  const cy = Math.round((my + ny * arch * sign) * 10) / 10;
  const midX = Math.round((0.25 * x1 + 0.5 * cx + 0.25 * x2) * 10) / 10;
  const midY = Math.round((0.25 * y1 + 0.5 * cy + 0.25 * y2) * 10) / 10;
  return {
    pathD: `M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`,
    midX,
    midY,
  };
}

function diffDaysUtc(earlier: string, later: string): number {
  const p1 = parseDateParts(earlier);
  const p2 = parseDateParts(later);
  if (!p1 || !p2) return 0;
  const m1 = Date.UTC(p1.year, p1.month - 1, p1.day);
  const m2 = Date.UTC(p2.year, p2.month - 1, p2.day);
  return Math.max(0, Math.round((m2 - m1) / 86_400_000));
}

function resolvePinKind(
  attendedCount: number,
  upcomingCount: number
): 'attended' | 'upcoming' | 'mixed' {
  if (attendedCount > 0 && upcomingCount > 0) return 'mixed';
  if (attendedCount > 0) return 'attended';
  return 'upcoming';
}

export function aggregateMapData(
  allEvents: EventItem[],
  filter: MapFilterScope,
  yearFilter?: number | null
): MapAggregateResult {
  const filtered = allEvents.filter((e) => {
    if (e.category === 'flight') return false;
    if (filter !== 'all' && e.status !== filter) return false;
    if (yearFilter !== null && yearFilter !== undefined) {
      if (parseDateParts(e.date)?.year !== yearFilter) return false;
    }
    return true;
  });

  const pinMap = new Map<string, CityPinAggregate>();
  const islandCounts: Record<IslandKey, { attended: number; upcoming: number }> = {
    hokkaido: { attended: 0, upcoming: 0 },
    honshu: { attended: 0, upcoming: 0 },
    shikoku: { attended: 0, upcoming: 0 },
    kyushu: { attended: 0, upcoming: 0 },
    okinawa: { attended: 0, upcoming: 0 },
  };

  for (const event of filtered) {
    const geo = resolveEventGeo(event);
    const key = geo ? geo.key : `custom:${event.city.trim() || '未知城市'}`;
    const label = geo ? geo.label : event.city.trim() || '其他';
    let entry = pinMap.get(key);
    if (!entry) {
      entry = {
        key,
        label,
        geo,
        attendedCount: 0,
        upcomingCount: 0,
        totalCount: 0,
        kind: 'upcoming',
        events: [],
      };
      pinMap.set(key, entry);
    }
    if (event.status === 'attended') {
      entry.attendedCount += 1;
      const ik = geo ? resolveIslandForCity(geo) : null;
      if (ik) islandCounts[ik].attended += 1;
    } else {
      entry.upcomingCount += 1;
      const ik = geo ? resolveIslandForCity(geo) : null;
      if (ik) islandCounts[ik].upcoming += 1;
    }
    entry.totalCount += 1;
    entry.events.push(event);
  }

  const islandStatus: Record<IslandKey, IslandTintStatus> = {
    hokkaido: 'none',
    honshu: 'none',
    shikoku: 'none',
    kyushu: 'none',
    okinawa: 'none',
  };
  (Object.keys(islandCounts) as IslandKey[]).forEach((ik) => {
    const c = islandCounts[ik];
    if (c.attended >= 3) islandStatus[ik] = 'attended_dense';
    else if (c.attended > 0) islandStatus[ik] = 'attended';
    else if (c.upcoming > 0) islandStatus[ik] = 'upcoming';
  });

  const pins = Array.from(pinMap.values())
    .map((p) => {
      p.kind = resolvePinKind(p.attendedCount, p.upcomingCount);
      p.events.sort((a, b) => a.date.localeCompare(b.date));
      return p;
    })
    .sort((a, b) => b.totalCount - a.totalCount || a.label.localeCompare(b.label));

  const mappedPins = pins.filter(
    (p) => p.geo !== null && p.geo.scope === 'japan' && p.geo.mapPlacement !== 'off_canvas'
  );
  const overseasPins = pins.filter(
    (p) => p.geo !== null && p.geo.scope === 'overseas' && p.geo.mapPlacement !== 'off_canvas'
  );
  const distantOverseasPins = pins.filter(
    (p) => p.geo !== null && p.geo.mapPlacement === 'off_canvas'
  );
  const unmappedPins = pins.filter((p) => p.geo === null);

  const kantoPins = mappedPins.filter((p) => p.geo?.region === 'kanto');
  const kansaiPins = mappedPins.filter((p) => p.geo?.region === 'kansai');

  const clusters: MetroClusterBubble[] = [];
  if (kantoPins.length >= 2) {
    const att = kantoPins.reduce((s, p) => s + p.attendedCount, 0);
    const upc = kantoPins.reduce((s, p) => s + p.upcomingCount, 0);
    clusters.push({
      region: 'kanto',
      label: '关东圈',
      x: 204,
      y: 213,
      cityCount: kantoPins.length,
      totalEvents: att + upc,
      kind: resolvePinKind(att, upc),
    });
  }
  if (kansaiPins.length >= 2) {
    const att = kansaiPins.reduce((s, p) => s + p.attendedCount, 0);
    const upc = kansaiPins.reduce((s, p) => s + p.upcomingCount, 0);
    clusters.push({
      region: 'kansai',
      label: '关西圈',
      x: 141,
      y: 227,
      cityCount: kansaiPins.length,
      totalEvents: att + upc,
      kind: resolvePinKind(att, upc),
    });
  }

  const tripArcs: MapTripArc[] = [];
  const allTripArcs: MapTripArc[] = [];
  const allTrips: MapTripLensItem[] = [];
  const rawTripClustersForDistance: EventItem[][] = [];
  const seenPairs = new Set<string>();
  const statusBuckets: ('attended' | 'upcoming')[] =
    filter === 'all' ? ['attended', 'upcoming'] : [filter];

  for (const status of statusBuckets) {
    const bucketEvents = filtered.filter((e) => e.status === status);
    const trips = clusterEventsIntoTrips(bucketEvents, 5);
    trips.forEach((trip, clusterIdx) => {
      rawTripClustersForDistance.push(trip);
      const firstDate = trip[0].date;
      const lastDate = trip[trip.length - 1].date;
      const tripId = `${status}:${firstDate}:${clusterIdx}`;
      const startMM = formatShortDate(firstDate).monthDay.replace(/\//g, '.');
      const endMM = formatShortDate(lastDate).monthDay.replace(/\//g, '.');
      const dateRange = startMM === endMM ? startMM : `${startMM}–${endMM}`;

      const cityKeys: string[] = [];
      const cityLabels: string[] = [];
      const unmappedCities: string[] = [];
      const regionsInTrip = new Set<CityGeo['region']>();
      const arcIds: string[] = [];
      let rawTripKm = 0;
      let orderInTrip = 0;

      let prevGeo: CityGeo | null = null;
      for (const ev of trip) {
        const geo = resolveEventGeo(ev);
        const trimmedCity = ev.city.trim();
        if (geo) {
          regionsInTrip.add(geo.region);
          if (!cityKeys.includes(geo.key)) cityKeys.push(geo.key);
          if (!cityLabels.includes(geo.label)) cityLabels.push(geo.label);
          if (prevGeo && prevGeo.key !== geo.key) {
            orderInTrip += 1;
            const segKm = Math.round(haversineDistanceKm(prevGeo, geo));
            rawTripKm += segKm;
            if (prevGeo.scope === 'japan' && geo.scope === 'japan') {
              const { pathD, midX, midY } = buildArcPath(
                prevGeo.x,
                prevGeo.y,
                geo.x,
                geo.y
              );
              const arcId = `${tripId}:seg:${orderInTrip}`;
              const arcObj: MapTripArc = {
                id: arcId,
                tripId,
                fromKey: prevGeo.key,
                toKey: geo.key,
                pathD,
                kind: status,
                midX,
                midY,
                distanceKm: segKm,
                orderInTrip,
              };
              allTripArcs.push(arcObj);
              arcIds.push(arcId);

              const [a, b] = [prevGeo.key, geo.key].sort();
              const pairKey = `${status}:${a}<->${b}`;
              if (!seenPairs.has(pairKey)) {
                seenPairs.add(pairKey);
                tripArcs.push(arcObj);
              }
            }
          }
          prevGeo = geo;
        } else if (trimmedCity) {
          if (!cityLabels.includes(trimmedCity)) cityLabels.push(trimmedCity);
          if (!unmappedCities.includes(trimmedCity)) {
            unmappedCities.push(trimmedCity);
          }
        }
      }

      let recommendedRegion: MapRegionKey = 'all';
      if (regionsInTrip.size === 1) {
        if (regionsInTrip.has('kanto') && cityKeys.length >= 2) {
          recommendedRegion = 'kanto';
        } else if (regionsInTrip.has('kansai') && cityKeys.length >= 2) {
          recommendedRegion = 'kansai';
        }
      }

      const isMultiCity = cityKeys.length >= 2;
      const isMultiEvent = trip.length >= 2;
      const label = isMultiCity
        ? formatCitiesLabel(trip)
        : `${cityLabels[0] ?? '日本'} ×${trip.length}`;

      allTrips.push({
        id: tripId,
        kind: status,
        label,
        dateRange,
        year: parseDateParts(firstDate)?.year ?? null,
        spanDays: diffDaysUtc(firstDate, lastDate) + 1,
        eventCount: trip.length,
        cityKeys,
        cityLabels,
        unmappedCities,
        arcIds,
        events: trip,
        distanceKm: rawTripKm,
        isMultiCity,
        isMultiEvent,
        recommendedRegion,
      });
    });
  }

  const tripLensItems = allTrips
    .filter((t) => t.isMultiCity || t.isMultiEvent)
    .sort((a, b) => b.events[0].date.localeCompare(a.events[0].date));

  const distance = computePilgrimageDistance(filtered, rawTripClustersForDistance);

  return {
    pins,
    mappedPins,
    overseasPins,
    distantOverseasPins,
    unmappedPins,
    clusters,
    tripArcs,
    allTripArcs,
    allTrips,
    tripLensItems,
    islandStatus,
    distance,
    totalEvents: filtered.length,
    litCities: pins.length,
    japanCityCount: mappedPins.length,
    overseasCityCount: overseasPins.length + distantOverseasPins.length,
    kantoCityCount: kantoPins.length,
    kansaiCityCount: kansaiPins.length,
  };
}
