import { EventCategory, TicketDeadlineKind } from '../types/event';
import {
  addDaysToDate,
  datePartsToString,
  getJapanTodayString,
  parseDateParts,
} from './date';

export const SMART_PASTE_SAMPLE_TEXT =
  'YOASOBI DOME LIVE 2027\n2027年3月14日(日) 東京ドーム\n開場 16:00 / 開演 18:00\nアリーナ B3 12番\n入金期限 1/12 23:59';

export interface ParsedEventResult {
  title?: string;
  date?: string; // YYYY-MM-DD
  openTime?: string; // HH:mm
  startTime?: string; // HH:mm
  city?: string;
  venue?: string;
  category?: EventCategory;
  seatInfo?: string;
  ticketDeadline?: string;
  ticketDeadlineKind?: TicketDeadlineKind;
  remainingNote?: string;
  matchedLabels: string[];
}

interface VenueEntry {
  patterns: string[];
  venue: string;
  city: string;
  defaultCategory?: EventCategory;
}

const VENUE_DICTIONARY: VenueEntry[] = [
  // 东京
  { patterns: ['日本武道館', '日本武道馆', '武道館', '武道馆'], venue: '日本武道館', city: '东京', defaultCategory: 'live' },
  { patterns: ['東京ドーム', '东京巨蛋', 'Tokyo Dome'], venue: '東京ドーム', city: '东京', defaultCategory: 'live' },
  { patterns: ['東京ビッグサイト', '东京国际展示场', 'Big Sight', 'ビッグサイト'], venue: '東京ビッグサイト', city: '东京', defaultCategory: 'expo' },
  { patterns: ['有明アリーナ', '有明体育馆', 'Ariake Arena'], venue: '有明アリーナ', city: '东京', defaultCategory: 'live' },
  { patterns: ['東京ガーデンシアター', 'Tokyo Garden Theater'], venue: '東京ガーデンシアター', city: '东京', defaultCategory: 'live' },
  { patterns: ['国立代々木競技場', '代々木第一体育館', '代代木'], venue: '国立代々木競技場', city: '东京', defaultCategory: 'live' },
  { patterns: ['国立新美術館', '国立新美术馆'], venue: '国立新美術館', city: '东京', defaultCategory: 'exhibition' },
  { patterns: ['森美術館', '森美术馆'], venue: '森美術館', city: '东京', defaultCategory: 'exhibition' },
  { patterns: ['Zepp DiverCity'], venue: 'Zepp DiverCity (TOKYO)', city: '东京', defaultCategory: 'live' },
  { patterns: ['Zepp Haneda'], venue: 'Zepp Haneda (TOKYO)', city: '东京', defaultCategory: 'live' },
  { patterns: ['Zepp Shinjuku'], venue: 'Zepp Shinjuku (TOKYO)', city: '东京', defaultCategory: 'live' },
  { patterns: ['下北沢 SHELTER', '下北沢', '下北泽'], venue: '下北沢 SHELTER', city: '东京', defaultCategory: 'pilgrimage' },
  { patterns: ['池袋サンシャインシティ', 'Sunshine City', 'サンシャインシティ'], venue: '池袋サンシャインシティ', city: '东京', defaultCategory: 'expo' },
  { patterns: ['NHKホール', 'NHK Hall'], venue: 'NHKホール', city: '东京', defaultCategory: 'live' },
  { patterns: ['東京国際フォーラム', '东京国际论坛'], venue: '東京国際フォーラム', city: '东京', defaultCategory: 'live' },
  { patterns: ['味の素スタジアム', '味之素体育场'], venue: '味の素スタジアム', city: '东京', defaultCategory: 'live' },
  { patterns: ['国立競技場', '新国立竞技场'], venue: '国立競技場', city: '东京', defaultCategory: 'live' },
  // 横滨
  { patterns: ['横浜アリーナ', '横滨体育馆', 'Yokohama Arena'], venue: '横浜アリーナ', city: '横滨', defaultCategory: 'live' },
  { patterns: ['Kアリーナ横浜', 'K-Arena', 'Kアリーナ'], venue: 'Kアリーナ横浜', city: '横滨', defaultCategory: 'live' },
  { patterns: ['ぴあアリーナMM', 'Pia Arena'], venue: 'ぴあアリーナMM', city: '横滨', defaultCategory: 'live' },
  { patterns: ['パシフィコ横浜', 'Pacifico Yokohama'], venue: 'パシフィコ横浜', city: '横滨', defaultCategory: 'expo' },
  { patterns: ['横浜赤レンガ倉庫', '红砖仓库'], venue: '横浜赤レンガ倉庫', city: '横滨', defaultCategory: 'exhibition' },
  { patterns: ['日産スタジアム', '日产体育场'], venue: '日産スタジアム', city: '横滨', defaultCategory: 'live' },
  { patterns: ['KT Zepp Yokohama'], venue: 'KT Zepp Yokohama', city: '横滨', defaultCategory: 'live' },
  // 千叶
  { patterns: ['幕張メッセ', '幕张展览馆', '幕张', 'Makuhari Messe'], venue: '幕張メッセ', city: '千叶', defaultCategory: 'expo' },
  { patterns: ['ZOZOマリンスタジアム'], venue: 'ZOZOマリンスタジアム', city: '千叶', defaultCategory: 'live' },
  { patterns: ['LaLa arena'], venue: 'LaLa arena TOKYO-BAY', city: '千叶', defaultCategory: 'live' },
  // 埼玉
  { patterns: ['さいたまスーパーアリーナ', '埼玉超级竞技场', 'SSA'], venue: 'さいたまスーパーアリーナ', city: '埼玉', defaultCategory: 'live' },
  { patterns: ['ベルーナドーム', '西武巨蛋'], venue: 'ベルーナドーム', city: '埼玉', defaultCategory: 'live' },
  // 大阪
  { patterns: ['京セラドーム大阪', '京セラドーム', '京瓷巨蛋'], venue: '京セラドーム大阪', city: '大阪', defaultCategory: 'live' },
  { patterns: ['大阪城ホール', '大阪城Hall', '大阪城hall'], venue: '大阪城ホール', city: '大阪', defaultCategory: 'live' },
  { patterns: ['インテックス大阪', 'INTEX大阪'], venue: 'インテックス大阪', city: '大阪', defaultCategory: 'expo' },
  { patterns: ['Zepp Namba'], venue: 'Zepp Namba (OSAKA)', city: '大阪', defaultCategory: 'live' },
  { patterns: ['Zepp Osaka Bayside'], venue: 'Zepp Osaka Bayside', city: '大阪', defaultCategory: 'live' },
  // 京都
  { patterns: ['京都市京セラ美術館', '京瓷美术馆'], venue: '京都市京セラ美術館', city: '京都', defaultCategory: 'exhibition' },
  { patterns: ['みやこめっせ'], venue: 'みやこめっせ', city: '京都', defaultCategory: 'expo' },
  { patterns: ['ロームシアター京都'], venue: 'ロームシアター京都', city: '京都', defaultCategory: 'live' },
  // 名古屋
  { patterns: ['バンテリンドーム', 'ナゴヤドーム', '名古屋巨蛋'], venue: 'バンテリンドーム ナゴヤ', city: '名古屋', defaultCategory: 'live' },
  { patterns: ['日本ガイシホール'], venue: '日本ガイシホール', city: '名古屋', defaultCategory: 'live' },
  { patterns: ['ポートメッセなごや'], venue: 'ポートメッセなごや', city: '名古屋', defaultCategory: 'expo' },
  { patterns: ['Zepp Nagoya'], venue: 'Zepp Nagoya', city: '名古屋', defaultCategory: 'live' },
  // 福冈
  { patterns: ['みずほPayPayドーム', '福岡PayPayドーム', 'PayPayドーム'], venue: 'みずほPayPayドーム福岡', city: '福冈', defaultCategory: 'live' },
  { patterns: ['マリンメッセ福岡'], venue: 'マリンメッセ福岡', city: '福冈', defaultCategory: 'live' },
  { patterns: ['Zepp Fukuoka'], venue: 'Zepp Fukuoka', city: '福冈', defaultCategory: 'live' },
  // 札幌
  { patterns: ['札幌ドーム', '大和ハウス プレミストドーム'], venue: '札幌ドーム', city: '札幌', defaultCategory: 'live' },
  { patterns: ['Zepp Sapporo'], venue: 'Zepp Sapporo', city: '札幌', defaultCategory: 'live' },
];

const CITY_KEYWORDS: { patterns: string[]; city: string }[] = [
  { patterns: ['東京', '东京', 'Tokyo'], city: '东京' },
  { patterns: ['横浜', '横滨', 'Yokohama'], city: '横滨' },
  { patterns: ['大阪', 'Osaka'], city: '大阪' },
  { patterns: ['京都', 'Kyoto'], city: '京都' },
  { patterns: ['千葉', '千叶', 'Chiba', '幕張', '幕张'], city: '千叶' },
  { patterns: ['埼玉', 'Saitama', 'さいたま'], city: '埼玉' },
  { patterns: ['名古屋', 'Nagoya', '愛知'], city: '名古屋' },
  { patterns: ['福岡', '福冈', 'Fukuoka'], city: '福冈' },
  { patterns: ['札幌', 'Sapporo', '北海道'], city: '札幌' },
  { patterns: ['神戸', '神户', 'Kobe'], city: '神户' },
  { patterns: ['仙台', 'Sendai'], city: '仙台' },
];

function normalizeText(raw: string): string {
  return raw
    .replace(/[０-９]/g, (ch) =>
      String.fromCharCode(ch.charCodeAt(0) - 0xfee0)
    )
    .replace(/：/g, ':')
    .replace(/／/g, '/')
    .replace(/\r\n/g, '\n');
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function validateTime(hStr: string, mStr: string): string | undefined {
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m) || h < 0 || h > 23 || m < 0 || m > 59) {
    return undefined;
  }
  return `${pad2(h)}:${pad2(m)}`;
}

function extractDate(text: string): string | undefined {
  const todayStr = getJapanTodayString();
  const todayParts = parseDateParts(todayStr)!;

  // Reiwa date: 令和9年3月14日
  const reiwa = /令和\s*(\d{1,2})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日/.exec(
    text
  );
  if (reiwa) {
    const candidate = datePartsToString(
      2018 + Number(reiwa[1]),
      Number(reiwa[2]),
      Number(reiwa[3])
    );
    if (parseDateParts(candidate)) return candidate;
  }

  // Full date: YYYY年M月D日 or YYYY/M/D or YYYY.M.D or YYYY-M-D
  const full =
    /(20\d{2})\s*(?:年|\/|\.|[-])\s*(\d{1,2})\s*(?:月|\/|\.|[-])\s*(\d{1,2})\s*日?/.exec(
      text
    );
  if (full) {
    const candidate = datePartsToString(
      Number(full[1]),
      Number(full[2]),
      Number(full[3])
    );
    if (parseDateParts(candidate)) return candidate;
  }

  // Month/Day: M月D日
  const mdJp = /(\d{1,2})\s*月\s*(\d{1,2})\s*日/.exec(text);
  if (mdJp) {
    const month = Number(mdJp[1]);
    const day = Number(mdJp[2]);
    let candidate = datePartsToString(todayParts.year, month, day);
    if (parseDateParts(candidate)) {
      if (candidate < todayStr) {
        candidate = datePartsToString(todayParts.year + 1, month, day);
      }
      if (parseDateParts(candidate)) return candidate;
    }
  }

  // Relative Chinese phrases: 今天 / 明天 / 后天
  if (/(?:今天|今日)/.test(text)) {
    return todayStr;
  }
  if (/(?:明天|明日)/.test(text)) {
    return addDaysToDate(todayStr, 1);
  }
  if (/后天/.test(text)) {
    return addDaysToDate(todayStr, 2);
  }

  // Relative weekday: 这周六 / 本周日 / 下周六
  const weekMap: Record<string, number> = {
    一: 1,
    二: 2,
    三: 3,
    四: 4,
    五: 5,
    六: 6,
    日: 0,
    天: 0,
  };
  const relWeek = /(这周|本周|下周)([一二三四五六日天])/.exec(text);
  if (relWeek) {
    const todayDate = new Date(
      Date.UTC(todayParts.year, todayParts.month - 1, todayParts.day)
    );
    const currentDow = todayDate.getUTCDay();
    const targetDow = weekMap[relWeek[2]];
    let delta = (targetDow - currentDow + 7) % 7;
    if (relWeek[1] === '下周') {
      const mondayOffset = (currentDow + 6) % 7;
      const targetFromMonday = targetDow === 0 ? 6 : targetDow - 1;
      delta = 7 - mondayOffset + targetFromMonday;
    }
    return addDaysToDate(todayStr, delta);
  }

  // Month/Day slash or dot: 3/14 or 3.14
  const mdSlash =
    /(?:^|[\s(（])(\d{1,2})[/.](\d{1,2})(?=[\s)）(]|$)/.exec(text);
  if (mdSlash) {
    const month = Number(mdSlash[1]);
    const day = Number(mdSlash[2]);
    let candidate = datePartsToString(todayParts.year, month, day);
    if (parseDateParts(candidate)) {
      if (candidate < todayStr) {
        candidate = datePartsToString(todayParts.year + 1, month, day);
      }
      if (parseDateParts(candidate)) return candidate;
    }
  }

  return undefined;
}

function extractTimes(text: string): {
  openTime?: string;
  startTime?: string;
} {
  let openTime: string | undefined;
  let startTime: string | undefined;

  const openMatch = /(?:開場|开场|OPEN)\s*:?\s*(\d{1,2}):(\d{2})/i.exec(text);
  if (openMatch) {
    openTime = validateTime(openMatch[1], openMatch[2]);
  }

  const startMatch =
    /(?:開演|开演|START|開始|开始)\s*:?\s*(\d{1,2}):(\d{2})/i.exec(text);
  if (startMatch) {
    startTime = validateTime(startMatch[1], startMatch[2]);
  }

  if (!openTime && !startTime) {
    const fallback = /(\d{1,2}):(\d{2})/.exec(text);
    if (fallback) {
      startTime = validateTime(fallback[1], fallback[2]);
    }
  }

  if (!openTime && !startTime) {
    const jpCnHalf = /(\d{1,2})\s*(?:点|時|时)\s*半/.exec(text);
    if (jpCnHalf) {
      startTime = validateTime(jpCnHalf[1], '30');
    } else {
      const jpCnMin = /(\d{1,2})\s*(?:点|時|时)\s*(\d{1,2})/.exec(text);
      if (jpCnMin) {
        startTime = validateTime(jpCnMin[1], jpCnMin[2]);
      } else {
        const jpCnHour = /(\d{1,2})\s*(?:点|時|时)/.exec(text);
        if (jpCnHour) {
          startTime = validateTime(jpCnHour[1], '00');
        }
      }
    }
  }

  return { openTime, startTime };
}

function extractVenueAndCity(text: string): {
  venue?: string;
  city?: string;
  defaultCategory?: EventCategory;
} {
  const lower = text.toLowerCase();
  for (const entry of VENUE_DICTIONARY) {
    if (entry.patterns.some((p) => lower.includes(p.toLowerCase()))) {
      return {
        venue: entry.venue,
        city: entry.city,
        defaultCategory: entry.defaultCategory,
      };
    }
  }

  let venue: string | undefined;
  const labelMatch =
    /(?:会場|会场|場所|地点)\s*[:]\s*([^\n/]{2,32})/.exec(text);
  if (labelMatch) {
    venue = labelMatch[1].trim();
  }

  let city: string | undefined;
  for (const entry of CITY_KEYWORDS) {
    if (entry.patterns.some((p) => lower.includes(p.toLowerCase()))) {
      city = entry.city;
      break;
    }
  }

  return { venue, city };
}

function extractSeatInfo(text: string): string | undefined {
  const seatPatterns = [
    /(?:アリーナ|スタンド|1階|2階|3階|1F|2F|3F)\s*[^\n,、/]{1,22}/i,
    /(?:整理番号|座席|座位)\s*[:\s]?\s*[^\n,、/]{1,20}/,
    /[A-Z]\d?\s*ブロック\s*[^\n,、/]{0,14}/,
    /[A-Z]\s*列\s*\d{1,3}\s*番/,
  ];

  for (const re of seatPatterns) {
    const m = re.exec(text);
    if (m) {
      return m[0].replace(/^(?:座席|座位)\s*:\s*/, '').trim();
    }
  }
  return undefined;
}

function inferCategory(
  text: string,
  venueDefault?: EventCategory
): EventCategory | undefined {
  const lower = text.toLowerCase();
  if (
    /(?:コラボカフェ|カフェ|pop[- ]?up|ポップアップ|联动|快闪|cafe)/i.test(
      lower
    )
  ) {
    return 'cafe';
  }
  if (
    /(?:展覧会|美術展|美術館|企画展|特展|展览|原画展|exhibition)/i.test(lower)
  ) {
    return 'exhibition';
  }
  if (
    /(?:即売会|コミケ|コミックマーケット|同人|expo|フェス|展示会|博览|展会|fes\b)/i.test(
      lower
    )
  ) {
    return 'expo';
  }
  if (/(?:聖地|巡礼|聖地巡礼|ライブハウス巡り)/i.test(lower)) {
    return 'pilgrimage';
  }
  if (
    /(?:live|tour|concert|公演|ライブ|ツアー|ファンミ|ドーム|ホール|アリーナ)/i.test(
      lower
    )
  ) {
    return 'live';
  }
  return venueDefault;
}

/**
 * Strips ONLY temporal tokens (dates, weekdays, times) and explicit seat prefixes.
 * Intentionally NEVER strips venue names so titles like "日本武道馆 冬季特别公演" stay intact.
 */
function stripTemporalAndSeatTokens(input: string): string {
  return input
    .replace(/令和\s*\d{1,2}\s*年\s*\d{1,2}\s*月\s*\d{1,2}\s*日/g, ' ')
    .replace(
      /20\d{2}\s*(?:年|\/|\.|[-])\s*\d{1,2}\s*(?:月|\/|\.|[-])\s*\d{1,2}\s*日?/g,
      ' '
    )
    .replace(/\d{1,2}\s*月\s*\d{1,2}\s*日/g, ' ')
    .replace(/[（(][月火水木金土日祝周一二三四五六日]+[）)]/g, ' ')
    .replace(/(?:今天|今日|明天|明日|后天|(?:这周|本周|下周)[一二三四五六日天])/g, ' ')
    .replace(/(?:^|\s)\d{1,2}[/.]\d{1,2}(?=\s|$)/g, ' ')
    .replace(
      /(?:開場|開演|开场|开演|OPEN|START|開始|开始)\s*:?\s*\d{1,2}:\d{2}/gi,
      ' '
    )
    .replace(/\d{1,2}:\d{2}/g, ' ')
    .replace(/\d{1,2}\s*(?:点|時|时)\s*(?:半|\d{1,2}\s*分?)?/g, ' ')
    .replace(/(?:整理番号|座席|座位)\s*[:\s]?\s*[^\s,、/]+/gi, ' ')
    .replace(/(?:アリーナ|スタンド|1階|2階|3階|1F|2F|3F)\s*[A-Z0-9-]+(?:\s*\d+\s*番)?/gi, ' ')
    .replace(/^[\/|・,，\s]+|[\/|・,，\s]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function isPureMetadataLine(
  line: string,
  matched: { venue?: string; seatInfo?: string }
): boolean {
  const cleaned = line
    .replace(/^(?:会場|会场|場所|地点)\s*[:]\s*/i, '')
    .trim();
  if (matched.seatInfo && cleaned === matched.seatInfo) return true;
  if (
    /^(?:アリーナ|スタンド|1階|2階|3階|1F|2F|3F|整理番号|座席|座位)/i.test(
      cleaned
    )
  ) {
    return true;
  }
  // Reminder/deadline/merch lines belong in note, not as pure discarded metadata
  if (/(?:期限|締切|截止|物販|物贩|先行|抽選|抽选|入金|受付|http)/i.test(cleaned)) {
    return false;
  }
  const stripped = stripTemporalAndSeatTokens(cleaned)
    .replace(/[\/|・,\s]+/g, '')
    .trim();
  if (!stripped) return true;
  if (matched.venue && stripped === matched.venue.replace(/\s+/g, '')) {
    return true;
  }
  return false;
}

function extractDeadline(text: string): {
  ticketDeadline?: string;
  ticketDeadlineKind?: TicketDeadlineKind;
} {
  const lines = text.split('\n');
  for (const line of lines) {
    let kind: TicketDeadlineKind | undefined;
    let match: RegExpExecArray | null = null;
    if ((match = /(?:入金期限|支払期限|入金締切|付款截止|缴费截止|入金)/i.exec(line))) {
      kind = 'payment';
    } else if ((match = /(?:当落発表|当落|抽選結果|抽选结果|开奖|放榜)/i.exec(line))) {
      kind = 'result';
    } else if ((match = /(?:発券開始|発券|出票|领票)/i.exec(line))) {
      kind = 'issue';
    }
    if (kind && match) {
      const afterKeyword = line.slice(match.index + match[0].length);
      const d = extractDate(afterKeyword) || extractDate(line);
      if (d) {
        return { ticketDeadline: d, ticketDeadlineKind: kind };
      }
    }
  }
  return {};
}

export function parseJapanEventText(raw: string): ParsedEventResult {
  const text = normalizeText(raw).trim();
  if (!text) return { matchedLabels: [] };

  const isMultiLine = text.includes('\n');
  const lines = text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  // Extract date/time primarily from lines that are NOT deadline/reminder lines
  const eventLinesText = isMultiLine
    ? lines
        .filter(
          (l) => !/(?:期限|締切|截止|入金|受付|物販|物贩|当落|発券)/i.test(l)
        )
        .join('\n') || text
    : text;

  const date = extractDate(eventLinesText);
  const { openTime, startTime } = extractTimes(eventLinesText);
  const { venue, city, defaultCategory } = extractVenueAndCity(eventLinesText);
  const seatInfo = extractSeatInfo(text);
  const category = inferCategory(eventLinesText, defaultCategory);
  const { ticketDeadline, ticketDeadlineKind } = extractDeadline(text);

  let title: string | undefined;
  let titleLineIndex = -1;

  if (isMultiLine) {
    for (let i = 0; i < lines.length; i += 1) {
      const rawLine = lines[i];
      if (/(?:期限|締切|截止|入金|受付|物販|物贩|http)/i.test(rawLine)) {
        continue;
      }
      const cleaned = rawLine
        .replace(/^【(?:公演|イベント|ライブ|告知|当選|抽选|日程)】\s*/i, '')
        .replace(/^(?:公演名|イベント名|タイトル|活动|标题)\s*[:]\s*/i, '')
        .trim();
      if (!cleaned || cleaned.length < 2) continue;
      if (isPureMetadataLine(cleaned, { venue, seatInfo })) continue;

      // Strip only temporal/seat fragments; preserve venue names in title
      const strippedTitle = stripTemporalAndSeatTokens(cleaned);
      if (strippedTitle.length >= 2) {
        title = strippedTitle.slice(0, 48);
        titleLineIndex = i;
        break;
      }
    }
  } else {
    // Single-line: ALWAYS strip temporal & seat tokens, NEVER strip venue names
    const cleaned = text
      .replace(/^【(?:公演|イベント|ライブ|告知|当選|抽选|日程)】\s*/i, '')
      .replace(/^(?:公演名|イベント名|タイトル|活动|标题)\s*[:]\s*/i, '')
      .trim();
    const strippedSingle = stripTemporalAndSeatTokens(cleaned);
    if (strippedSingle.length >= 1) {
      title = strippedSingle.slice(0, 48);
    } else if (venue) {
      title = venue;
    }
  }

  // Losslessly preserve unmatched lines (deadlines, merch, links, extra info) into remainingNote
  let remainingNote: string | undefined;
  if (isMultiLine) {
    const leftover: string[] = [];
    for (let i = 0; i < lines.length; i += 1) {
      if (i === titleLineIndex) continue;
      const line = lines[i];
      if (
        !isPureMetadataLine(line, { venue, seatInfo }) ||
        /(?:期限|締切|截止|入金|受付|物販|物贩|http)/i.test(line)
      ) {
        // Also avoid duplicating a pure venue line that matched dictionary
        const compact = line.replace(/\s+/g, '');
        if (venue && compact === venue.replace(/\s+/g, '')) continue;
        leftover.push(line);
      }
    }
    if (leftover.length > 0) {
      remainingNote = leftover.join('\n');
    }
  }

  const matchedLabels: string[] = [];
  if (title) matchedLabels.push('标题');
  if (date) matchedLabels.push('日期');
  if (openTime || startTime) matchedLabels.push('时间');
  if (city) matchedLabels.push('城市');
  if (venue) matchedLabels.push('会场');
  if (seatInfo) matchedLabels.push('座位');
  if (category) matchedLabels.push('类型');
  if (ticketDeadline) matchedLabels.push('截止日');
  if (remainingNote) matchedLabels.push('备注');

  return {
    title,
    date,
    openTime,
    startTime,
    city,
    venue,
    category,
    seatInfo,
    ticketDeadline,
    ticketDeadlineKind,
    remainingNote,
    matchedLabels,
  };
}
