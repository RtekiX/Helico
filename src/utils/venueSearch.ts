import { Platform } from 'react-native';
import { EventItem } from '../types/event';
import { isValidCoord, resolveCityGeo } from '../data/japanGeo';
import { normalizeVenueName } from './venueNormalize';

export type VenueSuggestionSource = 'history' | 'photon' | 'nominatim';

export interface VenueSuggestion {
  id: string;
  venue: string;
  city: string;
  area?: string;
  lat?: number;
  lon?: number;
  countryCode?: string;
  source: VenueSuggestionSource;
  usageCount?: number;
}

export interface CleanCityAddressInput {
  city?: string;
  town?: string;
  village?: string;
  county?: string;
  state?: string;
  district?: string;
  city_district?: string;
  municipality?: string;
  suburb?: string;
  countryCode?: string;
}

// ---------------------------------------------------------------------------
// Cache, Negative Cache & Circuit Breaker (zero console spam, polite OSM usage)
// ---------------------------------------------------------------------------
const CACHE_MAX = 120;
const POSITIVE_TTL_MS = 24 * 60 * 60 * 1000;
const NEGATIVE_TTL_MS = 5 * 60 * 1000;
const BREAKER_COOLDOWN_MS = 60 * 1000;
const NOMINATIM_MIN_INTERVAL_MS = 1100;

interface CacheEntry {
  items: VenueSuggestion[];
  expiresAt: number;
}

const queryCache = new Map<string, CacheEntry>();
let lastNominatimAt = 0;
let photonBreakerUntil = 0;
let nominatimBreakerUntil = 0;

function readCache(key: string): VenueSuggestion[] | null {
  const hit = queryCache.get(key);
  if (!hit) return null;
  if (Date.now() > hit.expiresAt) {
    queryCache.delete(key);
    return null;
  }
  // LRU bump
  queryCache.delete(key);
  queryCache.set(key, hit);
  return hit.items;
}

function writeCache(key: string, items: VenueSuggestion[]) {
  if (queryCache.size >= CACHE_MAX) {
    const oldestKey = queryCache.keys().next().value;
    if (oldestKey) queryCache.delete(oldestKey);
  }
  queryCache.set(key, {
    items,
    expiresAt: Date.now() + (items.length > 0 ? POSITIVE_TTL_MS : NEGATIVE_TTL_MS),
  });
}

function isAbortError(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'name' in err &&
    (err as { name?: string }).name === 'AbortError'
  );
}

// ---------------------------------------------------------------------------
// Zero-Whitelist Clean City Name Extraction (shared by Photon & Nominatim)
// ---------------------------------------------------------------------------
const JP_METRO_STATE_GUARDS: { re: RegExp; city: string }[] = [
  { re: /^(?:東京都|tokyo(?:\s+metropolis)?)$/i, city: '东京' },
  { re: /^(?:大阪府|osaka(?:\s+prefecture)?)$/i, city: '大阪' },
];

const JP_WARD_PARENT_GUARDS: { re: RegExp; city: string }[] = [
  { re: /^(?:横浜市|yokohama)$/i, city: '横滨' },
  { re: /^(?:名古屋市|nagoya)$/i, city: '名古屋' },
  { re: /^(?:福岡市|fukuoka)$/i, city: '福冈' },
  { re: /^(?:札幌市|sapporo)$/i, city: '札幌' },
  { re: /^(?:京都市|kyoto)$/i, city: '京都' },
  { re: /^(?:神戸市|kobe)$/i, city: '神户' },
  { re: /^(?:仙台市|sendai)$/i, city: '仙台' },
  { re: /^(?:広島市|hiroshima)$/i, city: '广岛' },
];

export function extractCleanCityName(addr: CleanCityAddressInput): string {
  const cc = (addr.countryCode ?? '').toUpperCase();
  const state = (addr.state ?? '').trim();
  const rawCity = (
    addr.city ||
    addr.town ||
    addr.village ||
    addr.municipality ||
    addr.county ||
    addr.state ||
    ''
  ).trim();

  // City-states / SARs
  if (cc === 'HK') return '香港';
  if (cc === 'MO') return '澳门';
  if (cc === 'SG') return '新加坡';

  // Japan metro / 23-ward guard so 江東区/渋谷区/大田区 collapse into 东京 (never splintering city counts!)
  if (cc === 'JP' || /都|道|府|県/.test(state)) {
    for (const guard of JP_METRO_STATE_GUARDS) {
      if (guard.re.test(state)) {
        if (
          !rawCity ||
          /(?:区|ward)$/i.test(rawCity) ||
          /tokyo|東京|osaka|大阪/i.test(rawCity)
        ) {
          return guard.city;
        }
      }
    }
    const checkParent = (addr.city || addr.county || '').trim();
    for (const guard of JP_WARD_PARENT_GUARDS) {
      if (guard.re.test(checkParent)) {
        return guard.city;
      }
    }
  }

  // Known 32-city normalization (beautification, NOT truncation!)
  for (const candidate of [rawCity, addr.city, addr.county, state]) {
    const c = (candidate ?? '').trim();
    if (!c) continue;
    const hit = resolveCityGeo(c);
    if (hit) {
      // Avoid matching Tokyo state on e.g. Machida? Wait: if state is Tokyo and rawCity is a ward, already handled above.
      if (c === rawCity || c === addr.city) return hit.label;
    }
  }

  if (!rawCity) return '';

  // Clean trailing JP 市 / KR administrative suffixes cleanly while preserving native global city names
  if (cc === 'JP' && /^[\u3040-\u30ff\u3400-\u9fff]+市$/.test(rawCity) && rawCity.length >= 3) {
    return rawCity.slice(0, -1);
  }
  if (cc === 'KR') {
    return rawCity
      .replace(/\s*(?:Special|Metropolitan)\s+City$/i, '')
      .replace(/(?:특별시|광역시|특별자치시|시)$/, '')
      .trim();
  }
  return rawCity.replace(/\s+(?:City|Prefecture)$/i, '').trim();
}

function buildCleanArea(
  cleanCity: string,
  addr: CleanCityAddressInput,
  country?: string
): string | undefined {
  const parts: string[] = [];
  const sub = (addr.district || addr.city_district || addr.suburb || '').trim();
  const state = (addr.state ?? '').trim();
  const cc = (addr.countryCode ?? '').toUpperCase();

  // Keep at most 1 compact regional cue — ZERO postal codes, ZERO street numbers, ZERO duplicate country
  if (sub && sub !== cleanCity && !sub.includes(cleanCity) && !/^\d/.test(sub)) {
    parts.push(sub.replace(/\s*Ward$/i, ''));
  } else if (
    state &&
    state !== cleanCity &&
    !state.includes(cleanCity) &&
    !/^(?:tokyo|東京都|osaka|大阪府)$/i.test(state)
  ) {
    parts.push(state.replace(/ prefecture$/i, ''));
  } else if (country && cc !== 'JP' && !country.includes(cleanCity)) {
    parts.push(country);
  }

  return parts.length > 0 ? parts.slice(0, 1).join(' · ') : undefined;
}

// ---------------------------------------------------------------------------
// L1: 0ms Offline User History Venue Pool (zero hardcoded venues!)
// ---------------------------------------------------------------------------
export function searchUserVenueHistory(
  query: string,
  events: EventItem[],
  limit = 4
): VenueSuggestion[] {
  const q = query.trim().toLowerCase();
  const buckets = new Map<
    string,
    {
      venue: string;
      city: string;
      lat?: number;
      lon?: number;
      usageCount: number;
      lastDate: string;
    }
  >();

  for (const ev of events) {
    if (ev.category === 'flight') continue;
    const rawVenue = (ev.venue ?? '').trim();
    if (!rawVenue) continue;
    const key = normalizeVenueName(rawVenue)?.key ?? rawVenue.toLowerCase();
    const valid = isValidCoord(ev.lat, ev.lon);
    const existing = buckets.get(key);
    if (!existing) {
      buckets.set(key, {
        venue: rawVenue,
        city: (ev.city ?? '').trim(),
        lat: valid ? ev.lat : undefined,
        lon: valid ? ev.lon : undefined,
        usageCount: 1,
        lastDate: ev.date,
      });
    } else {
      existing.usageCount += 1;
      if (ev.date >= existing.lastDate) {
        existing.lastDate = ev.date;
        if (ev.city.trim()) existing.city = ev.city.trim();
        if (valid) {
          existing.lat = ev.lat;
          existing.lon = ev.lon;
        }
      } else if (!isValidCoord(existing.lat, existing.lon) && valid) {
        existing.lat = ev.lat;
        existing.lon = ev.lon;
      }
    }
  }

  const scored: { item: VenueSuggestion; score: number; lastDate: string }[] = [];
  for (const [key, b] of buckets.entries()) {
    const vLower = b.venue.toLowerCase();
    const cLower = b.city.toLowerCase();
    let score = 0;
    if (!q) {
      score = 50 + Math.min(b.usageCount * 10, 40);
    } else if (vLower === q) {
      score = 100;
    } else if (vLower.startsWith(q)) {
      score = 88;
    } else if (vLower.includes(q)) {
      score = 68;
    } else if (cLower && (cLower === q || cLower.startsWith(q) || cLower.includes(q))) {
      score = 48;
    }
    if (score > 0) {
      score += Math.min(b.usageCount * 6, 24);
      scored.push({
        item: {
          id: `history:${key}`,
          venue: b.venue,
          city: b.city,
          lat: b.lat,
          lon: b.lon,
          source: 'history',
          usageCount: b.usageCount,
        },
        score,
        lastDate: b.lastDate,
      });
    }
  }

  return scored
    .sort((a, b) => b.score - a.score || b.lastDate.localeCompare(a.lastDate))
    .slice(0, limit)
    .map((x) => x.item);
}

// ---------------------------------------------------------------------------
// Offline Lightweight City Inference (for free-typed text without dropdown tap)
// ---------------------------------------------------------------------------
const EXTRA_WARD_CITY_HINTS: { city: string; tokens: string[] }[] = [
  {
    city: '东京',
    tokens: [
      '羽田',
      'haneda',
      '品川',
      '豊洲',
      '丰洲',
      '新木場',
      '新木场',
      '下北沢',
      '下北泽',
      '代々木',
      '代代木',
      '六本木',
      '恵比寿',
      '惠比寿',
      '立川',
      '有楽町',
      '有乐町',
      '舞浜',
      '台場',
      '台场',
      'お台場',
      '調布',
      '调布',
      'nhk hall',
      'nhkホール',
      'budokan',
      '武道館',
      '武道馆',
    ],
  },
  {
    city: '大阪',
    tokens: ['難波', '难波', '心斎橋', '心斋桥', '梅田', '中之島', '中之岛', '桜島', '南港', 'アメ村', 'bigcat'],
  },
  {
    city: '福冈',
    tokens: ['天神', '地行浜', '唐人町'],
  },
];

const JP_REGIONAL_CITY_NAMES = [
  '水戸',
  '宇都宮',
  '前橋',
  '甲府',
  '津',
  '大津',
  '和歌山',
  '鳥取',
  '松江',
  '岡山',
  '山口',
  '徳島',
  '松山',
  '高知',
  '佐賀',
  '長崎',
  '大分',
  '宮崎',
  '青森',
  '盛岡',
  '秋田',
  '山形',
  '福島',
  '富山',
  '福井',
  '岐阜',
  '浜松',
  '姫路',
  '倉敷',
  '北九州',
];

/**
 * Infers city offline from user history or clear city/ward tokens.
 * Returns null if unknown — NEVER silently lies and returns "东京".
 */
export function inferCityFromVenueText(
  text: string,
  historyEvents?: EventItem[]
): string | null {
  const q = text.trim().toLowerCase();
  if (!q) return null;

  if (historyEvents && historyEvents.length > 0) {
    const hits = searchUserVenueHistory(text, historyEvents, 3);
    const exact = hits.find(
      (h) =>
        h.city &&
        (h.venue.toLowerCase() === q ||
          (q.length >= 4 && h.venue.toLowerCase().includes(q)) ||
          (h.venue.length >= 4 && q.includes(h.venue.toLowerCase())))
    );
    if (exact?.city) return exact.city;
  }

  const geo = resolveCityGeo(q);
  if (geo) return geo.label;

  for (const name of JP_REGIONAL_CITY_NAMES) {
    if (name.length >= 2 && text.includes(name)) return name;
  }

  for (const hint of EXTRA_WARD_CITY_HINTS) {
    if (hint.tokens.some((tok) => q.includes(tok.toLowerCase()))) {
      return hint.city;
    }
  }

  return null;
}

// ---------------------------------------------------------------------------
// L2: Free Open-Source Photon (OSM) — ZERO API key, lang=default (NEVER ja/zh!)
// ---------------------------------------------------------------------------
interface PhotonResponse {
  features?: {
    properties?: {
      osm_id?: number;
      osm_type?: string;
      osm_key?: string;
      name?: string;
      city?: string;
      town?: string;
      village?: string;
      county?: string;
      state?: string;
      district?: string;
      country?: string;
      countrycode?: string;
    };
    geometry?: {
      coordinates?: [number, number];
    };
  }[];
}

const GLOBAL_NON_JP_RE =
  /(?:london|paris|new york|los angeles|chicago|toronto|sydney|melbourne|berlin|seoul|서울|首尔|韩国|korea|busan|釜山|hong kong|香港|taipei|台北|臺北|singapore|新加坡|bangkok|曼谷|shanghai|上海|beijing|北京|guangzhou|广州|shenzhen|深圳|macau|澳门)/i;

export async function searchPhotonVenues(
  query: string,
  options?: {
    biasLat?: number;
    biasLon?: number;
    limit?: number;
    signal?: AbortSignal;
  }
): Promise<VenueSuggestion[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  if (Date.now() < photonBreakerUntil) return [];

  const limit = options?.limit ?? 6;
  const params = new URLSearchParams({
    q,
    limit: String(limit),
    lang: 'default', // Photon only accepts default|en|de|fr; ja/zh returns HTTP 400!
  });

  if (typeof options?.biasLat === 'number' && typeof options?.biasLon === 'number') {
    params.set('lat', String(options.biasLat));
    params.set('lon', String(options.biasLon));
    params.set('location_bias_scale', '0.3');
  } else if (!GLOBAL_NON_JP_RE.test(q)) {
    // Gentle East-Asia/Japan soft bias so "BIGCAT" or "Zepp" ranks JP venues first without hiding global matches
    params.set('lat', '35.68');
    params.set('lon', '139.75');
    params.set('location_bias_scale', '0.15');
  }

  try {
    const res = await fetch(`https://photon.komoot.io/api/?${params.toString()}`, {
      signal: options?.signal,
    });
    if (res.status === 429 || res.status >= 500) {
      photonBreakerUntil = Date.now() + BREAKER_COOLDOWN_MS;
      return [];
    }
    if (!res.ok) return [];

    const data = (await res.json()) as PhotonResponse;
    const out: VenueSuggestion[] = [];
    const seen = new Set<string>();
    for (const f of data.features ?? []) {
      const p = f.properties;
      if (!p?.name || p.osm_key === 'highway') continue;
      const coords = f.geometry?.coordinates;
      const lon = typeof coords?.[0] === 'number' ? coords[0] : undefined;
      const lat = typeof coords?.[1] === 'number' ? coords[1] : undefined;
      if (!isValidCoord(lat, lon)) continue;

      const cc = (p.countrycode ?? '').toUpperCase() || undefined;
      const cleanCity = extractCleanCityName({
        city: p.city,
        town: p.town,
        village: p.village,
        county: p.county,
        state: p.state,
        district: p.district,
        countryCode: cc,
      });
      const dedupeKey = `${p.name.trim().toLowerCase()}|${cleanCity.toLowerCase()}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);

      out.push({
        id: `photon:${p.osm_type ?? 'n'}${p.osm_id ?? dedupeKey}`,
        venue: p.name.trim(),
        city: cleanCity,
        area: buildCleanArea(
          cleanCity,
          { district: p.district, state: p.state, countryCode: cc },
          p.country
        ),
        lat,
        lon,
        countryCode: cc,
        source: 'photon',
      });
    }
    return out;
  } catch (err) {
    if (isAbortError(err)) return [];
    photonBreakerUntil = Date.now() + BREAKER_COOLDOWN_MS;
    return [];
  }
}

// ---------------------------------------------------------------------------
// L3: Free Open-Source Nominatim (OSM) Fallback — throttled >= 1.1s, Web CORS safe
// ---------------------------------------------------------------------------
interface NominatimItem {
  place_id?: number;
  name?: string;
  display_name?: string;
  lat?: string;
  lon?: string;
  address?: {
    city?: string;
    town?: string;
    village?: string;
    municipality?: string;
    county?: string;
    state?: string;
    city_district?: string;
    suburb?: string;
    country?: string;
    country_code?: string;
  };
}

export async function searchNominatimVenues(
  query: string,
  options?: { limit?: number; signal?: AbortSignal }
): Promise<VenueSuggestion[]> {
  const q = query.trim();
  if (q.length < 3) return [];
  const now = Date.now();
  if (now < nominatimBreakerUntil) return [];
  if (now - lastNominatimAt < NOMINATIM_MIN_INTERVAL_MS) return [];
  lastNominatimAt = now;

  const limit = options?.limit ?? 5;
  const params = new URLSearchParams({
    q,
    format: 'jsonv2',
    addressdetails: '1',
    limit: String(limit),
    'accept-language': 'zh-CN,ja,en', // Language preference via URL param, NEVER HTTP header!
  });

  // Web browsers forbid setting User-Agent and fail CORS preflight on custom headers
  const fetchInit: RequestInit = {
    signal: options?.signal,
    ...(Platform.OS !== 'web'
      ? { headers: { 'User-Agent': 'FlashGuide/5.1 (event-companion)' } }
      : {}),
  };

  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?${params.toString()}`,
      fetchInit
    );
    if (res.status === 429 || res.status >= 500) {
      nominatimBreakerUntil = Date.now() + BREAKER_COOLDOWN_MS;
      return [];
    }
    if (!res.ok) return [];

    const data = (await res.json()) as NominatimItem[];
    const out: VenueSuggestion[] = [];
    const seen = new Set<string>();
    for (const row of data) {
      const venueName = (row.name || row.display_name?.split(',')[0] || '').trim();
      if (!venueName) continue;
      const lat = Number(row.lat);
      const lon = Number(row.lon);
      if (!isValidCoord(lat, lon)) continue;

      const addr = row.address ?? {};
      const cc = (addr.country_code ?? '').toUpperCase() || undefined;
      const cleanCity = extractCleanCityName({
        city: addr.city,
        town: addr.town,
        village: addr.village,
        municipality: addr.municipality,
        county: addr.county,
        state: addr.state,
        countryCode: cc,
      });
      const dedupeKey = `${venueName.toLowerCase()}|${cleanCity.toLowerCase()}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);

      out.push({
        id: `nom:${row.place_id ?? dedupeKey}`,
        venue: venueName,
        city: cleanCity,
        area: buildCleanArea(
          cleanCity,
          { city_district: addr.city_district, suburb: addr.suburb, state: addr.state, countryCode: cc },
          addr.country
        ),
        lat,
        lon,
        countryCode: cc,
        source: 'nominatim',
      });
    }
    return out;
  } catch (err) {
    if (isAbortError(err)) return [];
    nominatimBreakerUntil = Date.now() + BREAKER_COOLDOWN_MS;
    return [];
  }
}

// ---------------------------------------------------------------------------
// Unified Live Search (L2 Photon -> L3 Nominatim fallback) + Background Resolver
// ---------------------------------------------------------------------------
export async function searchVenuesLive(
  query: string,
  options?: {
    cityHint?: string;
    limit?: number;
    signal?: AbortSignal;
  }
): Promise<VenueSuggestion[]> {
  const q = query.trim();
  if (q.length < 2) return [];

  const limit = options?.limit ?? 4;
  const cityGeo = options?.cityHint ? resolveCityGeo(options.cityHint) : null;
  const cacheKey = `${q.toLowerCase()}|${cityGeo?.key ?? 'auto'}`;
  const cached = readCache(cacheKey);
  if (cached) return cached.slice(0, limit);

  const photonHits = await searchPhotonVenues(q, {
    biasLat: cityGeo?.lat,
    biasLon: cityGeo?.lon,
    limit: 6,
    signal: options?.signal,
  });

  if (options?.signal?.aborted) return [];

  let combined = [...photonHits];
  if (q.length >= 3 && combined.length < 2) {
    const nomHits = await searchNominatimVenues(q, {
      limit: 5,
      signal: options?.signal,
    });
    if (options?.signal?.aborted) return [];
    const seen = new Set(
      combined.map((i) => `${i.venue.toLowerCase()}|${i.city.toLowerCase()}`)
    );
    for (const item of nomHits) {
      const k = `${item.venue.toLowerCase()}|${item.city.toLowerCase()}`;
      if (!seen.has(k)) {
        seen.add(k);
        combined.push(item);
      }
    }
  }

  combined = combined.slice(0, 6);
  const inCooldown =
    Date.now() < photonBreakerUntil || Date.now() < nominatimBreakerUntil;
  if (!options?.signal?.aborted && !(combined.length === 0 && inCooldown)) {
    writeCache(cacheKey, combined);
  }
  return combined.slice(0, limit);
}

/**
 * Single non-blocking background lookup for free-typed venues saved without tapping a dropdown row.
 */
export async function resolvePlaceOnce(
  venue: string,
  cityHint?: string
): Promise<{ city: string; lat: number; lon: number } | null> {
  const q = [venue.trim(), cityHint?.trim()].filter(Boolean).join(' ').trim();
  if (q.length < 2) return null;

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 3500);
  try {
    const hits = await searchVenuesLive(q, {
      cityHint,
      limit: 1,
      signal: ctrl.signal,
    });
    const best = hits[0];
    if (best && isValidCoord(best.lat, best.lon)) {
      return {
        city: best.city || cityHint?.trim() || '',
        lat: best.lat!,
        lon: best.lon!,
      };
    }
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export function formatCoordMicro(lat?: number, lon?: number): string | null {
  if (!isValidCoord(lat, lon)) return null;
  const ns = lat! >= 0 ? 'N' : 'S';
  return `${Math.abs(lat!).toFixed(2)}°${ns}`;
}
