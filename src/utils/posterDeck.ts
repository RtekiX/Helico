import { parseDateParts } from './date';
import { parseDisplayTitle } from './titleFormat';
import { ChronicleEventItem, ReviewScope } from './yearReview';

export type PosterFormatMode = 'deck' | 'long';
export type PosterDeckDensity = 'normal' | 'compact' | 'dense';

export interface PosterMonthGroup {
  key: string;
  year: number;
  month: number;
  isPeak: boolean;
  runDays: number;
  cities: string[];
  items: ChronicleEventItem[];
  inRun: Set<number>;
}

export interface PosterDeckPage {
  kind: 'combined' | 'cover' | 'manifest';
  pageIndex: number; // 0-based
  totalPages: number;
  groups: PosterMonthGroup[];
  density: PosterDeckDensity;
  /** Formatted chapter span e.g. '01 – 04' or '2025.10 – 2026.02' */
  monthRangeLabel: string;
  /** >0 only on final page when extreme counts exceed 3 dense manifest pages */
  overflowCount: number;
}

export interface PosterDeckPlan {
  pages: PosterDeckPage[];
  isMultiPage: boolean;
  density: PosterDeckDensity;
}

/** Net vertical height budget (pt) for entries inside a 350×467 (3:4) manifest card */
const MANIFEST_BUDGET_PT = 360;
const MAX_MANIFEST_PAGES = 3;

export function dayDiffUtc(d1: string, d2: string): number {
  const p1 = parseDateParts(d1);
  const p2 = parseDateParts(d2);
  if (!p1 || !p2) return 999;
  const a = Date.UTC(p1.year, p1.month - 1, p1.day);
  const b = Date.UTC(p2.year, p2.month - 1, p2.day);
  return Math.round(Math.abs(b - a) / 86400000);
}

/**
 * Single-source grouping for both Starlight Meridian long scroll and 3:4 Deck cards.
 */
export function buildPosterMonthGroups(
  chronicleEvents: ChronicleEventItem[],
  peakMonths: number[],
  peakMonthCount = 2,
  fallbackYear = 0
): PosterMonthGroup[] {
  const asc = [...chronicleEvents].sort((a, b) => a.date.localeCompare(b.date));
  const groups: PosterMonthGroup[] = [];

  for (const item of asc) {
    const itemYear = parseDateParts(item.date)?.year ?? fallbackYear;
    let g = groups[groups.length - 1];
    if (!g || g.year !== itemYear || g.month !== item.month) {
      g = {
        key: `${itemYear}-${item.month}`,
        year: itemYear,
        month: item.month,
        isPeak:
          peakMonthCount >= 2 &&
          peakMonths.includes(item.month) &&
          peakMonths.length === 1,
        runDays: 1,
        cities: [],
        items: [],
        inRun: new Set<number>(),
      };
      groups.push(g);
    }
    g.items.push(item);
    if (item.cityLabel && !g.cities.includes(item.cityLabel)) {
      g.cities.push(item.cityLabel);
    }
  }

  for (const g of groups) {
    let maxRun = 1;
    let curRun = 1;
    for (let i = 1; i < g.items.length; i += 1) {
      if (dayDiffUtc(g.items[i - 1].date, g.items[i].date) <= 3) {
        g.inRun.add(i - 1);
        g.inRun.add(i);
        curRun += 1;
        if (curRun > maxRun) maxRun = curRun;
      } else {
        curRun = 1;
      }
    }
    g.runDays = maxRun;
  }

  return groups;
}

interface DensityMetrics {
  chapterHead: number;
  chapterGap: number;
  rowBase: number;
  titleWrapExtra: number;
  titleWrapChars: number;
  metaLine: number;
  metaWrapExtra: number;
  venueLine: number;
  hideSecondary: boolean;
}

const DENSITY_METRICS: Record<PosterDeckDensity, DensityMetrics> = {
  normal: {
    chapterHead: 20,
    chapterGap: 8,
    rowBase: 26,
    titleWrapExtra: 16,
    titleWrapChars: 21,
    metaLine: 18,
    metaWrapExtra: 13,
    venueLine: 15,
    hideSecondary: false,
  },
  compact: {
    chapterHead: 17,
    chapterGap: 6,
    rowBase: 22,
    titleWrapExtra: 15,
    titleWrapChars: 21,
    metaLine: 15,
    metaWrapExtra: 0,
    venueLine: 14,
    hideSecondary: false,
  },
  dense: {
    chapterHead: 15,
    chapterGap: 4,
    rowBase: 19,
    titleWrapExtra: 0,
    titleWrapChars: 999,
    metaLine: 0,
    metaWrapExtra: 0,
    venueLine: 12,
    hideSecondary: true,
  },
};

function estimateItemHeight(
  item: ChronicleEventItem,
  density: PosterDeckDensity
): number {
  const m = DENSITY_METRICS[density];
  const parsed = parseDisplayTitle(item.event.title);
  // Rough visual length weighting: CJK chars count ~1.0, ASCII ~0.58
  const visualLen = Array.from(parsed.primary).reduce(
    (sum, ch) => sum + (ch.charCodeAt(0) > 0x7f ? 1.0 : 0.58),
    0
  );
  const titleWrap = visualLen > m.titleWrapChars ? m.titleWrapExtra : 0;
  let metaH = 0;
  if (!m.hideSecondary && (parsed.badge || parsed.secondary)) {
    metaH = m.metaLine;
    if (m.metaWrapExtra > 0 && parsed.secondary) {
      const subLen = Array.from(parsed.secondary).reduce(
        (sum, ch) => sum + (ch.charCodeAt(0) > 0x7f ? 1.0 : 0.58),
        0
      );
      if (subLen > (parsed.badge ? 16 : 24)) {
        metaH += m.metaWrapExtra;
      }
    }
  }
  const venueH = item.venue ? m.venueLine : 0;
  return m.rowBase + titleWrap + metaH + venueH;
}

function estimateGroupHeight(
  group: PosterMonthGroup,
  density: PosterDeckDensity
): number {
  const m = DENSITY_METRICS[density];
  return (
    m.chapterHead +
    group.items.reduce((sum, it) => sum + estimateItemHeight(it, density), 0)
  );
}

function formatChapterLabel(group: PosterMonthGroup, scope: ReviewScope): string {
  const mm = String(group.month).padStart(2, '0');
  return scope === 'all' ? `${group.year}.${mm}` : mm;
}

function buildMonthRangeLabel(
  groups: PosterMonthGroup[],
  scope: ReviewScope
): string {
  if (groups.length === 0) return '';
  const first = formatChapterLabel(groups[0], scope);
  const last = formatChapterLabel(groups[groups.length - 1], scope);
  return first === last ? first : `${first} – ${last}`;
}

/** Splits an oversized single group across page slices cleanly (never leaves empty pages). */
function sliceGroupItems(
  group: PosterMonthGroup,
  startIdx: number,
  endIdx: number
): PosterMonthGroup {
  const items = group.items.slice(startIdx, endIdx);
  const inRun = new Set<number>();
  for (let i = 1; i < items.length; i += 1) {
    if (dayDiffUtc(items[i - 1].date, items[i].date) <= 3) {
      inRun.add(i - 1);
      inRun.add(i);
    }
  }
  const cities: string[] = [];
  for (const it of items) {
    if (it.cityLabel && !cities.includes(it.cityLabel)) cities.push(it.cityLabel);
  }
  return {
    ...group,
    key: `${group.key}-${startIdx}`,
    items,
    cities,
    inRun,
  };
}

interface PackResult {
  pages: PosterMonthGroup[][];
  overflowCount: number;
}

function packGroupsIntoPages(
  groups: PosterMonthGroup[],
  density: PosterDeckDensity,
  budgetPt: number,
  maxPages?: number
): PackResult {
  const m = DENSITY_METRICS[density];
  const pages: PosterMonthGroup[][] = [];
  let curPage: PosterMonthGroup[] = [];
  let curH = 0;
  let overflowCount = 0;

  const pushPage = () => {
    if (curPage.length > 0) {
      pages.push(curPage);
      curPage = [];
      curH = 0;
    }
  };

  for (let gi = 0; gi < groups.length; gi += 1) {
    const group = groups[gi];
    const gh = estimateGroupHeight(group, density);
    const needed = curPage.length > 0 ? m.chapterGap + gh : gh;

    if (curH + needed <= budgetPt) {
      curPage.push(group);
      curH += needed;
      continue;
    }

    // If we still have room for another page and group fits whole on a fresh page, keep month intact!
    if (curPage.length > 0) {
      if (maxPages && pages.length + 1 >= maxPages) {
        // On last allowed page, try fitting prefix of items from this group
        let rem = budgetPt - curH - m.chapterGap - m.chapterHead;
        let take = 0;
        while (take < group.items.length) {
          const ih = estimateItemHeight(group.items[take], density);
          if (ih <= rem) {
            rem -= ih;
            take += 1;
          } else {
            break;
          }
        }
        if (take > 0) {
          curPage.push(sliceGroupItems(group, 0, take));
        }
        overflowCount += group.items.length - take;
        for (let r = gi + 1; r < groups.length; r += 1) {
          overflowCount += groups[r].items.length;
        }
        break;
      }
      pushPage();
    }

    if (gh <= budgetPt) {
      curPage.push(group);
      curH = gh;
    } else {
      // Single month exceeds an entire page: split cleanly by item
      let idx = 0;
      while (idx < group.items.length) {
        let h = m.chapterHead;
        let end = idx;
        while (end < group.items.length) {
          const ih = estimateItemHeight(group.items[end], density);
          if (end > idx && h + ih > budgetPt) break;
          h += ih;
          end += 1;
        }
        curPage.push(sliceGroupItems(group, idx, end));
        idx = end;
        if (idx < group.items.length) {
          if (maxPages && pages.length + 1 >= maxPages) {
            overflowCount += group.items.length - idx;
            for (let r = gi + 1; r < groups.length; r += 1) {
              overflowCount += groups[r].items.length;
            }
            pushPage();
            return { pages, overflowCount };
          }
          pushPage();
        } else {
          curH = h;
        }
      }
    }
  }

  pushPage();
  return { pages, overflowCount };
}

/**
 * Produces a deterministic 1–4 card 3:4 Starlight Meridian Deck aligned to X's 4-image post cap.
 * - <= 3 events (no photo) fitting neatly -> 1 combined card
 * - 4+ events or with photo -> 1 Cover card + 1..3 whole-month Manifest cards (total <= 4)
 */
export function buildPosterDeckPlan(
  groups: PosterMonthGroup[],
  totalEvents: number,
  scope: ReviewScope,
  hasPhoto: boolean
): PosterDeckPlan {
  if (totalEvents === 0 || groups.length === 0) {
    return {
      isMultiPage: false,
      density: 'normal',
      pages: [
        {
          kind: 'cover',
          pageIndex: 0,
          totalPages: 1,
          groups: [],
          density: 'normal',
          monthRangeLabel: '',
          overflowCount: 0,
        },
      ],
    };
  }

  // Single-card auto-merge for quiet years (<=3 events, no cover photo, comfortably fits under masthead)
  if (totalEvents <= 3 && !hasPhoto) {
    const estH = groups.reduce(
      (sum, g, i) =>
        sum + estimateGroupHeight(g, 'compact') + (i > 0 ? 6 : 0),
      0
    );
    if (estH <= 185) {
      return {
        isMultiPage: false,
        density: 'compact',
        pages: [
          {
            kind: 'combined',
            pageIndex: 0,
            totalPages: 1,
            groups,
            density: 'compact',
            monthRangeLabel: buildMonthRangeLabel(groups, scope),
            overflowCount: 0,
          },
        ],
      };
    }
  }

  // Try normal -> compact -> dense so total manifest pages stay <= 3 (cover + 3 = 4 max!)
  const candidates: PosterDeckDensity[] = ['normal', 'compact', 'dense'];
  let chosenDensity: PosterDeckDensity = 'dense';
  let packed: PackResult = { pages: [], overflowCount: 0 };

  for (const d of candidates) {
    const trial = packGroupsIntoPages(groups, d, MANIFEST_BUDGET_PT);
    if (trial.pages.length <= MAX_MANIFEST_PAGES) {
      chosenDensity = d;
      packed = trial;
      break;
    }
  }

  if (packed.pages.length === 0) {
    chosenDensity = 'dense';
    packed = packGroupsIntoPages(
      groups,
      'dense',
      MANIFEST_BUDGET_PT,
      MAX_MANIFEST_PAGES
    );
  }

  const totalPages = 1 + packed.pages.length;
  const pages: PosterDeckPage[] = [
    {
      kind: 'cover',
      pageIndex: 0,
      totalPages,
      groups: [],
      density: chosenDensity,
      monthRangeLabel: buildMonthRangeLabel(groups, scope),
      overflowCount: 0,
    },
  ];

  packed.pages.forEach((pg, idx) => {
    const isLast = idx === packed.pages.length - 1;
    pages.push({
      kind: 'manifest',
      pageIndex: idx + 1,
      totalPages,
      groups: pg,
      density: chosenDensity,
      monthRangeLabel: buildMonthRangeLabel(pg, scope),
      overflowCount: isLast ? packed.overflowCount : 0,
    });
  });

  return {
    pages,
    isMultiPage: pages.length >= 2,
    density: chosenDensity,
  };
}
