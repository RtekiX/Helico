import { EventItem } from '../types/event';
import { clusterEventsIntoTrips } from '../utils/trips';

export type MapFilterScope = 'all' | 'attended' | 'upcoming';
export type MapRegionKey = 'all' | 'kanto' | 'kansai';

export interface CityGeo {
  key: string;
  label: string;
  aliases: string[];
  /** Projected SVG coords inside 340×340 viewBox */
  x: number;
  y: number;
  /** Slight visual separation for dense metro clusters in regional view */
  region: 'kanto' | 'kansai' | 'other';
  /** Fixed quadrant label offsets in regional zoom so names never collide */
  labelDx: number;
  labelDy: number;
  labelAnchor: 'start' | 'middle' | 'end';
}

export interface MapViewBoxConfig {
  key: MapRegionKey;
  label: string;
  viewBox: string;
  /** Scale factor relative to 340-wide base viewBox so strokes/pins stay optically crisp */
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

// Simplified, accurate geographic coastline polygons for editorial ceramic relief cartography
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
  // Aomori north
  [140.2, 41.2],
  [141.4, 41.4],
  // Pacific east coast going south
  [141.9, 40.2],
  [141.9, 39.2],
  [141.3, 38.3],
  [141.0, 37.2],
  [140.6, 36.2],
  [140.9, 35.7], // Choshi
  [140.3, 35.0], // Chiba/Boso
  [139.8, 35.5], // Tokyo Bay
  [139.1, 34.7], // Izu
  [138.3, 34.9], // Shizuoka
  [137.1, 34.6], // Atsumi
  [136.8, 34.2], // Kii east
  [135.8, 33.45], // Wakayama south
  [135.1, 34.2], // Osaka bay south
  [135.5, 34.65], // Osaka
  [134.8, 34.75], // Kobe/Akashi
  [133.5, 34.45], // Okayama
  [132.2, 34.15], // Hiroshima
  [131.0, 33.95], // Shimonoseki
  // Sea of Japan coast going northeast
  [131.5, 34.6],
  [132.8, 35.4], // Shimane
  [134.2, 35.6], // Tottori
  [135.4, 35.7], // Tango
  [136.1, 36.1], // Fukui
  [136.7, 36.9], // Ishikawa/Noto
  [137.3, 36.8], // Toyama
  [138.3, 37.2], // Niigata south
  [139.2, 38.2], // Niigata north
  [139.8, 39.1], // Yamagata
  [139.9, 40.3], // Akita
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

// Okinawa placed as an inset in top-left Sea of Japan negative space
const OKINAWA_INSET_PATH =
  'M 42 74 Q 44 68 50 61 Q 54 55 59 47 Q 62 42 66 38 Q 68 41 64 47 Q 58 55 54 63 Q 50 71 45 76 Z';

export const JAPAN_ISLAND_PATHS = {
  hokkaido: buildClosedPath(HOKKAIDO_COORDS),
  honshu: buildClosedPath(HONSHU_COORDS),
  shikoku: buildClosedPath(SHIKOKU_COORDS),
  kyushu: buildClosedPath(KYUSHU_COORDS),
  okinawa: OKINAWA_INSET_PATH,
};

export const OKINAWA_BRACKET_PATH = 'M 22 86 L 78 86 L 78 24';

function makeCity(
  key: string,
  label: string,
  aliases: string[],
  lon: number,
  lat: number,
  region: CityGeo['region'],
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
    x: xOverride ?? px,
    y: yOverride ?? py,
    region,
    labelDx,
    labelDy,
    labelAnchor,
  };
}

// 20+ Japan event cities with subtle visual micro-separation in dense Kanto/Kansai zooms
export const JAPAN_CITIES: CityGeo[] = [
  makeCity('tokyo', '东京', ['东京', '東京', 'tokyo', '渋谷', '新宿', '池袋', '有明', 'お台場'], 139.69, 35.69, 'kanto', -8, -6, 'end', 202.5, 212.5),
  makeCity('yokohama', '横滨', ['横滨', '横浜', 'yokohama'], 139.64, 35.44, 'kanto', -4, 11, 'middle', 199.5, 224.5),
  makeCity('chiba', '千叶', ['千叶', '千葉', '幕张', '幕張', 'chiba'], 140.12, 35.61, 'kanto', 8, 3, 'start', 214.5, 215.5),
  makeCity('saitama', '埼玉', ['埼玉', 'さいたま', 'saitama'], 139.65, 35.86, 'kanto', 0, -8, 'middle', 200.5, 200.5),

  makeCity('osaka', '大阪', ['大阪', 'osaka'], 135.5, 34.69, 'kansai', 8, 8, 'start', 141.5, 232.0),
  makeCity('kyoto', '京都', ['京都', 'kyoto'], 135.77, 35.01, 'kansai', 6, -7, 'start', 147.0, 220.0),
  makeCity('kobe', '神户', ['神户', '神戸', 'kobe'], 135.2, 34.69, 'kansai', -7, 8, 'end', 129.5, 231.5),
  makeCity('nara', '奈良', ['奈良', 'nara'], 135.8, 34.69, 'kansai', 8, 2, 'start', 152.5, 232.5),

  makeCity('nagoya', '名古屋', ['名古屋', '愛知', '爱知', 'nagoya'], 136.91, 35.18, 'other'),
  makeCity('shizuoka', '静冈', ['静冈', '静岡', 'shizuoka'], 138.38, 34.98, 'other'),
  makeCity('nagano', '长野', ['长野', '長野', 'nagano'], 138.19, 36.65, 'other'),
  makeCity('kanazawa', '金泽', ['金泽', '金沢', '石川', 'kanazawa'], 136.66, 36.56, 'other'),
  makeCity('niigata', '新潟', ['新潟', 'niigata'], 139.04, 37.92, 'other'),
  makeCity('sendai', '仙台', ['仙台', '宮城', '宫城', 'sendai'], 140.87, 38.27, 'other'),
  makeCity('sapporo', '札幌', ['札幌', '北海道', 'sapporo'], 141.35, 43.06, 'other'),
  makeCity('hiroshima', '广岛', ['广岛', '広島', 'hiroshima'], 132.46, 34.4, 'other'),
  makeCity('takamatsu', '高松', ['高松', '香川', 'takamatsu'], 134.05, 34.34, 'other'),
  makeCity('fukuoka', '福冈', ['福冈', '福岡', '博多', 'fukuoka'], 130.4, 33.59, 'other'),
  makeCity('kumamoto', '熊本', ['熊本', 'kumamoto'], 130.71, 32.8, 'other'),
  makeCity('kagoshima', '鹿儿岛', ['鹿儿岛', '鹿児島', 'kagoshima'], 130.56, 31.6, 'other'),
  // Okinawa matches inset island center
  {
    key: 'okinawa',
    label: '冲绳',
    aliases: ['冲绳', '沖繩', '沖縄', '那覇', '那霸', 'okinawa'],
    x: 54,
    y: 59,
    region: 'other',
    labelDx: 0,
    labelDy: -9,
    labelAnchor: 'middle',
  },
];

export function resolveCityGeo(rawCity: string): CityGeo | null {
  const normalized = rawCity.trim().toLowerCase();
  if (!normalized) return null;
  for (const city of JAPAN_CITIES) {
    if (
      city.label.toLowerCase() === normalized ||
      city.aliases.some((alias) => normalized.includes(alias.toLowerCase()))
    ) {
      return city;
    }
  }
  return null;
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

export interface TripArc {
  id: string;
  pathD: string;
  kind: 'attended' | 'upcoming';
  midX: number;
  midY: number;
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
  unmappedPins: CityPinAggregate[];
  clusters: MetroClusterBubble[];
  tripArcs: TripArc[];
  totalEvents: number;
  litCities: number;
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
  // Arch toward Pacific side (southeast offset)
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const nx = dist > 0 ? -dy / dist : 0;
  const ny = dist > 0 ? dx / dist : 0;
  // Bias normal toward +x/+y (Pacific coast)
  const sign = nx + ny >= 0 ? 1 : -1;
  const cx = Math.round((mx + nx * arch * sign) * 10) / 10;
  const cy = Math.round((my + ny * arch * sign) * 10) / 10;
  // Quadratic midpoint at t=0.5
  const midX = Math.round((0.25 * x1 + 0.5 * cx + 0.25 * x2) * 10) / 10;
  const midY = Math.round((0.25 * y1 + 0.5 * cy + 0.25 * y2) * 10) / 10;
  return {
    pathD: `M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`,
    midX,
    midY,
  };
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
  filter: MapFilterScope
): MapAggregateResult {
  const filtered = allEvents.filter((e) => {
    if (filter === 'all') return true;
    return e.status === filter;
  });

  const pinMap = new Map<string, CityPinAggregate>();

  for (const event of filtered) {
    const geo = resolveCityGeo(event.city);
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
    } else {
      entry.upcomingCount += 1;
    }
    entry.totalCount += 1;
    entry.events.push(event);
  }

  const pins = Array.from(pinMap.values())
    .map((p) => {
      p.kind = resolvePinKind(p.attendedCount, p.upcomingCount);
      p.events.sort((a, b) => a.date.localeCompare(b.date));
      return p;
    })
    .sort((a, b) => b.totalCount - a.totalCount || a.label.localeCompare(b.label));

  const mappedPins = pins.filter((p) => p.geo !== null);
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

  // Build dashed Bezier trip arcs from chronologically clustered events
  const tripArcs: TripArc[] = [];
  const seenPairs = new Set<string>();
  const statusBuckets: ('attended' | 'upcoming')[] =
    filter === 'all' ? ['attended', 'upcoming'] : [filter];

  for (const status of statusBuckets) {
    const bucketEvents = filtered.filter((e) => e.status === status);
    const trips = clusterEventsIntoTrips(bucketEvents, 5);
    for (const trip of trips) {
      for (let i = 0; i < trip.length - 1; i += 1) {
        const g1 = resolveCityGeo(trip[i].city);
        const g2 = resolveCityGeo(trip[i + 1].city);
        if (!g1 || !g2 || g1.key === g2.key) continue;
        const [a, b] = [g1.key, g2.key].sort();
        const pairKey = `${status}:${a}<->${b}`;
        if (seenPairs.has(pairKey)) continue;
        seenPairs.add(pairKey);
        const { pathD, midX, midY } = buildArcPath(g1.x, g1.y, g2.x, g2.y);
        tripArcs.push({
          id: pairKey,
          pathD,
          kind: status,
          midX,
          midY,
        });
      }
    }
  }

  return {
    pins,
    mappedPins,
    unmappedPins,
    clusters,
    tripArcs,
    totalEvents: filtered.length,
    litCities: pins.length,
    kantoCityCount: kantoPins.length,
    kansaiCityCount: kansaiPins.length,
  };
}
