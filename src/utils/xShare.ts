import { Linking, Platform } from 'react-native';
import { EventItem } from '../types/event';
import { formatDotDateJp } from './date';
import { YearReviewSummary } from './yearReview';

const X_MAX_WEIGHT = 268; // Safe margin beneath X's 280 weighted limit (CJK = 2, ASCII = 1)

/**
 * Approximate X weighted character length:
 * - ASCII (<= 0x7F) counts as 1
 * - CJK / fullwidth / non-ASCII / emoji code points count as 2
 */
export function xWeightedLength(text: string): number {
  let weight = 0;
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0;
    weight += code <= 0x7f ? 1 : 2;
  }
  return weight;
}

/**
 * Safely truncates text to fit within X's weighted limit without splitting surrogate pairs.
 */
export function truncateForX(text: string, maxWeight = X_MAX_WEIGHT): string {
  const cleaned = text.trim();
  if (xWeightedLength(cleaned) <= maxWeight) return cleaned;

  const budget = Math.max(2, maxWeight - 2); // Reserve weight 2 for '…'
  let acc = '';
  let weight = 0;
  for (const ch of cleaned) {
    const code = ch.codePointAt(0) ?? 0;
    const w = code <= 0x7f ? 1 : 2;
    if (weight + w > budget) break;
    acc += ch;
    weight += w;
  }
  return `${acc.trimEnd()}…`;
}

/**
 * STRICT PRIVACY WHITELIST for single-event X share text:
 * ONLY reads: date, title, venue, city, status, memoryLine (when attended).
 * NEVER reads: seatInfo, note, externalUrl, flightNo, departure, arrival, lat, lon.
 */
export function buildEventXShareText(event: EventItem): string {
  const datePart = formatDotDateJp(event.date);
  const place = (event.venue || event.city || '').trim();
  const header = place ? `${datePart} · ${place}` : datePart;
  const titleLine = event.title.trim();
  const memo =
    event.status === 'attended' && event.memoryLine?.trim()
      ? `「${event.memoryLine.trim()}」`
      : '';
  const tagLine = '#FlashGuide';

  // Ensure hashtag line always survives truncation
  const fixedWeight = xWeightedLength(`\n${tagLine}`);
  const bodyBudget = Math.max(20, X_MAX_WEIGHT - fixedWeight);
  const bodyParts = [header, titleLine, memo].filter(Boolean);
  const body = truncateForX(bodyParts.join('\n'), bodyBudget);
  return `${body}\n${tagLine}`;
}

/**
 * STRICT PRIVACY WHITELIST for Yearbook / Poster X share text:
 * ONLY reads: scope, totalEvents, cityBreakdown, topVenues[0] (if >= 3).
 * NEVER reads: notes, seats, external URLs, flights, coordinates.
 */
export function buildYearReviewXShareText(summary: YearReviewSummary): string {
  const yearLabel = summary.scope === 'all' ? 'ALL' : String(summary.scope);
  const cityCount = summary.cityBreakdown.length;
  const headLine = `${yearLabel} · ${summary.totalEvents} 场 · ${cityCount} 城`;
  const citiesLine = summary.cityBreakdown
    .slice(0, 6)
    .map((c) => c.city)
    .filter(Boolean)
    .join(' · ');
  const topV = summary.topVenues[0];
  const venueLine = topV && topV.count >= 3 ? `${topV.venue} ×${topV.count}` : '';
  const tagLine =
    summary.scope === 'all'
      ? '#ライブ振り返り #FlashGuide'
      : `#${summary.scope}ライブ振り返り #FlashGuide`;

  const fixedWeight = xWeightedLength(`\n${tagLine}`);
  const bodyBudget = Math.max(24, X_MAX_WEIGHT - fixedWeight);
  const body = truncateForX(
    [headLine, citiesLine, venueLine].filter(Boolean).join('\n'),
    bodyBudget
  );
  return `${body}\n${tagLine}`;
}

export function buildXIntentUrl(text: string): string {
  const safeText = truncateForX(text, X_MAX_WEIGHT);
  return `https://x.com/intent/post?text=${encodeURIComponent(safeText)}`;
}

/**
 * Opens X composer synchronously inside the user gesture stack so Chrome/Safari
 * do not block the popup window.
 */
export function openXIntentSync(text: string): boolean {
  const url = buildXIntentUrl(text);
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const win = window.open(url, '_blank', 'noopener,noreferrer');
    return Boolean(win);
  }
  void Linking.openURL(url).catch(() => {});
  return true;
}
