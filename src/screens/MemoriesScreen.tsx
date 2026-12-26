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
  AppButton,
  AppIcon,
  GlassChip,
  GlassIconButton,
  GlassSurface,
  mineralCanvas,
  mineralGlaze,
  mineralInk,
  radii,
  shadows,
  spacing,
  typeScale,
  webInputReset,
} from '../ui';
import { getJapanCurrentYear, parseDateParts } from '../utils/date';
import { clusterEventsIntoTrips } from '../utils/trips';
import { resolveEventLedgerRole, type ReviewScope } from '../utils/yearReview';
import * as haptics from '../utils/haptics';
import { FlightStrip } from '../components/FlightStrip';
import { MemoryArchivalStub, MemoryCard } from '../components/MemoryCard';
import { FadeSlideIn } from '../components/motion/FadeSlideIn';

interface MemoriesScreenProps {
  events: EventItem[];
  loading: boolean;
  onSelectEvent: (event: EventItem) => void;
  onOpenMap?: () => void;
  onOpenYearReview?: (scope: ReviewScope) => void;
  onShowToast?: (msg: string) => void;
}

interface MonthSection {
  key: string;
  year: number;
  month: number;
  items: EventItem[];
  coreCount: number;
  citiesLabel: string;
}

interface YearGroup {
  year: number;
  months: MonthSection[];
}

function isCoreShow(event: EventItem): boolean {
  return event.category !== 'flight' && event.category !== 'pilgrimage';
}

export function MemoriesScreen({
  events,
  loading,
  onSelectEvent,
  onOpenMap,
  onOpenYearReview,
  onShowToast,
}: MemoriesScreenProps) {
  const insets = useSafeAreaInsets();
  const [searchOpen, setSearchOpen] = useState(false);
  const [yearPickerOpen, setYearPickerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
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
    const set = new Set<number>();
    for (const e of events) {
      set.add(parseDateParts(e.date)?.year ?? fallbackYear);
    }
    return Array.from(set).sort((a, b) => b - a);
  }, [events, fallbackYear]);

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

  // Multi-event trip membership map (for subtle 2pt Indigo rail on connected expedition days)
  const tripMetaById = useMemo(() => {
    const map = new Map<
      string,
      { inTrip: boolean; first: boolean; last: boolean }
    >();
    const clusters = clusterEventsIntoTrips(filteredEvents, 4);
    for (const cluster of clusters) {
      if (cluster.length < 2) continue;
      // Display order in MemoriesScreen is descending by date
      const desc = [...cluster].sort((a, b) =>
        `${b.date} ${b.startTime || '00:00'}`.localeCompare(
          `${a.date} ${a.startTime || '00:00'}`
        )
      );
      desc.forEach((ev, idx) => {
        map.set(ev.id, {
          inTrip: true,
          first: idx === 0,
          last: idx === desc.length - 1,
        });
      });
    }
    return map;
  }, [filteredEvents]);

  const {
    coreTotal,
    flightTotal,
    sightseeingTotal,
    cities,
    headingLabel,
    yearGroups,
    showYearHeaders,
  } = useMemo(() => {
    const citySet = new Set(
      filteredEvents
        .filter((e) => e.category !== 'flight')
        .map((e) => e.city.trim())
        .filter(Boolean)
    );
    const coreCount = filteredEvents.filter(isCoreShow).length;
    const flights = filteredEvents.filter((e) => e.category === 'flight').length;
    const sightCount = filteredEvents.filter(
      (e) => resolveEventLedgerRole(e) === 'sightseeing'
    ).length;

    const yearMap = new Map<number, Map<number, EventItem[]>>();
    for (const e of filteredEvents) {
      const p = parseDateParts(e.date);
      const y = p?.year ?? fallbackYear;
      const m = p?.month ?? 1;
      let mMap = yearMap.get(y);
      if (!mMap) {
        mMap = new Map<number, EventItem[]>();
        yearMap.set(y, mMap);
      }
      const list = mMap.get(m);
      if (list) list.push(e);
      else mMap.set(m, [e]);
    }

    const sortedYears = Array.from(yearMap.keys()).sort((a, b) => b - a);
    const groups: YearGroup[] = sortedYears.map((year) => {
      const mMap = yearMap.get(year)!;
      const sortedMonths = Array.from(mMap.keys()).sort((a, b) => b - a);
      const months: MonthSection[] = sortedMonths.map((month) => {
        const items = mMap.get(month) ?? [];
        const uniqueCities = Array.from(
          new Set(
            items
              .filter((e) => e.category !== 'flight')
              .map((e) => e.city.trim())
              .filter(Boolean)
          )
        );
        return {
          key: `${year}-${month}`,
          year,
          month,
          items,
          coreCount: items.filter(isCoreShow).length,
          citiesLabel: uniqueCities.join(' · '),
        };
      });
      return { year, months };
    });

    const heading =
      sortedYears.length === 0
        ? selectedYear !== 'all'
          ? String(selectedYear)
          : String(fallbackYear)
        : sortedYears.length === 1
          ? String(sortedYears[0])
          : `${sortedYears[sortedYears.length - 1]}–${sortedYears[0]}`;

    return {
      coreTotal: coreCount,
      flightTotal: flights,
      sightseeingTotal: sightCount,
      cities: citySet.size,
      headingLabel: heading,
      yearGroups: groups,
      showYearHeaders: sortedYears.length >= 2,
    };
  }, [fallbackYear, filteredEvents, selectedYear]);

  const isFiltered = Boolean(normalizedQuery) || selectedYear !== 'all';
  const canPickYear = availableYears.length >= 2;

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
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
            <Text style={styles.yearHeading}>{headingLabel}</Text>
            <AppIcon
              name={yearPickerOpen ? 'chevron-up' : 'chevron-down'}
              size={16}
              color={mineralInk.secondary}
            />
          </Pressable>
        ) : (
          <Text style={styles.yearHeading}>{headingLabel}</Text>
        )}

        <View style={styles.headerRight}>
          {onOpenYearReview ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="年度巡礼总结"
              onPress={() => {
                haptics.selection();
                const targetScope: ReviewScope =
                  selectedYear !== 'all'
                    ? selectedYear
                    : availableYears[0] ?? fallbackYear;
                onOpenYearReview(targetScope);
              }}
              style={styles.reviewPill}
            >
              <AppIcon
                name="sparkle"
                size={11}
                color={mineralGlaze.indigoInk}
              />
              <Text style={styles.statsInline}>
                {coreTotal > 0 ? `${coreTotal} 场 · ${cities} 城` : '年度总结'}
              </Text>
              <AppIcon
                name="chevron-right"
                size={12}
                color={mineralInk.tertiary}
              />
            </Pressable>
          ) : (
            <Text style={styles.statsInline}>
              {coreTotal} 场 · {cities} 城
            </Text>
          )}
          {onOpenMap ? (
            <GlassIconButton
              variant="light"
              size={36}
              iconSize={16.5}
              icon="map"
              iconColor={mineralInk.secondary}
              accessibilityLabel="足迹版图"
              onPress={onOpenMap}
            />
          ) : null}
          {events.length > 0 ? (
            <GlassIconButton
              variant="light"
              size={36}
              iconSize={16.5}
              icon="search"
              active={searchOpen || Boolean(normalizedQuery)}
              accessibilityLabel="搜索足迹"
              onPress={() => setSearchOpen((prev) => !prev)}
            />
          ) : null}
        </View>
      </View>

      {yearPickerOpen && canPickYear ? (
        <FadeSlideIn distance={4} style={styles.yearBarWrap}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.yearChips}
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
        <FadeSlideIn distance={6} style={styles.searchPanel}>
          <View
            style={[
              styles.searchBar,
              searchFocused && styles.searchBarFocused,
            ]}
          >
            <AppIcon name="search" size={15} color={mineralInk.tertiary} />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setSearchFocused(false)}
              placeholder="搜索足迹、城市、会场或航班"
              placeholderTextColor={mineralInk.placeholder}
              style={styles.searchInput}
              returnKeyType="search"
            />
            {searchQuery ? (
              <Pressable
                onPress={() => setSearchQuery('')}
                hitSlop={8}
                accessibilityLabel="清空搜索"
              >
                <Ionicons
                  name="close-circle"
                  size={16}
                  color={mineralInk.placeholder}
                />
              </Pressable>
            ) : null}
          </View>
        </FadeSlideIn>
      ) : null}

      {loading ? (
        <View style={styles.centerState}>
          <ActivityIndicator color={mineralInk.tertiary} />
        </View>
      ) : filteredEvents.length === 0 ? (
        <FadeSlideIn style={styles.emptyWrap}>
          <GlassSurface
            variant="card"
            radius={26}
            contentStyle={styles.ghostSealCard}
          >
            <View style={styles.ghostSealOuter}>
              <View style={styles.ghostSealInner}>
                <Text style={styles.ghostSealText}>済</Text>
              </View>
            </View>
            <Text style={styles.emptyTitle}>
              {isFiltered ? '没有匹配的足迹' : '第一枚足迹，留给下一场现场'}
            </Text>
            {isFiltered ? (
              <AppButton
                variant="tonal"
                size="sm"
                label="清除筛选"
                onPress={() => {
                  setSearchQuery('');
                  setSelectedYear('all');
                }}
              />
            ) : null}
          </GlassSurface>
        </FadeSlideIn>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardDismissMode="on-drag"
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: 136 + insets.bottom },
          ]}
        >
          {flightTotal > 0 || sightseeingTotal > 0 ? (
            <Text style={styles.ledgerNote}>
              {`共 ${coreTotal} 场现场 · 另录 ${[
                flightTotal > 0 ? `${flightTotal} 趟航班` : null,
                sightseeingTotal > 0 ? `${sightseeingTotal} 次观光` : null,
              ]
                .filter(Boolean)
                .join(' · ')}`}
            </Text>
          ) : null}

          {yearGroups.map((group) => (
            <View key={group.year} style={styles.yearSection}>
              {showYearHeaders ? (
                <Text style={styles.yearEyebrow}>{group.year}</Text>
              ) : null}

              {group.months.map((section) => (
                <View key={section.key} style={styles.monthSection}>
                  <View style={styles.monthHeader}>
                    <Text style={styles.monthTitle}>{`${section.month}月`}</Text>
                    <Text style={styles.monthMeta} numberOfLines={1}>
                      {[
                        section.coreCount > 0 ? `${section.coreCount} 场` : null,
                        section.citiesLabel || null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </Text>
                  </View>

                  <View style={styles.cardStack}>
                    {section.items.map((event) => {
                      const chain = tripMetaById.get(event.id);
                      if (event.category === 'flight') {
                        return (
                          <FlightStrip
                            key={event.id}
                            event={event}
                            onPress={onSelectEvent}
                            onShowToast={onShowToast}
                            inTripChain={chain?.inTrip}
                            isFirstInTrip={chain?.first}
                            isLastInTrip={chain?.last}
                          />
                        );
                      }
                      if (event.photoUri) {
                        return (
                          <MemoryCard
                            key={event.id}
                            event={event}
                            onPress={onSelectEvent}
                          />
                        );
                      }
                      return (
                        <MemoryArchivalStub
                          key={event.id}
                          event={event}
                          onPress={onSelectEvent}
                          inTripChain={chain?.inTrip}
                          isFirstInTrip={chain?.first}
                          isLastInTrip={chain?.last}
                        />
                      );
                    })}
                  </View>
                </View>
              ))}
            </View>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.page,
    paddingTop: 14,
    paddingBottom: 10,
  },
  yearTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    ...(Platform.OS === 'web'
      ? ({ outlineStyle: 'none' } as unknown as ViewStyle)
      : null),
  },
  yearHeading: {
    ...typeScale.yearHeading,
    fontSize: 23,
    lineHeight: 28,
    color: mineralInk.primary,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  reviewPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: mineralCanvas.recessedOnCanvas,
  },
  statsInline: {
    ...typeScale.telemetry,
    fontSize: 11.5,
    letterSpacing: 0.35,
    color: mineralInk.primary,
  },
  yearBarWrap: {
    paddingBottom: 8,
  },
  yearChips: {
    paddingHorizontal: spacing.page,
    gap: 7,
  },
  searchPanel: {
    paddingHorizontal: spacing.page,
    paddingBottom: 10,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 40,
    paddingHorizontal: 14,
    borderRadius: radii.md,
    backgroundColor: mineralCanvas.surfacePure,
    ...shadows.floatingOrb,
  },
  searchBarFocused: {
    ...shadows.surfaceCard,
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    color: mineralInk.primary,
    paddingVertical: 0,
    ...webInputReset,
  },
  scrollContent: {
    paddingHorizontal: spacing.page,
    paddingTop: 4,
  },
  ledgerNote: {
    fontSize: 11.5,
    fontWeight: '500',
    color: mineralInk.tertiary,
    marginBottom: 12,
    fontVariant: ['tabular-nums'],
  },
  yearSection: {
    gap: 20,
    marginBottom: 20,
  },
  yearEyebrow: {
    ...typeScale.yearHeading,
    color: mineralInk.primary,
    marginTop: 6,
    marginBottom: -8,
  },
  monthSection: {
    gap: 9,
  },
  monthHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
    gap: 12,
  },
  monthTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: mineralInk.primary,
    fontVariant: ['tabular-nums'],
  },
  monthMeta: {
    flex: 1,
    textAlign: 'right',
    fontSize: 11.5,
    fontWeight: '500',
    color: mineralInk.tertiary,
    fontVariant: ['tabular-nums'],
  },
  cardStack: {
    gap: 9,
  },
  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyWrap: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.page,
    paddingBottom: 96,
  },
  ghostSealCard: {
    paddingVertical: 44,
    paddingHorizontal: 24,
    alignItems: 'center',
    gap: 16,
  },
  ghostSealOuter: {
    width: 68,
    height: 68,
    borderRadius: 34,
    borderWidth: 1.2,
    borderStyle: 'dashed',
    borderColor: mineralInk.hairlineStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ghostSealInner: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 0.75,
    borderColor: mineralInk.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ghostSealText: {
    fontSize: 22,
    fontWeight: '700',
    color: mineralInk.placeholder,
  },
  emptyTitle: {
    fontSize: 14,
    fontWeight: '500',
    color: mineralInk.tertiary,
    textAlign: 'center',
  },
});
