import { EventItem } from '../types/event';
import { getJapanTodayString } from '../utils/date';

const CTRIP_JL894_URL =
  'https://m.ctrip.com/webapp/flight/orderdetail/orderdetail.html?oid=1128146106807538&channel=calendar&flightsignature=H4sIAAAAAAAA_4uuVirOTM_zS8xNVbJSSsvJTM8o0U1KS1PSAYuHJeaUgiQMDY0sDE3MDA3MLAzMTY0toNKJJaVFIGlHR1dHx0BH76jcioIoowwDn3Cv3KgMz0p336jAoKqsonSn0IDyKuO0TGfXYp8QC7_ywLR0y-AwN9eiJF3fquAy3ZKizAKQgUq1sQBztAeQkgAAAA==-split-AAEAAQAPZmxpZ2h0c2lnbmF0dXJlT4XsISfD3gDbGTicaUyMPMX4pH1S0x9bVJQa2PL7T58=-tripsign';

/**
 * User's authentic 2026–2027 expedition dataset (18 records):
 * 14 attended 2026 Live/Expo shows + 2 international flights (JL894 / MU539) + 1 Nara sightseeing day
 * + 1 upcoming 2027 live: She is Legend Live 2027 @ Zepp Haneda (TOKYO).
 */
export function createReal2026Events(): EventItem[] {
  const today = getJapanTodayString();
  const nowIso = new Date().toISOString();

  const statusFor = (date: string): 'upcoming' | 'attended' =>
    date <= today ? 'attended' : 'upcoming';

  const make = (
    item: Omit<EventItem, 'status' | 'attendedAt' | 'isSample' | 'createdAt' | 'updatedAt'>
  ): EventItem => {
    const status = statusFor(item.date);
    return {
      ...item,
      status,
      attendedAt: status === 'attended' ? `${item.date}T12:00:00.000Z` : undefined,
      isSample: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  };

  return [
    make({
      id: 'real-2026-01',
      title: 'She is Legend',
      date: '2026-01-04',
      city: '大阪',
      venue: '大阪国際会議場 メインホール',
      category: 'live',
      ticketStatus: 'issued',
    }),
    make({
      id: 'real-2026-02',
      title: 'BanG Dream！10th Anniversary LIVE「In the name of BanG Dream！」',
      date: '2026-02-28',
      startTime: '15:00',
      city: '横滨',
      venue: 'Kアリーナ横浜',
      category: 'live',
      ticketStatus: 'issued',
    }),
    make({
      id: 'real-2026-03',
      title: 'HEAVEN BURNS RED LIVE 2026',
      date: '2026-03-01',
      openTime: '17:00',
      startTime: '18:00',
      city: '东京',
      venue: '東京ガーデンシアター',
      category: 'live',
      ticketStatus: 'issued',
    }),
    make({
      id: 'real-2026-04',
      title: 'THE IDOLM@STER SHINY COLORS ∞th LIVE iと夢（DAY2）',
      date: '2026-04-26',
      openTime: '15:30',
      startTime: '17:00',
      city: '横滨',
      venue: 'Kアリーナ横浜',
      category: 'live',
      ticketStatus: 'issued',
    }),
    make({
      id: 'real-2026-05',
      title: 'JL894 飞往大阪',
      date: '2026-05-03',
      startTime: '13:15',
      endTime: '15:35',
      flightNo: 'JL894',
      departure: '上海浦东 T1',
      arrival: '大阪',
      externalUrl: CTRIP_JL894_URL,
      city: '大阪',
      venue: '上海浦东 T1 → 大阪',
      category: 'flight',
      ticketStatus: 'none',
    }),
    make({
      id: 'real-2026-06',
      title: '奈良観光 · 东大寺 · 兴福寺',
      date: '2026-05-04',
      city: '奈良',
      venue: '东大寺 · 兴福寺',
      category: 'pilgrimage',
      ticketStatus: 'none',
    }),
    make({
      id: 'real-2026-07',
      title: '夢限大みゅーたいぷ 47都道府県制覇の旅「スーパーポジション ～スピンアップ編～」大阪公演',
      date: '2026-05-05',
      startTime: '18:00',
      city: '大阪',
      venue: 'BIGCAT',
      category: 'live',
      ticketStatus: 'issued',
    }),
    make({
      id: 'real-2026-08',
      title: 'Ave Mujica LIVE TOUR 2026「Exitus」-FINAL- DAY2',
      date: '2026-06-20',
      openTime: '16:00',
      startTime: '17:30',
      city: '东京',
      venue: 'SGCホール有明',
      category: 'live',
      ticketStatus: 'issued',
    }),
    make({
      id: 'real-2026-09',
      title: '夢限大みゅーたいぷ47都道府県制覇の旅「スーパーポジション ～スピンアップ編～」東京公演',
      date: '2026-06-21',
      startTime: '16:30',
      city: '东京',
      venue: 'SGCホール有明',
      category: 'live',
      ticketStatus: 'issued',
    }),
    make({
      id: 'real-2026-10',
      title: 'RAISE A SUILEN LIVE 2026「Boot IGNITION」香港公演（Day 2）',
      date: '2026-08-15',
      openTime: '17:00',
      startTime: '19:00',
      city: '香港',
      venue: '香港亚洲国际博览馆 10号展馆',
      category: 'live',
      ticketStatus: 'issued',
      note: '香港时间 HKT',
    }),
    make({
      id: 'real-2026-11',
      title: 'Bushiroad Expo South Korea',
      date: '2026-08-23',
      city: '首尔',
      venue: '',
      category: 'expo',
      ticketStatus: 'none',
    }),
    make({
      id: 'real-2026-12',
      title: 'MU539 上海浦东T1 → 东京羽田T3',
      date: '2026-10-09',
      startTime: '14:30',
      endTime: '18:30',
      flightNo: 'MU539',
      departure: '上海浦东 T1',
      arrival: '东京羽田 T3',
      city: '东京',
      venue: '上海浦东 T1 → 东京羽田 T3',
      category: 'flight',
      ticketStatus: 'none',
    }),
    make({
      id: 'real-2026-13',
      title: 'BanG Dream！ 13th☆LIVE DAY1：Poppin’Party「Now Roading♪♪」',
      date: '2026-10-10',
      startTime: '18:00',
      city: '东京',
      venue: '東京ガーデンシアター',
      category: 'live',
      ticketStatus: 'issued',
    }),
    make({
      id: 'real-2026-14',
      title: 'BanG Dream！ 13th☆LIVE DAY2：夢限大みゅーたいぷ「DIMENSIONAL OVERLAP」',
      date: '2026-10-11',
      startTime: '18:00',
      city: '东京',
      venue: '東京ガーデンシアター',
      category: 'live',
      ticketStatus: 'issued',
    }),
    make({
      id: 'real-2026-15',
      title: 'BanG Dream！ 13th☆LIVE DAY3：RAISE A SUILEN「EXTREME EXPRESS」',
      date: '2026-10-12',
      startTime: '18:00',
      city: '东京',
      venue: '東京ガーデンシアター',
      category: 'live',
      ticketStatus: 'issued',
    }),
    make({
      id: 'real-2026-16',
      title: '夢限大みゅーたいぷ 集え！ゆめみた筋トレ部 ～輝け！上腕二頭筋～',
      date: '2026-11-21',
      startTime: '17:30',
      city: '东京',
      venue: 'GARDEN 新木場FACTORY',
      category: 'live',
      ticketStatus: 'issued',
    }),
    make({
      id: 'real-2026-17',
      title: '一家Dumb Rock！ 1st GIG「ピース＆グルーヴ」',
      date: '2026-12-12',
      startTime: '18:00',
      city: '东京',
      venue: 'duo MUSIC EXCHANGE',
      category: 'live',
      ticketStatus: 'issued',
    }),
    make({
      id: 'real-2027-01',
      title: 'She is Legend Live 2027',
      date: '2027-02-03',
      city: '东京',
      venue: 'Zepp Haneda (TOKYO)',
      category: 'live',
      ticketStatus: 'issued',
    }),
  ];
}
