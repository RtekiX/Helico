import { Ionicons } from '@expo/vector-icons';
import {
  EventCategory,
  EventItem,
  MoodTag,
  TicketStatus,
} from '../types/event';
import { colors } from '../theme/tokens';
import { addDaysToDate, getJapanTodayString } from '../utils/date';

type IoniconName = keyof typeof Ionicons.glyphMap;

export const CATEGORY_META: Record<
  EventCategory,
  { label: string; icon: IoniconName; color: string; softBg: string }
> = {
  live: {
    label: 'Live',
    icon: 'musical-notes-outline',
    color: colors.catLive,
    softBg: colors.catLiveSoft,
  },
  expo: {
    label: '展会',
    icon: 'grid-outline',
    color: colors.catExpo,
    softBg: colors.catExpoSoft,
  },
  exhibition: {
    label: '展览',
    icon: 'color-palette-outline',
    color: colors.catExhibition,
    softBg: colors.catExhibitionSoft,
  },
  pilgrimage: {
    label: '巡礼',
    icon: 'compass-outline',
    color: colors.catPilgrimage,
    softBg: colors.catPilgrimageSoft,
  },
  cafe: {
    label: '联动',
    icon: 'cafe-outline',
    color: colors.catCafe,
    softBg: colors.catCafeSoft,
  },
  other: {
    label: '其他',
    icon: 'bookmark-outline',
    color: colors.catOther,
    softBg: colors.catOtherSoft,
  },
};

export const CATEGORY_ORDER: EventCategory[] = [
  'live',
  'expo',
  'exhibition',
  'pilgrimage',
  'cafe',
  'other',
];

export const TICKET_STATUS_META: Record<
  TicketStatus,
  { label: string; dotColor: string; softBg: string; textColor: string }
> = {
  lottery: {
    label: '待抽选',
    dotColor: colors.statusLottery,
    softBg: colors.statusLotterySoft,
    textColor: colors.statusLottery,
  },
  won: {
    label: '已中选',
    dotColor: colors.statusWon,
    softBg: colors.statusWonSoft,
    textColor: colors.statusWon,
  },
  issued: {
    label: '已出票',
    dotColor: colors.statusIssued,
    softBg: colors.statusIssuedSoft,
    textColor: colors.statusIssued,
  },
  none: {
    label: '免票',
    dotColor: colors.statusNone,
    softBg: colors.statusNoneSoft,
    textColor: colors.inkSecondary,
  },
};

export const TICKET_STATUS_ORDER: TicketStatus[] = [
  'lottery',
  'won',
  'issued',
  'none',
];

export const MOOD_META: Record<MoodTag, { label: string; symbol: string }> = {
  epic: { label: '超燃', symbol: '✦' },
  worth: { label: '值了', symbol: '◎' },
  chill: { label: '松弛', symbol: '◡' },
  tired: { label: '暴走', symbol: '≈' },
  again: { label: '再来', symbol: '↻' },
};

export const MOOD_ORDER: MoodTag[] = [
  'epic',
  'worth',
  'chill',
  'tired',
  'again',
];

export const CITY_PRESETS = [
  '东京',
  '横滨',
  '大阪',
  '京都',
  '千叶',
  '名古屋',
  '福冈',
  '札幌',
] as const;

export const QUICK_TIME_PRESETS = [
  '10:00',
  '14:00',
  '17:00',
  '18:00',
  '19:00',
] as const;

export function createSeedEvents(): EventItem[] {
  const today = getJapanTodayString();
  const nowIso = new Date().toISOString();

  return [
    {
      id: 'sample-budokan-live',
      title: '日本武道馆 冬季特别公演',
      date: addDaysToDate(today, 0),
      openTime: '17:00',
      startTime: '18:00',
      city: '东京',
      venue: '日本武道館',
      category: 'live',
      ticketStatus: 'issued',
      seatInfo: '1F 南西 B列 14番',
      note: '提前一小时到九段下站排队买限定周边，记得带荧光棒备用电池。',
      status: 'upcoming',
      isSample: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'sample-yokohama-expo',
      title: '横滨港未来 限定企划展',
      date: addDaysToDate(today, 2),
      openTime: '11:00',
      startTime: '11:00',
      city: '横滨',
      venue: '横浜赤レンガ倉庫',
      category: 'exhibition',
      ticketStatus: 'won',
      note: '顺路逛红砖仓库海边步道，傍晚拍日落刚好。',
      status: 'upcoming',
      isSample: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'sample-kyocera-live',
      title: '京瓷巨蛋 关西特别巡演',
      date: addDaysToDate(today, 36),
      openTime: '16:00',
      startTime: '17:30',
      city: '大阪',
      venue: '京セラドーム大阪',
      category: 'live',
      ticketStatus: 'lottery',
      ticketDeadline: addDaysToDate(today, 1),
      ticketDeadlineKind: 'result',
      note: '散场后阪神线较挤，可步行十分钟到心斋桥方向用餐。',
      status: 'upcoming',
      isSample: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'sample-kyoto-art',
      title: '京都美术馆 春季特展',
      date: addDaysToDate(today, 38),
      openTime: '10:00',
      startTime: '10:00',
      city: '京都',
      venue: '京都市京セラ美術館',
      category: 'exhibition',
      ticketStatus: 'none',
      note: '从大阪搭京阪电车顺路前往，冈崎公园散步很舒服。',
      status: 'upcoming',
      isSample: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'sample-big-sight-expo',
      title: '东京 Big Sight 同人即卖会',
      date: addDaysToDate(today, 62),
      openTime: '10:30',
      startTime: '10:30',
      city: '东京',
      venue: '東京ビッグサイト 東ホール',
      category: 'expo',
      ticketStatus: 'lottery',
      note: '提前准备 1000 日元纸币和 500 日元硬币，关注早场集合时间。',
      status: 'upcoming',
      isSample: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'sample-nact-exhibition',
      title: '国立新美术馆 企划特展',
      date: addDaysToDate(today, -18),
      openTime: '10:00',
      startTime: '10:00',
      city: '东京',
      venue: '国立新美術館',
      category: 'exhibition',
      ticketStatus: 'none',
      note: '周五晚上延长开馆，人流明显更少。',
      status: 'attended',
      attendedAt: nowIso,
      mood: 'chill',
      memoryLine: '阳光穿过玻璃幕墙洒在中庭，看完展在二楼喝了杯咖啡。',
      isSample: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'sample-osaka-castle-live',
      title: '大阪城 Hall 巡回最终场',
      date: addDaysToDate(today, -52),
      openTime: '16:30',
      startTime: '17:30',
      city: '大阪',
      venue: '大阪城ホール',
      category: 'live',
      ticketStatus: 'issued',
      seatInfo: 'スタンド A 5列 22番',
      status: 'attended',
      attendedAt: nowIso,
      mood: 'epic',
      memoryLine: '全场大合唱安可的那一刻，专门飞一趟关西太值了。',
      isSample: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'sample-shimokita-pilgrimage',
      title: '下北泽 Livehouse 街区巡礼',
      date: addDaysToDate(today, -86),
      openTime: '14:00',
      startTime: '15:00',
      city: '东京',
      venue: '下北沢 SHELTER 周边',
      category: 'pilgrimage',
      ticketStatus: 'none',
      note: '顺路逛了几家二手唱片店和咖喱店。',
      status: 'attended',
      attendedAt: nowIso,
      mood: 'again',
      memoryLine: '傍晚的巷子很有氛围，下次想专门来听一场小场演出。',
      isSample: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];
}
