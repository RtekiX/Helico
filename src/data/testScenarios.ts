import { EventItem } from '../types/event';
import { addDaysToDate, getJapanTodayString } from '../utils/date';
import { createReal2026Events } from './real2026';

export type TestScenarioId =
  | 'real-2026'
  | 'multi-year-gap'
  | 'dense-future'
  | 'pan-asia-stress'
  | 'empty-upcoming';

export interface TestScenarioMeta {
  id: TestScenarioId;
  label: string;
  summary: string;
  create: () => EventItem[];
}

function makeEvent(
  item: Omit<
    EventItem,
    'status' | 'attendedAt' | 'isSample' | 'createdAt' | 'updatedAt'
  >,
  forceStatus?: 'upcoming' | 'attended'
): EventItem {
  const today = getJapanTodayString();
  const nowIso = new Date().toISOString();
  const status = forceStatus ?? (item.date <= today ? 'attended' : 'upcoming');
  return {
    ...item,
    status,
    attendedAt: status === 'attended' ? `${item.date}T12:00:00.000Z` : undefined,
    isSample: false,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

function createMultiYearGapEvents(): EventItem[] {
  const base = createReal2026Events();
  const extra: EventItem[] = [
    // 2023 (gap year 2024 intentionally left empty)
    makeEvent(
      {
        id: 'scn-2023-01',
        title: 'Poppin’Party 10th LIVE「Starry Night」',
        date: '2023-03-18',
        startTime: '17:30',
        city: '东京',
        venue: '日本武道館',
        lat: 35.6933,
        lon: 139.7499,
        category: 'live',
        ticketStatus: 'issued',
      },
      'attended'
    ),
    makeEvent(
      {
        id: 'scn-2023-02',
        title: '沼津海边圣地巡礼',
        date: '2023-05-04',
        city: '沼津',
        venue: '内浦・長井崎',
        category: 'pilgrimage',
        ticketStatus: 'none',
      },
      'attended'
    ),
    makeEvent(
      {
        id: 'scn-2023-03',
        title: 'BanG Dream! 11th☆LIVE 大阪公演',
        date: '2023-07-22',
        startTime: '18:00',
        city: '大阪',
        venue: '大阪城ホール',
        lat: 34.6873,
        lon: 135.5262,
        category: 'live',
        ticketStatus: 'issued',
      },
      'attended'
    ),
    makeEvent(
      {
        id: 'scn-2023-04',
        title: '横浜赤レンガ 冬季光影企划展',
        date: '2023-11-11',
        startTime: '11:00',
        city: '横滨',
        venue: '横浜赤レンガ倉庫',
        lat: 35.4526,
        lon: 139.6425,
        category: 'exhibition',
        ticketStatus: 'none',
      },
      'attended'
    ),
    // 2025 + cross-year run 2025-12-31 -> 2026-01-01
    makeEvent(
      {
        id: 'scn-2025-01',
        title: 'She is Legend Zepp Tour 2025 福冈站',
        date: '2025-06-14',
        startTime: '18:00',
        city: '福冈',
        venue: 'Zepp Fukuoka',
        lat: 33.5954,
        lon: 130.3621,
        category: 'live',
        ticketStatus: 'issued',
      },
      'attended'
    ),
    makeEvent(
      {
        id: 'scn-2025-02',
        title: 'Roselia LIVE TOUR 名古屋公演',
        date: '2025-09-20',
        startTime: '17:00',
        city: '名古屋',
        venue: '日本ガイシホール',
        lat: 35.1066,
        lon: 136.9154,
        category: 'live',
        ticketStatus: 'issued',
      },
      'attended'
    ),
    makeEvent(
      {
        id: 'scn-2025-03',
        title: 'COUNTDOWN LIVE 2025→2026',
        date: '2025-12-31',
        startTime: '22:00',
        city: '东京',
        venue: '東京ガーデンシアター',
        lat: 35.6378,
        lon: 139.7924,
        category: 'live',
        ticketStatus: 'issued',
      },
      'attended'
    ),
    makeEvent(
      {
        id: 'scn-2026-ny',
        title: 'NEW YEAR SPECIAL GIG 2026',
        date: '2026-01-01',
        startTime: '17:00',
        city: '东京',
        venue: '東京ガーデンシアター',
        lat: 35.6378,
        lon: 139.7924,
        category: 'live',
        ticketStatus: 'issued',
      },
      'attended'
    ),
  ];
  return [...base, ...extra];
}

function createDenseFutureEvents(): EventItem[] {
  const today = getJapanTodayString();
  const attended2026 = createReal2026Events().filter(
    (e) => e.status === 'attended'
  );
  const upcoming: EventItem[] = [
    makeEvent(
      {
        id: 'scn-fut-today',
        title: 'SHIBUYA WINTER SESSION',
        date: today,
        openTime: '18:00',
        startTime: '19:00',
        city: '东京',
        venue: 'Zepp Shinjuku',
        lat: 35.6956,
        lon: 139.7011,
        category: 'live',
        ticketStatus: 'issued',
      },
      'upcoming'
    ),
    makeEvent(
      {
        id: 'scn-fut-tmr',
        title: '秋叶原 年末主题特展',
        date: addDaysToDate(today, 1),
        startTime: '11:00',
        city: '东京',
        venue: '秋葉原 UDX',
        lat: 35.7005,
        lon: 139.7726,
        category: 'exhibition',
        ticketStatus: 'none',
      },
      'upcoming'
    ),
    makeEvent(
      {
        id: 'scn-fut-27-f0',
        title: 'NH920 上海浦东 T2 → 东京羽田 T3',
        date: '2027-02-02',
        startTime: '13:10',
        endTime: '17:00',
        flightNo: 'NH920',
        departure: '上海浦东 T2',
        arrival: '东京羽田 T3',
        city: '东京',
        venue: '上海浦东 T2 → 东京羽田 T3',
        category: 'flight',
        ticketStatus: 'none',
      },
      'upcoming'
    ),
    makeEvent(
      {
        id: 'scn-fut-27-01',
        title: 'She is Legend Live 2027',
        date: '2027-02-03',
        openTime: '17:30',
        startTime: '18:30',
        city: '东京',
        venue: 'Zepp Haneda (TOKYO)',
        lat: 35.5453,
        lon: 139.7548,
        category: 'live',
        ticketStatus: 'issued',
      },
      'upcoming'
    ),
    // 2027 Golden Week trip with 3 flights + 3 concerts
    makeEvent(
      {
        id: 'scn-fut-27-f1',
        title: 'JL894 上海浦东 T1 → 大阪关西 T1',
        date: '2027-05-01',
        startTime: '13:15',
        endTime: '16:35',
        flightNo: 'JL894',
        departure: '上海浦东 T1',
        arrival: '大阪关西 T1',
        city: '大阪',
        venue: '上海浦东 T1 → 大阪关西 T1',
        category: 'flight',
        ticketStatus: 'none',
      },
      'upcoming'
    ),
    makeEvent(
      {
        id: 'scn-fut-27-02',
        title: 'GW SPECIAL LIVE DAY1 大阪公演',
        date: '2027-05-02',
        startTime: '17:30',
        city: '大阪',
        venue: 'Zepp Osaka Bayside',
        lat: 34.6664,
        lon: 135.4258,
        category: 'live',
        ticketStatus: 'issued',
      },
      'upcoming'
    ),
    makeEvent(
      {
        id: 'scn-fut-27-f2',
        title: 'ANA25 大阪伊丹 → 东京羽田 T2',
        date: '2027-05-03',
        startTime: '12:00',
        endTime: '13:10',
        flightNo: 'ANA25',
        departure: '大阪伊丹',
        arrival: '东京羽田 T2',
        city: '东京',
        venue: '大阪伊丹 → 东京羽田 T2',
        category: 'flight',
        ticketStatus: 'none',
      },
      'upcoming'
    ),
    makeEvent(
      {
        id: 'scn-fut-27-03',
        title: 'GW SPECIAL LIVE DAY2 东京公演',
        date: '2027-05-04',
        startTime: '18:00',
        city: '东京',
        venue: 'Kアリーナ横浜',
        lat: 35.4628,
        lon: 139.6319,
        category: 'live',
        ticketStatus: 'issued',
      },
      'upcoming'
    ),
    makeEvent(
      {
        id: 'scn-fut-27-04',
        title: 'GW SPECIAL LIVE FINAL',
        date: '2027-05-05',
        startTime: '17:00',
        city: '横滨',
        venue: 'Kアリーナ横浜',
        lat: 35.4628,
        lon: 139.6319,
        category: 'live',
        ticketStatus: 'issued',
      },
      'upcoming'
    ),
    makeEvent(
      {
        id: 'scn-fut-27-f3',
        title: 'JL877 东京羽田 T3 → 上海浦东 T1',
        date: '2027-05-06',
        startTime: '19:20',
        endTime: '21:40',
        flightNo: 'JL877',
        departure: '东京羽田 T3',
        arrival: '上海浦东 T1',
        city: '上海',
        venue: '东京羽田 T3 → 上海浦东 T1',
        category: 'flight',
        ticketStatus: 'none',
      },
      'upcoming'
    ),
    makeEvent(
      {
        id: 'scn-fut-27-05',
        title: '夏日户外音乐节',
        date: '2027-08-14',
        startTime: '16:00',
        city: '千叶',
        venue: '幕張メッセ',
        lat: 35.6484,
        lon: 140.0347,
        category: 'live',
        ticketStatus: 'won',
      },
      'upcoming'
    ),
    makeEvent(
      {
        id: 'scn-fut-27-06',
        title: '秋之剧场企划公演',
        date: '2027-10-16',
        startTime: '18:00',
        city: '京都',
        venue: 'ロームシアター京都',
        lat: 35.013,
        lon: 135.7806,
        category: 'live',
        ticketStatus: 'won',
      },
      'upcoming'
    ),
    // 2028 same-month/day stress
    makeEvent(
      {
        id: 'scn-fut-28-01',
        title: 'She is Legend Live 2028',
        date: '2028-02-03',
        startTime: '18:00',
        city: '东京',
        venue: 'Zepp Haneda (TOKYO)',
        lat: 35.5453,
        lon: 139.7548,
        category: 'live',
        ticketStatus: 'won',
      },
      'upcoming'
    ),
    makeEvent(
      {
        id: 'scn-fut-28-02',
        title: '春末特别公演 2028',
        date: '2028-05-20',
        startTime: '17:30',
        city: '大阪',
        venue: '京セラドーム大阪',
        lat: 34.6693,
        lon: 135.4761,
        category: 'live',
        ticketStatus: 'won',
      },
      'upcoming'
    ),
  ];

  return [...attended2026, ...upcoming];
}

function createPanAsiaStressEvents(): EventItem[] {
  const cities: {
    id: string;
    date: string;
    city: string;
    venue: string;
    title: string;
    lat?: number;
    lon?: number;
    category?: EventItem['category'];
  }[] = [
    { id: 'pa-01', date: '2026-01-12', city: '札幌', venue: 'Zepp Sapporo', title: '北海道雪祭特别演出', lat: 43.0504, lon: 141.3518 },
    { id: 'pa-02', date: '2026-02-08', city: '仙台', venue: '仙台サンプラザ', title: '東北巡演 仙台站', lat: 38.2572, lon: 140.8936 },
    { id: 'pa-03', date: '2026-03-14', city: '东京', venue: '東京ガーデンシアター', title: 'BanG Dream! 47都道府県制覇の旅 〜超長距離ツアー・スプリングスペシャル・アコースティックナイト〜', lat: 35.6378, lon: 139.7924 },
    { id: 'pa-04', date: '2026-04-04', city: '横滨', venue: 'Kアリーナ横浜', title: 'Yokohama Spring Fest', lat: 35.4628, lon: 139.6319 },
    { id: 'pa-05', date: '2026-05-09', city: '名古屋', venue: 'Zepp Nagoya', title: '中部巡演 名古屋站', lat: 35.162, lon: 136.8856 },
    { id: 'pa-06', date: '2026-06-13', city: '大阪', venue: 'BIGCAT', title: '关西专场 大阪站', lat: 34.6722, lon: 135.4981 },
    { id: 'pa-07', date: '2026-06-14', city: '京都', venue: 'KYOTO MUSE', title: '古都连战 京都站', lat: 35.0044, lon: 135.7595 },
    { id: 'pa-08', date: '2026-07-18', city: '福冈', venue: 'Zepp Fukuoka', title: '九州盛夏夜 福冈站', lat: 33.5954, lon: 130.3621 },
    { id: 'pa-09', date: '2026-08-22', city: '那霸', venue: '沖縄コンベンションセンター', title: '冲绳海风特别场', lat: 26.2794, lon: 127.7347 },
    { id: 'pa-10', date: '2026-09-19', city: '台北', venue: 'Zepp New Taipei', title: 'Taipei Autumn Live', lat: 25.0598, lon: 121.4491 },
    { id: 'pa-11', date: '2026-10-17', city: '香港', venue: '香港亚洲国际博览馆 10号展馆', title: 'Hong Kong Ignition Live', lat: 22.3216, lon: 113.9415 },
    { id: 'pa-12', date: '2026-11-08', city: '首尔', venue: 'YES24 LIVE HALL', title: 'Seoul Night Live', lat: 37.5453, lon: 127.1072, category: 'expo' },
    // Intentionally unmapped city (no lat/lon)
    { id: 'pa-13', date: '2026-11-29', city: '水戸', venue: '水戸ライトハウス', title: '茨城小型专场（无坐标测）' },
  ];

  const items: EventItem[] = cities.map((c) =>
    makeEvent(
      {
        id: c.id,
        title: c.title,
        date: c.date,
        startTime: '18:00',
        city: c.city,
        venue: c.venue,
        lat: c.lat,
        lon: c.lon,
        category: c.category ?? 'live',
        ticketStatus: 'issued',
      },
      'attended'
    )
  );

  // Ultra-long flight route
  items.push(
    makeEvent(
      {
        id: 'pa-flight-long',
        title: 'NH968 上海虹桥国际机场 T2 → 大阪关西国际机场 T1',
        date: '2026-06-12',
        startTime: '09:40',
        endTime: '12:55',
        flightNo: 'NH968',
        departure: '上海虹桥国际机场 T2',
        arrival: '大阪关西国际机场 T1',
        city: '大阪',
        venue: '上海虹桥国际机场 T2 → 大阪关西国际机场 T1',
        category: 'flight',
        ticketStatus: 'none',
      },
      'attended'
    )
  );

  // Upcoming anchor
  items.push(
    makeEvent(
      {
        id: 'pa-up-2027',
        title: 'She is Legend Live 2027',
        date: '2027-02-03',
        startTime: '18:00',
        city: '东京',
        venue: 'Zepp Haneda (TOKYO)',
        lat: 35.5453,
        lon: 139.7548,
        category: 'live',
        ticketStatus: 'issued',
      },
      'upcoming'
    )
  );

  return items;
}

function createEmptyUpcomingEvents(): EventItem[] {
  return createReal2026Events().filter((e) => e.status === 'attended');
}

export const TEST_SCENARIOS: TestScenarioMeta[] = [
  {
    id: 'real-2026',
    label: '真实远征 2026–2027',
    summary: '17 条 2026 足迹 + 1 场 2027 待赴约',
    create: createReal2026Events,
  },
  {
    id: 'multi-year-gap',
    label: '断档多年度 2023/2025/2026',
    summary: '含 2024 断档、巡礼口径与跨年连战',
    create: createMultiYearGapEvents,
  },
  {
    id: 'dense-future',
    label: '密集未来 2027–2028',
    summary: '今天/明天、三趟航班与跨年同月撞期',
    create: createDenseFutureEvents,
  },
  {
    id: 'pan-asia-stress',
    label: '泛亚极限 12 城',
    summary: '东亚远距、无坐标城市与超长标题',
    create: createPanAsiaStressEvents,
  },
  {
    id: 'empty-upcoming',
    label: '零待赴约（State 0）',
    summary: '仅保留历史归档，验收晴空空态',
    create: createEmptyUpcomingEvents,
  },
];
