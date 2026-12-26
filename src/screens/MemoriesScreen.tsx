import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EventItem } from '../types/event';
import {
  AppIcon,
  GlassChip,
  GlassIconButton,
  SoraCoverFrame,
  SoraSkyCanvas,
  SoraStarMark,
  SoraText,
  soraAccent,
  soraCanvas,
  soraFonts,
  soraInk,
  soraRadii,
  soraSemantics,
  soraShadows,
  webInputReset,
} from '../ui';
import {
  formatWeekdayJp,
  getJapanCurrentYear,
  getWeekdayKind,
  parseDateParts,
} from '../utils/date';
import { parseDisplayTitle } from '../utils/titleFormat';
import type { ReviewScope } from '../utils/yearReview';
import * as haptics from '../utils/haptics';
import { FadeSlideIn } from '../components/motion/FadeSlideIn';

interface MemoriesScreenProps {
  events: EventItem[];
  loading: boolean;
  onSelectEvent: (event: EventItem) => void;
  onOpenMap?: () => void;
  onOpenYearReview?: (scope: ReviewScope) => void;
  onShowToast?: (msg: string) => void;
}

interface MonthBlock {
  key: string;
  year: number;
  month: number;
  items: EventItem[];
  coreCount: number;
  cities: string[];
  hasMultiDayRun: boolean;
  runDaysCount: number;
}

interface YearBlock {
  year: number;
  months: MonthBlock[];
}

const isCoreShow = (event: EventItem): boolean => {
  return event.category !== 'flight' && event.category !== 'pilgrimage';
};

function dayDiffUtc(a: string, b: string): number {
  const pa = parseDateParts(a);
  const pb = parseDateParts(b);
  if (!pa || !pb) return 999;
  return Math.abs(
    Math.round(
      (Date.UTC(pa.year, pa.month - 1, pa.day) -
        Date.UTC(pb.year, pb.month - 1, pb.day)) /
        86_400_000
    )
  );
}

/**
 * MemoriesScreen v7 — 「空織 · Soraori」Hairline Editorial Chronicle
 * - 45% less visual text/noise than v2.0
 * - ZERO isolated white Jira cards, ZERO repeated `• Live`, ZERO 14 red `済` circles, ZERO empty `📷` icons
 * - ZERO accounting disclaimer subline (`另录 2 航班 · 1 观光`)
 * - Within each month, events read naturally in CHRONOLOGICAL order (so 10/09 MU539 precedes DAY1 → DAY2 → DAY3!)
 * - Continuous Silver Chime vertical thread links true consecutive runs (<= 3 days)
 */
export function MemoriesScreen({
  events,
  loading,
  onSelectEvent,
  onOpenMap,
  onOpenYearReview,
}: MemoriesScreenProps) {
  const insets = useSafeAreaInsets();
  const [searchOpen, setSearchOpen] = useState(false);
  const [yearPickerOpen, setYearPickerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedYear, setSelectedYear] = useState<number | 'all'>('all');

  useEffect(() => {
    if (
      events.length === 0 &&
      (searchOpen || yearPickerOpen || searchQuery || selectedYear !== 'all')
    ) {
      setSearchOpen(false);
      setYearPickerOpen(false);
      setSearchQuery('');
      setSelectedYear('all');
    }
  }, [events.length, searchOpen, searchQuery, selectedYear, yearPickerOpen]);

  const fallbackYear = getJapanCurrentYear();

  const availableYears = useMemo(() => {
    const s = new Set<number>();
    events.forEach((e) => {
      const y = parseDateParts(e.date)?.year;
      if (y) s.add(y);
    });
    return Array.from(s).sort((a, b) => b - a);
  }, [events]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredEvents = useMemo(() => {
    return events.filter((e) => {
      const y = parseDateParts(e.date)?.year ?? fallbackYear;
      if (selectedYear !== 'all' && y !== selectedYear) return false;
      if (normalizedQuery) {
        const hay =
          `${e.title} ${e.city} ${e.venue ?? ''} ${e.flightNo ?? ''} ${e.memoryLine ?? ''}`.toLowerCase();
        return hay.includes(normalizedQuery);
      }
      return true;
    });
  }, [events, fallbackYear, normalizedQuery, selectedYear]);

  const { coreTotal, citiesCount, headingLabel, yearBlocks, showYearHeaders } =
    useMemo(() => {
      const citySet = new Set(
        filteredEvents
          .filter(isCoreShow)
          .map((e) => e.city.trim())
          .filter(Boolean)
      );
      const coreCount = filteredEvents.filter(isCoreShow).length;

      const yMap = new Map<number, Map<number, EventItem[]>>();
      for (const e of filteredEvents) {
        const p = parseDateParts(e.date);
        const y = p?.year ?? fallbackYear;
        const m = p?.month ?? 1;
        let mMap = yMap.get(y);
        if (!mMap) {
          mMap = new Map();
          yMap.set(y, mMap);
        }
        const arr = mMap.get(m);
        if (arr) arr.push(e);
        else mMap.set(m, [e]);
      }

      const years = Array.from(yMap.keys()).sort((a, b) => b - a);
      const blocks: YearBlock[] = years.map((year) => {
        const mMap = yMap.get(year)!;
        const monthsDesc = Array.from(mMap.keys()).sort((a, b) => b - a);
        const months: MonthBlock[] = monthsDesc.map((month) => {
          // Chronological ASC INSIDE each month so flights precede DAY1 -> DAY2 -> DAY3 naturally!
          const items = [...(mMap.get(month) ?? [])].sort((a, b) =>
            `${a.date} ${a.startTime || '00:00'}`.localeCompare(
              `${b.date} ${b.startTime || '00:00'}`
            )
          );
          const uniqueCities = Array.from(
            new Set(
              items
                .filter((e) => e.category !== 'flight')
                .map((e) => e.city.trim())
                .filter(Boolean)
            )
          );
          const coreDates = Array.from(
            new Set(items.filter(isCoreShow).map((e) => e.date))
          ).sort();
          let maxRun = 1;
          let curRun = 1;
          for (let i = 1; i < coreDates.length; i += 1) {
            if (dayDiffUtc(coreDates[i - 1], coreDates[i]) <= 1) {
              curRun += 1;
              if (curRun > maxRun) maxRun = curRun;
            } else {
              curRun = 1;
            }
          }
          return {
            key: `${year}-${month}`,
            year,
            month,
            items,
            coreCount: items.filter(isCoreShow).length,
            cities: uniqueCities,
            hasMultiDayRun: maxRun >= 2,
            runDaysCount: maxRun,
          };
        });
        return { year, months };
      });

      const heading =
        years.length === 0
          ? selectedYear !== 'all'
            ? String(selectedYear)
            : String(fallbackYear)
          : years.length === 1
            ? String(years[0])
            : `${years[years.length - 1]}–${years[0]}`;

      return {
        coreTotal: coreCount,
        citiesCount: citySet.size,
        headingLabel: heading,
        yearBlocks: blocks,
        showYearHeaders: years.length >= 2,
      };
    }, [fallbackYear, filteredEvents, selectedYear]);

  const canPickYear = availableYears.length >= 2;
  const isFiltered = Boolean(normalizedQuery) || selectedYear !== 'all';

  return (
    <SoraSkyCanvas mode="crown">
      <View style={[styles.header, { paddingTop: Math.max(insets.top, 14) + 8 }]}>
        {canPickYear ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="筛选年份"
            onPress={() => {
              haptics.selection();
              setYearPickerOpen((prev) => !prev);
            }}
            style={styles.yearTrigger}
          >
            <Text style={styles.yearText}>{headingLabel}</Text>
            <AppIcon
              name={yearPickerOpen ? 'chevron-up' : 'chevron-down'}
              size={14}
              color={soraInk.cedarMist}
            />
          </Pressable>
        ) : (
          <Text style={styles.yearText}>{headingLabel}</Text>
        )}

        <View style={styles.headerRight}>
          {onOpenYearReview && coreTotal > 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="打开年度年鉴"
              onPress={() => {
                haptics.selection();
                onOpenYearReview(
                  selectedYear !== 'all'
                    ? selectedYear
                    : availableYears[0] ?? fallbackYear
                );
              }}
              style={styles.reviewPill}
            >
              <View style={styles.reviewPillStat}>
                <AppIcon name="ticket" size={11.5} color={soraAccent.irisPrimary} />
                <Text style={styles.reviewPillText}>{coreTotal}</Text>
              </View>
              <View style={styles.reviewPillDot} />
              <View style={styles.reviewPillStat}>
                <AppIcon name="location" size={11.5} color={soraAccent.irisPrimary} />
                <Text style={styles.reviewPillText}>{citiesCount}</Text>
              </View>
              <AppIcon
                name="chevron-right"
                size={11.5}
                color={soraInk.cedarMist}
              />
            </Pressable>
          ) : null}

          {onOpenMap ? (
            <GlassIconButton
              variant="light"
              size={34}
              iconSize={15.5}
              icon="map"
              iconColor={soraInk.cedarSlate}
              accessibilityLabel="足迹版图"
              onPress={onOpenMap}
            />
          ) : null}

          {events.length > 0 ? (
            <GlassIconButton
              variant="light"
              size={34}
              iconSize={15.5}
              icon="search"
              active={searchOpen || Boolean(normalizedQuery)}
              accessibilityLabel="搜索足迹"
              onPress={() => setSearchOpen((prev) => !prev)}
            />
          ) : null}
        </View>
      </View>

      {yearPickerOpen && canPickYear ? (
        <FadeSlideIn distance={4} style={styles.chipWrap}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
          >
            <GlassChip
              size="sm"
              label="全部"
              active={selectedYear === 'all'}
              onPress={() => setSelectedYear('all')}
            />
            {availableYears.map((yr) => (
              <GlassChip
                key={yr}
                size="sm"
                label={String(yr)}
                active={selectedYear === yr}
                onPress={() => setSelectedYear(yr)}
              />
            ))}
          </ScrollView>
        </FadeSlideIn>
      ) : null}

      {searchOpen && events.length > 0 ? (
        <FadeSlideIn distance={4} style={styles.searchWrap}>
          <View style={styles.searchBar}>
            <AppIcon name="search" size={14} color={soraInk.cedarMist} />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="搜索演出、城市、会场或航班"
              placeholderTextColor={soraInk.placeholder}
              style={[styles.searchInput, webInputReset]}
              returnKeyType="search"
            />
            {searchQuery ? (
              <Pressable hitSlop={8} onPress={() => setSearchQuery('')}>
                <Ionicons
                  name="close-circle"
                  size={16}
                  color={soraInk.placeholder}
                />
              </Pressable>
            ) : null}
          </View>
        </FadeSlideIn>
      ) : null}

      {loading ? (
        <View style={styles.centerState}>
          <ActivityIndicator color={soraAccent.irisPrimary} />
        </View>
      ) : filteredEvents.length === 0 ? (
        <View style={styles.centerState}>
          <SoraStarMark
            size={28}
            color={soraCanvas.silverMetallic}
            centerColor={soraSemantics.amber.dot}
            strokeOnly
          />
          <Text style={styles.emptyTitle}>
            {isFiltered ? '没有匹配的足迹' : '第一枚星印，留给下一场现场'}
          </Text>
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: 132 + Math.max(insets.bottom, 12) },
          ]}
        >
          {yearBlocks.map((yb) => (
            <View key={yb.year} style={styles.yearBlock}>
              {showYearHeaders ? (
                <Text style={styles.yearHeader}>{yb.year}</Text>
              ) : null}

              {yb.months.map((section) => {
                const isSingleCityMonth = section.cities.length === 1;
                const cityRightLabel =
                  section.coreCount >= 2 && section.cities.length > 0
                    ? `${section.cities.join(' · ')} · ${section.coreCount}`
                    : section.cities.join(' · ');

                // Determine which non-flight items belong to a consecutive run (<= 3 days)
                const coreIndices = section.items
                  .map((ev, idx) => (ev.category !== 'flight' ? idx : -1))
                  .filter((idx) => idx >= 0);
                const runMembers = new Set<string>();
                for (let k = 1; k < coreIndices.length; k += 1) {
                  const prevEv = section.items[coreIndices[k - 1]];
                  const curEv = section.items[coreIndices[k]];
                  if (dayDiffUtc(prevEv.date, curEv.date) <= 3) {
                    runMembers.add(prevEv.id);
                    runMembers.add(curEv.id);
                  }
                }

                return (
                  <View key={section.key} style={styles.monthBlock}>
                    {/* Zero-Chrome Two-Digit Month Header */}
                    <View style={styles.monthHeader}>
                      <Text
                        style={[
                          styles.monthNum,
                          section.hasMultiDayRun && styles.monthNumAccent,
                        ]}
                      >
                        {String(section.month).padStart(2, '0')}
                      </Text>
                      <View
                        style={[
                          styles.monthLine,
                          section.hasMultiDayRun && styles.monthLineAccent,
                        ]}
                      />
                      {cityRightLabel ? (
                        <Text numberOfLines={1} style={styles.monthMeta}>
                          {cityRightLabel}
                        </Text>
                      ) : null}
                    </View>

                    {/* Open Hairline Editorial Ledger (ZERO boxed white cards!) */}
                    <View style={styles.ledgerList}>
                      {section.items.map((ev, idx) => {
                        const p = parseDateParts(ev.date);
                        const dayStr = p ? String(p.day).padStart(2, '0') : '--';
                        const weekday = formatWeekdayJp(ev.date);
                        const weekdayKind = getWeekdayKind(ev.date);

                        // Honest raw Flight Transit Thread (ZERO forced IATA rewrite!)
                        if (ev.category === 'flight') {
                          const code = ev.flightNo || '';
                          const route =
                            ev.departure && ev.arrival
                              ? `${ev.departure} → ${ev.arrival}`
                              : ev.title;
                          return (
                            <Pressable
                              key={ev.id}
                              accessibilityRole="button"
                              onPress={() => onSelectEvent(ev)}
                              style={({ pressed }) => [
                                styles.flightThread,
                                pressed && styles.rowPressed,
                              ]}
                            >
                              <View style={styles.flightMetaRow}>
                                <AppIcon
                                  name="flight"
                                  size={11.5}
                                  color={soraSemantics.zenith.ink}
                                />
                                <Text style={styles.flightMeta}>
                                  {p ? `${p.month}.${dayStr}` : ''}
                                </Text>
                              </View>
                              {code ? (
                                <Text style={styles.flightCode}>{code}</Text>
                              ) : null}
                              <Text numberOfLines={1} style={styles.flightRoute}>
                                {route}
                              </Text>
                              {ev.startTime ? (
                                <Text style={styles.flightTime}>
                                  {ev.startTime}
                                </Text>
                              ) : null}
                            </Pressable>
                          );
                        }

                        const parsed = parseDisplayTitle(ev.title);
                        const isInRun = runMembers.has(ev.id);
                        const prevEv = idx > 0 ? section.items[idx - 1] : null;
                        const nextEv =
                          idx < section.items.length - 1
                            ? section.items[idx + 1]
                            : null;
                        const connectTop = Boolean(
                          isInRun &&
                            prevEv &&
                            runMembers.has(prevEv.id) &&
                            dayDiffUtc(prevEv.date, ev.date) <= 3
                        );
                        const connectBottom = Boolean(
                          isInRun &&
                            nextEv &&
                            runMembers.has(nextEv.id) &&
                            dayDiffUtc(ev.date, nextEv.date) <= 3
                        );

                        const venueLine = isSingleCityMonth
                          ? ev.venue || ''
                          : [ev.city, ev.venue].filter(Boolean).join(' · ');
                        const isNonLive = ev.category === 'expo' || ev.category === 'exhibition';
                        const isSightseeing = ev.category === 'pilgrimage';

                        return (
                          <Pressable
                            key={ev.id}
                            accessibilityRole="button"
                            onPress={() => onSelectEvent(ev)}
                            style={({ pressed }) => [
                              styles.eventRow,
                              !connectBottom && styles.rowDivider,
                              pressed && styles.rowPressed,
                            ]}
                          >
                            {/* Left transparent IBM Plex Mono Date Rail + Seven-Luminaries */}
                            <View style={styles.dateRail}>
                              <Text style={styles.dateNum}>{dayStr}</Text>
                              <Text
                                style={[
                                  styles.dateWeekday,
                                  weekdayKind === 'sat' && styles.weekdaySat,
                                  weekdayKind === 'sun' && styles.weekdaySun,
                                ]}
                              >
                                {weekday}
                              </Text>
                            </View>

                            {/* Signature Silver Chime Vertical Stem / Diamond Run Node */}
                            <View style={styles.railCol}>
                              {connectTop ? (
                                <View style={styles.chimeLineTop} />
                              ) : null}
                              {isInRun ? (
                                <View style={styles.chimeDiamond} />
                              ) : (
                                <View style={styles.chimeStem} />
                              )}
                              {connectBottom ? (
                                <View style={styles.chimeLineBottom} />
                              ) : null}
                            </View>

                            {/* Focal Content (<= 3 clean slots, zero spam badges!) */}
                            <View style={styles.eventBody}>
                              <View style={styles.titleLine}>
                                <SoraText
                                  variant="eventTitle"
                                  numberOfLines={2}
                                  style={styles.eventTitleText}
                                >
                                  {parsed.primary}
                                </SoraText>
                                {parsed.badge ? (
                                  <View style={styles.dayBadge}>
                                    <Text style={styles.dayBadgeText}>
                                      {parsed.badge.replace(/ · .*/, '')}
                                    </Text>
                                  </View>
                                ) : isNonLive ? (
                                  <View style={styles.subCatBadge}>
                                    <AppIcon
                                      name={ev.category === 'expo' ? 'expo' : 'exhibition'}
                                      size={10}
                                      color={soraSemantics.pine.ink}
                                    />
                                  </View>
                                ) : isSightseeing ? (
                                  <View style={styles.subCatBadge}>
                                    <AppIcon
                                      name="pilgrimage"
                                      size={10}
                                      color={soraSemantics.pine.ink}
                                    />
                                  </View>
                                ) : null}
                              </View>

                              {parsed.secondary ? (
                                <SoraText
                                  variant="eventSubtitle"
                                  numberOfLines={1}
                                  style={styles.eventSubText}
                                >
                                  {parsed.secondary}
                                </SoraText>
                              ) : null}

                              {venueLine ? (
                                <Text numberOfLines={1} style={styles.venueText}>
                                  {venueLine}
                                </Text>
                              ) : null}
                            </View>

                            {/* Right: User photo thumbnail ONLY when uploaded (zero empty camera icons!) */}
                            {ev.photoUri ? (
                              <SoraCoverFrame
                                source={{ uri: ev.photoUri }}
                                variant="thumb"
                              />
                            ) : null}
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                );
              })}
            </View>
          ))}
        </ScrollView>
      )}
    </SoraSkyCanvas>
  );
}

const noOutline =
  Platform.OS === 'web'
    ? ({ outlineStyle: 'none' } as unknown as ViewStyle)
    : undefined;

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 12,
  },
  yearTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    ...noOutline,
  },
  yearText: {
    fontFamily: soraFonts.displayLight,
    fontSize: 32,
    letterSpacing: -1,
    color: soraInk.cedarInk,
    fontVariant: ['tabular-nums'],
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  reviewPill: {
    height: 32,
    paddingHorizontal: 11,
    borderRadius: soraRadii.pill,
    backgroundColor: soraCanvas.veilSurface,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    ...soraShadows.veilCard,
    ...noOutline,
  },
  reviewPillStat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  reviewPillDot: {
    width: 2.5,
    height: 2.5,
    borderRadius: 1.25,
    backgroundColor: soraCanvas.silverMetallic,
  },
  reviewPillText: {
    fontFamily: soraFonts.monoMedium,
    fontSize: 11.5,
    color: soraInk.cedarInk,
    fontVariant: ['tabular-nums'],
  },
  chipWrap: {
    paddingBottom: 8,
  },
  chipRow: {
    paddingHorizontal: 20,
    gap: 8,
  },
  searchWrap: {
    paddingHorizontal: 20,
    paddingBottom: 10,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 40,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: soraCanvas.veilSurface,
    ...soraShadows.veilCard,
  },
  searchInput: {
    flex: 1,
    fontFamily: soraFonts.uiRegular,
    fontSize: 13.5,
    color: soraInk.cedarInk,
  },
  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  emptyTitle: {
    fontFamily: soraFonts.uiMedium,
    fontSize: 14.5,
    color: soraInk.cedarSlate,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 6,
    gap: 18,
  },
  yearBlock: {
    gap: 18,
  },
  yearHeader: {
    fontFamily: soraFonts.displayLight,
    fontSize: 24,
    color: soraInk.cedarMist,
    letterSpacing: -0.5,
  },
  monthBlock: {
    gap: 6,
  },
  monthHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  monthNum: {
    fontFamily: soraFonts.displayLight,
    fontSize: 20,
    color: soraInk.cedarInk,
    fontVariant: ['tabular-nums'],
  },
  monthNumAccent: {
    color: soraAccent.irisPrimary,
  },
  monthRunTag: {
    fontFamily: soraFonts.uiMedium,
    fontSize: 11,
    color: soraAccent.irisPrimary,
  },
  monthLine: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
    backgroundColor: soraCanvas.silverHairline,
  },
  monthLineAccent: {
    backgroundColor: 'rgba(95, 78, 148, 0.24)',
  },
  monthMeta: {
    fontFamily: soraFonts.uiRegular,
    fontSize: 11.5,
    color: soraInk.cedarMist,
  },
  ledgerList: {
    gap: 0,
  },
  flightThread: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: soraCanvas.recessedSoft,
    marginBottom: 6,
    ...noOutline,
  },
  flightMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  flightMeta: {
    fontFamily: soraFonts.monoMedium,
    fontSize: 10.5,
    color: soraSemantics.zenith.ink,
    fontVariant: ['tabular-nums'],
  },
  flightCode: {
    fontFamily: soraFonts.monoMedium,
    fontSize: 11,
    color: soraInk.cedarInk,
    fontVariant: ['tabular-nums'],
  },
  flightRoute: {
    flex: 1,
    fontFamily: soraFonts.uiRegular,
    fontSize: 11.5,
    color: soraInk.cedarSlate,
    minWidth: 0,
  },
  flightTime: {
    fontFamily: soraFonts.monoRegular,
    fontSize: 10.5,
    color: soraInk.cedarMist,
    fontVariant: ['tabular-nums'],
  },
  eventRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 11,
    position: 'relative',
    ...noOutline,
  },
  rowDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: soraCanvas.silverHairline,
  },
  rowPressed: {
    opacity: 0.72,
  },
  dateRail: {
    width: 34,
    alignItems: 'center',
    paddingTop: 1,
  },
  dateNum: {
    fontFamily: soraFonts.monoMedium,
    fontSize: 14,
    color: soraInk.cedarSlate,
    fontVariant: ['tabular-nums'],
  },
  dateWeekday: {
    fontFamily: soraFonts.uiRegular,
    fontSize: 10,
    lineHeight: 12,
    color: soraInk.cedarMist,
    marginTop: 2,
  },
  weekdaySat: {
    color: '#4A7EC0',
  },
  weekdaySun: {
    color: '#B85366',
  },
  railCol: {
    width: 10,
    alignItems: 'center',
    alignSelf: 'stretch',
    position: 'relative',
  },
  chimeStem: {
    width: 1.5,
    height: 36,
    borderRadius: 1,
    backgroundColor: soraCanvas.silverMetallic,
    opacity: 0.55,
    marginTop: 4,
  },
  chimeDiamond: {
    width: 6.5,
    height: 6.5,
    transform: [{ rotate: '45deg' }],
    backgroundColor: soraCanvas.skyCanvas,
    borderWidth: 1.5,
    borderColor: soraAccent.irisPrimary,
    marginTop: 7,
    zIndex: 2,
  },
  chimeLineTop: {
    position: 'absolute',
    top: -11,
    height: 19,
    width: 1.5,
    backgroundColor: soraAccent.irisPrimary,
    opacity: 0.48,
  },
  chimeLineBottom: {
    position: 'absolute',
    top: 13,
    bottom: -11,
    width: 1.5,
    backgroundColor: soraAccent.irisPrimary,
    opacity: 0.48,
  },
  eventBody: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  titleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  eventTitleText: {
    fontSize: 14.5,
    lineHeight: 20,
    flexShrink: 1,
  },
  dayBadge: {
    paddingHorizontal: 5.5,
    paddingVertical: 1.5,
    borderRadius: 5,
    backgroundColor: soraAccent.irisWash,
  },
  dayBadgeText: {
    fontFamily: soraFonts.monoMedium,
    fontSize: 9.5,
    color: soraAccent.irisPrimary,
    fontVariant: ['tabular-nums'],
  },
  subCatBadge: {
    paddingHorizontal: 5.5,
    paddingVertical: 1.5,
    borderRadius: 5,
    backgroundColor: soraSemantics.pine.bg,
  },
  subCatText: {
    fontFamily: soraFonts.uiMedium,
    fontSize: 9.5,
    color: soraSemantics.pine.ink,
  },
  eventSubText: {
    fontSize: 12.5,
    lineHeight: 17.5,
  },
  venueText: {
    fontFamily: soraFonts.uiRegular,
    fontSize: 11.5,
    color: soraInk.cedarMist,
    marginTop: 1,
  },
});
