import { parseDateParts } from './date';

export interface CityUniversalMeta {
  code: string;
  native: string;
  display: string;
}

const CITY_LOOKUP: { match: RegExp; meta: CityUniversalMeta }[] = [
  { match: /东京|東京|tokyo/i, meta: { code: 'TYO', native: '東京', display: '東京 · TYO' } },
  { match: /大阪|osaka/i, meta: { code: 'OSA', native: '大阪', display: '大阪 · OSA' } },
  { match: /横滨|横浜|yokohama/i, meta: { code: 'YOK', native: '横浜', display: '横浜 · YOK' } },
  { match: /首尔|서울|seoul/i, meta: { code: 'SEL', native: '서울', display: '서울 · SEL' } },
  { match: /香港|hong\s*kong/i, meta: { code: 'HKG', native: '香港', display: '香港 · HKG' } },
  { match: /京都|kyoto/i, meta: { code: 'KYO', native: '京都', display: '京都 · KYO' } },
  { match: /奈良|nara/i, meta: { code: 'NRA', native: '奈良', display: '奈良 · NRA' } },
  { match: /名古屋|nagoya/i, meta: { code: 'NGO', native: '名古屋', display: '名古屋 · NGO' } },
  { match: /福冈|福岡|fukuoka/i, meta: { code: 'FUK', native: '福岡', display: '福岡 · FUK' } },
  { match: /札幌|sapporo/i, meta: { code: 'SPK', native: '札幌', display: '札幌 · SPK' } },
  { match: /台北|臺北|taipei/i, meta: { code: 'TPE', native: '台北', display: '台北 · TPE' } },
  { match: /上海|shanghai/i, meta: { code: 'SHA', native: '上海', display: '上海 · SHA' } },
  { match: /千叶|千葉|chiba|幕张|幕張/i, meta: { code: 'CHB', native: '千葉', display: '千葉 · CHB' } },
  { match: /埼玉|琦玉|saitama/i, meta: { code: 'STM', native: '埼玉', display: '埼玉 · STM' } },
  { match: /神户|神戸|kobe/i, meta: { code: 'UKB', native: '神戸', display: '神戸 · UKB' } },
  { match: /冲绳|沖縄|okinawa/i, meta: { code: 'OKA', native: '沖縄', display: '沖縄 · OKA' } },
];

export function getCityMeta(rawCity: string): CityUniversalMeta {
  const clean = rawCity.trim();
  for (const entry of CITY_LOOKUP) {
    if (entry.match.test(clean)) return entry.meta;
  }
  return { code: '', native: clean, display: clean };
}

export function getCityCode(rawCity: string): string {
  return getCityMeta(rawCity).code;
}

export function formatPosterCityHeader(cities: string[]): string {
  const seen = new Set<string>();
  const parts: string[] = [];
  for (const c of cities) {
    const meta = getCityMeta(c);
    const label = meta.display;
    if (label && !seen.has(label)) {
      seen.add(label);
      parts.push(label);
    }
  }
  return parts.join('  /  ');
}

export function formatCityCodeRail(cities: string[]): string {
  const seen = new Set<string>();
  const codes: string[] = [];
  for (const c of cities) {
    const code = getCityCode(c);
    if (code && !seen.has(code)) {
      seen.add(code);
      codes.push(code);
    }
  }
  return codes.join(' · ');
}

export const WEEKDAYS_EN = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'] as const;

export function formatShortWeekdayEn(dateStr: string): string {
  const p = parseDateParts(dateStr);
  if (!p) return '';
  const dow = new Date(Date.UTC(p.year, p.month - 1, p.day)).getUTCDay();
  return WEEKDAYS_EN[dow] ?? '';
}

const AIRPORT_LOOKUP: { match: RegExp; code: string }[] = [
  { match: /浦东|浦東|pudong|pvg/i, code: 'PVG' },
  { match: /虹桥|虹橋|hongqiao|sha/i, code: 'SHA' },
  { match: /羽田|haneda|hnd/i, code: 'HND' },
  { match: /成田|narita|nrt/i, code: 'NRT' },
  { match: /关西|関西|kansai|kix/i, code: 'KIX' },
  { match: /伊丹|itami|itm/i, code: 'ITM' },
  { match: /大阪|osaka/i, code: 'OSA' },
  { match: /香港|hong\s*kong|hkg/i, code: 'HKG' },
  { match: /仁川|incheon|icn/i, code: 'ICN' },
  { match: /金浦|gimpo|gmp/i, code: 'GMP' },
  { match: /福冈|福岡|fukuoka|fuk/i, code: 'FUK' },
  { match: /中部|名古屋|nagoya|ngo/i, code: 'NGO' },
  { match: /新千岁|新千歳|sapporo|cts/i, code: 'CTS' },
  { match: /桃园|桃園|taoyuan|tpe/i, code: 'TPE' },
  { match: /松山|songshan|tsa/i, code: 'TSA' },
  { match: /首都|capital|pek/i, code: 'PEK' },
  { match: /大兴|大興|daxing|pkx/i, code: 'PKX' },
  { match: /白云|白雲|baiyun|can/i, code: 'CAN' },
  { match: /宝安|寶安|baoan|szx/i, code: 'SZX' },
];

export function formatFlightTerminalUniversal(raw: string): string {
  const clean = raw.trim();
  if (!clean) return '';
  const termMatch = clean.match(/(T[1-4])/i);
  const term = termMatch ? ` ${termMatch[1].toUpperCase()}` : '';
  for (const entry of AIRPORT_LOOKUP) {
    if (entry.match.test(clean)) {
      return `${entry.code}${term}`;
    }
  }
  return clean;
}

export function formatFlightRouteUniversal(
  departure?: string,
  arrival?: string
): string {
  const dep = departure ? formatFlightTerminalUniversal(departure) : '';
  const arr = arrival ? formatFlightTerminalUniversal(arrival) : '';
  if (dep && arr) return `${dep} → ${arr}`;
  return dep || arr || '';
}
