import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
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
  LuminousPressable,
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
import { USE_NATIVE_DRIVER, motion, useReducedMotion } from '../theme/motion';
import {
  getJapanTimeString,
  getUrgentDeadlineWhisper,
  parseDateParts,
} from '../utils/date';
import { buildTimelineTripHints } from '../utils/trips';
import { HeroNextCard } from '../components/HeroNextCard';
import { EventRow } from '../components/EventCard';
import { FadeSlideIn } from '../components/motion/FadeSlideIn';

type FilterKey = 'all' | EventCategory;
type StatusFilterKey = 'all' | 'lottery' | 'won';

const HORIZON_THRESHOLD = 6;
const PREVIEW_ROWS_AFTER_HERO = 4;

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
  loading: boolean;
  onSelectEvent: (event: EventItem) => void;
  onCheckInEvent: (event: EventItem) => void;
  onOpenStatusPopover: (event: EventItem, rect: StatusDiscRect) => void;
  onDismissStatusPopover: () => void;
  onAddPress: () => void;
  onQuickPastePress: () => void;
  onOpenUtility: () => void;
  onOpenMap?: () => void;
}

export function PlanScreen({
  events,
  loading,
  onSelectEvent,
  onCheckInEvent,
  onOpenStatusPopover,
  onDismissStatusPopover,
  onAddPress,
  onQuickPastePress,
  onOpenUtility,
  onOpenMap,
}: PlanScreenProps) {
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const [selectedCategory, setSelectedCategory] = useState<FilterKey>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilterKey>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [showAllUpcoming, setShowAllUpcoming] = useState(false);
  const [jstTime, setJstTime] = useState(() => getJapanTimeString());

  const scrollY = useRef(new Animated.Value(0)).current;
  const dotOpacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const timer = setInterval(() => {
      setJstTime(getJapanTimeString());
    }, 30_000);
    return () => clearInterval(timer);
  }, []);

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

  useEffect(() => {
    if (reduced) {
      dotOpacity.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(dotOpacity, {
          toValue: 0.34,
          duration: 1200,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: motion.timingEnter.useNativeDriver,
        }),
        Animated.timing(dotOpacity, {
          toValue: 1,
          duration: 1200,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: motion.timingEnter.useNativeDriver,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [dotOpacity, reduced]);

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
  const upcomingAfterHero = useMemo(
    () => (showHero ? filtered.slice(1) : filtered),
    [filtered, showHero]
  );

  const hasHiddenHorizon = !isFiltered && filtered.length >= HORIZON_THRESHOLD;
  const visibleRows =
    hasHiddenHorizon && !showAllUpcoming
      ? upcomingAfterHero.slice(0, PREVIEW_ROWS_AFTER_HERO)
      : upcomingAfterHero;
  const hiddenRows = useMemo(
    () =>
      hasHiddenHorizon ? upcomingAfterHero.slice(PREVIEW_ROWS_AFTER_HERO) : [],
    [hasHiddenHorizon, upcomingAfterHero]
  );

  const horizonMonthHint = useMemo(() => {
    if (hiddenRows.length === 0) return '';
    const first = parseDateParts(hiddenRows[0].date);
    const last = parseDateParts(hiddenRows[hiddenRows.length - 1].date);
    if (!first || !last) return '';
    return first.month === last.month
      ? `${first.month}月`
      : `${first.month}–${last.month}月`;
  }, [hiddenRows]);

  const timelineItems = useMemo(() => {
    const heroYear = heroEvent
      ? parseDateParts(heroEvent.date)?.year ?? null
      : null;
    const tripHints = buildTimelineTripHints(events, visibleRows, heroEvent);

    return visibleRows.map((item, idx) => {
      const year = parseDateParts(item.date)?.year ?? null;
      const prevYear =
        idx === 0
          ? heroYear
          : parseDateParts(visibleRows[idx - 1].date)?.year ?? heroYear;
      const showYearDivider = Boolean(
        year !== null && prevYear !== null && year !== prevYear
      );
      const hint = tripHints[item.id];
      const tripEyebrow = hint?.tripEyebrow;
      const isSameDayContinuation = Boolean(hint?.isSameDayContinuation);
      const startsAfterTripEnd = Boolean(hint?.startsAfterTripEnd);
      const showSeparator =
        idx > 0 &&
        !showYearDivider &&
        !tripEyebrow &&
        !isSameDayContinuation &&
        !startsAfterTripEnd;
      return {
        item,
        year,
        showYearDivider,
        tripEyebrow,
        isSameDayContinuation,
        startsAfterTripEnd,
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

  const handleScroll = useMemo(
    () =>
      Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], {
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
    [scrollY]
  );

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
          <View style={styles.liveClockPill}>
            <Animated.View style={[styles.liveDot, { opacity: dotOpacity }]} />
            <Text style={styles.liveText}>TOKYO {jstTime}</Text>
          </View>

          <View style={styles.topActions}>
            {events.length > 0 && onOpenMap ? (
              <GlassIconButton
                variant="light"
                size={38}
                iconSize={17}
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
                size={38}
                iconSize={17}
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
              size={38}
              iconSize={18}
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
              {isFiltered ? '没有匹配的活动' : '记下你的下一场赴约'}
            </Text>
            {!isFiltered ? (
              <Text style={styles.ghostSubtitle}>
                一句话，生成一张矿雾票根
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
          </GlassSurface>
        </FadeSlideIn>
      ) : (
        <Animated.ScrollView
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
            <View style={styles.timelineList}>
              {timelineItems.map(
                ({
                  item,
                  year,
                  showYearDivider,
                  tripEyebrow,
                  isSameDayContinuation,
                  startsAfterTripEnd,
                  showSeparator,
                }) => (
                  <View
                    key={item.id}
                    style={
                      startsAfterTripEnd && !showYearDivider && !tripEyebrow
                        ? styles.afterTripGap
                        : undefined
                    }
                  >
                    {showYearDivider && year !== null ? (
                      <Text style={styles.yearDivider}>{year}</Text>
                    ) : null}
                    {tripEyebrow ? (
                      <Text style={styles.tripEyebrow}>{tripEyebrow}</Text>
                    ) : null}
                    <EventRow
                      event={item}
                      showSeparator={showSeparator}
                      isSameDayContinuation={isSameDayContinuation}
                      onPress={onSelectEvent}
                      onOpenStatusPopover={onOpenStatusPopover}
                    />
                  </View>
                )
              )}
            </View>
          ) : null}

          {hasHiddenHorizon ? (
            <View style={styles.horizonWrap}>
              <LuminousPressable
                scaleTo={motion.pressScale.chip}
                haptic="selection"
                sheenTone="light"
                accessibilityRole="button"
                accessibilityLabel={
                  showAllUpcoming ? '收起远期计划' : '展开远期计划'
                }
                onPress={() => setShowAllUpcoming((prev) => !prev)}
                contentStyle={styles.horizonPill}
              >
                <Text style={styles.horizonText}>
                  {showAllUpcoming
                    ? '收起远期计划'
                    : `还有 ${hiddenRows.length} 场远期计划`}
                </Text>
                <View style={styles.horizonRight}>
                  {!showAllUpcoming && horizonMonthHint ? (
                    <Text style={styles.horizonMeta}>
                      {horizonMonthHint}
                    </Text>
                  ) : null}
                  <AppIcon
                    name={showAllUpcoming ? 'chevron-up' : 'chevron-down'}
                    size={14}
                    color={mineralInk.tertiary}
                  />
                </View>
              </LuminousPressable>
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
  liveClockPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingVertical: 6,
  },
  liveDot: {
    width: 6.5,
    height: 6.5,
    borderRadius: 3.25,
    backgroundColor: mineralGlaze.emeraldDot,
  },
  liveText: {
    ...typeScale.telemetry,
    fontSize: 12,
    letterSpacing: 1.0,
    color: mineralInk.secondary,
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
    marginTop: 24,
    marginBottom: 6,
  },
  tripEyebrow: {
    ...typeScale.telemetry,
    fontSize: 11,
    letterSpacing: 0.45,
    color: mineralInk.tertiary,
    marginTop: 12,
    marginBottom: 2,
  },
  afterTripGap: {
    marginTop: 14,
  },
  horizonWrap: {
    alignItems: 'center',
    marginTop: 4,
    marginBottom: 10,
  },
  horizonPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 14,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: radii.pill,
    backgroundColor: mineralCanvas.recessedOnCanvas,
    overflow: 'hidden',
  },
  horizonText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: mineralInk.secondary,
    fontVariant: ['tabular-nums'],
  },
  horizonRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  horizonMeta: {
    ...typeScale.telemetry,
    fontSize: 11,
    color: mineralInk.tertiary,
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
});
