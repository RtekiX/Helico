import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EventItem } from '../types/event';
import {
  AppIcon,
  GlassChip,
  GlassIconButton,
  SoraCard,
  SoraCoverFrame,
  SoraSkyCanvas,
  SoraStarMark,
  SoraText,
  noOutline,
  soraFonts,
  soraRadius,
  useSoraTheme,
  webInputReset,
} from '../ui';
import {
  formatWeekdayJp,
  getJapanCurrentYear,
  getWeekdayKind,
  parseDateParts,
} from '../utils/date';
import { parseDisplayTitle } from '../utils/titleFormat';
import { formatVenueWithSmartCity } from '../utils/venueNormalize';
import type { ReviewScope } from '../utils/yearReview';
import { FadeSlideIn } from '../components/motion/FadeSlideIn';
import { HelicoMemoriesEmpty } from '../components/HelicoEmptyBackdrop';

interface MemoriesScreenProps {
  events: EventItem[];
  loading: boolean;
  onSelectEvent: (event: EventItem) => void;
  onOpenMap?: () => void;
  onOpenYearReview?: (scope: ReviewScope) => void;
  onShowToast?: (msg: string) => void;
  embeddedCanvas?: boolean;
  onYearPickerOpenChange?: (open: boolean) => void;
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
 * MemoriesScreen — Soraori v8.1.0 Hairline Editorial Chronicle
 * - Closed 8-step scale (28 / 20 / 14 / 12 / 11 single-char Japanese weekday & ASCII day tags)
 * - Co-primary Flight Transit Thread (time + route primary, achromatic flightNo right rail)
 * - Zero mid-dot concatenation (12pt void gutters) & APCA >= 63 Lc inks
 */
export const MemoriesScreen = React.memo(function MemoriesScreen({
  events,
  loading,
  onSelectEvent,
  onOpenMap,
  onOpenYearReview,
  embeddedCanvas = false,
  onYearPickerOpenChange,
}: MemoriesScreenProps) {
  const { theme } = useSoraTheme();
  const c = theme.color;
  const cal = theme.extensions.calendar;
  const insets = useSafeAreaInsets();
  const [searchOpen, setSearchOpen] = useState(false);
  const [yearPickerOpen, setYearPickerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedYear, setSelectedYear] = useState<number | 'all'>('all');
  const [isScrolled, setIsScrolled] = useState(false);
  const [activeMonthAnchor, setActiveMonthAnchor] = useState<{
    year: number;
    month: number;
  } | null>(null);
  const yearOffsetsRef = useRef<Record<number, number>>({});
  const monthOffsetsRef = useRef<
    Record<string, { year: number; month: number; relY: number }>
  >({});
  const activeAnchorKeyRef = useRef<string | null>(null);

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

      const isContiguous =
        years.length >= 2 &&
        years[0] - years[years.length - 1] + 1 === years.length;
      const heading =
        years.length === 0
          ? selectedYear !== 'all'
            ? String(selectedYear)
            : String(fallbackYear)
          : years.length === 1
            ? String(years[0])
            : isContiguous
              ? `${years[years.length - 1]}–${years[0]}`
              : '全部年份';

      return {
        coreTotal: coreCount,
        citiesCount: citySet.size,
        headingLabel: heading,
        yearBlocks: blocks,
        showYearHeaders: years.length >= 2,
      };
    }, [fallbackYear, filteredEvents, selectedYear]);

  // Cross-month / cross-year consecutive run detection (e.g. 2025-12-31 -> 2026-01-01)
  const globalRunMembers = useMemo(() => {
    const coreAsc = filteredEvents
      .filter((e) => e.category !== 'flight')
      .sort((a, b) =>
        `${a.date} ${a.startTime || '00:00'}`.localeCompare(
          `${b.date} ${b.startTime || '00:00'}`
        )
      );
    const set = new Set<string>();
    for (let i = 1; i < coreAsc.length; i += 1) {
      if (dayDiffUtc(coreAsc[i - 1].date, coreAsc[i].date) <= 3) {
        set.add(coreAsc[i - 1].id);
        set.add(coreAsc[i].id);
      }
    }
    return set;
  }, [filteredEvents]);

  useEffect(() => {
    onYearPickerOpenChange?.(yearPickerOpen);
  }, [onYearPickerOpenChange, yearPickerOpen]);

  const canPickYear = availableYears.length >= 2;
  const isFiltered = Boolean(normalizedQuery) || selectedYear !== 'all';
  const isYearLocked = canPickYear && selectedYear !== 'all';

  const body = (
    <>
      <View
        style={[
          styles.header,
          { paddingTop: Math.max(insets.top, 14) + 10 },
          isScrolled && {
            borderBottomWidth: StyleSheet.hairlineWidth,
            borderBottomColor: c.divider.hairline.subtle,
          },
        ]}
      >
        {canPickYear ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="筛选年份"
            onPress={() => {
              setYearPickerOpen((prev) => !prev);
            }}
            style={[
              styles.yearTrigger,
              isYearLocked && {
                backgroundColor: theme.semanticSoft.accent,
                paddingHorizontal: 10,
                paddingVertical: 4,
                borderRadius: soraRadius.full,
              },
            ]}
          >
            {activeMonthAnchor ? (
              <Text style={styles.yearText}>
                <Text style={{ color: c.text.primary }}>
                  {String(activeMonthAnchor.year)}
                </Text>
                <Text style={{ color: c.text.tertiary }}>.</Text>
                <Text style={{ color: c.text.secondary }}>
                  {String(activeMonthAnchor.month).padStart(2, '0')}
                </Text>
              </Text>
            ) : (
              <Text style={[styles.yearText, { color: c.text.primary }]}>
                {headingLabel}
              </Text>
            )}
            <AppIcon
              name={yearPickerOpen ? 'chevron-up' : 'chevron-down'}
              size={14}
              color={c.icon.muted}
            />
          </Pressable>
        ) : activeMonthAnchor ? (
          <Text style={styles.yearText}>
            <Text style={{ color: c.text.primary }}>
              {String(activeMonthAnchor.year)}
            </Text>
            <Text style={{ color: c.text.tertiary }}>.</Text>
            <Text style={{ color: c.text.secondary }}>
              {String(activeMonthAnchor.month).padStart(2, '0')}
            </Text>
          </Text>
        ) : (
          <Text style={[styles.yearText, { color: c.text.primary }]}>
            {headingLabel}
          </Text>
        )}

        <View style={styles.headerRight}>
          {onOpenYearReview && coreTotal > 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="打开年度年鉴"
              onPress={() => {
                onOpenYearReview(
                  selectedYear !== 'all'
                    ? selectedYear
                    : availableYears.length >= 2
                      ? 'all'
                      : availableYears[0] ?? fallbackYear
                );
              }}
              style={noOutline}
            >
              <SoraCard
                material="elevated"
                radius={soraRadius.full}
                padding={0}
                style={styles.reviewPill}
              >
                <View style={styles.reviewPillStat}>
                  <AppIcon name="ticket" size={12} color={c.semantic.accent} />
                  <Text style={[styles.reviewPillText, { color: c.text.primary }]}>
                    {coreTotal}
                  </Text>
                </View>
                <View style={styles.reviewPillStat}>
                  <AppIcon name="location" size={12} color={c.semantic.accent} />
                  <Text style={[styles.reviewPillText, { color: c.text.primary }]}>
                    {citiesCount}
                  </Text>
                </View>
                <AppIcon name="chevron-right" size={12} color={c.icon.muted} />
              </SoraCard>
            </Pressable>
          ) : null}

          {onOpenMap ? (
            <GlassIconButton
              variant="light"
              size={34}
              iconSize={16}
              icon="map"
              iconColor={c.text.secondary}
              accessibilityLabel="足迹版图"
              onPress={onOpenMap}
            />
          ) : null}

          {events.length > 0 ? (
            <GlassIconButton
              variant="light"
              size={34}
              iconSize={16}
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
            nestedScrollEnabled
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
          <SoraCard
            material="elevated"
            radius={soraRadius.sm}
            padding={0}
            style={styles.searchBar}
          >
            <AppIcon name="search" size={14} color={c.icon.muted} />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="搜索演出、城市、会场或航班"
              placeholderTextColor={c.text.disabled}
              style={[styles.searchInput, { color: c.text.primary }, webInputReset]}
              returnKeyType="search"
            />
            {searchQuery ? (
              <Pressable hitSlop={8} onPress={() => setSearchQuery('')}>
                <Ionicons name="close-circle" size={16} color={c.text.disabled} />
              </Pressable>
            ) : null}
          </SoraCard>
        </FadeSlideIn>
      ) : null}

      {loading ? (
        <View style={styles.centerState}>
          <ActivityIndicator color={c.semantic.accent} />
        </View>
      ) : filteredEvents.length === 0 ? (
        <View style={styles.centerState}>
          {isFiltered ? (
            <SoraStarMark
              size={28}
              color={c.icon.ornament}
              centerColor={c.semantic.warning}
              strokeOnly
            />
          ) : (
            <HelicoMemoriesEmpty />
          )}
          <Text style={[styles.emptyTitle, { color: c.text.secondary }]}>
            {isFiltered ? '没有匹配的足迹' : '第一枚星印，留给下一场现场'}
          </Text>
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          scrollEventThrottle={32}
          onScroll={(e) => {
            const y = e.nativeEvent.contentOffset.y;
            const nowScrolled = y > 12;
            if (nowScrolled !== isScrolled) setIsScrolled(nowScrolled);
            if (y <= 16) {
              if (activeAnchorKeyRef.current !== null) {
                activeAnchorKeyRef.current = null;
                setActiveMonthAnchor(null);
              }
              return;
            }
            const candidates: { year: number; month: number; absY: number }[] = [];
            for (const entry of Object.values(monthOffsetsRef.current)) {
              const yy = yearOffsetsRef.current[entry.year];
              if (yy === undefined) continue;
              candidates.push({
                year: entry.year,
                month: entry.month,
                absY: yy + entry.relY,
              });
            }
            candidates.sort((a, b) => a.absY - b.absY);
            let matched: { year: number; month: number } | null = null;
            for (const cand of candidates) {
              if (cand.absY <= y + 20) {
                matched = { year: cand.year, month: cand.month };
              }
            }
            const nextKey = matched ? `${matched.year}-${matched.month}` : null;
            if (nextKey !== activeAnchorKeyRef.current) {
              activeAnchorKeyRef.current = nextKey;
              setActiveMonthAnchor(matched);
            }
          }}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: 132 + Math.max(insets.bottom, 12) },
          ]}
        >
          {yearBlocks.map((yb) => (
            <View
              key={yb.year}
              onLayout={(e) => {
                yearOffsetsRef.current[yb.year] = e.nativeEvent.layout.y;
              }}
              style={styles.yearBlock}
            >
              {showYearHeaders ? (
                <Text style={[styles.yearHeader, { color: c.text.tertiary }]}>
                  {yb.year}
                </Text>
              ) : null}

              {yb.months.map((section) => {
                return (
                  <View
                    key={section.key}
                    onLayout={(e) => {
                      monthOffsetsRef.current[section.key] = {
                        year: section.year,
                        month: section.month,
                        relY: e.nativeEvent.layout.y,
                      };
                    }}
                    style={styles.monthBlock}
                  >
                    <View style={styles.monthHeader}>
                      <Text
                        style={[
                          styles.monthNum,
                          {
                            color: section.hasMultiDayRun
                              ? c.semantic.accent
                              : c.text.primary,
                          },
                        ]}
                      >
                        {String(section.month).padStart(2, '0')}
                      </Text>
                      <View
                        style={[
                          styles.monthLine,
                          {
                            backgroundColor: section.hasMultiDayRun
                              ? c.border.accent.muted
                              : c.divider.hairline.subtle,
                          },
                        ]}
                      />
                    </View>

                    <View style={styles.ledgerList}>
                      {section.items.map((ev, idx) => {
                        const p = parseDateParts(ev.date);
                        const dayStr = p ? String(p.day).padStart(2, '0') : '--';
                        const weekday = formatWeekdayJp(ev.date);
                        const weekdayKind = getWeekdayKind(ev.date);

                        // Co-primary Flight Transit Thread (v8.1.0 hierarchy)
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
                                { backgroundColor: c.bg.layer.recessed },
                                pressed && styles.rowPressed,
                              ]}
                            >
                              <AppIcon name="flight" size={14} color={c.text.secondary} />
                              <Text style={[styles.flightMetaDate, { color: c.text.tertiary }]}>
                                {p ? `${String(p.month).padStart(2, '0')}.${dayStr}` : ''}
                              </Text>
                              {ev.startTime ? (
                                <Text style={[styles.flightTime, { color: c.text.primary }]}>
                                  {ev.startTime}
                                </Text>
                              ) : null}
                              <Text
                                numberOfLines={1}
                                style={[styles.flightRoute, { color: c.text.primary }]}
                              >
                                {route}
                              </Text>
                              {code ? (
                                <Text style={[styles.flightCode, { color: c.text.secondary }]}>
                                  {code}
                                </Text>
                              ) : null}
                            </Pressable>
                          );
                        }

                        const parsed = parseDisplayTitle(ev.title);
                        const isInRun = globalRunMembers.has(ev.id);
                        const prevEv = idx > 0 ? section.items[idx - 1] : null;
                        const nextEv =
                          idx < section.items.length - 1
                            ? section.items[idx + 1]
                            : null;
                        const connectTop = Boolean(
                          isInRun &&
                            prevEv &&
                            globalRunMembers.has(prevEv.id) &&
                            dayDiffUtc(prevEv.date, ev.date) <= 3
                        );
                        const connectBottom = Boolean(
                          isInRun &&
                            nextEv &&
                            globalRunMembers.has(nextEv.id) &&
                            dayDiffUtc(ev.date, nextEv.date) <= 3
                        );

                        const isNonLive =
                          ev.category === 'expo' || ev.category === 'exhibition';
                        const isSightseeing = ev.category === 'pilgrimage';

                        return (
                          <Pressable
                            key={ev.id}
                            accessibilityRole="button"
                            onPress={() => onSelectEvent(ev)}
                            style={({ pressed }) => [
                              styles.eventRow,
                              !connectBottom && {
                                borderBottomWidth: StyleSheet.hairlineWidth,
                                borderBottomColor: c.divider.hairline.subtle,
                              },
                              pressed && styles.rowPressed,
                            ]}
                          >
                            <View style={styles.dateRail}>
                              <Text style={[styles.dateNum, { color: c.text.primary }]}>
                                {dayStr}
                              </Text>
                              <Text
                                style={[
                                  styles.dateWeekday,
                                  {
                                    color:
                                      weekdayKind === 'sat'
                                        ? cal.sat
                                        : weekdayKind === 'sun'
                                          ? cal.sun
                                          : c.text.tertiary,
                                  },
                                ]}
                              >
                                {weekday}
                              </Text>
                            </View>

                            <View style={styles.railCol}>
                              {connectTop ? (
                                <View
                                  style={[
                                    styles.chimeLineTop,
                                    { backgroundColor: c.border.accent.muted },
                                  ]}
                                />
                              ) : null}
                              {isInRun ? (
                                <View
                                  style={[
                                    styles.chimeDot,
                                    { backgroundColor: c.semantic.accent },
                                  ]}
                                />
                              ) : (
                                <View
                                  style={[
                                    styles.chimeStem,
                                    { backgroundColor: c.divider.hairline.strong },
                                  ]}
                                />
                              )}
                              {connectBottom ? (
                                <View
                                  style={[
                                    styles.chimeLineBottom,
                                    { backgroundColor: c.border.accent.muted },
                                  ]}
                                />
                              ) : null}
                            </View>

                            <View style={styles.eventBody}>
                              <View style={styles.titleLine}>
                                <SoraText
                                  step="body.md"
                                  weight="strong"
                                  tone="primary"
                                  numberOfLines={2}
                                  style={styles.flexShrink1}
                                >
                                  {parsed.primary}
                                </SoraText>
                                {parsed.badge ? (
                                  <View
                                    style={[
                                      styles.dayBadge,
                                      { backgroundColor: theme.semanticSoft.accent },
                                    ]}
                                  >
                                    <Text
                                      style={[
                                        styles.dayBadgeText,
                                        { color: c.semantic.accent },
                                      ]}
                                    >
                                      {parsed.badge.replace(/ · .*/, '')}
                                    </Text>
                                  </View>
                                ) : isNonLive ? (
                                  <View
                                    style={[
                                      styles.subCatBadge,
                                      { backgroundColor: theme.semanticSoft.success },
                                    ]}
                                  >
                                    <AppIcon
                                      name={ev.category === 'expo' ? 'expo' : 'exhibition'}
                                      size={11}
                                      color={c.semantic.success}
                                    />
                                  </View>
                                ) : isSightseeing ? (
                                  <View
                                    style={[
                                      styles.subCatBadge,
                                      { backgroundColor: theme.semanticSoft.success },
                                    ]}
                                  >
                                    <AppIcon
                                      name="pilgrimage"
                                      size={11}
                                      color={c.semantic.success}
                                    />
                                  </View>
                                ) : null}
                              </View>

                              {parsed.secondary ? (
                                <SoraText
                                  step="label.md"
                                  tone="secondary"
                                  numberOfLines={1}
                                >
                                  {parsed.secondary}
                                </SoraText>
                              ) : null}

                              {ev.venue || ev.city ? (
                                <Text
                                  numberOfLines={1}
                                  style={[styles.venueText, { color: c.text.secondary }]}
                                >
                                  {formatVenueWithSmartCity(ev.venue, ev.city, ev.title)}
                                </Text>
                              ) : null}
                            </View>

                            {ev.photoUri ? (
                              <SoraCoverFrame source={{ uri: ev.photoUri }} variant="thumb" />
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
    </>
  );

  return embeddedCanvas ? (
    <View style={styles.root}>{body}</View>
  ) : (
    <SoraSkyCanvas mode="crown">{body}</SoraSkyCanvas>
  );
});

const styles = StyleSheet.create({
  root: { flex: 1 },
  flexShrink1: { flexShrink: 1 },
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
    gap: 4,
    ...noOutline,
  },
  yearText: {
    fontFamily: soraFonts.displaySemiBold,
    fontSize: 28,
    lineHeight: 31,
    letterSpacing: -0.6,
    fontVariant: ['tabular-nums'],
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  reviewPill: {
    height: 34,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  reviewPillStat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  reviewPillText: {
    fontFamily: soraFonts.monoSemiBold,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  chipWrap: {
    paddingBottom: 10,
  },
  chipRow: {
    paddingHorizontal: 20,
    gap: 10,
  },
  searchWrap: {
    paddingHorizontal: 20,
    paddingBottom: 10,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 42,
    paddingHorizontal: 12,
  },
  searchInput: {
    flex: 1,
    fontFamily: soraFonts.uiRegular,
    fontSize: 14,
  },
  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  emptyTitle: {
    fontFamily: soraFonts.uiRegular,
    fontSize: 14,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 4,
    gap: 20,
  },
  yearBlock: {
    gap: 20,
  },
  yearHeader: {
    fontFamily: soraFonts.displaySemiBold,
    fontSize: 20,
    letterSpacing: -0.2,
    fontVariant: ['tabular-nums'],
  },
  monthBlock: {
    gap: 4,
  },
  monthHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 4,
  },
  monthNum: {
    fontFamily: soraFonts.displaySemiBold,
    fontSize: 20,
    lineHeight: 23,
    fontVariant: ['tabular-nums'],
  },
  monthLine: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
  },
  monthMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  monthMeta: {
    fontFamily: soraFonts.uiRegular,
    fontSize: 12,
  },
  monthMetaMono: {
    fontFamily: soraFonts.monoSemiBold,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  ledgerList: {
    gap: 0,
  },
  flightThread: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: soraRadius.sm,
    marginBottom: 6,
    ...noOutline,
  },
  flightTime: {
    fontFamily: soraFonts.monoSemiBold,
    fontSize: 14,
    fontVariant: ['tabular-nums'],
  },
  flightMetaDate: {
    fontFamily: soraFonts.monoSemiBold,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  flightRoute: {
    flex: 1,
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 14,
    minWidth: 0,
  },
  flightCode: {
    fontFamily: soraFonts.monoSemiBold,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  eventRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingVertical: 12,
    position: 'relative',
    ...noOutline,
  },
  rowPressed: {
    opacity: 0.72,
  },
  dateRail: {
    width: 34,
    alignItems: 'center',
    paddingTop: 1,
    gap: 2,
  },
  dateNum: {
    fontFamily: soraFonts.monoSemiBold,
    fontSize: 14,
    lineHeight: 17,
    fontVariant: ['tabular-nums'],
  },
  dateWeekday: {
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 11,
    lineHeight: 13.5,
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
    marginTop: 4,
  },
  chimeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginTop: 7,
    zIndex: 2,
  },
  chimeLineTop: {
    position: 'absolute',
    top: -12,
    height: 20,
    width: 1.5,
  },
  chimeLineBottom: {
    position: 'absolute',
    top: 14,
    bottom: -12,
    width: 1.5,
  },
  eventBody: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  titleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  dayBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  dayBadgeText: {
    fontFamily: soraFonts.monoSemiBold,
    fontSize: 11,
    lineHeight: 13.5,
    fontVariant: ['tabular-nums'],
  },
  subCatBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  venueGutterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  venueText: {
    fontFamily: soraFonts.uiRegular,
    fontSize: 12,
    lineHeight: 18,
  },
});
