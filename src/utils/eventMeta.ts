import { Ionicons } from '@expo/vector-icons';
import { EventCategory, MoodTag, TicketStatus } from '../types/event';

const META_COLORS = {
  catLive: '#5B429B',
  catLiveSoft: 'rgba(91, 66, 155, 0.10)',
  catExpo: '#3869AB',
  catExpoSoft: 'rgba(56, 105, 171, 0.10)',
  catExhibition: '#246153',
  catExhibitionSoft: 'rgba(36, 97, 83, 0.10)',
  catPilgrimage: '#246153',
  catPilgrimageSoft: 'rgba(36, 97, 83, 0.10)',
  catCafe: '#944816',
  catCafeSoft: 'rgba(148, 72, 22, 0.10)',
  catOther: '#464E5C',
  catOtherSoft: '#ECEEF1',
  statusLottery: '#944816',
  statusLotterySoft: 'rgba(148, 72, 22, 0.10)',
  statusWon: '#5B429B',
  statusWonSoft: 'rgba(91, 66, 155, 0.10)',
  statusIssued: '#246153',
  statusIssuedSoft: 'rgba(36, 97, 83, 0.10)',
  statusNone: '#5C6573',
  statusNoneSoft: '#ECEEF1',
  inkSecondary: '#464E5C',
} as const;

type IoniconName = keyof typeof Ionicons.glyphMap;

export const CATEGORY_META: Record<
  EventCategory,
  { label: string; icon: IoniconName; color: string; softBg: string }
> = {
  live: {
    label: 'Live',
    icon: 'musical-notes-outline',
    color: META_COLORS.catLive,
    softBg: META_COLORS.catLiveSoft,
  },
  expo: {
    label: '展会',
    icon: 'grid-outline',
    color: META_COLORS.catExpo,
    softBg: META_COLORS.catExpoSoft,
  },
  exhibition: {
    label: '展览',
    icon: 'color-palette-outline',
    color: META_COLORS.catExhibition,
    softBg: META_COLORS.catExhibitionSoft,
  },
  pilgrimage: {
    label: '巡礼',
    icon: 'compass-outline',
    color: META_COLORS.catPilgrimage,
    softBg: META_COLORS.catPilgrimageSoft,
  },
  cafe: {
    label: '联动',
    icon: 'cafe-outline',
    color: META_COLORS.catCafe,
    softBg: META_COLORS.catCafeSoft,
  },
  flight: {
    label: '航班',
    icon: 'airplane-outline',
    color: '#3D5482',
    softBg: '#E2E7F0',
  },
  other: {
    label: '其他',
    icon: 'bookmark-outline',
    color: META_COLORS.catOther,
    softBg: META_COLORS.catOtherSoft,
  },
};

export const CATEGORY_ORDER: EventCategory[] = [
  'live',
  'expo',
  'exhibition',
  'pilgrimage',
  'cafe',
  'flight',
  'other',
];

export const TICKET_STATUS_META: Record<
  TicketStatus,
  { label: string; dotColor: string; softBg: string; textColor: string }
> = {
  lottery: {
    label: '待抽选',
    dotColor: META_COLORS.statusLottery,
    softBg: META_COLORS.statusLotterySoft,
    textColor: META_COLORS.statusLottery,
  },
  won: {
    label: '已中选',
    dotColor: META_COLORS.statusWon,
    softBg: META_COLORS.statusWonSoft,
    textColor: META_COLORS.statusWon,
  },
  issued: {
    label: '已出票',
    dotColor: META_COLORS.statusIssued,
    softBg: META_COLORS.statusIssuedSoft,
    textColor: META_COLORS.statusIssued,
  },
  none: {
    label: '免票',
    dotColor: META_COLORS.statusNone,
    softBg: META_COLORS.statusNoneSoft,
    textColor: META_COLORS.inkSecondary,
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
  '奈良',
  '千叶',
  '名古屋',
  '福冈',
  '札幌',
  '香港',
  '首尔',
] as const;

export const QUICK_TIME_PRESETS = [
  '10:00',
  '14:00',
  '17:00',
  '18:00',
  '19:00',
] as const;
