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
  mineralInk,
  radii,
  shadows,
  spacing,
  typeScale,
  webInputReset,
} from '../ui';
import { motion } from '../theme/motion';
import { getJapanCurrentYear, parseDateParts } from '../utils/date';
import type { ReviewScope } from '../utils/yearReview';
import * as haptics from '../utils/haptics';
import { MemoryCard } from '../components/MemoryCard';
import { FadeSlideIn } from '../components/motion/FadeSlideIn';

interface MemoriesScreenProps {
  events: EventItem[];
  loading: boolean;
  onSelectEvent: (event: EventItem) => void;
  onOpenMap?: () => void;
  onOpenYearReview?: (scope: ReviewScope) => void;
}

interface YearGroup {
  year: number;
  items: EventItem[];
  startIndex: number;
}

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
          `${e.title} ${e.city} ${e.venue ?? ''} ${e.memoryLine ?? ''}`.toLowerCase();
        return hay.includes(normalizedQuery);
      }
      return true;
    });
  }, [events, fallbackYear, normalizedQuery, selectedYear]);

  const { total, cities, headingLabel, yearGroups, showYearHeaders } =
    useMemo(() => {
      const citySet = new Set(
        filteredEvents.map((e) => e.city.trim()).filter(Boolean)
      );
      const map = new Map<number, EventItem[]>();

      for (const e of filteredEvents) {
        const y = parseDateParts(e.date)?.year ?? fallbackYear;
        const list = map.get(y);
        if (list) list.push(e);
        else map.set(y, [e]);
      }

      const sortedYears = Array.from(map.keys()).sort((a, b) => b - a);
      const groups: YearGroup[] = [];
      let runningOffset = 0;
      for (const year of sortedYears) {
        const items = map.get(year) ?? [];
        groups.push({ year, items, startIndex: runningOffset });
        runningOffset += items.length;
      }

      const heading =
        sortedYears.length === 0
          ? selectedYear !== 'all'
            ? String(selectedYear)
            : String(fallbackYear)
          : sortedYears.length === 1
            ? String(sortedYears[0])
            : `${sortedYears[sortedYears.length - 1]}–${sortedYears[0]}`;

      return {
        total: filteredEvents.length,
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
                color={mineralInk.secondary}
              />
              <Text style={styles.statsInline}>
                {total > 0 ? `${total} 场 · ${cities} 城` : '年度总结'}
              </Text>
              <AppIcon
                name="chevron-right"
                size={12}
                color={mineralInk.tertiary}
              />
            </Pressable>
          ) : (
            <Text style={styles.statsInline}>
              {total} 场 · {cities} 城
            </Text>
          )}
          {onOpenMap ? (
            <GlassIconButton
              variant="light"
              size={38}
              iconSize={17}
              icon="map"
              iconColor={mineralInk.secondary}
              accessibilityLabel="日本足迹地图"
              onPress={onOpenMap}
            />
          ) : null}
          {events.length > 0 ? (
            <GlassIconButton
              variant="light"
              size={38}
              iconSize={17}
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
              placeholder="搜索足迹、城市或会场"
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
          {yearGroups.map((group) => (
            <View key={group.year} style={styles.yearSection}>
              {showYearHeaders ? (
                <Text style={styles.yearEyebrow}>{group.year}</Text>
              ) : null}
              <View style={styles.cardStack}>
                {group.items.map((event, idx) => {
                  const delay = (group.startIndex + idx) * motion.staggerStepMs;
                  return (
                    <FadeSlideIn key={event.id} delay={delay}>
                      <MemoryCard event={event} onPress={onSelectEvent} />
                    </FadeSlideIn>
                  );
                })}
              </View>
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
    paddingTop: 12,
    paddingBottom: 12,
  },
  yearTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    ...(Platform.OS === 'web'
      ? ({ outlineStyle: 'none' } as unknown as ViewStyle)
      : null),
  },
  yearHeading: {
    ...typeScale.display,
    color: mineralInk.primary,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  statsInline: {
    ...typeScale.telemetry,
    fontSize: 11.5,
    letterSpacing: 0.4,
    color: mineralInk.secondary,
  },
  reviewPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: mineralCanvas.recessedOnCanvas,
    ...(Platform.OS === 'web'
      ? ({ outlineStyle: 'none' } as unknown as ViewStyle)
      : null),
  },
  yearBarWrap: {
    paddingHorizontal: spacing.page,
    paddingBottom: 10,
  },
  searchPanel: {
    paddingHorizontal: spacing.page,
    paddingBottom: 12,
    gap: 8,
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
  yearChips: {
    gap: 8,
  },
  scrollContent: {
    paddingHorizontal: spacing.page,
    paddingTop: 2,
    gap: 24,
  },
  yearSection: {
    gap: 12,
  },
  yearEyebrow: {
    ...typeScale.yearHeading,
    fontSize: 22,
    color: mineralInk.primary,
    paddingLeft: 2,
  },
  cardStack: {
    gap: 16,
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
    width: 58,
    height: 58,
    borderRadius: 29,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: 'rgba(196, 67, 54, 0.34)',
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '-6deg' }],
  },
  ghostSealInner: {
    width: 46,
    height: 46,
    borderRadius: 23,
    borderWidth: 0.75,
    borderColor: 'rgba(196, 67, 54, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ghostSealText: {
    ...typeScale.sealGlyph,
    fontSize: 22,
    color: 'rgba(196, 67, 54, 0.44)',
  },
  emptyTitle: {
    fontSize: 14.5,
    fontWeight: '500',
    color: mineralInk.secondary,
  },
});
