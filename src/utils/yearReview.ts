import { EventCategory, EventItem, MoodTag } from '../types/event';
import { CATEGORY_META, MOOD_META } from '../data/seed';
import { formatShortDate, parseDateParts } from './date';
import { clusterEventsIntoTrips } from './trips';

export type ReviewScope = number | 'all';

const CATEGORY_SPECTRUM_COLOR: Record<EventCategory, string> = {
  live: '#3D5482',
  exhibition: '#7D6340',
  expo: '#5A6170',
  pilgrimage: '#C44336',
  cafe: '#7A6058',
  other: '#666D7C',
};

export interface CategoryBreakdownItem {
  category: EventCategory;
  label: string;
  count: number;
  percent: number;
  color: string;
}

export interface MoodBreakdownItem {
  mood: MoodTag;
  label: string;
  symbol: string;
  count: number;
}

export interface YearReviewSummary {
  scope: ReviewScope;
  scopeLabel: string;
  totalEvents: number;
  uniqueCities: number;
  cityBreakdown: { city: string; count: number }[];
  topCity: string | null;
  topVenue: { venue: string; count: number } | null;
  tripCount: number;
  maxEventsInTrip: number;
  monthlyCounts: number[];
  peakMonthIndex: number;
  peakMonthCount: number;
  categoryBreakdown: CategoryBreakdownItem[];
  moodBreakdown: MoodBreakdownItem[];
  archetypeTitle: string;
  highlights: EventItem[];
  manifestEvents: EventItem[];
  archiveCode: string;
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
  categoryBreakdown: CategoryBreakdownItem[]
): string {
  if (totalEvents === 0) return '待启封';
  if (totalEvents <= 2) return '现场初遇';
  if (uniqueCities >= 3) return '列岛巡游';
  const top = categoryBreakdown[0];
  if (top && top.category === 'live' && top.percent >= 50) return '音浪远征';
  if (top && top.category === 'exhibition' && top.percent >= 50) {
    return '美术馆漫游';
  }
  return '巡礼札记';
}

export function buildYearReview(
  attendedEvents: EventItem[],
  scope: ReviewScope
): YearReviewSummary {
  const scoped = attendedEvents
    .filter((e) => {
      if (e.status !== 'attended') return false;
      if (scope === 'all') return true;
      return parseDateParts(e.date)?.year === scope;
    })
    .sort((a, b) => a.date.localeCompare(b.date));

  const scopeLabel = scope === 'all' ? '全部足迹' : String(scope);
  const totalEvents = scoped.length;

  const cityMap = new Map<string, number>();
  const venueMap = new Map<string, number>();
  const catMap = new Map<EventCategory, number>();
  const moodMap = new Map<MoodTag, number>();
  const monthlyCounts = Array(12).fill(0) as number[];

  for (const e of scoped) {
    const city = e.city.trim();
    if (city) cityMap.set(city, (cityMap.get(city) ?? 0) + 1);

    const venue = e.venue?.trim();
    if (venue) venueMap.set(venue, (venueMap.get(venue) ?? 0) + 1);

    catMap.set(e.category, (catMap.get(e.category) ?? 0) + 1);
    if (e.mood) moodMap.set(e.mood, (moodMap.get(e.mood) ?? 0) + 1);

    const parts = parseDateParts(e.date);
    if (parts && parts.month >= 1 && parts.month <= 12) {
      monthlyCounts[parts.month - 1] += 1;
    }
  }

  const cityBreakdown = Array.from(cityMap.entries())
    .map(([city, count]) => ({ city, count }))
    .sort((a, b) => b.count - a.count || a.city.localeCompare(b.city));

  const venueSorted = Array.from(venueMap.entries())
    .map(([venue, count]) => ({ venue, count }))
    .sort((a, b) => b.count - a.count || a.venue.localeCompare(b.venue));

  const topCity = cityBreakdown[0]?.city ?? null;
  const topVenue = venueSorted[0] ?? null;

  const trips = clusterEventsIntoTrips(scoped, 5);
  const tripCount = trips.length;
  const maxEventsInTrip = trips.reduce(
    (max, group) => Math.max(max, group.length),
    0
  );

  let peakMonthIndex = -1;
  let peakMonthCount = 0;
  for (let i = 0; i < 12; i += 1) {
    if (monthlyCounts[i] > peakMonthCount) {
      peakMonthCount = monthlyCounts[i];
      peakMonthIndex = i;
    }
  }

  const categoryBreakdown: CategoryBreakdownItem[] = Array.from(catMap.entries())
    .map(([category, count]) => ({
      category,
      label: CATEGORY_META[category].label,
      count,
      percent: totalEvents > 0 ? Math.round((count / totalEvents) * 100) : 0,
      color: CATEGORY_SPECTRUM_COLOR[category],
    }))
    .sort((a, b) => b.count - a.count);

  const moodBreakdown: MoodBreakdownItem[] = Array.from(moodMap.entries())
    .map(([mood, count]) => ({
      mood,
      label: MOOD_META[mood].label,
      symbol: MOOD_META[mood].symbol,
      count,
    }))
    .sort((a, b) => b.count - a.count);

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
    totalEvents,
    uniqueCities: cityBreakdown.length,
    cityBreakdown,
    topCity,
    topVenue,
    tripCount,
    maxEventsInTrip,
    monthlyCounts,
    peakMonthIndex,
    peakMonthCount,
    categoryBreakdown,
    moodBreakdown,
    archetypeTitle: resolveArchetype(
      totalEvents,
      cityBreakdown.length,
      categoryBreakdown
    ),
    highlights,
    manifestEvents: scoped,
    archiveCode,
  };
}

/**
 * Generates a clean, editorial plain-text summary for WeChat / Xiaohongshu / X.
 * Privacy guardrail: STRICTLY omits `event.note` and `event.seatInfo`.
 */
export function formatYearReviewShareText(summary: YearReviewSummary): string {
  const title =
    summary.scope === 'all'
      ? 'FlashGuide · 日本巡礼总录'
      : `FlashGuide · ${summary.scope} 日本巡礼年报`;

  if (summary.totalEvents === 0) {
    return `${title}\n这一页还未落印，下一场现场见。`;
  }

  const statParts = [
    `${summary.totalEvents} 场现场`,
    `${summary.uniqueCities} 座城市`,
    `${summary.tripCount} 趟远征`,
  ];
  if (summary.maxEventsInTrip >= 2) {
    statParts.push(`单趟最多连看 ${summary.maxEventsInTrip} 场`);
  }

  const metaParts: string[] = [summary.archetypeTitle];
  if (summary.topCity) metaParts.push(`最常抵达 ${summary.topCity}`);
  if (summary.topVenue && summary.topVenue.count >= 2) {
    metaParts.push(`${summary.topVenue.venue} × ${summary.topVenue.count}`);
  } else if (summary.topVenue) {
    metaParts.push(summary.topVenue.venue);
  }

  const lines = [title, statParts.join(' · '), metaParts.join(' · '), ''];

  for (const event of summary.manifestEvents) {
    const short = formatShortDate(event.date);
    const place = [event.city, event.venue].filter(Boolean).join(' / ');
    lines.push(`${short.monthDay}  ${event.title}（${place}）`);
    if (event.memoryLine?.trim()) {
      lines.push(`  「${event.memoryLine.trim()}」`);
    }
  }

  lines.push('', summary.archiveCode);
  return lines.join('\n');
}
