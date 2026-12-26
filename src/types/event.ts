export type EventCategory =
  | 'live'
  | 'expo'
  | 'exhibition'
  | 'pilgrimage'
  | 'cafe'
  | 'other';

export type TicketStatus = 'none' | 'lottery' | 'won' | 'issued';

export type TicketDeadlineKind = 'payment' | 'result' | 'issue';

export type MoodTag = 'epic' | 'worth' | 'chill' | 'tired' | 'again';

export type EventStatus = 'upcoming' | 'attended';

export interface EventItem {
  id: string;
  title: string;
  /** YYYY-MM-DD in Japan Standard Time (UTC+9) */
  date: string;
  /** HH:mm 開場 */
  openTime?: string;
  /** HH:mm 開演 */
  startTime?: string;
  city: string;
  venue?: string;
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
