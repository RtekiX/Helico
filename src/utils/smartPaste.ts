import { EventCategory, TicketDeadlineKind, TicketStatus } from '../types/event';
import {
  addDaysToDate,
  datePartsToString,
  getJapanTodayString,
  parseDateParts,
} from './date';
import { normalizeVenueName } from './venueNormalize';

export const SMART_PASTE_SAMPLE_TEXT =
  'YOASOBI DOME LIVE 2027\n2027年3月14日(日) 東京ドーム\n開場 16:00 / 開演 18:00\nアリーナ B3 12番\n入金期限 1/12 23:59';

export interface ParsedEventResult {
  title?: string;
  date?: string; // YYYY-MM-DD
  openTime?: string; // HH:mm
  startTime?: string; // HH:mm
  endTime?: string; // HH:mm (arrival/end)
  flightNo?: string;
  departure?: string;
  arrival?: string;
  externalUrl?: string;
  city?: string;
  venue?: string;
  category?: EventCategory;
  seatInfo?: string;
  ticketStatus?: TicketStatus;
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
  { patterns: ['東京ガーデンシアター', 'Tokyo Garden Theater', '东京花园剧场'], venue: '東京ガーデンシアター', city: '东京', defaultCategory: 'live' },
  { patterns: ['SGCホール有明', 'SGC HALL ARIAKE', 'SGC有明'], venue: 'SGCホール有明', city: '东京', defaultCategory: 'live' },
  { patterns: ['GARDEN 新木場FACTORY', 'GARDEN新木場FACTORY', '新木場FACTORY'], venue: 'GARDEN 新木場FACTORY', city: '东京', defaultCategory: 'live' },
  { patterns: ['duo MUSIC EXCHANGE', 'shibuya duo'], venue: 'duo MUSIC EXCHANGE', city: '东京', defaultCategory: 'live' },
  { patterns: ['日本武道館', '日本武道馆', '武道館', '武道馆'], venue: '日本武道館', city: '东京', defaultCategory: 'live' },
  { patterns: ['東京ドーム', '东京巨蛋', 'Tokyo Dome'], venue: '東京ドーム', city: '东京', defaultCategory: 'live' },
  { patterns: ['東京ビッグサイト', '东京国际展示场', 'Big Sight', 'ビッグサイト'], venue: '東京ビッグサイト', city: '东京', defaultCategory: 'expo' },
  { patterns: ['有明アリーナ', '有明体育馆', 'Ariake Arena'], venue: '有明アリーナ', city: '东京', defaultCategory: 'live' },
  { patterns: ['国立代々木競技場', '代々木第一体育館', '代代木'], venue: '国立代々木競技場', city: '东京', defaultCategory: 'live' },
  { patterns: ['国立新美術館', '国立新美术馆'], venue: '国立新美術館', city: '东京', defaultCategory: 'exhibition' },
  { patterns: ['森美術館', '森美术馆'], venue: '森美術館', city: '东京', defaultCategory: 'exhibition' },
  { patterns: ['Zepp DiverCity'], venue: 'Zepp DiverCity (TOKYO)', city: '东京', defaultCategory: 'live' },
  { patterns: ['Zepp Haneda'], venue: 'Zepp Haneda (TOKYO)', city: '东京', defaultCategory: 'live' },
  { patterns: ['Zepp Shinjuku'], venue: 'Zepp Shinjuku (TOKYO)', city: '东京', defaultCategory: 'live' },
  { patterns: ['豊洲PIT', 'Toyosu PIT'], venue: '豊洲PIT', city: '东京', defaultCategory: 'live' },
  { patterns: ['EX THEATER ROPPONGI'], venue: 'EX THEATER ROPPONGI', city: '东京', defaultCategory: 'live' },
  { patterns: ['LIQUIDROOM', 'リキッドルーム'], venue: 'LIQUIDROOM', city: '东京', defaultCategory: 'live' },
  { patterns: ['Spotify O-EAST'], venue: 'Spotify O-EAST', city: '东京', defaultCategory: 'live' },
  { patterns: ['Spotify O-WEST'], venue: 'Spotify O-WEST', city: '东京', defaultCategory: 'live' },
  { patterns: ['LINE CUBE SHIBUYA'], venue: 'LINE CUBE SHIBUYA', city: '东京', defaultCategory: 'live' },
  { patterns: ['品川ステラボール', 'Stellar Ball'], venue: '品川ステラボール', city: '东京', defaultCategory: 'live' },
  { patterns: ['TACHIKAWA STAGE GARDEN'], venue: 'TACHIKAWA STAGE GARDEN', city: '东京', defaultCategory: 'live' },
  { patterns: ['Kanadevia Hall', 'TOKYO DOME CITY HALL', 'TDCホール'], venue: 'TOKYO DOME CITY HALL', city: '东京', defaultCategory: 'live' },
  { patterns: ['下北沢 SHELTER', '下北沢', '下北泽'], venue: '下北沢 SHELTER', city: '东京', defaultCategory: 'pilgrimage' },
  { patterns: ['池袋サンシャインシティ', 'Sunshine City', 'サンシャインシティ'], venue: '池袋サンシャインシティ', city: '东京', defaultCategory: 'expo' },
  { patterns: ['NHKホール', 'NHK Hall'], venue: 'NHKホール', city: '东京', defaultCategory: 'live' },
  { patterns: ['東京国際フォーラム', '东京国际论坛'], venue: '東京国際フォーラム', city: '东京', defaultCategory: 'live' },
  { patterns: ['味の素スタジアム', '味之素体育场'], venue: '味の素スタジアム', city: '东京', defaultCategory: 'live' },
  { patterns: ['国立競技場', '新国立竞技场'], venue: '国立競技場', city: '东京', defaultCategory: 'live' },
  // 横滨
  { patterns: ['Kアリーナ横浜', 'K-Arena', 'Kアリーナ'], venue: 'Kアリーナ横浜', city: '横滨', defaultCategory: 'live' },
  { patterns: ['横浜アリーナ', '横滨体育馆', 'Yokohama Arena'], venue: '横浜アリーナ', city: '横滨', defaultCategory: 'live' },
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
  { patterns: ['大阪国際会議場 メインホール', '大阪国際会議場', 'グランキューブ大阪'], venue: '大阪国際会議場 メインホール', city: '大阪', defaultCategory: 'live' },
  { patterns: ['京セラドーム大阪', '京セラドーム', '京瓷巨蛋'], venue: '京セラドーム大阪', city: '大阪', defaultCategory: 'live' },
  { patterns: ['大阪城ホール', '大阪城Hall', '大阪城hall'], venue: '大阪城ホール', city: '大阪', defaultCategory: 'live' },
  { patterns: ['インテックス大阪', 'INTEX大阪'], venue: 'インテックス大阪', city: '大阪', defaultCategory: 'expo' },
  { patterns: ['Zepp Namba'], venue: 'Zepp Namba (OSAKA)', city: '大阪', defaultCategory: 'live' },
  { patterns: ['Zepp Osaka Bayside'], venue: 'Zepp Osaka Bayside', city: '大阪', defaultCategory: 'live' },
  { patterns: ['なんばHatch', 'Namba Hatch'], venue: 'なんばHatch', city: '大阪', defaultCategory: 'live' },
  { patterns: ['BIGCAT'], venue: 'BIGCAT', city: '大阪', defaultCategory: 'live' },
  // 奈良 / 京都
  { patterns: ['京都市京セラ美術館', '京瓷美术馆'], venue: '京都市京セラ美術館', city: '京都', defaultCategory: 'exhibition' },
  { patterns: ['みやこめっせ'], venue: 'みやこめっせ', city: '京都', defaultCategory: 'expo' },
  { patterns: ['ロームシアター京都'], venue: 'ロームシアター京都', city: '京都', defaultCategory: 'live' },
  { patterns: ['东大寺', '東大寺', '兴福寺', '興福寺'], venue: '东大寺 · 兴福寺', city: '奈良', defaultCategory: 'pilgrimage' },
  // 名古屋 / 福冈 / 札幌
  { patterns: ['バンテリンドーム', 'ナゴヤドーム', '名古屋巨蛋'], venue: 'バンテリンドーム ナゴヤ', city: '名古屋', defaultCategory: 'live' },
  { patterns: ['日本ガイシホール'], venue: '日本ガイシホール', city: '名古屋', defaultCategory: 'live' },
  { patterns: ['ポートメッセなごや'], venue: 'ポートメッセなごや', city: '名古屋', defaultCategory: 'expo' },
  { patterns: ['Zepp Nagoya'], venue: 'Zepp Nagoya', city: '名古屋', defaultCategory: 'live' },
  { patterns: ['ダイアモンドホール', 'Diamond Hall'], venue: 'ダイアモンドホール', city: '名古屋', defaultCategory: 'live' },
  { patterns: ['みずほPayPayドーム', '福岡PayPayドーム', 'PayPayドーム'], venue: 'みずほPayPayドーム福岡', city: '福冈', defaultCategory: 'live' },
  { patterns: ['マリンメッセ福岡'], venue: 'マリンメッセ福岡', city: '福冈', defaultCategory: 'live' },
  { patterns: ['Zepp Fukuoka'], venue: 'Zepp Fukuoka', city: '福冈', defaultCategory: 'live' },
  { patterns: ['DRUM LOGOS'], venue: 'DRUM LOGOS', city: '福冈', defaultCategory: 'live' },
  { patterns: ['札幌ドーム', '大和ハウス プレミストドーム'], venue: '札幌ドーム', city: '札幌', defaultCategory: 'live' },
  { patterns: ['Zepp Sapporo'], venue: 'Zepp Sapporo', city: '札幌', defaultCategory: 'live' },
  // 海外
  { patterns: ['香港亚洲国际博览馆', '亚洲国际博览馆', 'AsiaWorld-Expo'], venue: '香港亚洲国际博览馆 10号展馆', city: '香港', defaultCategory: 'live' },
];

const CITY_KEYWORDS: { patterns: string[]; city: string }[] = [
  { patterns: ['東京', '东京', 'Tokyo', '羽田'], city: '东京' },
  { patterns: ['横浜', '横滨', 'Yokohama', '神奈川'], city: '横滨' },
  { patterns: ['大阪', 'Osaka', '関西空港', '关西机场'], city: '大阪' },
  { patterns: ['京都', 'Kyoto'], city: '京都' },
  { patterns: ['奈良', 'Nara'], city: '奈良' },
  { patterns: ['千葉', '千叶', 'Chiba', '幕張', '幕张', '成田'], city: '千叶' },
  { patterns: ['埼玉', 'Saitama', 'さいたま'], city: '埼玉' },
  { patterns: ['名古屋', 'Nagoya', '愛知'], city: '名古屋' },
  { patterns: ['福岡', '福冈', 'Fukuoka'], city: '福冈' },
  { patterns: ['札幌', 'Sapporo', '北海道'], city: '札幌' },
  { patterns: ['神戸', '神户', 'Kobe'], city: '神户' },
  { patterns: ['仙台', 'Sendai'], city: '仙台' },
  { patterns: ['香港', 'Hong Kong'], city: '香港' },
  { patterns: ['首尔', '首爾', 'Seoul', 'ソウル', '韩国', '韓國', 'South Korea', 'Korea'], city: '首尔' },
  { patterns: ['台北', 'Taipei'], city: '台北' },
];

const AREA_TO_CITY: { patterns: string[]; city: string }[] = [
  {
    patterns: [
      '新木場', '渋谷', '新宿', '池袋', '品川', '六本木', '恵比寿', '原宿',
      '表参道', '秋葉原', '上野', 'お台場', '有明', '豊洲', '中野', '立川',
      '日比谷', '銀座', '赤坂', '羽田', '水道橋', '後楽園', '九段下', '両国',
      '目黒', '代官山', '吉祥寺', '浅草', '江東', '港区', '千代田', '中央区',
      '世田谷', '杉並', '練馬', '板橋', '大田区', 'ariake',
    ],
    city: '东京',
  },
  {
    patterns: ['難波', 'なんば', '心斎橋', '梅田', '天王寺', '京橋', '桜島', '森ノ宮', '吹田', '堺'],
    city: '大阪',
  },
  {
    patterns: ['みなとみらい', '関内', '新横浜', '桜木町', '元町', '鶴見'],
    city: '横滨',
  },
  {
    patterns: ['舞浜', '海浜幕張', '蘇我', '船橋', '市川', '柏'],
    city: '千叶',
  },
  {
    patterns: ['大宮', '所沢', '川口', '浦和', 'さいたま新都心'],
    city: '埼玉',
  },
  {
    patterns: ['栄', '大須', '金山', '鶴舞', '名駅'],
    city: '名古屋',
  },
  {
    patterns: ['烏丸', '河原町', '岡崎', '出町柳', '祇園'],
    city: '京都',
  },
  {
    patterns: ['博多', '天神', '中洲', '百道'],
    city: '福冈',
  },
  {
    patterns: ['すすきの', '大通', '中島公園'],
    city: '札幌',
  },
];

function inferCityFromText(text: string): string | undefined {
  const lower = text.toLowerCase();
  for (const entry of CITY_KEYWORDS) {
    if (entry.patterns.some((p) => lower.includes(p.toLowerCase()))) {
      return entry.city;
    }
  }
  for (const entry of AREA_TO_CITY) {
    if (entry.patterns.some((p) => lower.includes(p.toLowerCase()))) {
      return entry.city;
    }
  }
  return undefined;
}

function normalizeText(raw: string): string {
  return raw
    .replace(/[０-９]/g, (ch) =>
      String.fromCharCode(ch.charCodeAt(0) - 0xfee0)
    )
    .replace(/：/g, ':')
    .replace(/／/g, '/')
    .replace(/\u3000/g, ' ')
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

function stripTrailingLocaleHint(val: string): string {
  return val
    .replace(/[（(]\s*(?:東京都|神奈川県|大阪府|京都府|奈良県|千葉県|埼玉県|愛知県|福岡県|北海道|香港时间|日本时间|JST|HKT|KST)\s*[）)]$/i, '')
    .trim();
}

function extractDate(text: string, contextYear?: number): string | undefined {
  const todayStr = getJapanTodayString();
  const todayParts = parseDateParts(todayStr)!;
  const fallbackYear = contextYear ?? todayParts.year;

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
    let candidate = datePartsToString(fallbackYear, month, day);
    if (parseDateParts(candidate)) {
      if (!contextYear && candidate < todayStr) {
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
    一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 日: 0, 天: 0,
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

  // Month/Day slash or dot: 3/14 or 5.4 or 8.23
  const mdSlash =
    /(?:^|[\s(（])(\d{1,2})[/.](\d{1,2})(?=[\s)）(]|$)/.exec(text);
  if (mdSlash) {
    const month = Number(mdSlash[1]);
    const day = Number(mdSlash[2]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      let candidate = datePartsToString(fallbackYear, month, day);
      if (parseDateParts(candidate)) {
        if (!contextYear && candidate < todayStr) {
          candidate = datePartsToString(todayParts.year + 1, month, day);
        }
        if (parseDateParts(candidate)) return candidate;
      }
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

  const openMatch =
    /(?:開場|开场|OPEN)\s*:?\s*(\d{1,2}):(\d{2})/i.exec(text) ||
    /(\d{1,2}):(\d{2})\s*(?:開場|开场|OPEN)/i.exec(text);
  if (openMatch) {
    openTime = validateTime(openMatch[1], openMatch[2]);
  }

  const startMatch =
    /(?:開演|开演|START|開始|开始)\s*:?\s*(\d{1,2}):(\d{2})/i.exec(text) ||
    /(\d{1,2}):(\d{2})\s*(?:開演|开演|START|開始|开始)/i.exec(text);
  if (startMatch) {
    startTime = validateTime(startMatch[1], startMatch[2]);
  }

  if (!openTime && !startTime) {
    const filteredText = text
      .split('\n')
      .filter((l) => !/(?:受付時間|サポートセンター|お問合せ|お問い合わせ|営業時間)/.test(l))
      .join('\n');

    const fallback = /(\d{1,2}):(\d{2})/.exec(filteredText);
    if (fallback) {
      startTime = validateTime(fallback[1], fallback[2]);
    }

    if (!startTime) {
      const jpCnHalf = /(\d{1,2})\s*(?:点|時|时)\s*半/.exec(filteredText);
      if (jpCnHalf) {
        startTime = validateTime(jpCnHalf[1], '30');
      } else {
        const jpCnMin = /(\d{1,2})\s*(?:点|時|时)\s*(\d{1,2})/.exec(filteredText);
        if (jpCnMin) {
          startTime = validateTime(jpCnMin[1], jpCnMin[2]);
        } else {
          const jpCnHour = /(\d{1,2})\s*(?:点|時|时)/.exec(filteredText);
          if (jpCnHour) {
            startTime = validateTime(jpCnHour[1], '00');
          }
        }
      }
    }
  }

  return { openTime, startTime };
}

function extractVenueAndCity(
  text: string,
  preferredVenueLine?: string
): {
  venue?: string;
  city?: string;
  defaultCategory?: EventCategory;
} {
  if (preferredVenueLine) {
    const cleanVenue = stripTrailingLocaleHint(
      preferredVenueLine.replace(/^[・•●■◆▶▼★☆※\-\s]+/, '').trim()
    );
    const lowerVenue = cleanVenue.toLowerCase();
    for (const entry of VENUE_DICTIONARY) {
      if (entry.patterns.some((p) => lowerVenue.includes(p.toLowerCase()))) {
        const normalized = normalizeVenueName(entry.venue);
        return {
          venue: normalized?.displayName ?? entry.venue,
          city: entry.city,
          defaultCategory: entry.defaultCategory,
        };
      }
    }
    const normalized = normalizeVenueName(cleanVenue);
    return {
      venue: normalized?.displayName ?? cleanVenue,
      city: inferCityFromText(cleanVenue),
    };
  }

  const lower = text.toLowerCase();
  for (const entry of VENUE_DICTIONARY) {
    if (entry.patterns.some((p) => lower.includes(p.toLowerCase()))) {
      const normalized = normalizeVenueName(entry.venue);
      return {
        venue: normalized?.displayName ?? entry.venue,
        city: entry.city,
        defaultCategory: entry.defaultCategory,
      };
    }
  }

  let venue: string | undefined;
  const labelMatch =
    /^[・•●■◆▶▼★☆※\-\s]*(?:会場名|会場|会场|演出场馆|開催場所|場所|地点|Venue)\s*[:.]\s*([^\n/]{2,48})/im.exec(
      text
    );
  if (labelMatch) {
    venue = stripTrailingLocaleHint(labelMatch[1].trim());
  }

  const city = inferCityFromText(venue ?? text);

  return { venue, city };
}

function inferTicketStatus(text: string): TicketStatus | undefined {
  if (
    /(?:スマチケダウンロード開始|スマチケダウンロードが可能|チケットダウンロードが可能|ダウンロード開始|電子チケット受取|発券完了|発券済み|已出票)/i.test(
      text
    )
  ) {
    return 'issued';
  }
  if (
    /(?:当選のご案内|当選のお知らせ|ご当選|チケットをご用意|ご用意することができました|ご用意できました|已中选)/i.test(
      text
    )
  ) {
    return 'won';
  }
  if (
    /(?:抽選申込|申込み完了|お申込みを受け付けました|エントリー完了|当落発表|待抽选)/i.test(
      text
    )
  ) {
    return 'lottery';
  }
  return undefined;
}

function isTicketingEmail(text: string): boolean {
  return /(?:イープラス|eplus\.jp|チケットぴあ|ローソンチケット|ローチケ|LivePocket|スマチケ|送信専用|ご利用いただきまして)/i.test(
    text
  );
}

function isDecorativeOrGreetingLine(line: string): boolean {
  const t = line.trim();
  if (!t) return true;
  if (/^[-─━═=＊*・•\s]+$/.test(t)) return true;
  if (/^e\+[━─]+|[━─]+e\+$/i.test(t)) return true;
  if (/^＜.+＞$/.test(t)) return true;
  if (/^(?:▼チケット情報|▼ダウンロード方法|公演概要|演出基本信息)$/.test(t)) {
    return true;
  }
  if (
    /(?:ご利用いただきまして|誠にありがとうございます|今後とも.*よろしくお願い|送信専用)/.test(
      t
    )
  ) {
    return true;
  }
  return false;
}

function isFlightBlock(text: string): boolean {
  return (
    /(?:飞往|乘坐|航班|フライト|flight|ctrip\.com\/webapp\/flight|浦东机场|羽田T\d|成田T\d)/i.test(
      text
    ) && /\b(?:JL|NH|MU|CA|CZ|FM|HO|9C|CX|HX|KE|OZ|LJ|TW|MM|GK|BC|BR|CI)\s?\d{2,4}\b/i.test(text)
  );
}

function parseFlightBlock(
  text: string,
  lines: string[],
  contextYear?: number
): ParsedEventResult {
  const flightMatch =
    /\b([A-Z]{2})\s?(\d{2,4})\b/i.exec(text);
  const flightNo = flightMatch
    ? `${flightMatch[1].toUpperCase()}${flightMatch[2]}`
    : undefined;

  const date = extractDate(text, contextYear);
  const timeRange = /(\d{1,2}:\d{2})\s*[-–—~〜]\s*(\d{1,2}:\d{2})/.exec(text);
  const startTime = timeRange
    ? validateTime(timeRange[1].split(':')[0], timeRange[1].split(':')[1])
    : undefined;
  const endTime = timeRange
    ? validateTime(timeRange[2].split(':')[0], timeRange[2].split(':')[1])
    : undefined;

  const urlMatch = /https?:\/\/[^\s)）>]+/i.exec(text);
  const externalUrl = urlMatch ? urlMatch[0] : undefined;

  // Parse route departure/arrival
  let departure: string | undefined;
  let arrival: string | undefined;

  const routeDash = /([^\s\d]+T\d|上海浦东[^\s-]*|浦东机场[^\s-]*|虹桥[^\s-]*)\s*[-–—→]\s*([^\s\d]+T\d|东京羽田[^\s]*|羽田[^\s]*|成田[^\s]*|大阪[^\s]*|关西[^\s]*)/.exec(
    text
  );
  if (routeDash) {
    departure = routeDash[1].replace(/^乘坐[A-Z]{2}\d+\s*/i, '').trim();
    arrival = routeDash[2].trim();
  } else {
    const flyTo = /飞往\s*([^\s|｜\n]+)/.exec(text);
    if (flyTo) {
      arrival = flyTo[1].trim();
    }
    const airportLine = lines.find((l) => /机场|T\d/.test(l) && !/https?:\/\//.test(l));
    if (airportLine && !departure) {
      departure = airportLine.trim();
    }
  }

  const city =
    inferCityFromText(arrival ?? '') ??
    inferCityFromText(text.replace(departure ?? '', '')) ??
    '东京';

  const title = flightNo
    ? arrival
      ? departure && arrival.includes(departure)
        ? `${flightNo} 飞往${city}`
        : `${flightNo} ${departure ? `${departure} → ${arrival}` : `飞往${arrival}`}`
      : flightNo
    : `飞往${city}`;

  const matchedLabels = ['类型', '标题'];
  if (date) matchedLabels.push('日期');
  if (startTime || endTime) matchedLabels.push('时间');
  if (city) matchedLabels.push('城市');
  if (flightNo) matchedLabels.push('航班号');
  if (externalUrl) matchedLabels.push('订单链接');

  return {
    title: title.length > 44 ? `${flightNo ?? ''} 飞往${city}`.trim() : title,
    date,
    startTime,
    endTime,
    flightNo,
    departure,
    arrival: arrival ?? city,
    externalUrl,
    city,
    venue: flightNo ? `${flightNo}${arrival ? ` · ${arrival}` : ''}` : undefined,
    category: 'flight',
    ticketStatus: 'none',
    matchedLabels,
  };
}

interface StructuredFields {
  titleLine?: string;
  venueLine?: string;
  dateTimeLine?: string;
  openLine?: string;
  startLine?: string;
  seatLine?: string;
}

function extractStructuredFields(lines: string[]): StructuredFields {
  const fields: StructuredFields = {};
  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    // Handle `▼She is Legend` or `▼HEAVEN BURNS RED LIVE 2026` as explicit title header
    if (
      !fields.titleLine &&
      /^▼/.test(trimmed) &&
      !/^▼(?:チケット情報|ダウンロード方法|注意事項|お問合せ)/.test(trimmed)
    ) {
      const candidate = trimmed.replace(/^▼\s*/, '').trim();
      if (candidate.length >= 2) {
        fields.titleLine = candidate;
        continue;
      }
    }

    const cleaned = trimmed.replace(/^[・•●■◆▶▼★☆※\-\s]+/, '').trim();
    if (!cleaned || isDecorativeOrGreetingLine(cleaned)) continue;

    let m: RegExpExecArray | null;
    if (
      !fields.titleLine &&
      (m = /^(?:公演名|公演タイトル|イベント名|ライブ名|タイトル|興行名|商品名|催事名|演出名称|活动名称|活动|标题)\s*[:.]\s*(.+)$/i.exec(
        cleaned
      ))
    ) {
      fields.titleLine = m[1].trim();
      continue;
    }
    if (
      !fields.venueLine &&
      (m = /^(?:会場名|会場|演出场馆|開催場所|場所|会场|地点|Venue)\s*[:.]\s*(.+)$/i.exec(
        cleaned
      ))
    ) {
      fields.venueLine = stripTrailingLocaleHint(m[1].trim());
      continue;
    }
    if (
      !fields.dateTimeLine &&
      (m = /^(?:公演日時|開催日時|演出时间|日時|日程|公演日|開催日)\s*[:.]\s*(.+)$/i.exec(
        cleaned
      ))
    ) {
      fields.dateTimeLine = m[1].trim();
      continue;
    }
    if (!fields.openLine && (m = /^(?:開場|开场|OPEN)\s*[:.]\s*(.+)$/i.exec(cleaned))) {
      fields.openLine = cleaned;
      continue;
    }
    if (
      !fields.startLine &&
      (m = /^(?:開演|开演|START|開始|开始)\s*[:.]\s*(.+)$/i.exec(cleaned))
    ) {
      fields.startLine = cleaned;
      continue;
    }
    if (
      !fields.seatLine &&
      (m = /^(?:座席|席種|整理番号|座位)\s*[:.]\s*(.+)$/i.exec(cleaned))
    ) {
      fields.seatLine = m[1].trim();
    }
  }
  return fields;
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
  if (/(?:コラボカフェ|カフェ|pop[- ]?up|ポップアップ|联动|快闪|cafe)/i.test(lower)) {
    return 'cafe';
  }
  if (/(?:観光|观光|聖地|巡礼|聖地巡礼|ライブハウス巡り|东大寺|兴福寺|東大寺|興福寺)/i.test(lower)) {
    return 'pilgrimage';
  }
  if (/(?:展覧会|美術展|美術館|企画展|特展|展览|原画展|exhibition)/i.test(lower)) {
    return 'exhibition';
  }
  if (/(?:即売会|コミケ|コミックマーケット|同人|expo|フェス|展示会|博览|展会|fes\b)/i.test(lower)) {
    return 'expo';
  }
  if (
    /(?:live|tour|concert|gig|公演|ライブ|ツアー|ファンミ|ドーム|ホール|アリーナ|livehouse)/i.test(
      lower
    )
  ) {
    return 'live';
  }
  return venueDefault;
}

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
    .replace(/^[・•●■◆▶▼★☆※\-\s]*(?:会場名|会場|会场|演出场馆|場所|地点|公演日時|開催日時|公演日|日程|演出时间)\s*[:.]\s*/i, '')
    .trim();
  if (matched.seatInfo && cleaned === matched.seatInfo) return true;
  if (/^(?:アリーナ|スタンド|1階|2階|3階|1F|2F|3F|整理番号|座席|座位)/i.test(cleaned)) {
    return true;
  }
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

function extractDeadline(
  text: string,
  contextYear?: number
): {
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
      const d = extractDate(afterKeyword, contextYear) || extractDate(line, contextYear);
      if (d) {
        return { ticketDeadline: d, ticketDeadlineKind: kind };
      }
    }
  }
  return {};
}

function buildEmailActionableNote(
  text: string,
  lines: string[],
  ticketStatus?: TicketStatus
): string | undefined {
  const parts: string[] = [];

  if (ticketStatus === 'issued' && /スマチケ/i.test(text)) {
    const noTransfer = /分配操作が行えない|分配不可/.test(text);
    parts.push(
      noTransfer
        ? 'e+ スマチケ已可下载 · 本公演不可分配，请用入场当天手机下载'
        : 'e+ スマチケ已可下载'
    );
  } else if (ticketStatus === 'won' && /イープラス|eplus/i.test(text)) {
    parts.push('e+ 已中选');
  }

  for (const line of lines) {
    if (/(?:受付時間|サポートセンター|お問合せ|お問い合わせ|営業時間)/.test(line)) {
      continue;
    }
    if (/(?:入金期限|支払期限|入金締切|付款截止|缴费截止|当落発表|発券開始)/.test(line)) {
      const cleaned = line.replace(/^[・•●■◆▶▼★☆※\-\s]+/, '').trim();
      if (cleaned && !parts.includes(cleaned)) {
        parts.push(cleaned);
      }
    }
  }

  const urlMatches = text.match(/https?:\/\/[^\s)）>]+/gi) ?? [];
  for (const url of urlMatches) {
    if (/contact-form|support|faq|help|privacy/i.test(url)) continue;
    if (/^https?:\/\/eplus\.jp\/?$/i.test(url)) continue;
    if (!parts.some((p) => p.includes(url))) {
      parts.push(`照会链接：${url}`);
      break;
    }
  }

  if (parts.length === 0) return undefined;
  return parts.slice(0, 4).join('\n');
}

export function parseJapanEventText(
  raw: string,
  contextYear?: number
): ParsedEventResult {
  const text = normalizeText(raw).trim();
  if (!text) return { matchedLabels: [] };

  const isMultiLine = text.includes('\n');
  const lines = text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  // Flight block fast-path
  if (isFlightBlock(text)) {
    return parseFlightBlock(text, lines, contextYear);
  }

  const structured = isMultiLine ? extractStructuredFields(lines) : {};
  const isOfficialEmail = isMultiLine && isTicketingEmail(text);
  const ticketStatus = inferTicketStatus(text);

  const eventLinesText = isMultiLine
    ? [structured.dateTimeLine, structured.openLine, structured.startLine]
        .filter(Boolean)
        .join('\n') ||
      lines
        .filter(
          (l) =>
            !isDecorativeOrGreetingLine(l) &&
            !/(?:期限|締切|截止|入金|受付|物販|物贩|当落|発券|サポートセンター|お問合せ|お問い合わせ|営業時間)/.test(
              l
            )
        )
        .join('\n') ||
      text
    : text;

  const date = extractDate(eventLinesText, contextYear);
  const { openTime, startTime } = extractTimes(eventLinesText);
  const { venue, city, defaultCategory } = extractVenueAndCity(
    eventLinesText,
    structured.venueLine
  );
  const seatInfo = structured.seatLine || extractSeatInfo(text);
  const categorySource = isOfficialEmail
    ? [structured.titleLine, structured.venueLine, structured.dateTimeLine]
        .filter(Boolean)
        .join(' ') || eventLinesText
    : [structured.titleLine, eventLinesText].filter(Boolean).join(' ');
  const category = inferCategory(categorySource, defaultCategory);
  const { ticketDeadline, ticketDeadlineKind } = extractDeadline(
    text,
    contextYear
  );

  // Capture any non-boilerplate external URL for non-email blocks
  let externalUrl: string | undefined;
  const rawUrls = text.match(/https?:\/\/[^\s)）>]+/gi) ?? [];
  for (const url of rawUrls) {
    if (/contact-form|support|faq|help|privacy/i.test(url)) continue;
    if (/^https?:\/\/eplus\.jp\/?$/i.test(url)) continue;
    externalUrl = url;
    break;
  }

  let title: string | undefined;
  let titleLineIndex = -1;

  if (structured.titleLine) {
    title = structured.titleLine.slice(0, 72);
    titleLineIndex = lines.findIndex((l) => l.includes(structured.titleLine!));
  } else if (isMultiLine) {
    for (let i = 0; i < lines.length; i += 1) {
      const rawLine = lines[i];
      if (isDecorativeOrGreetingLine(rawLine)) continue;
      if (/(?:期限|締切|截止|入金|受付|物販|物贩|http)/i.test(rawLine)) {
        continue;
      }
      const cleaned = rawLine
        .replace(/^[・•●■◆▶▼★☆※\-\s]+/, '')
        .replace(/^【(?:公演|イベント|ライブ|告知|当選|抽选|日程)】\s*/i, '')
        .replace(/^(?:公演名|イベント名|タイトル|演出名称|活动|标题)\s*[:.]\s*/i, '')
        .trim();
      if (!cleaned || cleaned.length < 2) continue;
      if (isPureMetadataLine(cleaned, { venue, seatInfo })) continue;

      const strippedTitle = stripTemporalAndSeatTokens(cleaned);
      if (strippedTitle.length >= 2) {
        title = strippedTitle.slice(0, 72);
        titleLineIndex = i;
        break;
      }
    }
  } else {
    const cleaned = text
      .replace(/^【(?:公演|イベント|ライブ|告知|当選|抽选|日程)】\s*/i, '')
      .replace(/^(?:公演名|イベント名|タイトル|演出名称|活动|标题)\s*[:.]\s*/i, '')
      .trim();
    const strippedSingle = stripTemporalAndSeatTokens(cleaned);
    if (strippedSingle.length >= 1) {
      title = strippedSingle.slice(0, 72);
    } else if (venue) {
      title = venue;
    }
  }

  let remainingNote: string | undefined;
  if (isOfficialEmail) {
    remainingNote = buildEmailActionableNote(text, lines, ticketStatus);
  } else if (isMultiLine && !structured.titleLine) {
    const leftover: string[] = [];
    for (let i = 0; i < lines.length; i += 1) {
      if (i === titleLineIndex) continue;
      const line = lines[i];
      if (isDecorativeOrGreetingLine(line)) continue;
      if (
        !isPureMetadataLine(line, { venue, seatInfo }) ||
        /(?:期限|締切|截止|入金|受付|物販|物贩|http)/i.test(line)
      ) {
        const compact = line.replace(/\s+/g, '');
        if (venue && compact === venue.replace(/\s+/g, '')) continue;
        leftover.push(line);
      }
    }
    if (leftover.length > 0) {
      remainingNote = leftover.join('\n');
    }
  } else if (isMultiLine && structured.titleLine) {
    // Only keep explicit deadline / memo lines from clean structured cards
    const leftover: string[] = [];
    for (const line of lines) {
      if (/(?:入金期限|支払期限|入金締切|当落発表|発券開始|物販|物贩)/.test(line)) {
        leftover.push(line.replace(/^[・•●■◆▶▼★☆※\-\s]+/, '').trim());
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
  if (ticketStatus) matchedLabels.push('票态');
  if (category) matchedLabels.push('类型');
  if (ticketDeadline) matchedLabels.push('截止日');
  if (externalUrl) matchedLabels.push('链接');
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
    ticketStatus,
    ticketDeadline,
    ticketDeadlineKind,
    externalUrl,
    remainingNote,
    matchedLabels,
  };
}

/**
 * Dominant explicit 4-digit year across a bulk paste (e.g. 2026 in the user's 17-item log)
 * so undated notes like "5.4 奈良観光" or "8.23 Bushiroad Expo" inherit 2026 cleanly.
 */
function detectDominantYear(text: string): number | undefined {
  const counts = new Map<number, number>();
  const re = /(20\d{2})\s*(?:年|\/|\.|[-])/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const y = Number(m[1]);
    counts.set(y, (counts.get(y) ?? 0) + 1);
  }
  let bestYear: number | undefined;
  let bestCount = 0;
  for (const [y, c] of counts.entries()) {
    if (c > bestCount) {
      bestYear = y;
      bestCount = c;
    }
  }
  return bestYear;
}

/**
 * Universal Multi-Block Bulk Event Parser:
 * Splits free-form pastes mixing e+ ticket blocks, `▼Title` blocks, `•` bullet lists,
 * Ctrip flight cards, and single-line travel notes into structured ParsedEventResult[].
 */
export function parseBulkJapanEvents(raw: string): ParsedEventResult[] {
  const normalized = normalizeText(raw).trim();
  if (!normalized) return [];

  // If this looks like a single official full email (e.g. long e+スマチケ with 1 公演名), parse as 1
  const titleLabelCount = (
    normalized.match(/(?:公演名|イベント名|演出名称|ライブ名)\s*[:.]/g) ?? []
  ).length;
  const headerStartCount = (
    normalized.match(/^(?:▼|公演概要|演出基本信息|飞往|乘坐)/gm) ?? []
  ).length;

  if (
    isTicketingEmail(normalized) &&
    titleLabelCount <= 1 &&
    headerStartCount <= 2
  ) {
    const single = parseJapanEventText(normalized);
    return single.title ? [single] : [];
  }

  const dominantYear = detectDominantYear(normalized);

  // Split on explicit block headers or 2+ blank lines
  const lines = normalized.split('\n');
  const rawChunks: string[] = [];
  let buffer: string[] = [];
  let blankStreak = 0;

  const flush = () => {
    const joined = buffer.join('\n').trim();
    if (joined) rawChunks.push(joined);
    buffer = [];
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      blankStreak += 1;
      if (blankStreak >= 2 && buffer.length > 0) {
        flush();
      }
      continue;
    }
    blankStreak = 0;

    // Ignore pure separator lines right between blocks
    if (/^[-─━═=]{5,}$/.test(trimmed)) {
      if (buffer.length > 0) {
        // Keep separator only if inside a ticket block with no date yet; else ignore
        const bufText = buffer.join('\n');
        if (/(?:公演日時|公演日|開催日時|演出时间)/.test(bufText)) {
          flush();
        }
      }
      continue;
    }

    const isLabeledTitleStarter =
      /^[・•●■◆]?\s*(?:公演名|イベント名|演出名称|ライブ名)\s*[:.]/.test(
        trimmed
      ) &&
      buffer.length > 0 &&
      /(?:公演名|イベント名|演出名称|ライブ名|公演日時|公演日|開催日時|演出时间|会場|会场|演出场馆)/.test(
        buffer.join('\n')
      );

    const isBlockStarter =
      /^▼/.test(trimmed) ||
      /^(?:公演概要|演出基本信息)$/.test(trimmed) ||
      /^(?:飞往|乘坐)/.test(trimmed) ||
      /^\d{1,2}[/.]\d{1,2}\s+\S/.test(trimmed) ||
      isLabeledTitleStarter;

    if (isBlockStarter && buffer.length > 0) {
      flush();
    }

    buffer.push(trimmed);
  }
  flush();

  const results: ParsedEventResult[] = [];
  for (const chunk of rawChunks) {
    if (/^[-─━═=\s•・]+$/.test(chunk)) continue;
    const parsed = parseJapanEventText(chunk, dominantYear);
    if (parsed.title && (parsed.date || parsed.venue || parsed.flightNo)) {
      results.push(parsed);
    }
  }

  return results;
}
