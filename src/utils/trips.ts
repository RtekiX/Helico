import { EventItem } from '../types/event';
import { formatShortDate, parseDateParts } from './date';

const DAY_MS = 24 * 60 * 60 * 1000;
const TRIP_GAP_DAYS = 5;

export interface UpcomingSection {
  key: string;
  kind: 'trip' | 'month';
  title: string;
  meta?: string;
  items: EventItem[];
}

function toUtcMs(dateStr: string): number {
  const parts = parseDateParts(dateStr);
  if (!parts) return 0;
  return Date.UTC(parts.year, parts.month - 1, parts.day);
}

function diffDays(earlier: string, later: string): number {
  return Math.round((toUtcMs(later) - toUtcMs(earlier)) / DAY_MS);
}

function formatCitiesLabel(events: EventItem[]): string {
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
  return `${unique[0]} · ${unique[1]}`;
}

/**
 * Groups sorted upcoming events automatically:
 * - Consecutive events within <= 5 days form a "trip" section when cluster size >= 2.
 * - Isolated events fall back to clean YYYY年M月 sections.
 */
export function buildUpcomingSections(
  allUpcoming: EventItem[],
  heroEventId?: string | null
): UpcomingSection[] {
  if (allUpcoming.length === 0) return [];

  const clusters: EventItem[][] = [];
  for (const item of allUpcoming) {
    const current = clusters[clusters.length - 1];
    if (!current) {
      clusters.push([item]);
      continue;
    }
    const lastItem = current[current.length - 1];
    const gap = Math.abs(diffDays(lastItem.date, item.date));
    if (gap <= TRIP_GAP_DAYS) {
      current.push(item);
    } else {
      clusters.push([item]);
    }
  }

  const sections: UpcomingSection[] = [];
  let pendingMonthSection: UpcomingSection | null = null;
  let pendingMonthKey: string | null = null;

  const flushMonth = () => {
    if (pendingMonthSection) {
      sections.push(pendingMonthSection);
      pendingMonthSection = null;
      pendingMonthKey = null;
    }
  };

  for (const cluster of clusters) {
    if (cluster.length >= 2) {
      flushMonth();
      const remaining = heroEventId
        ? cluster.filter((e) => e.id !== heroEventId)
        : cluster;

      if (remaining.length > 0) {
        const citiesLabel = formatCitiesLabel(cluster);
        const startMM = formatShortDate(cluster[0].date).monthDay;
        const endMM = formatShortDate(
          cluster[cluster.length - 1].date
        ).monthDay;
        sections.push({
          key: `trip-${cluster[0].id}`,
          kind: 'trip',
          title: citiesLabel,
          meta: startMM === endMM ? startMM : `${startMM} – ${endMM}`,
          items: remaining,
        });
      }
      continue;
    }

    const single = cluster[0];
    if (single.id === heroEventId) {
      continue;
    }
    const parts = parseDateParts(single.date);
    const monthKey = parts
      ? `${parts.year}.${String(parts.month).padStart(2, '0')}`
      : '其他';
    const monthLabel = monthKey;

    if (pendingMonthSection && pendingMonthKey === monthKey) {
      pendingMonthSection.items.push(single);
    } else {
      flushMonth();
      pendingMonthKey = monthKey;
      pendingMonthSection = {
        key: `month-${monthKey}-${single.id}`,
        kind: 'month',
        title: monthLabel,
        items: [single],
      };
    }
  }

  flushMonth();
  return sections;
}
