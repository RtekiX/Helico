import { EventItem } from '../types/event';
import { formatShortDate, parseDateParts } from './date';

const DAY_MS = 24 * 60 * 60 * 1000;
const TRIP_GAP_DAYS = 5;

function toUtcMs(dateStr: string): number {
  const parts = parseDateParts(dateStr);
  if (!parts) return 0;
  return Date.UTC(parts.year, parts.month - 1, parts.day);
}

function diffDays(earlier: string, later: string): number {
  return Math.round((toUtcMs(later) - toUtcMs(earlier)) / DAY_MS);
}

export function formatCitiesLabel(events: EventItem[]): string {
  const unique: string[] = [];
  for (const e of events) {
    const c = e.city.trim();
    if (c && !unique.includes(c)) {
      unique.push(c);
    }
  }
  if (unique.length === 0) return '日本';
  if (unique.length === 1) return unique[0];
  if (unique.length === 2) return `${unique[0]} · ${unique[1]}`;
  return `${unique[0]} · ${unique[1]} 等${unique.length}城`;
}

/**
 * Shared chronological trip clustering helper (used by PlanScreen, JapanMapModal, YearReviewModal).
 * Sorts a copy of `events` ascending by date + startTime and groups consecutive events within `gapDays`.
 */
export function clusterEventsIntoTrips(
  events: EventItem[],
  gapDays = TRIP_GAP_DAYS
): EventItem[][] {
  if (events.length === 0) return [];
  const sorted = [...events].sort((a, b) => {
    const keyA = `${a.date} ${a.startTime || a.openTime || '23:59'}`;
    const keyB = `${b.date} ${b.startTime || b.openTime || '23:59'}`;
    return keyA.localeCompare(keyB);
  });

  const clusters: EventItem[][] = [];
  for (const item of sorted) {
    const current = clusters[clusters.length - 1];
    if (!current) {
      clusters.push([item]);
      continue;
    }
    const lastItem = current[current.length - 1];
    if (Math.abs(diffDays(lastItem.date, item.date)) <= gapDays) {
      current.push(item);
    } else {
      clusters.push([item]);
    }
  }
  return clusters;
}

export interface TimelineTripHint {
  tripEyebrow?: string;
  tripId?: string;
  isSameDayContinuation: boolean;
  startsAfterTripEnd: boolean;
  isInMultiEventTrip: boolean;
  isFirstInVisibleTrip: boolean;
  isLastInVisibleTrip: boolean;
}

/**
 * Computes subtle open-canvas trip grouping eyebrows, same-day continuation flags,
 * clickable Trip Lens IDs (matching japanGeo.ts `upcoming:${firstDate}:${clusterIdx}`),
 * and post-trip breathing gaps for each visible row in PlanScreen.
 */
export function buildTimelineTripHints(
  allUpcoming: EventItem[],
  visibleRows: EventItem[],
  heroEvent: EventItem | null
): Record<string, TimelineTripHint> {
  const hints: Record<string, TimelineTripHint> = {};
  if (visibleRows.length === 0) return hints;

  const clusters = clusterEventsIntoTrips(allUpcoming, TRIP_GAP_DAYS);
  const tripByFirstVisibleId = new Map<string, { label: string; tripId: string }>();
  const clusterIndexByEventId = new Map<string, number>();
  const multiEventClusterIds = new Set<number>();
  const visibleIds = new Set(visibleRows.map((r) => r.id));

  clusters.forEach((cluster, clusterIdx) => {
    for (const item of cluster) {
      clusterIndexByEventId.set(item.id, clusterIdx);
    }
    if (cluster.length < 2) return;
    multiEventClusterIds.add(clusterIdx);
    const firstVisible = cluster.find((item) => visibleIds.has(item.id));
    if (!firstVisible) return;
    // Skip redundant eyebrow if heroEvent already belongs to this same short trip
    if (heroEvent && cluster.some((item) => item.id === heroEvent.id)) {
      return;
    }
    const citiesLabel = formatCitiesLabel(cluster);
    const startMM = formatShortDate(cluster[0].date).monthDay;
    const endMM = formatShortDate(cluster[cluster.length - 1].date).monthDay;
    const range = startMM === endMM ? startMM : `${startMM}–${endMM}`;
    const tripId = `upcoming:${cluster[0].date}:${clusterIdx}`;
    tripByFirstVisibleId.set(firstVisible.id, {
      label: `${citiesLabel}  ${range}`,
      tripId,
    });
  });

  // Count how many visible rows belong to each multi-event cluster (so single-leftover rows aren't chained)
  const visibleCountByCluster = new Map<number, number>();
  for (const row of visibleRows) {
    const cIdx = clusterIndexByEventId.get(row.id);
    if (cIdx !== undefined && multiEventClusterIds.has(cIdx)) {
      visibleCountByCluster.set(cIdx, (visibleCountByCluster.get(cIdx) ?? 0) + 1);
    }
  }

  for (let i = 0; i < visibleRows.length; i += 1) {
    const row = visibleRows[i];
    const prev = i > 0 ? visibleRows[i - 1] : null;
    const next = i < visibleRows.length - 1 ? visibleRows[i + 1] : null;
    const prevClusterIdx = prev ? clusterIndexByEventId.get(prev.id) : undefined;
    const currClusterIdx = clusterIndexByEventId.get(row.id);
    const nextClusterIdx = next ? clusterIndexByEventId.get(next.id) : undefined;
    const startsAfterTripEnd = Boolean(
      prev &&
        prevClusterIdx !== undefined &&
        multiEventClusterIds.has(prevClusterIdx) &&
        currClusterIdx !== prevClusterIdx
    );
    const inMultiEventTrip = Boolean(
      currClusterIdx !== undefined &&
        multiEventClusterIds.has(currClusterIdx) &&
        (visibleCountByCluster.get(currClusterIdx) ?? 0) >= 2
    );
    const eyebrowMeta = tripByFirstVisibleId.get(row.id);
    hints[row.id] = {
      tripEyebrow: eyebrowMeta?.label,
      tripId: eyebrowMeta?.tripId,
      isSameDayContinuation: Boolean(prev && prev.date === row.date),
      startsAfterTripEnd,
      isInMultiEventTrip: inMultiEventTrip,
      isFirstInVisibleTrip: inMultiEventTrip && prevClusterIdx !== currClusterIdx,
      isLastInVisibleTrip: inMultiEventTrip && nextClusterIdx !== currClusterIdx,
    };
  }

  return hints;
}
