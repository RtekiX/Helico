import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EventCategory, EventItem, TicketStatus } from '../types/event';
import { CATEGORY_META, CATEGORY_ORDER } from '../data/seed';
import {
  AppButton,
  AppIcon,
  AppIconName,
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
  webGlassFloating,
  webInputReset,
} from '../ui';
import type { StatusDiscRect } from '../ui/StatusDisc';
import { USE_NATIVE_DRIVER, useReducedMotion } from '../theme/motion';
import {
  getJapanTodayString,
  getUrgentDeadlineWhisper,
  parseDateParts,
} from '../utils/date';
import { buildTimelineTripHints } from '../utils/trips';
import * as haptics from '../utils/haptics';
import { HeroNextCard } from '../components/HeroNextCard';
import { EventRow } from '../components/EventCard';
import { FadeSlideIn } from '../components/motion/FadeSlideIn';

type FilterKey = 'all' | EventCategory;
type StatusFilterKey = 'all' | 'lottery' | 'won';

interface MonthAnchor {
  year: number;
  month: number;
}

const FILTER_ITEMS: {
  key: FilterKey;
  label: string;
  icon: AppIconName;
}[] = [
  { key: 'all', label: '全部', icon: 'all' },
  ...CATEGORY_ORDER.map((cat) => ({
    key: cat as FilterKey,
    label: CATEGORY_META[cat].label,
    icon: cat as AppIconName,
  })),
];

const STATUS_FILTER_CHIPS: {
  key: Exclude<StatusFilterKey, 'all'>;
  label: string;
  icon: AppIconName;
  ink: string;
  bg: string;
}[] = [
  {
    key: 'lottery',
    label: '待抽选',
    icon: 'status-lottery',
    ink: mineralGlaze.ochreInk,
    bg: mineralGlaze.ochreBg,
  },
  {
    key: 'won',
    label: '已中选',
    icon: 'status-won',
    ink: mineralGlaze.indigoInk,
    bg: mineralGlaze.indigoBg,
  },
];

interface PlanScreenProps {
  events: EventItem[];
  attendedCount?: number;
  loading: boolean;
  onSelectEvent: (event: EventItem) => void;
  onCheckInEvent: (event: EventItem) => void;
  onOpenStatusPopover: (event: EventItem, rect: StatusDiscRect) => void;
  onDismissStatusPopover: () => void;
  onAddPress: () => void;
  onQuickPastePress: () => void;
  onOpenUtility: () => void;
  onOpenMap?: () => void;
  onOpenTripOnMap?: (tripId: string) => void;
  onGoToMemories?: () => void;
  onOpenYearReview?: () => void;
  onShowToast?: (msg: string) => void;
}

export function PlanScreen({
  events,
  attendedCount = 0,
  loading,
  onSelectEvent,
  onCheckInEvent,
  onOpenStatusPopover,
  onDismissStatusPopover,
  onAddPress,
  onQuickPastePress,
  onOpenUtility,
  onOpenMap,
  onOpenTripOnMap,
  onGoToMemories,
  onOpenYearReview,
  onShowToast,
}: PlanScreenProps) {
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const [selectedCategory, setSelectedCategory] = useState<FilterKey>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilterKey>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);

  const todayParts = useMemo(
    () => parseDateParts(getJapanTodayString()) ?? { year: 2026, month: 12, day: 1 },
    []
  );

  const scrollViewRef = useRef<React.ComponentRef<typeof Animated.ScrollView> | null>(null);
  const scrollY = useRef(new Animated.Value(0)).current;
  const lastScrollYRef = useRef(0);
  const timelineListYRef = useRef(0);
  const rowOffsetsRef = useRef<Record<string, number>>({});
  const monthOpacity = useRef(new Animated.Value(1)).current;
  const monthTranslateY = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (
      events.length === 0 &&
      (filterOpen || searchQuery || selectedCategory !== 'all' || statusFilter !== 'all')
    ) {
      setFilterOpen(false);
      setSearchQuery('');
      setSelectedCategory('all');
      setStatusFilter('all');
    }
  }, [events.length, filterOpen, searchQuery, selectedCategory, statusFilter]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filtered = useMemo(() => {
    return events.filter((e) => {
      if (selectedCategory !== 'all' && e.category !== selectedCategory) {
        return false;
      }
      if (statusFilter !== 'all' && e.ticketStatus !== (statusFilter as TicketStatus)) {
        return false;
      }
      if (normalizedQuery) {
        const hay =
          `${e.title} ${e.city} ${e.venue ?? ''} ${e.note ?? ''}`.toLowerCase();
        return hay.includes(normalizedQuery);
      }
      return true;
    });
  }, [events, normalizedQuery, selectedCategory, statusFilter]);

  const isFiltered =
    selectedCategory !== 'all' ||
    statusFilter !== 'all' ||
    Boolean(normalizedQuery);
  const showHero = !isFiltered && filtered.length > 0;
  const heroEvent = showHero ? filtered[0] : null;
  const visibleRows = useMemo(
    () => (showHero ? filtered.slice(1) : filtered),
    [filtered, showHero]
  );

  const defaultMonth = useMemo<MonthAnchor>(() => {
    const first = heroEvent ?? visibleRows[0] ?? events[0];
    const parts = first ? parseDateParts(first.date) : null;
    return parts
      ? { year: parts.year, month: parts.month }
      : { year: todayParts.year, month: todayParts.month };
  }, [events, heroEvent, todayParts.month, todayParts.year, visibleRows]);

  const [activeMonth, setActiveMonth] = useState<MonthAnchor>(defaultMonth);
  const activeMonthRef = useRef<MonthAnchor>(defaultMonth);

  const animateMonthSwap = useCallback(
    (next: MonthAnchor) => {
      const prev = activeMonthRef.current;
      if (prev.year === next.year && prev.month === next.month) return;
      const movingForward =
        next.year > prev.year ||
        (next.year === prev.year && next.month > prev.month);
      activeMonthRef.current = next;
      setActiveMonth(next);

      if (reduced) {
        monthOpacity.setValue(1);
        monthTranslateY.setValue(0);
        return;
      }

      monthOpacity.stopAnimation();
      monthTranslateY.stopAnimation();
      monthOpacity.setValue(0.25);
      monthTranslateY.setValue(movingForward ? 8 : -8);
      Animated.parallel([
        Animated.timing(monthOpacity, {
          toValue: 1,
          duration: 140,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(monthTranslateY, {
          toValue: 0,
          duration: 140,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ]).start();
    },
    [monthOpacity, monthTranslateY, reduced]
  );

  // Sync default month when dataset or filters change near the top
  useEffect(() => {
    if (lastScrollYRef.current < 40) {
      activeMonthRef.current = defaultMonth;
      setActiveMonth(defaultMonth);
    }
  }, [defaultMonth]);

  const timelineItems = useMemo(() => {
    const heroParts = heroEvent ? parseDateParts(heroEvent.date) : null;
    const heroYear = heroParts?.year ?? null;
    const heroMonth = heroParts?.month ?? null;
    const tripHints = buildTimelineTripHints(events, visibleRows, heroEvent);

    return visibleRows.map((item, idx) => {
      const parts = parseDateParts(item.date);
      const year = parts?.year ?? null;
      const month = parts?.month ?? null;
      const prevParts =
        idx === 0 ? heroParts : parseDateParts(visibleRows[idx - 1].date);
      const prevYear = prevParts?.year ?? heroYear;
      const prevMonth = prevParts?.month ?? heroMonth;
      const showYearDivider = Boolean(
        year !== null && prevYear !== null && year !== prevYear
      );
      const hint = tripHints[item.id];
      const tripEyebrow = hint?.tripEyebrow;
      const tripId = hint?.tripId;
      const isSameDayContinuation = Boolean(hint?.isSameDayContinuation);
      const startsAfterTripEnd = Boolean(hint?.startsAfterTripEnd);
      const inTripChain = Boolean(hint?.isInMultiEventTrip);
      const isFirstInTrip = Boolean(hint?.isFirstInVisibleTrip);
      const isLastInTrip = Boolean(hint?.isLastInVisibleTrip);
      const showMonthGap = Boolean(
        idx > 0 &&
          !showYearDivider &&
          !tripEyebrow &&
          !inTripChain &&
          month !== null &&
          prevMonth !== null &&
          month !== prevMonth
      );
      const showSeparator =
        idx > 0 &&
        !showYearDivider &&
        !tripEyebrow &&
        !showMonthGap &&
        !isSameDayContinuation &&
        !startsAfterTripEnd;
      return {
        item,
        year,
        month,
        showYearDivider,
        showMonthGap,
        tripEyebrow,
        tripId,
        isSameDayContinuation,
        startsAfterTripEnd,
        inTripChain,
        isFirstInTrip,
        isLastInTrip,
        showSeparator,
      };
    });
  }, [events, heroEvent, visibleRows]);

  const urgentItems = useMemo(() => {
    if (isFiltered) return [];
    const list: { event: EventItem; whisper: string }[] = [];
    for (const ev of events) {
      if (ev.status !== 'upcoming') continue;
      const whisper = getUrgentDeadlineWhisper(ev);
      if (whisper) list.push({ event: ev, whisper: whisper.text });
    }
    return list.sort((a, b) => {
      const da = a.event.ticketDeadline ?? a.event.date;
      const db = b.event.ticketDeadline ?? b.event.date;
      return da.localeCompare(db) || a.event.date.localeCompare(b.event.date);
    });
  }, [events, isFiltered]);

  const topUrgent = urgentItems[0] ?? null;

  const updateMonthFromScroll = useCallback(
    (offsetY: number) => {
      lastScrollYRef.current = offsetY;
      if (offsetY < 32) {
        animateMonthSwap(defaultMonth);
        return;
      }

      const readLine = offsetY + 96;
      const listBaseY = timelineListYRef.current;
      let candidate = defaultMonth;
      let activeBoundaryY = 0;

      for (const entry of timelineItems) {
        if (entry.year === null || entry.month === null) continue;
        const rowY = rowOffsetsRef.current[entry.item.id];
        if (rowY === undefined) continue;
        const absY = listBaseY + rowY;
        if (absY <= readLine) {
          candidate = { year: entry.year, month: entry.month };
          activeBoundaryY = absY;
        } else {
          break;
        }
      }

      const current = activeMonthRef.current;
      if (candidate.year === current.year && candidate.month === current.month) {
        return;
      }

      // 16pt hysteresis against boundary jitter
      const HYSTERESIS = 16;
      const movingForward =
        candidate.year > current.year ||
        (candidate.year === current.year && candidate.month > current.month);
      if (movingForward && readLine < activeBoundaryY + HYSTERESIS) {
        return;
      }

      animateMonthSwap(candidate);
    },
    [animateMonthSwap, defaultMonth, timelineItems]
  );

  const onScrollListener = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      updateMonthFromScroll(e.nativeEvent.contentOffset.y);
    },
    [updateMonthFromScroll]
  );

  const handleScroll = useMemo(
    () =>
      Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], {
        useNativeDriver: USE_NATIVE_DRIVER,
        listener: onScrollListener,
      }),
    [onScrollListener, scrollY]
  );

  const handleTapMonthCompass = useCallback(() => {
    haptics.selection();
    const node = scrollViewRef.current as unknown as {
      scrollTo?: (opts: { y: number; animated: boolean }) => void;
      getNode?: () => { scrollTo?: (opts: { y: number; animated: boolean }) => void };
    } | null;
    if (node?.scrollTo) {
      node.scrollTo({ y: 0, animated: !reduced });
    } else if (node?.getNode) {
      node.getNode()?.scrollTo?.({ y: 0, animated: !reduced });
    }
  }, [reduced]);

  const isFutureYear = activeMonth.year > todayParts.year;

  const clearAllFilters = () => {
    setSelectedCategory('all');
    setStatusFilter('all');
    setSearchQuery('');
  };

  const activeFilterSummary = useMemo(() => {
    const parts: string[] = [];
    if (selectedCategory !== 'all') {
      parts.push(CATEGORY_META[selectedCategory].label);
    }
    if (statusFilter === 'lottery') parts.push('待抽选');
    if (statusFilter === 'won') parts.push('已中选');
    if (normalizedQuery) parts.push(`「${searchQuery.trim()}」`);
    return parts.join(' · ');
  }, [normalizedQuery, searchQuery, selectedCategory, statusFilter]);

  const activeFilterIcon: AppIconName =
    selectedCategory !== 'all'
      ? (selectedCategory as AppIconName)
      : statusFilter !== 'all'
        ? (`status-${statusFilter}` as AppIconName)
        : normalizedQuery
          ? 'search'
          : 'filter';

  const headerBackdropOpacity = scrollY.interpolate({
    inputRange: [8, 40],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });

  const heroScale = scrollY.interpolate({
    inputRange: [-80, 0, 240],
    outputRange: [1.02, 1, 0.96],
    extrapolateRight: 'clamp',
  });
  const heroOpacity = scrollY.interpolate({
    inputRange: [0, 240],
    outputRange: [1, 0.62],
    extrapolate: 'clamp',
  });
  const heroTranslateY = scrollY.interpolate({
    inputRange: [0, 240],
    outputRange: [0, 14],
    extrapolate: 'clamp',
  });

  return (
    <View style={styles.container}>
      <View style={[styles.topBarOuter, { paddingTop: insets.top }]}>
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            styles.topBarBackdrop,
            { opacity: headerBackdropOpacity },
          ]}
        />

        <View style={styles.topBar}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`当前 ${activeMonth.year}年${activeMonth.month}月，点按回到顶部`}
            hitSlop={8}
            onPress={handleTapMonthCompass}
            style={styles.monthCompassBtn}
          >
            <Animated.View
              style={[
                styles.monthCompassInner,
                reduced
                  ? null
                  : {
                      opacity: monthOpacity,
                      transform: [{ translateY: monthTranslateY }],
                    },
              ]}
            >
              <Text style={styles.monthCompassMonth}>
                {`${activeMonth.month}月`}
              </Text>
              <Text
                style={[
                  styles.monthCompassYear,
                  isFutureYear && styles.monthCompassYearFuture,
                ]}
              >
                {activeMonth.year}
              </Text>
            </Animated.View>
          </Pressable>

          <View style={styles.topActions}>
            {events.length > 0 && onOpenMap ? (
              <GlassIconButton
                variant="light"
                size={36}
                iconSize={16.5}
                icon="map"
                iconColor={mineralInk.secondary}
                accessibilityLabel="日本版图"
                onPress={() => {
                  onDismissStatusPopover();
                  onOpenMap();
                }}
              />
            ) : null}

            {events.length > 0 ? (
              <GlassIconButton
                variant="light"
                size={36}
                iconSize={16.5}
                icon={activeFilterIcon}
                active={filterOpen || isFiltered}
                accessibilityLabel="筛选与搜索"
                onPress={() => {
                  onDismissStatusPopover();
                  setFilterOpen((prev) => !prev);
                }}
              />
            ) : null}

            <GlassIconButton
              variant="light"
              size={36}
              iconSize={17}
              icon="more"
              iconColor={mineralInk.secondary}
              accessibilityLabel="数据与管理"
              onPress={() => {
                onDismissStatusPopover();
                onOpenUtility();
              }}
            />
          </View>
        </View>

        {filterOpen && events.length > 0 ? (
          <FadeSlideIn distance={6} style={styles.filterWrap}>
            <View style={styles.searchBarWrap}>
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
                  placeholder="搜索活动、城市或会场"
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
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterScroll}
            >
              {STATUS_FILTER_CHIPS.map((s) => (
                <GlassChip
                  key={s.key}
                  label={s.label}
                  icon={s.icon}
                  active={statusFilter === s.key}
                  accentColor={s.ink}
                  accentWash={s.bg}
                  onPress={() =>
                    setStatusFilter((prev) => (prev === s.key ? 'all' : s.key))
                  }
                />
              ))}
              {FILTER_ITEMS.map((item) => (
                <GlassChip
                  key={item.key}
                  label={item.label}
                  icon={item.icon}
                  active={selectedCategory === item.key}
                  onPress={() => setSelectedCategory(item.key)}
                />
              ))}
            </ScrollView>
          </FadeSlideIn>
        ) : !filterOpen && isFiltered ? (
          <View style={styles.activeFilterBar}>
            <Pressable
              onPress={() => setFilterOpen(true)}
              style={styles.activeFilterLeft}
            >
              <Text numberOfLines={1} style={styles.activeFilterText}>
                已筛选：{activeFilterSummary} · {filtered.length} 场
              </Text>
            </Pressable>
            <Pressable
              onPress={clearAllFilters}
              hitSlop={8}
              style={styles.activeFilterClearBtn}
            >
              <Text style={styles.activeFilterClear}>清除</Text>
            </Pressable>
          </View>
        ) : null}
      </View>

      {loading ? (
        <View style={styles.centerState}>
          <ActivityIndicator color={mineralInk.tertiary} />
        </View>
      ) : filtered.length === 0 ? (
        <FadeSlideIn style={styles.emptyWrap}>
          <GlassSurface
            variant="card"
            radius={26}
            contentStyle={styles.ghostTicket}
          >
            <View style={[styles.ticketNotch, styles.notchLeft]} />
            <View style={[styles.ticketNotch, styles.notchRight]} />

            <View style={styles.ghostIconCircle}>
              <AppIcon
                name={isFiltered ? 'search' : 'ticket'}
                size={24}
                color={mineralInk.secondary}
              />
            </View>
            <Text style={styles.ghostTitle}>
              {isFiltered
                ? '没有匹配的活动'
                : attendedCount > 0
                  ? '2026 已归档，记下下一场赴约'
                  : '记下你的下一场赴约'}
            </Text>
            {!isFiltered ? (
              <Text style={styles.ghostSubtitle}>
                {attendedCount > 0
                  ? `已有 ${attendedCount} 条真实足迹与航班记录`
                  : '一句话，生成一张矿雾票根'}
              </Text>
            ) : null}

            <View style={styles.ghostActions}>
              {isFiltered ? (
                <AppButton
                  variant="tonal"
                  label="清除筛选"
                  onPress={clearAllFilters}
                />
              ) : (
                <>
                  <AppButton
                    variant="primary"
                    icon="plus"
                    label="记下活动"
                    onPress={onAddPress}
                  />
                  <AppButton
                    variant="tonal"
                    icon="sparkle"
                    label="粘贴文案"
                    onPress={onQuickPastePress}
                  />
                </>
              )}
            </View>

            {!isFiltered && attendedCount > 0 && (onGoToMemories || onOpenYearReview) ? (
              <View style={styles.archiveBridgeRow}>
                {onGoToMemories ? (
                  <Pressable
                    hitSlop={6}
                    onPress={onGoToMemories}
                    style={styles.archiveBridgeBtn}
                  >
                    <Text style={styles.archiveBridgeText}>查看足迹编年 ›</Text>
                  </Pressable>
                ) : null}
                {onOpenYearReview ? (
                  <Pressable
                    hitSlop={6}
                    onPress={onOpenYearReview}
                    style={styles.archiveBridgeBtn}
                  >
                    <Text style={styles.archiveBridgeAccent}>年度白皮书 ›</Text>
                  </Pressable>
                ) : null}
              </View>
            ) : null}
          </GlassSurface>
        </FadeSlideIn>
      ) : (
        <Animated.ScrollView
          ref={scrollViewRef}
          showsVerticalScrollIndicator={false}
          keyboardDismissMode="on-drag"
          keyboardShouldPersistTaps="handled"
          scrollEventThrottle={16}
          onScrollBeginDrag={onDismissStatusPopover}
          onScroll={handleScroll}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: 140 + insets.bottom },
          ]}
        >
          {heroEvent ? (
            <Animated.View
              style={[
                styles.heroWrap,
                reduced
                  ? null
                  : {
                      opacity: heroOpacity,
                      transform: [
                        { translateY: heroTranslateY },
                        { scale: heroScale },
                      ],
                    },
              ]}
            >
              <HeroNextCard
                event={heroEvent}
                onPress={onSelectEvent}
                onCheckIn={onCheckInEvent}
              />
            </Animated.View>
          ) : null}

          {topUrgent ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${topUrgent.whisper} ${topUrgent.event.title}`}
              onPress={() => onSelectEvent(topUrgent.event)}
              style={({ pressed }) => [
                styles.urgentWhisper,
                topUrgent.event.ticketDeadlineKind === 'payment'
                  ? styles.urgentWhisperPayment
                  : styles.urgentWhisperResult,
                pressed && styles.urgentWhisperPressed,
              ]}
            >
              <AppIcon
                name={
                  topUrgent.event.ticketDeadlineKind === 'payment'
                    ? 'status-won'
                    : 'status-lottery'
                }
                size={14}
                color={
                  topUrgent.event.ticketDeadlineKind === 'payment'
                    ? mineralGlaze.cinnabar
                    : mineralGlaze.ochreInk
                }
              />
              <Text
                numberOfLines={1}
                style={[
                  styles.urgentWhisperText,
                  {
                    color:
                      topUrgent.event.ticketDeadlineKind === 'payment'
                        ? mineralGlaze.cinnabar
                        : mineralGlaze.ochreInk,
                  },
                ]}
              >
                {`${topUrgent.whisper} · ${topUrgent.event.title}`}
              </Text>
              <View style={styles.urgentWhisperRight}>
                {urgentItems.length > 1 ? (
                  <Text
                    style={[
                      styles.urgentWhisperMore,
                      {
                        color:
                          topUrgent.event.ticketDeadlineKind === 'payment'
                            ? mineralGlaze.cinnabar
                            : mineralGlaze.ochreInk,
                      },
                    ]}
                  >
                    {`+${urgentItems.length - 1}`}
                  </Text>
                ) : null}
                <AppIcon
                  name="chevron-right"
                  size={13}
                  color={
                    topUrgent.event.ticketDeadlineKind === 'payment'
                      ? mineralGlaze.cinnabar
                      : mineralGlaze.ochreInk
                  }
                />
              </View>
            </Pressable>
          ) : null}

          {timelineItems.length > 0 ? (
            <View
              style={styles.timelineList}
              onLayout={(e) => {
                timelineListYRef.current = e.nativeEvent.layout.y;
              }}
            >
              {timelineItems.map(
                ({
                  item,
                  year,
                  showYearDivider,
                  showMonthGap,
                  tripEyebrow,
                  tripId,
                  isSameDayContinuation,
                  startsAfterTripEnd,
                  inTripChain,
                  isFirstInTrip,
                  isLastInTrip,
                  showSeparator,
                }) => (
                  <View
                    key={item.id}
                    onLayout={(e) => {
                      rowOffsetsRef.current[item.id] = e.nativeEvent.layout.y;
                    }}
                    style={[
                      startsAfterTripEnd && !showYearDivider && !tripEyebrow
                        ? styles.afterTripGap
                        : undefined,
                      showMonthGap ? styles.monthGap : undefined,
                    ]}
                  >
                    {showYearDivider && year !== null ? (
                      <Text style={styles.yearDivider}>{year}</Text>
                    ) : null}
                    {tripEyebrow ? (
                      tripId && onOpenTripOnMap ? (
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`在地图中查看 ${tripEyebrow}`}
                          hitSlop={6}
                          onPress={() => {
                            haptics.selection();
                            onDismissStatusPopover();
                            onOpenTripOnMap(tripId);
                          }}
                          style={({ pressed }) => [
                            styles.tripEyebrowBtn,
                            pressed && styles.tripEyebrowPressed,
                          ]}
                        >
                          <Text style={styles.tripEyebrowText} numberOfLines={1}>
                            {tripEyebrow}
                          </Text>
                          <View style={styles.tripEyebrowRight}>
                            <AppIcon
                              name="map"
                              size={11.5}
                              color={mineralGlaze.indigoInk}
                            />
                            <AppIcon
                              name="chevron-right"
                              size={11}
                              color={mineralInk.tertiary}
                            />
                          </View>
                        </Pressable>
                      ) : (
                        <Text style={styles.tripEyebrowTextPlain}>
                          {tripEyebrow}
                        </Text>
                      )
                    ) : null}
                    <EventRow
                      event={item}
                      showSeparator={showSeparator}
                      isSameDayContinuation={isSameDayContinuation}
                      hideDeadlinePill={Boolean(
                        topUrgent && topUrgent.event.id === item.id
                      )}
                      inTripChain={inTripChain}
                      isFirstInTrip={isFirstInTrip}
                      isLastInTrip={isLastInTrip}
                      onPress={onSelectEvent}
                      onOpenStatusPopover={onOpenStatusPopover}
                      onShowToast={onShowToast}
                    />
                  </View>
                )
              )}
            </View>
          ) : null}
        </Animated.ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  topBarOuter: {
    position: 'relative',
    zIndex: 10,
  },
  topBarBackdrop: {
    backgroundColor: 'rgba(241, 243, 246, 0.88)',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: mineralInk.hairline,
    ...webGlassFloating,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.page,
    paddingTop: 14,
    paddingBottom: 10,
  },
  monthCompassBtn: {
    paddingVertical: 2,
    paddingRight: 10,
  },
  monthCompassInner: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  monthCompassMonth: {
    fontSize: 23,
    lineHeight: 28,
    fontWeight: '700',
    letterSpacing: -0.5,
    color: mineralInk.primary,
    fontVariant: ['tabular-nums'],
  },
  monthCompassYear: {
    fontSize: 13,
    lineHeight: 16,
    fontWeight: '500',
    color: mineralInk.tertiary,
    marginLeft: 6,
    fontVariant: ['tabular-nums'],
  },
  monthCompassYearFuture: {
    fontWeight: '600',
    color: mineralGlaze.indigoInk,
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  filterWrap: {
    paddingBottom: 10,
    gap: 9,
  },
  searchBarWrap: {
    paddingHorizontal: spacing.page,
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
  filterScroll: {
    paddingLeft: spacing.page,
    paddingRight: spacing.page + 8,
    gap: 8,
  },
  activeFilterBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.page,
    paddingBottom: 8,
    gap: 10,
  },
  activeFilterLeft: {
    flex: 1,
    minWidth: 0,
  },
  activeFilterText: {
    fontSize: 12,
    fontWeight: '500',
    color: mineralInk.secondary,
    fontVariant: ['tabular-nums'],
  },
  activeFilterClearBtn: {
    paddingHorizontal: 10,
    paddingVertical: 3.5,
    borderRadius: radii.pill,
    backgroundColor: mineralCanvas.recessedOnCanvas,
  },
  activeFilterClear: {
    fontSize: 11.5,
    fontWeight: '600',
    color: mineralInk.primary,
  },
  scrollContent: {
    paddingHorizontal: spacing.page,
    paddingTop: 10,
  },
  heroWrap: {
    marginBottom: 20,
  },
  urgentWhisper: {
    height: 38,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    borderRadius: radii.pill,
    marginBottom: 14,
  },
  urgentWhisperPayment: {
    backgroundColor: mineralGlaze.cinnabarWash,
  },
  urgentWhisperResult: {
    backgroundColor: mineralGlaze.ochreBg,
  },
  urgentWhisperPressed: {
    opacity: 0.84,
    transform: [{ scale: 0.99 }],
  },
  urgentWhisperText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
  },
  urgentWhisperRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  urgentWhisperMore: {
    fontSize: 11.5,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  timelineList: {
    paddingHorizontal: 2,
    marginBottom: 16,
  },
  yearDivider: {
    ...typeScale.yearHeading,
    color: mineralInk.primary,
    marginTop: 28,
    marginBottom: 8,
  },
  monthGap: {
    marginTop: 18,
  },
  tripEyebrowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 16,
    marginBottom: 4,
    paddingVertical: 3,
    borderRadius: radii.sm,
  },
  tripEyebrowPressed: {
    opacity: 0.68,
  },
  tripEyebrowText: {
    ...typeScale.telemetry,
    fontSize: 11.5,
    fontWeight: '600',
    letterSpacing: 0.35,
    color: mineralInk.secondary,
    flex: 1,
    paddingRight: 8,
  },
  tripEyebrowTextPlain: {
    ...typeScale.telemetry,
    fontSize: 11.5,
    fontWeight: '600',
    letterSpacing: 0.35,
    color: mineralInk.tertiary,
    marginTop: 16,
    marginBottom: 4,
  },
  tripEyebrowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  afterTripGap: {
    marginTop: 16,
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
  ghostTicket: {
    position: 'relative',
    paddingVertical: 40,
    paddingHorizontal: 24,
    alignItems: 'center',
    gap: 12,
  },
  ticketNotch: {
    position: 'absolute',
    top: '50%',
    marginTop: -8,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: mineralCanvas.canvas,
  },
  notchLeft: {
    left: -8,
  },
  notchRight: {
    right: -8,
  },
  ghostIconCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: mineralCanvas.recessedOnWhite,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ghostTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: mineralInk.primary,
  },
  ghostSubtitle: {
    fontSize: 12.5,
    fontWeight: '400',
    color: mineralInk.tertiary,
    marginTop: -4,
  },
  ghostActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 6,
  },
  archiveBridgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginTop: 10,
    paddingTop: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(18, 20, 27, 0.06)',
  },
  archiveBridgeBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  archiveBridgeText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: mineralInk.secondary,
  },
  archiveBridgeAccent: {
    fontSize: 12.5,
    fontWeight: '600',
    color: mineralGlaze.indigoInk,
  },
});
