import { EventCategory, EventItem, MoodTag } from '../types/event';
import { CATEGORY_META, MOOD_META } from '../data/seed';
import {
  DistanceScope,
  JAPAN_MACRO_REGION_META,
  JapanMacroRegion,
  computePilgrimageDistance,
  haversineDistanceKm,
  resolveEventGeo,
} from '../data/japanGeo';
import { formatShortDate, parseDateParts } from './date';
import { clusterEventsIntoTrips, formatCitiesLabel } from './trips';
import { extractSeriesTags, normalizeVenueName } from './venueNormalize';

export type ReviewScope = number | 'all';
export type SeasonKey = 'spring' | 'summer' | 'autumn' | 'winter';
export type ChronicleGroupMode = 'month' | 'trip';
export type EventLedgerRole = 'core' | 'transit' | 'sightseeing';

export function resolveEventLedgerRole(event: EventItem): EventLedgerRole {
  if (event.category === 'flight') return 'transit';
  if (
    event.category === 'pilgrimage' &&
    /(?:観光|观光|东大寺|兴福寺|東大寺|興福寺)/i.test(
      `${event.title} ${event.venue ?? ''}`
    )
  ) {
    return 'sightseeing';
  }
  return 'core';
}

export interface StreakStat {
  days: number;
  eventCount: number;
  startDate: string;
  endDate: string;
  dateRange: string;
  cityLabel: string;
}

export interface SeriesAffinityItem {
  label: string;
  count: number;
  cities: string[];
}

export interface OverseasCitySummary {
  key: string;
  label: string;
  count: number;
}

const CATEGORY_ORDER_TIE: EventCategory[] = [
  'live',
  'exhibition',
  'expo',
  'pilgrimage',
  'cafe',
  'flight',
  'other',
];

const CATEGORY_SPECTRUM_COLOR: Record<EventCategory, string> = {
  live: '#3D5482',
  exhibition: '#7D6340',
  expo: '#5A6170',
  pilgrimage: '#C44336',
  cafe: '#7A6058',
  flight: '#3D5482',
  other: '#666D7C',
};

const SEASON_META: { key: SeasonKey; label: string; monthsLabel: string }[] = [
  { key: 'spring', label: '春', monthsLabel: '3–5月' },
  { key: 'summer', label: '夏', monthsLabel: '6–8月' },
  { key: 'autumn', label: '秋', monthsLabel: '9–11月' },
  { key: 'winter', label: '冬', monthsLabel: '12–2月' },
];

export interface RegionCoverageItem {
  region: JapanMacroRegion;
  label: string;
  count: number;
  cities: string[];
}

export interface LongestTripStat {
  tripId: string;
  label: string;
  dateRange: string;
  eventCount: number;
  spanDays: number;
  cityCount: number;
  distanceKm: number;
}

export interface SeasonStat {
  key: SeasonKey;
  label: string;
  monthsLabel: string;
  count: number;
  percent: number;
}

export interface MonthlyStat {
  month: number;
  shortLabel: string;
  count: number;
  ratio: number;
  isPeak: boolean;
}

export interface CadenceStat {
  weekendCount: number;
  weekdayCount: number;
  weekendPercent: number;
  activeDaysCount: number;
  sameDayDoubleCount: number;
  activeSpanDays: number;
  firstEventDate: string | null;
  lastEventDate: string | null;
}

export interface CityStatItem {
  key: string;
  city: string;
  count: number;
  percent: number;
  macroRegion: JapanMacroRegion | null;
  topVenue: string | null;
}

export interface VenueStatItem {
  venue: string;
  city: string;
  count: number;
  percent: number;
  categories: EventCategory[];
}

export interface CategoryBreakdownItem {
  category: EventCategory;
  label: string;
  count: number;
  percent: number;
  color: string;
  isTop: boolean;
}

export interface MoodBreakdownItem {
  mood: MoodTag;
  label: string;
  symbol: string;
  count: number;
  percent: number;
}

export interface ChronicleEventItem {
  event: EventItem;
  date: string;
  month: number;
  monthKey: string;
  monthDay: string;
  weekday: string;
  isWeekend: boolean;
  cityKey: string;
  cityLabel: string;
  venue: string | null;
  category: EventCategory;
  categoryLabel: string;
  categoryColor: string;
  mood: MoodTag | null;
  moodLabel: string | null;
  moodSymbol: string | null;
  memoryLine: string | null;
  tripId: string;
  tripIndex: number;
  tripLabel: string;
  tripDateRange: string;
  tripDistanceKm: number;
  isMultiEventTrip: boolean;
}

export interface ChronicleGroup {
  key: string;
  title: string;
  subtitle: string;
  count: number;
  distanceKm?: number;
  items: ChronicleEventItem[];
}

export interface ChronicleFilter {
  cityKey?: string | null;
  category?: EventCategory | null;
}

export interface YearReviewSummary {
  scope: ReviewScope;
  scopeLabel: string;
  archiveCode: string;
  archetypeTitle: string;

  totalEvents: number;
  flightCount: number;
  sightseeingCount: number;
  uniqueCities: number;
  japanCityCount: number;
  overseasCityCount: number;
  overseasCities: OverseasCitySummary[];
  tripCount: number;
  maxEventsInTrip: number;
  longestTrip: LongestTripStat | null;
  longestStreak: StreakStat | null;
  seriesAffinity: SeriesAffinityItem[];
  totalDistanceKm: number;
  inTripDistanceKm: number;
  distanceScope: DistanceScope;
  unresolvedCityCount: number;
  regionsCovered: RegionCoverageItem[];
  regionsCoveredCount: number;
  totalJapanRegions: 7;

  seasons: SeasonStat[];
  peakSeasons: SeasonKey[];
  monthlyCounts: number[];
  monthlyStats: MonthlyStat[];
  activeMonthsCount: number;
  peakMonthIndex: number;
  peakMonthCount: number;
  peakMonths: number[];
  cadence: CadenceStat;

  cityBreakdown: CityStatItem[];
  topCity: string | null;
  topVenue: { venue: string; count: number } | null;
  topVenues: VenueStatItem[];
  categoryBreakdown: CategoryBreakdownItem[];
  dominantCategories: CategoryBreakdownItem[];
  isCategoryTied: boolean;
  moodBreakdown: MoodBreakdownItem[];
  moodTaggedCount: number;

  highlights: EventItem[];
  manifestEvents: EventItem[];
  chronicleEvents: ChronicleEventItem[];
  chronicleByMonth: ChronicleGroup[];
  chronicleByTrip: ChronicleGroup[];
  availableCityFilters: { key: string; label: string; count: number }[];
  availableCategoryFilters: {
    category: EventCategory;
    label: string;
    count: number;
  }[];
}

export function allocatePercentages(counts: number[]): number[] {
  const total = counts.reduce((sum, n) => sum + n, 0);
  if (total === 0) return counts.map(() => 0);

  const exact = counts.map((c) => (c / total) * 100);
  const floors = exact.map((val) => Math.floor(val));
  let remainder = 100 - floors.reduce((sum, f) => sum + f, 0);

  const order = exact
    .map((val, idx) => ({ idx, frac: val - floors[idx] }))
    .sort((a, b) => b.frac - a.frac || a.idx - b.idx);

  for (let i = 0; i < order.length && remainder > 0; i += 1) {
    floors[order[i].idx] += 1;
    remainder -= 1;
  }
  return floors;
}

function getSeasonForMonth(month: number): SeasonKey {
  if (month >= 3 && month <= 5) return 'spring';
  if (month >= 6 && month <= 8) return 'summer';
  if (month >= 9 && month <= 11) return 'autumn';
  return 'winter';
}

function diffDaysUtc(earlier: string, later: string): number {
  const p1 = parseDateParts(earlier);
  const p2 = parseDateParts(later);
  if (!p1 || !p2) return 0;
  return Math.max(
    0,
    Math.round(
      (Date.UTC(p2.year, p2.month - 1, p2.day) -
        Date.UTC(p1.year, p1.month - 1, p1.day)) /
        86_400_000
    )
  );
}

function isWeekendDate(dateStr: string): boolean {
  const p = parseDateParts(dateStr);
  if (!p) return false;
  const dow = new Date(Date.UTC(p.year, p.month - 1, p.day)).getUTCDay();
  return dow === 0 || dow === 6;
}

function normalizeCityBucket(eventOrCity: EventItem | string) {
  const rawCity = typeof eventOrCity === 'string' ? eventOrCity : eventOrCity.city;
  const geo =
    typeof eventOrCity === 'string'
      ? resolveEventGeo({ city: eventOrCity })
      : resolveEventGeo(eventOrCity);
  if (geo) return { key: geo.key, label: geo.label, geo };
  const trimmed = rawCity.trim();
  if (trimmed) return { key: `custom:${trimmed}`, label: trimmed, geo: null };
  return { key: 'unknown', label: '未标注', geo: null };
}

function scoreHighlight(event: EventItem): number {
  let score = 0;
  if (event.photoUri) score += 10;
  if (event.memoryLine?.trim()) score += 6;
  if (event.mood === 'epic' || event.mood === 'again') score += 3;
  else if (event.mood) score += 1;
  return score;
}

function resolveArchetype(
  totalEvents: number,
  uniqueCities: number,
  categoryBreakdown: CategoryBreakdownItem[],
  isCategoryTied: boolean
): string {
  if (totalEvents === 0) return '待启封';
  if (totalEvents <= 2) return isCategoryTied ? '双栖初遇' : '现场初遇';
  if (uniqueCities >= 3) return '列岛巡游';
  if (isCategoryTied) return '多元巡礼';
  const top = categoryBreakdown[0];
  if (top && top.category === 'live' && top.percent >= 50) return '音浪远征';
  if (top && top.category === 'exhibition' && top.percent >= 50) {
    return '美术馆漫游';
  }
  return '巡礼札记';
}

function buildChronicleGroups(
  items: ChronicleEventItem[],
  scope: ReviewScope
): { byMonth: ChronicleGroup[]; byTrip: ChronicleGroup[] } {
  // Month groups (newest first for natural chronicle reading)
  const monthMap = new Map<string, ChronicleEventItem[]>();
  const desc = [...items].sort((a, b) => b.date.localeCompare(a.date));
  for (const item of desc) {
    const arr = monthMap.get(item.monthKey);
    if (arr) arr.push(item);
    else monthMap.set(item.monthKey, [item]);
  }
  const byMonth: ChronicleGroup[] = Array.from(monthMap.entries()).map(
    ([monthKey, groupItems]) => {
      const [yStr, mStr] = monthKey.split('-');
      const mNum = Number(mStr);
      const cityCount = new Set(
        groupItems.map((g) => g.cityKey).filter((k) => k !== 'unknown')
      ).size;
      return {
        key: `m-${monthKey}`,
        title: scope === 'all' ? `${yStr}年${mNum}月` : `${mNum}月`,
        subtitle:
          cityCount >= 2
            ? `${groupItems.length} 场 · ${cityCount} 城`
            : `${groupItems.length} 场`,
        count: groupItems.length,
        items: groupItems,
      };
    }
  );

  // Trip groups (newest first)
  const tripMap = new Map<string, ChronicleEventItem[]>();
  for (const item of desc) {
    const arr = tripMap.get(item.tripId);
    if (arr) arr.push(item);
    else tripMap.set(item.tripId, [item]);
  }
  const byTrip: ChronicleGroup[] = Array.from(tripMap.entries()).map(
    ([tripId, groupItems]) => {
      const ordered = [...groupItems].sort((a, b) =>
        a.date.localeCompare(b.date)
      );
      const sample = ordered[0];
      const dist = sample.tripDistanceKm;
      const metaParts = [sample.tripDateRange, `${ordered.length} 场`];
      if (dist > 0) metaParts.push(`${dist} km`);
      return {
        key: `t-${tripId}`,
        title: sample.tripLabel,
        subtitle: metaParts.join(' · '),
        count: ordered.length,
        distanceKm: dist,
        items: ordered,
      };
    }
  );

  return { byMonth, byTrip };
}

export function filterChronicle(
  items: ChronicleEventItem[],
  filter: ChronicleFilter,
  scope: ReviewScope
): {
  items: ChronicleEventItem[];
  byMonth: ChronicleGroup[];
  byTrip: ChronicleGroup[];
} {
  const filtered = items.filter((item) => {
    if (filter.cityKey && item.cityKey !== filter.cityKey) return false;
    if (filter.category && item.category !== filter.category) return false;
    return true;
  });
  const { byMonth, byTrip } = buildChronicleGroups(filtered, scope);
  return { items: filtered, byMonth, byTrip };
}

export function getAvailableReviewYears(attendedEvents: EventItem[]): number[] {
  const years = new Set<number>();
  for (const e of attendedEvents) {
    if (e.status !== 'attended') continue;
    const p = parseDateParts(e.date);
    if (p?.year) years.add(p.year);
  }
  return Array.from(years).sort((a, b) => b - a);
}

export function buildYearReview(
  attendedEvents: EventItem[],
  scope: ReviewScope
): YearReviewSummary {
  const allScoped = attendedEvents
    .filter((e) => {
      if (e.status !== 'attended') return false;
      if (scope === 'all') return true;
      return parseDateParts(e.date)?.year === scope;
    })
    .sort((a, b) => a.date.localeCompare(b.date));

  const coreScoped = allScoped.filter((e) => resolveEventLedgerRole(e) === 'core');
  const transitScoped = allScoped.filter(
    (e) => resolveEventLedgerRole(e) === 'transit'
  );
  const sightseeingScoped = allScoped.filter(
    (e) => resolveEventLedgerRole(e) === 'sightseeing'
  );
  const placeScoped = allScoped.filter(
    (e) => resolveEventLedgerRole(e) !== 'transit'
  );
  const scoped = coreScoped;

  const scopeLabel = scope === 'all' ? '全部足迹' : String(scope);
  const totalEvents = coreScoped.length;
  const flightCount = transitScoped.length;
  const sightseeingCount = sightseeingScoped.length;

  // Use all records for trip skeleton clustering (so flights link multi-day trips),
  // while counting ONLY core shows inside `longestTrip.eventCount` / `maxEventsInTrip`.
  const allTrips = clusterEventsIntoTrips(allScoped, 5);
  const trips = allTrips.filter((t) =>
    t.some((ev) => resolveEventLedgerRole(ev) === 'core')
  );
  const tripCount = trips.length;

  const distance = computePilgrimageDistance(placeScoped, allTrips);

  // Per-trip metadata lookup
  const tripMetaByEventId = new Map<
    string,
    {
      tripId: string;
      tripIndex: number;
      tripLabel: string;
      tripDateRange: string;
      tripDistanceKm: number;
      isMultiEventTrip: boolean;
    }
  >();
  let longestTrip: LongestTripStat | null = null;
  let maxEventsInTrip = 0;

  trips.forEach((trip, idx) => {
    const firstDate = trip[0].date;
    const lastDate = trip[trip.length - 1].date;
    const startMM = formatShortDate(firstDate).monthDay;
    const endMM = formatShortDate(lastDate).monthDay;
    const dateRange = startMM === endMM ? startMM : `${startMM}–${endMM}`;
    const spanDays = diffDaysUtc(firstDate, lastDate) + 1;

    const citiesInTrip = new Set<string>();
    let rawTripKm = 0;
    let prevGeo = null;
    for (const ev of trip) {
      const nb = normalizeCityBucket(ev);
      if (nb.key !== 'unknown') citiesInTrip.add(nb.key);
      if (nb.geo) {
        if (prevGeo && prevGeo.key !== nb.geo.key) {
          rawTripKm += haversineDistanceKm(prevGeo, nb.geo);
        }
        prevGeo = nb.geo;
      }
    }
    const tripCoreEvents = trip.filter(
      (ev) => resolveEventLedgerRole(ev) === 'core'
    );
    const coreCountInTrip = tripCoreEvents.length;
    const tripDistanceKm = Math.round(rawTripKm);
    const citiesTitle = formatCitiesLabel(
      trip.filter((ev) => resolveEventLedgerRole(ev) !== 'transit')
    );
    const tripId = `trip-${idx}-${firstDate}`;
    const tripLabel =
      coreCountInTrip >= 2
        ? `${citiesTitle} · ${coreCountInTrip}场`
        : citiesTitle;

    for (const ev of trip) {
      tripMetaByEventId.set(ev.id, {
        tripId,
        tripIndex: idx + 1,
        tripLabel,
        tripDateRange: dateRange,
        tripDistanceKm,
        isMultiEventTrip: coreCountInTrip >= 2,
      });
    }

    if (coreCountInTrip > maxEventsInTrip) maxEventsInTrip = coreCountInTrip;

    const candidate: LongestTripStat = {
      tripId,
      label: `${citiesTitle} ${dateRange}`,
      dateRange,
      eventCount: coreCountInTrip,
      spanDays,
      cityCount: citiesInTrip.size,
      distanceKm: tripDistanceKm,
    };

    if (
      !longestTrip ||
      candidate.eventCount > longestTrip.eventCount ||
      (candidate.eventCount === longestTrip.eventCount &&
        candidate.spanDays > longestTrip.spanDays) ||
      (candidate.eventCount === longestTrip.eventCount &&
        candidate.spanDays === longestTrip.spanDays &&
        candidate.distanceKm > longestTrip.distanceKm)
    ) {
      longestTrip = candidate;
    }
  });

  // Aggregations
  // visitedCityBuckets: all non-flight destinations (core + sightseeing) for uniqueCities / map counts
  const visitedCityBuckets = new Map<
    string,
    { label: string; macroRegion: JapanMacroRegion | null }
  >();
  // cityBuckets: core shows ONLY for X 场 · Y% ranking & chronicle filter pills (zero empty 奈良 pill!)
  const cityBuckets = new Map<
    string,
    {
      label: string;
      count: number;
      macroRegion: JapanMacroRegion | null;
      venueCounts: Map<string, number>;
    }
  >();
  const regionMap = new Map<
    JapanMacroRegion,
    { count: number; cities: Set<string> }
  >();
  const venueMap = new Map<
    string,
    { displayName: string; count: number; city: string; cats: Set<EventCategory> }
  >();
  const seriesMap = new Map<string, { count: number; cities: Set<string> }>();
  const overseasMap = new Map<string, { label: string; count: number }>();
  const catMap = new Map<EventCategory, number>();
  const moodMap = new Map<MoodTag, number>();
  const monthlyCounts = Array(12).fill(0) as number[];
  const seasonCounts: Record<SeasonKey, number> = {
    spring: 0,
    summer: 0,
    autumn: 0,
    winter: 0,
  };
  const dateCounts = new Map<string, number>();
  let weekendCount = 0;

  // Visited cities & regions cover core + sightseeing (excluding flights)
  for (const e of placeScoped) {
    const nb = normalizeCityBucket(e);
    if (nb.key !== 'unknown') {
      if (!visitedCityBuckets.has(nb.key)) {
        visitedCityBuckets.set(nb.key, {
          label: nb.label,
          macroRegion: nb.geo?.macroRegion ?? null,
        });
      }
      if (nb.geo?.scope === 'overseas') {
        const oc = overseasMap.get(nb.key) ?? { label: nb.label, count: 0 };
        oc.count += 1;
        overseasMap.set(nb.key, oc);
      } else if (nb.geo?.macroRegion) {
        const rm = regionMap.get(nb.geo.macroRegion) ?? {
          count: 0,
          cities: new Set<string>(),
        };
        rm.count += 1;
        rm.cities.add(nb.label);
        regionMap.set(nb.geo.macroRegion, rm);
      }
    }
  }

  // Shows/cities breakdown/categories/venues/cadence/series cover ONLY core events
  for (const e of coreScoped) {
    const nb = normalizeCityBucket(e);
    if (nb.key !== 'unknown') {
      let cb = cityBuckets.get(nb.key);
      if (!cb) {
        cb = {
          label: nb.label,
          count: 0,
          macroRegion: nb.geo?.macroRegion ?? null,
          venueCounts: new Map(),
        };
        cityBuckets.set(nb.key, cb);
      }
      cb.count += 1;
      const nvCity = normalizeVenueName(e.venue);
      if (nvCity) {
        cb.venueCounts.set(
          nvCity.displayName,
          (cb.venueCounts.get(nvCity.displayName) ?? 0) + 1
        );
      }
    }
    const nv = normalizeVenueName(e.venue);
    if (nv) {
      const vm = venueMap.get(nv.key) ?? {
        displayName: nv.displayName,
        count: 0,
        city: nb.label,
        cats: new Set<EventCategory>(),
      };
      vm.count += 1;
      vm.cats.add(e.category);
      venueMap.set(nv.key, vm);
    }

    for (const tag of extractSeriesTags(e.title)) {
      const sm = seriesMap.get(tag) ?? { count: 0, cities: new Set<string>() };
      sm.count += 1;
      if (nb.label && nb.key !== 'unknown') sm.cities.add(nb.label);
      seriesMap.set(tag, sm);
    }

    catMap.set(e.category, (catMap.get(e.category) ?? 0) + 1);
    if (e.mood) moodMap.set(e.mood, (moodMap.get(e.mood) ?? 0) + 1);

    const parts = parseDateParts(e.date);
    if (parts && parts.month >= 1 && parts.month <= 12) {
      monthlyCounts[parts.month - 1] += 1;
      seasonCounts[getSeasonForMonth(parts.month)] += 1;
    }
    dateCounts.set(e.date, (dateCounts.get(e.date) ?? 0) + 1);
    if (isWeekendDate(e.date)) weekendCount += 1;
  }

  // Consecutive calendar-day streak across core events (>= 2 days)
  const uniqueCoreDates = Array.from(dateCounts.keys()).sort();
  let longestStreak: StreakStat | null = null;
  let runStartIdx = 0;
  for (let i = 0; i < uniqueCoreDates.length; i += 1) {
    const isEnd =
      i === uniqueCoreDates.length - 1 ||
      diffDaysUtc(uniqueCoreDates[i], uniqueCoreDates[i + 1]) !== 1;
    if (isEnd) {
      const runLen = i - runStartIdx + 1;
      if (runLen >= 2) {
        const sDate = uniqueCoreDates[runStartIdx];
        const eDate = uniqueCoreDates[i];
        const evInRun = coreScoped.filter(
          (ev) => ev.date >= sDate && ev.date <= eDate
        );
        const startMM = formatShortDate(sDate).monthDay;
        const endMM = formatShortDate(eDate).monthDay;
        const cand: StreakStat = {
          days: runLen,
          eventCount: evInRun.length,
          startDate: sDate,
          endDate: eDate,
          dateRange: startMM === endMM ? startMM : `${startMM}–${endMM}`,
          cityLabel: formatCitiesLabel(evInRun),
        };
        if (
          !longestStreak ||
          cand.days > longestStreak.days ||
          (cand.days === longestStreak.days &&
            cand.eventCount > longestStreak.eventCount)
        ) {
          longestStreak = cand;
        }
      }
      runStartIdx = i + 1;
    }
  }

  const overseasCities: OverseasCitySummary[] = Array.from(overseasMap.entries())
    .map(([key, v]) => ({ key, label: v.label, count: v.count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));

  const japanCityCount = Array.from(visitedCityBuckets.values()).filter(
    (c) => c.macroRegion !== null
  ).length;
  const overseasCityCount = overseasCities.length;

  const seriesAffinity: SeriesAffinityItem[] = Array.from(seriesMap.entries())
    .filter(([, v]) => v.count >= 2)
    .map(([label, v]) => ({
      label,
      count: v.count,
      cities: Array.from(v.cities),
    }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
    .slice(0, 3);

  const rawCityList = Array.from(cityBuckets.entries())
    .map(([key, v]) => {
      const topVenueEntry = Array.from(v.venueCounts.entries()).sort(
        (a, b) => b[1] - a[1]
      )[0];
      return {
        key,
        city: v.label,
        count: v.count,
        macroRegion: v.macroRegion,
        topVenue: topVenueEntry?.[0] ?? null,
      };
    })
    .sort((a, b) => b.count - a.count || a.city.localeCompare(b.city));
  const coreCityTotal = rawCityList.reduce((sum, c) => sum + c.count, 0);
  const cityBreakdown: CityStatItem[] = rawCityList.map((c) => ({
    ...c,
    percent: coreCityTotal > 0 ? Math.round((c.count / coreCityTotal) * 100) : 0,
  }));

  const regionsCovered: RegionCoverageItem[] = Array.from(regionMap.entries())
    .map(([region, v]) => ({
      region,
      label: JAPAN_MACRO_REGION_META[region].label,
      count: v.count,
      cities: Array.from(v.cities),
    }))
    .sort(
      (a, b) =>
        JAPAN_MACRO_REGION_META[a.region].order -
        JAPAN_MACRO_REGION_META[b.region].order
    );

  const venueSorted = Array.from(venueMap.entries())
    .map(([, v]) => {
      const bestCatIdx = Math.min(
        ...Array.from(v.cats).map((c) => CATEGORY_ORDER_TIE.indexOf(c))
      );
      return {
        venue: v.displayName,
        city: v.city,
        count: v.count,
        percent: totalEvents > 0 ? Math.round((v.count / totalEvents) * 100) : 0,
        categories: Array.from(v.cats),
        bestCatIdx,
      };
    })
    .sort(
      (a, b) =>
        b.count - a.count ||
        a.bestCatIdx - b.bestCatIdx ||
        a.venue.localeCompare(b.venue)
    )
    .map(({ bestCatIdx: _drop, ...rest }) => rest);

  const topVenues = venueSorted.slice(0, 3);
  const topVenue = topVenues[0]
    ? { venue: topVenues[0].venue, count: topVenues[0].count }
    : null;

  const rawCats = Array.from(catMap.entries())
    .map(([category, count]) => ({ category, count }))
    .sort(
      (a, b) =>
        b.count - a.count ||
        CATEGORY_ORDER_TIE.indexOf(a.category) -
          CATEGORY_ORDER_TIE.indexOf(b.category)
    );
  const maxCatCount = rawCats[0]?.count ?? 0;
  const categoryBreakdown: CategoryBreakdownItem[] = rawCats.map((c) => ({
    category: c.category,
    label: CATEGORY_META[c.category].label,
    count: c.count,
    percent: totalEvents > 0 ? Math.round((c.count / totalEvents) * 100) : 0,
    color: CATEGORY_SPECTRUM_COLOR[c.category],
    isTop: c.count === maxCatCount && maxCatCount > 0,
  }));
  const dominantCategories = categoryBreakdown.filter((c) => c.isTop);
  const isCategoryTied = dominantCategories.length > 1;

  const rawMoods = Array.from(moodMap.entries())
    .map(([mood, count]) => ({ mood, count }))
    .sort((a, b) => b.count - a.count || a.mood.localeCompare(b.mood));
  const moodTaggedCount = rawMoods.reduce((s, m) => s + m.count, 0);
  const moodBreakdown: MoodBreakdownItem[] = rawMoods.map((m) => ({
    mood: m.mood,
    label: MOOD_META[m.mood].label,
    symbol: MOOD_META[m.mood].symbol,
    count: m.count,
    percent:
      moodTaggedCount > 0 ? Math.round((m.count / moodTaggedCount) * 100) : 0,
  }));

  const seasonPercents = allocatePercentages(
    SEASON_META.map((s) => seasonCounts[s.key])
  );
  const seasons: SeasonStat[] = SEASON_META.map((s, i) => ({
    ...s,
    count: seasonCounts[s.key],
    percent: seasonPercents[i],
  }));
  const maxSeasonVal = Math.max(0, ...seasons.map((s) => s.count));
  const peakSeasons: SeasonKey[] =
    maxSeasonVal > 0
      ? seasons.filter((s) => s.count === maxSeasonVal).map((s) => s.key)
      : [];

  let peakMonthCount = 0;
  for (const c of monthlyCounts) {
    if (c > peakMonthCount) peakMonthCount = c;
  }
  const peakMonths: number[] =
    peakMonthCount > 0
      ? monthlyCounts
          .map((c, idx) => (c === peakMonthCount ? idx + 1 : -1))
          .filter((m) => m > 0)
      : [];
  const peakMonthIndex = peakMonths.length > 0 ? peakMonths[0] - 1 : -1;
  const activeMonthsCount = monthlyCounts.filter((c) => c > 0).length;
  const monthlyStats: MonthlyStat[] = monthlyCounts.map((count, idx) => ({
    month: idx + 1,
    shortLabel: `${idx + 1}月`,
    count,
    ratio: peakMonthCount > 0 ? count / peakMonthCount : 0,
    isPeak: peakMonthCount > 0 && count === peakMonthCount,
  }));

  const sameDayDoubleCount = Array.from(dateCounts.values()).filter(
    (c) => c >= 2
  ).length;
  const firstEventDate = scoped[0]?.date ?? null;
  const lastEventDate = scoped[scoped.length - 1]?.date ?? null;
  const cadence: CadenceStat = {
    weekendCount,
    weekdayCount: totalEvents - weekendCount,
    weekendPercent:
      totalEvents > 0 ? Math.round((weekendCount / totalEvents) * 100) : 0,
    activeDaysCount: dateCounts.size,
    sameDayDoubleCount,
    activeSpanDays:
      totalEvents === 0
        ? 0
        : totalEvents === 1 || !firstEventDate || !lastEventDate
          ? 1
          : diffDaysUtc(firstEventDate, lastEventDate) + 1,
    firstEventDate,
    lastEventDate,
  };

  // Untruncated chronicle items
  const chronicleEvents: ChronicleEventItem[] = scoped.map((ev) => {
    const short = formatShortDate(ev.date);
    const parts = parseDateParts(ev.date);
    const month = parts?.month ?? 1;
    const year = parts?.year ?? 2026;
    const nb = normalizeCityBucket(ev.city);
    const moodMeta = ev.mood ? MOOD_META[ev.mood] : null;
    const tm = tripMetaByEventId.get(ev.id)!;
    return {
      event: ev,
      date: ev.date,
      month,
      monthKey: `${year}-${String(month).padStart(2, '0')}`,
      monthDay: short.monthDay,
      weekday: short.weekday,
      isWeekend: isWeekendDate(ev.date),
      cityKey: nb.key,
      cityLabel: nb.label,
      venue: ev.venue?.trim() || null,
      category: ev.category,
      categoryLabel: CATEGORY_META[ev.category].label,
      categoryColor: CATEGORY_SPECTRUM_COLOR[ev.category],
      mood: ev.mood ?? null,
      moodLabel: moodMeta?.label ?? null,
      moodSymbol: moodMeta?.symbol ?? null,
      memoryLine: ev.memoryLine?.trim() || null,
      tripId: tm.tripId,
      tripIndex: tm.tripIndex,
      tripLabel: tm.tripLabel,
      tripDateRange: tm.tripDateRange,
      tripDistanceKm: tm.tripDistanceKm,
      isMultiEventTrip: tm.isMultiEventTrip,
    };
  });

  const { byMonth: chronicleByMonth, byTrip: chronicleByTrip } =
    buildChronicleGroups(chronicleEvents, scope);

  const highlights = [...scoped]
    .sort((a, b) => {
      const diff = scoreHighlight(b) - scoreHighlight(a);
      if (diff !== 0) return diff;
      return b.date.localeCompare(a.date);
    })
    .slice(0, 3);

  const codeScope = scope === 'all' ? 'ALL' : String(scope);
  const archiveCode = `FG-${codeScope}-JP-${String(totalEvents).padStart(3, '0')}`;

  return {
    scope,
    scopeLabel,
    archiveCode,
    archetypeTitle: resolveArchetype(
      totalEvents,
      visitedCityBuckets.size,
      categoryBreakdown,
      isCategoryTied
    ),
    totalEvents,
    flightCount,
    sightseeingCount,
    uniqueCities: visitedCityBuckets.size,
    japanCityCount,
    overseasCityCount,
    overseasCities,
    tripCount,
    maxEventsInTrip,
    longestTrip,
    longestStreak,
    seriesAffinity,
    totalDistanceKm: distance.totalDistanceKm,
    inTripDistanceKm: distance.inTripDistanceKm,
    distanceScope: distance.distanceScope,
    unresolvedCityCount: distance.unresolvedCityCount,
    regionsCovered,
    regionsCoveredCount: regionsCovered.length,
    totalJapanRegions: 7,
    seasons,
    peakSeasons,
    monthlyCounts,
    monthlyStats,
    activeMonthsCount,
    peakMonthIndex,
    peakMonthCount,
    peakMonths,
    cadence,
    cityBreakdown,
    topCity: cityBreakdown[0]?.city ?? null,
    topVenue,
    topVenues,
    categoryBreakdown,
    dominantCategories,
    isCategoryTied,
    moodBreakdown,
    moodTaggedCount,
    highlights,
    manifestEvents: scoped,
    chronicleEvents,
    chronicleByMonth,
    chronicleByTrip,
    availableCityFilters: cityBreakdown.map((c) => ({
      key: c.key,
      label: c.city,
      count: c.count,
    })),
    availableCategoryFilters: categoryBreakdown.map((c) => ({
      category: c.category,
      label: c.label,
      count: c.count,
    })),
  };
}

/**
 * Generates an editorial plain-text annual chronicle for sharing.
 * Privacy guardrail: STRICTLY omits `event.note` and `event.seatInfo`.
 */
export function formatYearReviewShareText(summary: YearReviewSummary): string {
  const title =
    summary.scope === 'all'
      ? 'FlashGuide · 日本巡礼总录'
      : `FlashGuide · ${summary.scope} 日本巡礼年鉴`;

  if (summary.totalEvents === 0) {
    return `${title}\n这一页还未落印，下一场现场见。`;
  }

  const statParts = [
    `${summary.totalEvents} 场现场`,
    summary.overseasCityCount > 0
      ? `${summary.uniqueCities} 座城市（日本 ${summary.japanCityCount} · 海外 ${summary.overseasCityCount}）`
      : `${summary.uniqueCities} 座城市（${summary.regionsCoveredCount}/7 大区）`,
    `${summary.tripCount} 趟远征`,
  ];
  if (summary.distanceScope === 'cross_city') {
    statParts.push(`跨城约 ${summary.totalDistanceKm.toLocaleString('en-US')} km`);
  }
  if (summary.longestStreak && summary.longestStreak.days >= 2) {
    statParts.push(`最长连战 ${summary.longestStreak.days} 天`);
  } else if (summary.maxEventsInTrip >= 2) {
    statParts.push(`单趟连看 ${summary.maxEventsInTrip} 场`);
  }

  const metaParts: string[] = [summary.archetypeTitle];
  if (summary.peakMonths.length === 1 && summary.peakMonthCount >= 2) {
    metaParts.push(`高峰 ${summary.peakMonths[0]}月`);
  }
  if (summary.isCategoryTied && summary.dominantCategories.length >= 2) {
    metaParts.push(
      `主力 ${summary.dominantCategories.map((c) => c.label).join(' / ')} 并列`
    );
  } else if (summary.categoryBreakdown[0]) {
    metaParts.push(
      `主力 ${summary.categoryBreakdown[0].label} ${summary.categoryBreakdown[0].percent}%`
    );
  }
  if (summary.topCity) metaParts.push(`最常抵达 ${summary.topCity}`);
  if (summary.topVenue && summary.topVenue.count >= 2) {
    metaParts.push(`${summary.topVenue.venue} ×${summary.topVenue.count}`);
  }
  if (summary.seriesAffinity.length > 0) {
    metaParts.push(
      summary.seriesAffinity.map((s) => `${s.label} ×${s.count}`).join(' / ')
    );
  }

  const lines: string[] = [title, statParts.join(' · '), metaParts.join(' · ')];
  if (summary.flightCount > 0 || summary.sightseeingCount > 0) {
    const extra: string[] = [];
    if (summary.flightCount > 0) extra.push(`${summary.flightCount} 趟航班`);
    if (summary.sightseeingCount > 0) extra.push(`${summary.sightseeingCount} 次观光`);
    lines.push(`另录 ${extra.join(' · ')}（不计入现场数）`);
  }
  lines.push('');

  // Full chronological month-grouped activity chronicle (zero truncation)
  for (const group of summary.chronicleByMonth) {
    lines.push(`[${group.title} · ${group.count}场]`);
    for (const item of group.items) {
      const place = [item.cityLabel, item.venue].filter(Boolean).join(' / ');
      const moodTail = item.moodSymbol ? ` ${item.moodSymbol}` : '';
      lines.push(
        `${item.monthDay} ${item.weekday} · [${item.categoryLabel}] ${item.event.title}（${place}）${moodTail}`
      );
      if (item.memoryLine) {
        lines.push(`  「${item.memoryLine}」`);
      }
    }
    lines.push('');
  }

  lines.push(summary.archiveCode);
  return lines.join('\n');
}
