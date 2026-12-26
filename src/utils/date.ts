import { EventItem } from '../types/event';

const JST_OFFSET_MS = 9 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

function getJapanNowDate(): Date {
  return new Date(Date.now() + JST_OFFSET_MS);
}

/** Returns current date in Japan Standard Time (UTC+9) as YYYY-MM-DD */
export function getJapanTodayString(): string {
  const jst = getJapanNowDate();
  return `${jst.getUTCFullYear()}-${pad2(jst.getUTCMonth() + 1)}-${pad2(jst.getUTCDate())}`;
}

/** Returns current time in Japan Standard Time (UTC+9) as HH:mm */
export function getJapanTimeString(): string {
  const jst = getJapanNowDate();
  return `${pad2(jst.getUTCHours())}:${pad2(jst.getUTCMinutes())}`;
}

/** Returns current year in Japan Standard Time (UTC+9) */
export function getJapanCurrentYear(): number {
  return getJapanNowDate().getUTCFullYear();
}

export function parseDateParts(dateStr: string): {
  year: number;
  month: number;
  day: number;
} | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const probe = new Date(Date.UTC(year, month - 1, day));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

export function datePartsToString(year: number, month: number, day: number): string {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

function toUtcMidnightMs(dateStr: string): number {
  const parts = parseDateParts(dateStr);
  if (!parts) return Date.now();
  return Date.UTC(parts.year, parts.month - 1, parts.day);
}

export function addDaysToDate(dateStr: string, days: number): string {
  const shifted = new Date(toUtcMidnightMs(dateStr) + days * DAY_MS);
  return datePartsToString(
    shifted.getUTCFullYear(),
    shifted.getUTCMonth() + 1,
    shifted.getUTCDate()
  );
}

export function getDaysUntil(dateStr: string): {
  diff: number;
  label: string;
  numberText: string;
  unitText: string;
} {
  const todayStr = getJapanTodayString();
  const diff = Math.round(
    (toUtcMidnightMs(dateStr) - toUtcMidnightMs(todayStr)) / DAY_MS
  );
  if (diff === 0) {
    return { diff, label: '今天', numberText: '今天', unitText: '' };
  }
  if (diff === 1) {
    return { diff, label: '明天', numberText: '明天', unitText: '' };
  }
  if (diff > 1) {
    return {
      diff,
      label: `${diff} 天后`,
      numberText: String(diff),
      unitText: '天后',
    };
  }
  const abs = Math.abs(diff);
  return {
    diff,
    label: `已过 ${abs} 天`,
    numberText: String(abs),
    unitText: '天前',
  };
}

export function formatShortDate(dateStr: string): {
  monthDay: string;
  weekday: string;
  yearMonth: string;
  full: string;
} {
  const parts = parseDateParts(dateStr);
  if (!parts) {
    return { monthDay: dateStr, weekday: '', yearMonth: '', full: dateStr };
  }
  const utc = new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
  const weekday = WEEKDAYS[utc.getUTCDay()];
  const monthDay = `${pad2(parts.month)}/${pad2(parts.day)}`;
  const yearMonth = `${parts.year}年${parts.month}月`;
  const full = `${parts.year}/${pad2(parts.month)}/${pad2(parts.day)} ${weekday}`;
  return { monthDay, weekday, yearMonth, full };
}

export function isValidTimeString(value: string): boolean {
  if (!value.trim()) return true;
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value.trim());
}

export function normalizeTimeInput(value: string): string {
  const trimmed = value.trim().replace('：', ':');
  if (!trimmed) return '';
  const digitsOnly = trimmed.replace(/\D/g, '');
  if (/^\d{4}$/.test(digitsOnly)) {
    return `${digitsOnly.slice(0, 2)}:${digitsOnly.slice(2, 4)}`;
  }
  const parts = trimmed.split(':');
  if (parts.length === 2 && /^\d{1,2}$/.test(parts[0]) && /^\d{1,2}$/.test(parts[1])) {
    return `${pad2(Number(parts[0]))}:${pad2(Number(parts[1]))}`;
  }
  return trimmed;
}

export interface MonthGroup {
  key: string;
  label: string;
  items: EventItem[];
}

export function groupEventsByMonth(events: EventItem[]): MonthGroup[] {
  const map = new Map<string, MonthGroup>();
  for (const item of events) {
    const parts = parseDateParts(item.date);
    const key = parts ? `${parts.year}-${pad2(parts.month)}` : 'unknown';
    const label = parts ? `${parts.year}年${parts.month}月` : '其他';
    const existing = map.get(key);
    if (existing) {
      existing.items.push(item);
    } else {
      map.set(key, { key, label, items: [item] });
    }
  }
  return Array.from(map.values());
}

export function buildMonthCalendar(year: number, month: number): (number | null)[] {
  const firstDay = new Date(Date.UTC(year, month - 1, 1));
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  // Monday-first index (0 = Mon, ..., 6 = Sun)
  const startOffset = (firstDay.getUTCDay() + 6) % 7;
  const cells: (number | null)[] = [];
  for (let i = 0; i < startOffset; i += 1) {
    cells.push(null);
  }
  for (let d = 1; d <= daysInMonth; d += 1) {
    cells.push(d);
  }
  while (cells.length % 7 !== 0) {
    cells.push(null);
  }
  return cells;
}
