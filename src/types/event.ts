export type EventCategory =
  | 'live'
  | 'expo'
  | 'exhibition'
  | 'pilgrimage'
  | 'cafe'
  | 'flight'
  | 'other';

export type TicketStatus = 'none' | 'lottery' | 'won' | 'issued';

export type TicketDeadlineKind = 'payment' | 'result' | 'issue';

export type MoodTag = 'epic' | 'worth' | 'chill' | 'tired' | 'again';

export type EventStatus = 'upcoming' | 'attended';

export interface EventItem {
  id: string;
  title: string;
  /** YYYY-MM-DD in Japan Standard Time / local event timezone */
  date: string;
  /** HH:mm 開場 / 起飞时间 */
  openTime?: string;
  /** HH:mm 開演 / 起飞时间 */
  startTime?: string;
  /** HH:mm 落地 / 结束时间 */
  endTime?: string;
  /** 航班号，如 JL894 / MU539 */
  flightNo?: string;
  /** 出发地 / 航站楼，如 上海浦东 T1 */
  departure?: string;
  /** 目的地 / 航站楼，如 东京羽田 T3 */
  arrival?: string;
  /** 外部订单/票务链接，如 携程订单或 e+ 照会页 */
  externalUrl?: string;
  city: string;
  venue?: string;
  /** Optional WGS-84 coordinates from OSM/history selection (internal geo/distance only; NEVER exported in share/poster text) */
  lat?: number;
  lon?: number;
  category: EventCategory;
  ticketStatus: TicketStatus;
  ticketDeadline?: string;
  ticketDeadlineKind?: TicketDeadlineKind;
  seatInfo?: string;
  note?: string;
  status: EventStatus;
  attendedAt?: string;
  photoUri?: string;
  coverPresetId?: string;
  mood?: MoodTag;
  memoryLine?: string;
  isSample?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CheckInPayload {
  photoUri?: string;
  mood?: MoodTag;
  memoryLine?: string;
}

export type EventInput = Omit<
  EventItem,
  'id' | 'createdAt' | 'updatedAt' | 'isSample'
>;
