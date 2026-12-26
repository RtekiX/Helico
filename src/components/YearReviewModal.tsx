import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, G, Path, Text as SvgText } from 'react-native-svg';
import { EventCategory, EventItem } from '../types/event';
import {
  JAPAN_ISLAND_PATHS,
  OKINAWA_BRACKET_PATH,
  aggregateMapData,
} from '../data/japanGeo';
import { resolveEventSurface } from '../assets/visuals';
import {
  AppButton,
  AppIcon,
  GlassChip,
  MorphIcon,
  SlidingLens,
  mineralCanvas,
  mineralGlaze,
  mineralInk,
  radii,
  shadows,
  spacing,
  typeScale,
} from '../ui';
import { USE_NATIVE_DRIVER, motion, useReducedMotion } from '../theme/motion';
import { getJapanCurrentYear } from '../utils/date';
import { copyText } from '../utils/clipboard';
import { exportYearReviewPoster } from '../utils/posterExport';
import { formatPosterTitle } from '../utils/titleFormat';
import {
  ChronicleEventItem,
  ChronicleGroupMode,
  ReviewScope,
  buildYearReview,
  filterChronicle,
  formatYearReviewShareText,
  getAvailableReviewYears,
} from '../utils/yearReview';
import * as haptics from '../utils/haptics';
import { SmoothImage } from './motion/SmoothImage';

type ReviewMode = 'chronicle' | 'poster';
type PosterTheme = 'light' | 'dark';

const MODE_OPTIONS: { key: ReviewMode; label: string }[] = [
  { key: 'chronicle', label: '年鉴' },
  { key: 'poster', label: '海报' },
];

interface YearReviewModalProps {
  visible: boolean;
  attendedEvents: EventItem[];
  hasUpcomingEvents: boolean;
  initialScope?: ReviewScope;
  onClose: () => void;
  onSelectEvent: (event: EventItem) => void;
  onOpenMapForYear: (year: number | null) => void;
  onGoToPlan: () => void;
  onCreateMemory: () => void;
  onShowToast?: (msg: string) => void;
}

function ChronicleThumb({ item }: { item: ChronicleEventItem }) {
  const surface = resolveEventSurface(item.event);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [item.event.photoUri]);

  const showUserPhoto = surface.hasUserPhoto && !failed;
  const dayNum = item.monthDay.split('/')[1] ?? item.monthDay;

  return (
    <View style={styles.thumbBox}>
      <SmoothImage
        source={showUserPhoto ? surface.source : surface.fallbackSource}
        onError={showUserPhoto ? () => setFailed(true) : undefined}
        style={StyleSheet.absoluteFill}
      />
      <LinearGradient
        colors={
          showUserPhoto
            ? ['rgba(14,17,26,0.06)', 'rgba(14,17,26,0.28)']
            : ['rgba(14,17,26,0.18)', 'rgba(14,17,26,0.52)']
        }
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      {!showUserPhoto ? <Text style={styles.thumbDay}>{dayNum}</Text> : null}
    </View>
  );
}

function MiniCeramicMap({
  events,
  dark = false,
  showLabels = false,
}: {
  events: EventItem[];
  dark?: boolean;
  showLabels?: boolean;
}) {
  const mapData = useMemo(
    () => aggregateMapData(events, 'attended'),
    [events]
  );

  const islandFill = dark ? 'rgba(255,255,255,0.13)' : '#FFFFFF';
  const islandStroke = dark
    ? 'rgba(255,255,255,0.2)'
    : 'rgba(18,20,27,0.085)';
  const shadowFill = dark ? 'rgba(0,0,0,0.24)' : 'rgba(15,23,42,0.075)';
  const arcStroke = dark
    ? 'rgba(255,255,255,0.34)'
    : 'rgba(18,20,27,0.28)';
  const pinColor = dark ? '#E05749' : mineralGlaze.cinnabar;
  const labelColor = dark ? 'rgba(255,255,255,0.88)' : mineralInk.primary;

  // Smart label placement to avoid overlap on dense Kanto/Kansai clusters
  const getLabelCoords = (key: string, x: number, y: number) => {
    switch (key) {
      case 'tokyo':
        return { lx: x + 9, ly: y - 5, anchor: 'start' as const };
      case 'chiba':
        return { lx: x + 10, ly: y + 8, anchor: 'start' as const };
      case 'yokohama':
        return { lx: x + 8, ly: y + 14, anchor: 'start' as const };
      case 'saitama':
        return { lx: x - 9, ly: y - 6, anchor: 'end' as const };
      case 'kyoto':
        return { lx: x - 9, ly: y - 7, anchor: 'end' as const };
      case 'osaka':
        return { lx: x - 9, ly: y + 11, anchor: 'end' as const };
      case 'kobe':
        return { lx: x - 9, ly: y + 2, anchor: 'end' as const };
      case 'nara':
        return { lx: x + 9, ly: y + 5, anchor: 'start' as const };
      case 'fukuoka':
        return { lx: x, ly: y - 10, anchor: 'middle' as const };
      case 'sapporo':
        return { lx: x, ly: y - 11, anchor: 'middle' as const };
      default:
        return { lx: x, ly: y - 10, anchor: 'middle' as const };
    }
  };

  return (
    <Svg
      width="100%"
      height="100%"
      viewBox="0 0 340 340"
      preserveAspectRatio="xMidYMid meet"
      pointerEvents="none"
    >
      <G transform="translate(0, 2.5)">
        <Path d={JAPAN_ISLAND_PATHS.hokkaido} fill={shadowFill} />
        <Path d={JAPAN_ISLAND_PATHS.honshu} fill={shadowFill} />
        <Path d={JAPAN_ISLAND_PATHS.shikoku} fill={shadowFill} />
        <Path d={JAPAN_ISLAND_PATHS.kyushu} fill={shadowFill} />
        <Path d={JAPAN_ISLAND_PATHS.okinawa} fill={shadowFill} />
      </G>
      <Path
        d={JAPAN_ISLAND_PATHS.hokkaido}
        fill={islandFill}
        stroke={islandStroke}
        strokeWidth={0.9}
      />
      <Path
        d={JAPAN_ISLAND_PATHS.honshu}
        fill={islandFill}
        stroke={islandStroke}
        strokeWidth={0.9}
      />
      <Path
        d={JAPAN_ISLAND_PATHS.shikoku}
        fill={islandFill}
        stroke={islandStroke}
        strokeWidth={0.9}
      />
      <Path
        d={JAPAN_ISLAND_PATHS.kyushu}
        fill={islandFill}
        stroke={islandStroke}
        strokeWidth={0.9}
      />
      <Path
        d={OKINAWA_BRACKET_PATH}
        fill="none"
        stroke={dark ? 'rgba(255,255,255,0.16)' : 'rgba(18,20,27,0.12)'}
        strokeWidth={0.85}
      />
      <Path
        d={JAPAN_ISLAND_PATHS.okinawa}
        fill={islandFill}
        stroke={islandStroke}
        strokeWidth={0.85}
      />
      {showLabels ? (
        <SvgText
          x={28}
          y={36}
          fill={dark ? 'rgba(255,255,255,0.42)' : 'rgba(18,20,27,0.38)'}
          fontSize={10}
          fontWeight="600"
        >
          冲绳
        </SvgText>
      ) : null}

      {mapData.tripArcs.map((arc) => (
        <Path
          key={arc.id}
          d={arc.pathD}
          fill="none"
          stroke={arcStroke}
          strokeWidth={1.5}
          strokeDasharray="3.5 4"
          strokeLinecap="round"
        />
      ))}

      {mapData.mappedPins.map((pin) => {
        const g = pin.geo!;
        const r = Math.min(7.2, 4.8 + (pin.totalCount - 1) * 0.9);
        const { lx, ly, anchor } = getLabelCoords(pin.key, g.x, g.y);
        return (
          <G key={pin.key}>
            <Circle
              cx={g.x}
              cy={g.y}
              r={r + 4.5}
              fill={
                dark
                  ? 'rgba(224,87,73,0.22)'
                  : 'rgba(196,67,54,0.15)'
              }
            />
            <Circle
              cx={g.x}
              cy={g.y}
              r={r}
              fill={pinColor}
              stroke={dark ? '#181E2E' : '#FFFFFF'}
              strokeWidth={1.8}
            />
            {showLabels ? (
              <SvgText
                x={lx}
                y={ly}
                fill={labelColor}
                fontSize={13}
                fontWeight="700"
                textAnchor={anchor}
              >
                {pin.label}
              </SvgText>
            ) : null}
          </G>
        );
      })}
    </Svg>
  );
}

export function YearReviewModal({
  visible,
  attendedEvents,
  hasUpcomingEvents,
  initialScope,
  onClose,
  onSelectEvent,
  onOpenMapForYear,
  onGoToPlan,
  onCreateMemory,
  onShowToast,
}: YearReviewModalProps) {
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const fallbackYear = getJapanCurrentYear();

  const availableYears = useMemo(
    () => getAvailableReviewYears(attendedEvents),
    [attendedEvents]
  );

  const [mounted, setMounted] = useState(visible);
  const translateY = useRef(new Animated.Value(visible ? 0 : 720)).current;
  const overlayOpacity = useRef(new Animated.Value(visible ? 1 : 0)).current;

  const [scope, setScope] = useState<ReviewScope>(
    initialScope ?? availableYears[0] ?? fallbackYear
  );
  const [mode, setMode] = useState<ReviewMode>('chronicle');
  const [posterTheme, setPosterTheme] = useState<PosterTheme>('dark');
  const [yearPickerOpen, setYearPickerOpen] = useState(false);
  const [groupMode, setGroupMode] = useState<ChronicleGroupMode>('month');
  const [filterCityKey, setFilterCityKey] = useState<string | null>(null);
  const [filterCategory, setFilterCategory] = useState<EventCategory | null>(
    null
  );
  const [segmentWidth, setSegmentWidth] = useState(0);
  const [copied, setCopied] = useState(false);
  const [exported, setExported] = useState(false);

  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const exportTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wasVisibleRef = useRef(false);

  useEffect(() => {
    const justOpened = visible && !wasVisibleRef.current;
    const justClosed = !visible && wasVisibleRef.current;
    wasVisibleRef.current = visible;

    if (justOpened) {
      const nextScope =
        initialScope !== undefined
          ? initialScope
          : availableYears[0] ?? fallbackYear;
      setScope(nextScope);
      setMode('chronicle');
      setYearPickerOpen(false);
      setFilterCityKey(null);
      setFilterCategory(null);
      setGroupMode('month');
      setCopied(false);
      setMounted(true);

      if (reduced) {
        translateY.setValue(0);
        overlayOpacity.setValue(1);
      } else {
        translateY.setValue(48);
        overlayOpacity.setValue(0);
        Animated.parallel([
          Animated.spring(translateY, {
            toValue: 0,
            ...motion.springSheet,
          }),
          Animated.timing(overlayOpacity, {
            toValue: 1,
            duration: 180,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: USE_NATIVE_DRIVER,
          }),
        ]).start();
      }
    } else if (justClosed) {
      if (reduced) {
        setMounted(false);
      } else {
        Animated.parallel([
          Animated.timing(translateY, {
            toValue: 40,
            duration: 140,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: USE_NATIVE_DRIVER,
          }),
          Animated.timing(overlayOpacity, {
            toValue: 0,
            duration: 140,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: USE_NATIVE_DRIVER,
          }),
        ]).start(({ finished }) => {
          if (finished) setMounted(false);
        });
      }
    }
  }, [
    availableYears,
    fallbackYear,
    initialScope,
    overlayOpacity,
    reduced,
    translateY,
    visible,
  ]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      if (exportTimerRef.current) clearTimeout(exportTimerRef.current);
    };
  }, []);

  const summary = useMemo(
    () => buildYearReview(attendedEvents, scope),
    [attendedEvents, scope]
  );

  const mapScopedEvents = useMemo(() => {
    const nonFlight = attendedEvents.filter((e) => e.category !== 'flight');
    if (scope === 'all') return nonFlight;
    return nonFlight.filter((e) => e.date.startsWith(`${scope}-`));
  }, [attendedEvents, scope]);

  // Validate active chronicle filters when year changes
  useEffect(() => {
    if (
      filterCityKey &&
      !summary.availableCityFilters.some((c) => c.key === filterCityKey)
    ) {
      setFilterCityKey(null);
    }
    if (
      filterCategory &&
      !summary.availableCategoryFilters.some((c) => c.category === filterCategory)
    ) {
      setFilterCategory(null);
    }
  }, [
    filterCategory,
    filterCityKey,
    summary.availableCategoryFilters,
    summary.availableCityFilters,
  ]);

  const filteredChronicle = useMemo(
    () =>
      filterChronicle(
        summary.chronicleEvents,
        { cityKey: filterCityKey, category: filterCategory },
        scope
      ),
    [filterCategory, filterCityKey, scope, summary.chronicleEvents]
  );

  const activeGroups =
    groupMode === 'trip' ? filteredChronicle.byTrip : filteredChronicle.byMonth;

  const yearChipOptions: ReviewScope[] = useMemo(() => {
    const list: ReviewScope[] = ['all'];
    const merged = new Set<number>(availableYears);
    if (typeof scope === 'number') merged.add(scope);
    if (merged.size === 0) merged.add(fallbackYear);
    Array.from(merged)
      .sort((a, b) => b - a)
      .forEach((y) => list.push(y));
    return list;
  }, [availableYears, fallbackYear, scope]);

  const coverHighlight = summary.highlights[0] ?? null;
  const coverSurface = coverHighlight
    ? resolveEventSurface(coverHighlight)
    : null;
  const [coverFailed, setCoverFailed] = useState(false);

  useEffect(() => {
    setCoverFailed(false);
  }, [coverHighlight?.photoUri]);

  const handleExportPoster = async () => {
    const result = await exportYearReviewPoster(
      summary,
      posterTheme,
      mapScopedEvents
    );
    if (result === 'downloaded') {
      haptics.notifySuccess();
      setExported(true);
      onShowToast?.('已导出高清海报 PNG');
      if (exportTimerRef.current) clearTimeout(exportTimerRef.current);
      exportTimerRef.current = setTimeout(() => setExported(false), 1800);
    } else if (result === 'shared') {
      haptics.notifySuccess();
    } else if (result === 'copied') {
      haptics.notifySuccess();
      onShowToast?.('已复制年度年鉴摘要');
    } else {
      onShowToast?.('导出失败，请稍后重试');
    }
  };

  const handleShareOrCopy = async () => {
    const text = formatYearReviewShareText(summary);
    if (Platform.OS !== 'web') {
      try {
        await Share.share({ message: text });
        haptics.notifySuccess();
        return;
      } catch {
        // Fallback to clipboard below
      }
    }
    const ok = await copyText(text);
    if (ok) {
      haptics.notifySuccess();
      setCopied(true);
      onShowToast?.(
        scope === 'all' ? '已复制巡礼总录' : `已复制 ${scope} 年度巡礼年鉴`
      );
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 1800);
    } else {
      onShowToast?.('复制失败，请稍后重试');
    }
  };

  if (!mounted) return null;

  const scopeTitle = scope === 'all' ? '全部' : String(scope);
  const yearDisplay = scope === 'all' ? '全部' : String(scope);
  const modeIndex = mode === 'chronicle' ? 0 : 1;
  const hasMultipleYears = yearChipOptions.length >= 2;
  const maxCityCount = Math.max(1, summary.cityBreakdown[0]?.count ?? 1);
  const peakSeasonMax = Math.max(0, ...summary.seasons.map((s) => s.count));

  const distanceValueText =
    summary.distanceScope === 'cross_city'
      ? `${summary.totalDistanceKm.toLocaleString('en-US')}`
      : `${summary.cadence.activeSpanDays}`;
  const distanceLabelText =
    summary.distanceScope === 'cross_city' ? '跨城 km' : '活跃天数';

  const peakMonthTitle =
    summary.peakMonthCount <= 1
      ? summary.activeMonthsCount > 0
        ? `分布 ${summary.activeMonthsCount} 个月 · 各 1 场`
        : '尚无记录'
      : summary.peakMonths.length >= 2
        ? `${summary.peakMonths.length} 个月并列 · 各 ${summary.peakMonthCount} 场`
        : `峰值 · ${summary.peakMonths[0]}月 ${summary.peakMonthCount}场`;

  const isPosterDark = posterTheme === 'dark';

  return (
    <Animated.View
      pointerEvents={visible ? 'auto' : 'none'}
      style={[
        styles.rootOverlay,
        {
          opacity: overlayOpacity,
          transform: reduced ? [] : [{ translateY }],
          paddingTop: insets.top,
        },
      ]}
    >
      {/* Solid Mineral Canvas Top Bar (ZERO bleed-through, fits 360px cleanly) */}
      <View style={styles.topBar}>
        <View style={styles.topLeft}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="切换总结年份"
            onPress={() => {
              if (!hasMultipleYears) return;
              haptics.selection();
              setYearPickerOpen((prev) => !prev);
            }}
            style={styles.yearTrigger}
          >
            <Text style={styles.yearTriggerText}>{scopeTitle}</Text>
            {hasMultipleYears ? (
              <AppIcon
                name={yearPickerOpen ? 'chevron-up' : 'chevron-down'}
                size={14}
                color={mineralInk.secondary}
              />
            ) : null}
          </Pressable>
        </View>

        <View
          style={styles.modeTrack}
          onLayout={(e) => setSegmentWidth(e.nativeEvent.layout.width)}
        >
          <SlidingLens
            count={2}
            selectedIndex={modeIndex}
            trackWidth={segmentWidth}
            padding={3}
            radius={radii.pill}
            variant="segment"
          />
          {MODE_OPTIONS.map((opt) => {
            const active = mode === opt.key;
            return (
              <Pressable
                key={opt.key}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => {
                  haptics.selection();
                  setMode(opt.key);
                }}
                style={styles.modeBtn}
              >
                <Text
                  style={[
                    styles.modeLabel,
                    active && styles.modeLabelActive,
                  ]}
                >
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.topRight}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="关闭年度总结"
            hitSlop={6}
            onPress={() => {
              haptics.selection();
              onClose();
            }}
            style={styles.closeOrb}
          >
            <AppIcon name="close" size={16} color={mineralInk.primary} />
          </Pressable>
        </View>
      </View>

      {/* Inline Year Chips */}
      {yearPickerOpen && hasMultipleYears ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.yearChips}
          style={styles.yearChipsWrap}
        >
          {yearChipOptions.map((opt) => (
            <GlassChip
              key={String(opt)}
              size="sm"
              label={opt === 'all' ? '全部' : String(opt)}
              active={scope === opt}
              onPress={() => {
                setScope(opt);
                setYearPickerOpen(false);
              }}
            />
          ))}
        </ScrollView>
      ) : null}

      {/* Empty State */}
      {summary.totalEvents === 0 ? (
        <View
          style={[
            styles.emptyWrap,
            { paddingBottom: Math.max(insets.bottom, 24) + 32 },
          ]}
        >
          <View style={styles.emptyCard}>
            <View style={styles.emptySealOuter}>
              <View style={styles.emptySealInner}>
                <Text style={styles.emptySealGlyph}>済</Text>
              </View>
            </View>
            <Text style={styles.emptyYear}>{yearDisplay}</Text>
            <Text style={styles.emptyTitle}>
              今年的第一枚印记，留给下一场现场
            </Text>
            <Text style={styles.emptyDesc}>
              年鉴仅收录已打卡的真实足迹，不会用待去计划凑数
            </Text>
            <View style={styles.emptyAction}>
              {hasUpcomingEvents ? (
                <AppButton
                  variant="primary"
                  size="md"
                  label="去计划页打卡"
                  onPress={() => {
                    onClose();
                    onGoToPlan();
                  }}
                />
              ) : (
                <AppButton
                  variant="primary"
                  size="md"
                  icon="plus"
                  label="补记一场足迹"
                  onPress={() => {
                    onClose();
                    onCreateMemory();
                  }}
                />
              )}
            </View>
          </View>
        </View>
      ) : (
        <>
          {/* TAB 1: FULL-HEIGHT SCROLLABLE ANNUAL CHRONICLE */}
          <ScrollView
            style={mode === 'chronicle' ? styles.flex1 : styles.hiddenTab}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[
              styles.chronicleScroll,
              { paddingBottom: Math.max(insets.bottom, 20) + 28 },
            ]}
          >
            {/* Masthead Hero */}
            <LinearGradient
              colors={['#121622', '#1C2438', '#222B42']}
              start={{ x: 0.05, y: 0 }}
              end={{ x: 0.95, y: 1 }}
              style={styles.mastheadCard}
            >
              {coverSurface ? (
                <SmoothImage
                  source={
                    coverSurface.hasUserPhoto && !coverFailed
                      ? coverSurface.source
                      : coverSurface.fallbackSource
                  }
                  onError={
                    coverSurface.hasUserPhoto
                      ? () => setCoverFailed(true)
                      : undefined
                  }
                  style={styles.mastheadBgImg}
                />
              ) : null}
              <LinearGradient
                colors={[
                  'rgba(18,22,34,0.68)',
                  'rgba(18,22,34,0.82)',
                  'rgba(18,22,34,0.96)',
                ]}
                locations={[0, 0.5, 1]}
                style={StyleSheet.absoluteFill}
                pointerEvents="none"
              />

              <View style={styles.mastheadTopRow}>
                <View style={styles.mastheadTitleCol}>
                  <Text style={styles.mastheadEyebrow}>
                    {scope === 'all' ? '日本巡礼总录' : '日本巡礼年鉴'}
                  </Text>
                  <View style={styles.mastheadYearLine}>
                    <Text style={styles.mastheadYear}>{yearDisplay}</Text>
                    <View style={styles.archetypeBadge}>
                      <Text style={styles.archetypeText}>
                        {summary.archetypeTitle}
                      </Text>
                    </View>
                  </View>
                </View>

                <View style={styles.solidSeal}>
                  <Text style={styles.solidSealText}>済</Text>
                </View>
              </View>

              <View style={styles.telemetryStrip}>
                <View style={styles.telemetryCell}>
                  <Text style={styles.telemetryValue}>
                    {summary.totalEvents}
                  </Text>
                  <Text style={styles.telemetryLabel}>场现场</Text>
                </View>
                <View style={styles.telemetryCell}>
                  <Text style={styles.telemetryValue}>
                    {summary.uniqueCities}
                  </Text>
                  <Text style={styles.telemetryLabel}>座城市</Text>
                </View>
                <View style={styles.telemetryCell}>
                  <Text style={styles.telemetryValue}>
                    {summary.tripCount}
                  </Text>
                  <Text style={styles.telemetryLabel}>趟远征</Text>
                </View>
                <View style={styles.telemetryCell}>
                  <Text
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    style={styles.telemetryValue}
                  >
                    {distanceValueText}
                  </Text>
                  <Text style={styles.telemetryLabel}>{distanceLabelText}</Text>
                </View>
              </View>

              {summary.flightCount > 0 || summary.sightseeingCount > 0 ? (
                <Text style={styles.mastheadLedgerNote}>
                  {`另录 ${[
                    summary.flightCount > 0
                      ? `${summary.flightCount} 趟航班`
                      : null,
                    summary.sightseeingCount > 0
                      ? `${summary.sightseeingCount} 次观光`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}（已计入趟次与足迹，不计入现场数）`}
                </Text>
              ) : null}
            </LinearGradient>

            {/* Bento A: 年度足迹 (High-contrast recessed sea + city ranking) */}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="展开年度足迹地图"
              onPress={() => {
                haptics.selection();
                onOpenMapForYear(typeof scope === 'number' ? scope : null);
              }}
              style={styles.bentoCard}
            >
              <View style={styles.bentoHeader}>
                <View style={styles.bentoTitleRow}>
                  <Text style={styles.bentoTitle}>年度足迹</Text>
                  <Text style={styles.bentoMeta}>
                    {summary.overseasCityCount > 0
                      ? `日本 ${summary.regionsCoveredCount}/7 大区 · 海外 ${summary.overseasCityCount} 城`
                      : `覆盖 ${summary.regionsCoveredCount}/${summary.totalJapanRegions} 大区`}
                  </Text>
                </View>
                <View style={styles.expandHint}>
                  <Text style={styles.expandHintText}>地图</Text>
                  <AppIcon
                    name="chevron-right"
                    size={12}
                    color={mineralInk.secondary}
                  />
                </View>
              </View>

              <View style={styles.mapSeaWell}>
                <MiniCeramicMap events={mapScopedEvents} showLabels />
                {summary.overseasCities.length > 0 ? (
                  <View style={styles.miniOverseasTag}>
                    <AppIcon
                      name="flight"
                      size={10}
                      color={mineralGlaze.indigoInk}
                      active
                    />
                    <Text style={styles.miniOverseasText}>
                      {`海外 · ${summary.overseasCities
                        .map((c) => `${c.label} ${c.count}`)
                        .join(' · ')}`}
                    </Text>
                  </View>
                ) : null}
              </View>

              <View style={styles.cityRankList}>
                {summary.cityBreakdown.slice(0, 5).map((city, idx) => {
                  const barColor =
                    idx === 0
                      ? mineralGlaze.cinnabar
                      : idx === 1
                        ? mineralGlaze.indigoInk
                        : idx === 2
                          ? 'rgba(61,84,130,0.72)'
                          : 'rgba(61,84,130,0.45)';
                  const widthPct = Math.max(
                    8,
                    Math.round((city.count / maxCityCount) * 100)
                  );
                  return (
                    <View key={city.key} style={styles.rankRow}>
                      <Text style={styles.rankName}>{city.city}</Text>
                      <View style={styles.rankTrack}>
                        <View
                          style={[
                            styles.rankFill,
                            {
                              width: `${widthPct}%`,
                              backgroundColor: barColor,
                            },
                          ]}
                        />
                      </View>
                      <Text style={styles.rankValue}>
                        {`${city.count} 场 · ${city.percent}%`}
                      </Text>
                    </View>
                  );
                })}
              </View>
            </Pressable>

            {/* Bento B: 月度节律 & 四季统计 */}
            <View style={styles.bentoCard}>
              <View style={styles.bentoHeader}>
                <Text style={styles.bentoTitle}>月度节律</Text>
                <Text
                  style={[
                    styles.bentoPeakText,
                    summary.peakMonthCount >= 2 &&
                      summary.peakMonths.length === 1 &&
                      styles.bentoPeakHot,
                  ]}
                >
                  {peakMonthTitle}
                </Text>
              </View>

              <View style={styles.monthBarRow}>
                {summary.monthlyStats.map((ms) => {
                  const isSolePeak =
                    ms.isPeak &&
                    summary.peakMonthCount >= 2 &&
                    summary.peakMonths.length === 1;
                  const barH =
                    ms.count === 0 ? 4 : Math.max(14, Math.round(ms.ratio * 58));
                  return (
                    <View key={ms.month} style={styles.monthBarCol}>
                      <Text
                        style={[
                          styles.monthCountText,
                          ms.count === 0 && styles.monthCountEmpty,
                          isSolePeak && styles.monthCountPeak,
                        ]}
                      >
                        {ms.count > 0 ? ms.count : ''}
                      </Text>
                      <View style={styles.monthBarTrack}>
                        <View
                          style={[
                            styles.monthBarPill,
                            {
                              height: barH,
                              backgroundColor:
                                ms.count === 0
                                  ? '#DDE1E9'
                                  : isSolePeak
                                    ? mineralGlaze.cinnabar
                                    : mineralGlaze.indigoInk,
                            },
                          ]}
                        />
                      </View>
                      <Text
                        style={[
                          styles.monthLabelText,
                          isSolePeak && styles.monthLabelPeak,
                        ]}
                      >
                        {ms.month}
                      </Text>
                    </View>
                  );
                })}
              </View>

              <View style={styles.seasonStrip}>
                <View style={styles.seasonItems}>
                  {summary.seasons.map((s) => {
                    const isHot = s.count > 0 && s.count === peakSeasonMax;
                    return (
                      <Text key={s.key} style={styles.seasonText}>
                        {s.label}{' '}
                        <Text
                          style={[
                            styles.seasonCount,
                            isHot && styles.seasonCountHot,
                          ]}
                        >
                          {s.count}
                        </Text>
                      </Text>
                    );
                  })}
                </View>
                <Text style={styles.weekendText}>
                  {`周末场 ${summary.cadence.weekendPercent}%`}
                </Text>
              </View>
            </View>

            {/* Bento C: 品类与情绪 (100% labeled, Mineral Glaze colors) */}
            <View style={styles.bentoCard}>
              <Text style={styles.bentoTitle}>
                {summary.moodBreakdown.length > 0 ? '品类与情绪' : '品类构成'}
              </Text>

              <View style={styles.catList}>
                {summary.categoryBreakdown.map((cat) => (
                  <View key={cat.category} style={styles.rankRow}>
                    <View style={styles.catNameWrap}>
                      <View
                        style={[
                          styles.catDot,
                          { backgroundColor: cat.color },
                        ]}
                      />
                      <Text style={styles.catName}>{cat.label}</Text>
                    </View>
                    <View style={styles.rankTrack}>
                      <View
                        style={[
                          styles.rankFill,
                          {
                            width: `${Math.max(8, cat.percent)}%`,
                            backgroundColor: cat.color,
                          },
                        ]}
                      />
                    </View>
                    <Text style={styles.rankValue}>
                      {`${cat.count} 场 · ${cat.percent}%`}
                    </Text>
                  </View>
                ))}
              </View>

              {summary.moodBreakdown.length > 0 ? (
                <View style={styles.moodWrap}>
                  {summary.moodBreakdown.map((m) => (
                    <View key={m.mood} style={styles.moodPill}>
                      <Text style={styles.moodPillText}>
                        {`${m.symbol} ${m.label}`}
                      </Text>
                      <Text style={styles.moodPillCount}>{`×${m.count}`}</Text>
                    </View>
                  ))}
                </View>
              ) : null}
            </View>

            {/* Bento D: 年度圣地 TOP 3 × 最长连战 / 最密远征 */}
            <View style={styles.duoRow}>
              <View style={styles.duoCard}>
                <Text style={styles.duoEyebrow}>代表会场</Text>
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.76}
                  style={styles.duoMainTitle}
                >
                  {summary.topVenues[0]?.venue ?? summary.topCity ?? '日本现场'}
                </Text>
                <Text style={styles.duoSub}>
                  {summary.topVenues[0]
                    ? `抵达 ${summary.topVenues[0].count} 次 · ${summary.topVenues[0].city}`
                    : `${summary.uniqueCities} 座城市`}
                </Text>
              </View>

              <View style={styles.duoCard}>
                <Text style={styles.duoEyebrow}>
                  {summary.longestStreak
                    ? '最长连战'
                    : summary.maxEventsInTrip >= 2
                      ? '最密远征'
                      : '活跃跨度'}
                </Text>
                <Text style={[styles.duoMainNum, { color: mineralGlaze.indigoInk }]}>
                  {summary.longestStreak
                    ? `连战 ${summary.longestStreak.days} 天`
                    : summary.maxEventsInTrip >= 2 && summary.longestTrip
                      ? `${summary.longestTrip.spanDays}天 ${summary.longestTrip.eventCount}场`
                      : `${summary.cadence.activeSpanDays}天`}
                </Text>
                <Text numberOfLines={1} style={styles.duoSub}>
                  {summary.longestStreak
                    ? `${summary.longestStreak.dateRange} · ${summary.longestStreak.cityLabel} ${summary.longestStreak.eventCount}场`
                    : summary.maxEventsInTrip >= 2 && summary.longestTrip
                      ? summary.longestTrip.distanceKm > 0
                        ? `${summary.longestTrip.dateRange} · ${summary.longestTrip.distanceKm} km`
                        : summary.longestTrip.label
                      : `共跨越 ${summary.activeMonthsCount} 个月份`}
                </Text>
              </View>
            </View>

            {/* Bento E: 本命企划 & 年度圣地 TOP 3 (only rendered when recurring data exists) */}
            {summary.seriesAffinity.length > 0 || summary.topVenues.length >= 2 ? (
              <View style={styles.bentoCard}>
                {summary.topVenues.length >= 2 ? (
                  <View style={styles.insightBlock}>
                    <Text style={styles.bentoTitle}>年度圣地 TOP 3</Text>
                    <View style={styles.venueTopList}>
                      {summary.topVenues.slice(0, 3).map((v, idx) => (
                        <View key={v.venue} style={styles.venueTopRow}>
                          <Text style={styles.venueRankNum}>{idx + 1}</Text>
                          <Text numberOfLines={1} style={styles.venueRankName}>
                            {v.venue}
                          </Text>
                          <Text style={styles.venueRankCount}>
                            {`${v.count} 次`}
                          </Text>
                        </View>
                      ))}
                    </View>
                  </View>
                ) : null}

                {summary.seriesAffinity.length > 0 ? (
                  <View
                    style={[
                      styles.insightBlock,
                      summary.topVenues.length >= 2 && styles.insightBlockGap,
                    ]}
                  >
                    <Text style={styles.bentoTitle}>本命企划</Text>
                    <View style={styles.seriesRow}>
                      {summary.seriesAffinity.map((s) => (
                        <View key={s.label} style={styles.seriesPill}>
                          <Text style={styles.seriesLabel}>{s.label}</Text>
                          <Text style={styles.seriesCount}>{`×${s.count}`}</Text>
                        </View>
                      ))}
                    </View>
                  </View>
                ) : null}
              </View>
            ) : null}

            {/* Full Untruncated Chronicle Timeline */}
            <View style={styles.chronicleHeader}>
              <View style={styles.chronicleTitleWrap}>
                <Text style={styles.sectionHeading}>全年巡礼一览</Text>
                <Text style={styles.sectionCount}>
                  {`${filteredChronicle.items.length} 场`}
                </Text>
              </View>

              {summary.totalEvents >= 2 ? (
                <View style={styles.groupSwitch}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      haptics.selection();
                      setGroupMode('month');
                    }}
                    style={[
                      styles.groupBtn,
                      groupMode === 'month' && styles.groupBtnActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.groupBtnText,
                        groupMode === 'month' && styles.groupBtnTextActive,
                      ]}
                    >
                      按月
                    </Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      haptics.selection();
                      setGroupMode('trip');
                    }}
                    style={[
                      styles.groupBtn,
                      groupMode === 'trip' && styles.groupBtnActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.groupBtnText,
                        groupMode === 'trip' && styles.groupBtnTextActive,
                      ]}
                    >
                      按趟
                    </Text>
                  </Pressable>
                </View>
              ) : null}
            </View>

            {/* Single-row lightweight mixed filter rail */}
            {summary.totalEvents >= 3 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filterRail}
              >
                <GlassChip
                  size="sm"
                  label="全部"
                  active={!filterCategory && !filterCityKey}
                  onPress={() => {
                    setFilterCategory(null);
                    setFilterCityKey(null);
                  }}
                />
                {summary.availableCategoryFilters.map((cf) => (
                  <GlassChip
                    key={`cat-${cf.category}`}
                    size="sm"
                    label={cf.label}
                    active={filterCategory === cf.category}
                    onPress={() =>
                      setFilterCategory((prev) =>
                        prev === cf.category ? null : cf.category
                      )
                    }
                  />
                ))}
                <View style={styles.filterSep} />
                {summary.availableCityFilters.map((ct) => (
                  <GlassChip
                    key={`city-${ct.key}`}
                    size="sm"
                    label={ct.label}
                    active={filterCityKey === ct.key}
                    onPress={() =>
                      setFilterCityKey((prev) =>
                        prev === ct.key ? null : ct.key
                      )
                    }
                  />
                ))}
              </ScrollView>
            ) : null}

            {/* Grouped Ticket-Strip Timeline */}
            {activeGroups.length === 0 ? (
              <View style={styles.filterEmptyBox}>
                <Text style={styles.filterEmptyText}>当前筛选暂无足迹</Text>
              </View>
            ) : (
              activeGroups.map((group) => (
                <View key={group.key} style={styles.groupBlock}>
                  <View style={styles.groupHeaderRow}>
                    <Text style={styles.groupTitle}>{group.title}</Text>
                    <Text style={styles.groupSubtitle}>{group.subtitle}</Text>
                  </View>

                  <View style={styles.stripList}>
                    {group.items.map((item) => (
                      <Pressable
                        key={item.event.id}
                        accessibilityRole="button"
                        onPress={() => {
                          haptics.selection();
                          onSelectEvent(item.event);
                        }}
                        style={({ pressed }) => [
                          styles.ticketStripCard,
                          pressed && styles.ticketStripPressed,
                        ]}
                      >
                        <ChronicleThumb item={item} />

                        <View style={styles.stripBody}>
                          <View style={styles.stripTopRow}>
                            <Text style={styles.stripDateText}>
                              {`${item.monthDay} ${item.weekday} · ${item.cityLabel}`}
                            </Text>
                            {/* Hollow double-ring read-only memorial seal */}
                            <View style={styles.hollowSealOuter}>
                              <View style={styles.hollowSealInner}>
                                <Text style={styles.hollowSealText}>済</Text>
                              </View>
                            </View>
                          </View>

                          <Text
                            numberOfLines={2}
                            style={styles.stripTitle}
                          >
                            {item.event.title}
                          </Text>

                          <View style={styles.stripMetaRow}>
                            <Text
                              numberOfLines={1}
                              style={styles.stripVenue}
                            >
                              {item.venue || item.categoryLabel}
                            </Text>
                            {item.moodLabel ? (
                              <View style={styles.stripMoodTag}>
                                <Text style={styles.stripMoodText}>
                                  {`${item.moodSymbol ?? ''} ${item.moodLabel}`.trim()}
                                </Text>
                              </View>
                            ) : null}
                          </View>

                          {item.memoryLine ? (
                            <View style={styles.quoteRow}>
                              <View style={styles.quoteBar} />
                              <Text
                                numberOfLines={2}
                                style={styles.quoteText}
                              >
                                {item.memoryLine}
                              </Text>
                            </View>
                          ) : null}
                        </View>
                      </Pressable>
                    ))}
                  </View>
                </View>
              ))
            )}
          </ScrollView>

          {/* TAB 2: COLLECTIBLE MAGAZINE POSTER */}
          <View style={mode === 'poster' ? styles.flex1 : styles.hiddenTab}>
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.posterScroll}
            >
              <LinearGradient
                colors={
                  isPosterDark
                    ? ['#10141F', '#1B2336', '#131824']
                    : ['#F9FAFC', '#EEF1F6']
                }
                start={{ x: 0.05, y: 0 }}
                end={{ x: 0.95, y: 1 }}
                style={[
                  styles.posterCard,
                  isPosterDark
                    ? styles.posterCardDarkEdge
                    : styles.posterCardLightShadow,
                ]}
              >
                {/* 1. Header */}
                <View style={styles.posterMasthead}>
                  <Text
                    style={[
                      styles.posterEyebrow,
                      isPosterDark && styles.posterEyebrowDark,
                    ]}
                  >
                    {scope === 'all' ? '日本巡礼总录' : '日本巡礼年报'}
                  </Text>
                  <Text
                    style={[
                      styles.posterCode,
                      isPosterDark && styles.posterEyebrowDark,
                    ]}
                  >
                    {summary.archiveCode}
                  </Text>
                </View>

                {/* 2. Asymmetric Hero + Mini Map */}
                <View style={styles.posterHeroRow}>
                  <View style={styles.posterHeroLeft}>
                    <Text
                      style={[
                        styles.posterYear,
                        isPosterDark && styles.posterTextDark,
                      ]}
                    >
                      {yearDisplay}
                    </Text>
                    <Text
                      style={[
                        styles.posterArchetype,
                        isPosterDark && styles.posterSubDark,
                      ]}
                    >
                      {summary.archetypeTitle}
                    </Text>
                    <View style={styles.posterMiniStats}>
                      <Text
                        style={[
                          styles.posterStatLine,
                          isPosterDark && styles.posterTextDark,
                        ]}
                      >
                        {`${summary.totalEvents} 场 · ${summary.uniqueCities} 城 · ${summary.tripCount} 趟`}
                      </Text>
                      {summary.distanceScope === 'cross_city' ? (
                        <Text
                          numberOfLines={1}
                          adjustsFontSizeToFit
                          minimumFontScale={0.82}
                          style={[
                            styles.posterStatSub,
                            isPosterDark && styles.posterSubDark,
                          ]}
                        >
                          {`约 ${summary.totalDistanceKm.toLocaleString('en-US')} km · ${summary.regionsCoveredCount}/7 大区`}
                        </Text>
                      ) : null}
                    </View>
                  </View>

                  <View
                    style={[
                      styles.posterMapFrame,
                      isPosterDark
                        ? styles.posterMapFrameDark
                        : styles.posterMapFrameLight,
                    ]}
                  >
                    <MiniCeramicMap
                      events={mapScopedEvents}
                      dark={isPosterDark}
                    />
                  </View>
                </View>

                {/* 3. Compact 12-Month Rhythm Strip */}
                <View style={styles.posterWaveRow}>
                  {summary.monthlyStats.map((ms) => {
                    const isSolePeak =
                      ms.isPeak &&
                      summary.peakMonthCount >= 2 &&
                      summary.peakMonths.length === 1;
                    const barH =
                      ms.count === 0 ? 3 : Math.max(8, Math.round(ms.ratio * 26));
                    return (
                      <View key={ms.month} style={styles.posterWaveCol}>
                        <View
                          style={{
                            width: 6,
                            height: barH,
                            borderRadius: 3,
                            backgroundColor:
                              ms.count === 0
                                ? isPosterDark
                                  ? 'rgba(255,255,255,0.12)'
                                  : '#D8DDE6'
                                : isSolePeak
                                  ? isPosterDark
                                    ? '#E05749'
                                    : mineralGlaze.cinnabar
                                  : isPosterDark
                                    ? 'rgba(255,255,255,0.72)'
                                    : mineralGlaze.indigoInk,
                          }}
                        />
                      </View>
                    );
                  })}
                </View>

                {/* 4. Adaptive Chronological Index (Swiss Twin-Column for 10+ shows) */}
                {summary.chronicleEvents.length >= 10 ? (
                  <View style={styles.posterTwinGrid}>
                    {summary.chronicleEvents.map((item) => {
                      const pt = formatPosterTitle(item.event.title);
                      return (
                        <View key={item.event.id} style={styles.posterTwinCell}>
                          <Text
                            numberOfLines={1}
                            style={[
                              styles.posterTwinMeta,
                              isPosterDark && styles.posterSubDark,
                            ]}
                          >
                            {[
                              item.monthDay,
                              pt.badge &&
                              (pt.badge.includes(item.cityLabel) ||
                                pt.badge.includes(
                                  item.cityLabel.replace('东', '東')
                                ))
                                ? null
                                : item.cityLabel,
                              pt.badge,
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </Text>
                          <Text
                            numberOfLines={2}
                            style={[
                              styles.posterTwinTitle,
                              isPosterDark && styles.posterTextDark,
                            ]}
                          >
                            {pt.line1}
                          </Text>
                        </View>
                      );
                    })}
                  </View>
                ) : (
                  <View style={styles.posterManifest}>
                    {summary.chronicleEvents.map((item) => {
                      const pt = formatPosterTitle(item.event.title);
                      return (
                        <View key={item.event.id} style={styles.posterManifestRow}>
                          <Text
                            style={[
                              styles.posterRowDate,
                              isPosterDark && styles.posterSubDark,
                            ]}
                          >
                            {item.monthDay}
                          </Text>
                          <Text
                            numberOfLines={1}
                            style={[
                              styles.posterRowTitle,
                              isPosterDark && styles.posterTextDark,
                            ]}
                          >
                            {pt.badge ? `${pt.line1} · ${pt.badge}` : pt.line1}
                          </Text>
                          <Text
                            style={[
                              styles.posterRowCity,
                              isPosterDark && styles.posterSubDark,
                            ]}
                          >
                            {item.cityLabel}
                          </Text>
                        </View>
                      );
                    })}
                  </View>
                )}

                {/* 5. Perforated Footer + Seal */}
                <View style={styles.posterPerfWrap}>
                  <View
                    style={[
                      styles.posterNotch,
                      styles.posterNotchL,
                      isPosterDark && styles.posterNotchDark,
                    ]}
                  />
                  <View
                    style={[
                      styles.posterPerfLine,
                      isPosterDark && styles.posterPerfLineDark,
                    ]}
                  />
                  <View
                    style={[
                      styles.posterNotch,
                      styles.posterNotchR,
                      isPosterDark && styles.posterNotchDark,
                    ]}
                  />
                </View>

                <View style={styles.posterFooter}>
                  <View style={styles.posterFooterLeft}>
                    <Text
                      style={[
                        styles.posterFooterLabel,
                        isPosterDark && styles.posterSubDark,
                      ]}
                    >
                      {summary.topVenues[0]
                        ? `代表会场 · ${summary.topVenues[0].venue}`
                        : `主要城市 · ${summary.topCity ?? '日本'}`}
                    </Text>
                    <Text
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.8}
                      style={[
                        styles.posterFooterSub,
                        isPosterDark && styles.posterEyebrowDark,
                      ]}
                    >
                      {[
                        `${summary.cadence.weekendPercent}% 周末`,
                        summary.longestStreak
                          ? `连战 ${summary.longestStreak.days} 天`
                          : null,
                        summary.flightCount > 0
                          ? `另录 ${summary.flightCount} 航班`
                          : null,
                        summary.sightseeingCount > 0
                          ? `${summary.sightseeingCount} 观光`
                          : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.posterSeal,
                      {
                        backgroundColor: isPosterDark
                          ? '#D94E40'
                          : mineralGlaze.cinnabar,
                      },
                    ]}
                  >
                    <Text style={styles.posterSealText}>済</Text>
                  </View>
                </View>
              </LinearGradient>
            </ScrollView>

            {/* Poster Bottom Control Bar */}
            <View
              style={[
                styles.posterBottomBar,
                { paddingBottom: Math.max(insets.bottom, 16) + 4 },
              ]}
            >
              <View style={styles.themePills}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    haptics.selection();
                    setPosterTheme('light');
                  }}
                  style={[
                    styles.themeBtn,
                    posterTheme === 'light' && styles.themeBtnActive,
                  ]}
                >
                  <View style={[styles.themeDot, { backgroundColor: '#F3F5F8' }]} />
                  <Text
                    style={[
                      styles.themeBtnText,
                      posterTheme === 'light' && styles.themeBtnTextActive,
                    ]}
                  >
                    白瓷
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    haptics.selection();
                    setPosterTheme('dark');
                  }}
                  style={[
                    styles.themeBtn,
                    posterTheme === 'dark' && styles.themeBtnActive,
                  ]}
                >
                  <View style={[styles.themeDot, { backgroundColor: '#171D2E' }]} />
                  <Text
                    style={[
                      styles.themeBtnText,
                      posterTheme === 'dark' && styles.themeBtnTextActive,
                    ]}
                  >
                    深暮
                  </Text>
                </Pressable>
              </View>

              <View style={styles.posterActionGroup}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="复制年报文本摘要"
                  onPress={handleShareOrCopy}
                  style={[
                    styles.copyMiniOrb,
                    copied && styles.copyMiniOrbDone,
                  ]}
                >
                  <MorphIcon
                    from="copy"
                    to="check"
                    morphed={copied}
                    size={15}
                    fromColor={mineralInk.primary}
                    toColor="#FFFFFF"
                  />
                </Pressable>

                <Pressable
                  accessibilityRole="button"
                  onPress={handleExportPoster}
                  style={[styles.shareBtn, exported && styles.shareBtnCopied]}
                >
                  <MorphIcon
                    from="download"
                    to="check"
                    morphed={exported}
                    size={15}
                    fromColor="#FFFFFF"
                    toColor="#FFFFFF"
                  />
                  <Text style={styles.shareBtnText}>
                    {exported
                      ? '已保存'
                      : Platform.OS === 'web'
                        ? '保存海报'
                        : '导出年报'}
                  </Text>
                </Pressable>
              </View>
            </View>
          </View>
        </>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  rootOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: mineralCanvas.canvas,
    zIndex: 38,
  },
  flex1: {
    flex: 1,
  },
  hiddenTab: {
    display: 'none',
  },
  topBar: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.page,
  },
  topLeft: {
    minWidth: 72,
    alignItems: 'flex-start',
  },
  topRight: {
    minWidth: 72,
    alignItems: 'flex-end',
  },
  yearTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: mineralCanvas.recessedOnCanvas,
    ...(Platform.OS === 'web'
      ? ({ outlineStyle: 'none' } as unknown as ViewStyle)
      : null),
  },
  yearTriggerText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: mineralInk.primary,
    fontVariant: ['tabular-nums'],
  },
  modeTrack: {
    width: 118,
    height: 32,
    flexDirection: 'row',
    position: 'relative',
    backgroundColor: mineralCanvas.recessedOnCanvas,
    borderRadius: radii.pill,
    padding: 3,
  },
  modeBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
    ...(Platform.OS === 'web'
      ? ({ outlineStyle: 'none' } as unknown as ViewStyle)
      : null),
  },
  modeLabel: {
    fontSize: 12.5,
    fontWeight: '600',
    color: mineralInk.secondary,
  },
  modeLabelActive: {
    color: mineralInk.primary,
  },
  closeOrb: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: mineralCanvas.recessedOnCanvas,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web'
      ? ({ outlineStyle: 'none' } as unknown as ViewStyle)
      : null),
  },
  yearChipsWrap: {
    maxHeight: 42,
    flexGrow: 0,
  },
  yearChips: {
    paddingHorizontal: spacing.page,
    paddingBottom: 8,
    gap: 8,
  },
  chronicleScroll: {
    paddingHorizontal: spacing.page,
    paddingTop: 6,
    gap: 14,
  },
  // Masthead
  mastheadCard: {
    borderRadius: 24,
    padding: 20,
    overflow: 'hidden',
    gap: 18,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  mastheadBgImg: {
    ...StyleSheet.absoluteFill,
    opacity: 0.24,
  },
  mastheadTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  mastheadTitleCol: {
    gap: 4,
  },
  mastheadEyebrow: {
    fontSize: 11.5,
    fontWeight: '600',
    letterSpacing: 1.2,
    color: 'rgba(255,255,255,0.62)',
  },
  mastheadYearLine: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 10,
  },
  mastheadYear: {
    fontSize: 50,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -1.8,
    fontVariant: ['tabular-nums'],
    lineHeight: 54,
  },
  archetypeBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  archetypeText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.88)',
  },
  solidSeal: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: mineralGlaze.cinnabar,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '-6deg' }],
  },
  solidSealText: {
    ...typeScale.sealGlyph,
    fontSize: 18,
    color: '#FFF9F7',
  },
  telemetryStrip: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.075)',
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 10,
    gap: 6,
  },
  telemetryCell: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  telemetryValue: {
    fontSize: 19,
    fontWeight: '700',
    color: '#FFFFFF',
    fontVariant: ['tabular-nums'],
  },
  telemetryLabel: {
    fontSize: 10.5,
    fontWeight: '500',
    color: 'rgba(255,255,255,0.58)',
  },
  // Bento Cards
  bentoCard: {
    backgroundColor: mineralCanvas.surfacePure,
    borderRadius: 22,
    padding: 18,
    gap: 14,
    ...shadows.surfaceCard,
    ...(Platform.OS === 'web'
      ? ({ outlineStyle: 'none' } as unknown as ViewStyle)
      : null),
  },
  bentoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  bentoTitleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
  },
  bentoTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: mineralInk.primary,
  },
  bentoMeta: {
    fontSize: 11.5,
    fontWeight: '500',
    color: mineralInk.tertiary,
    fontVariant: ['tabular-nums'],
  },
  expandHint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: mineralCanvas.recessedOnWhite,
  },
  expandHintText: {
    fontSize: 11,
    fontWeight: '600',
    color: mineralInk.secondary,
  },
  mapSeaWell: {
    width: '100%',
    height: 196,
    backgroundColor: '#E5E9F1',
    borderRadius: 16,
    overflow: 'hidden',
    padding: 4,
  },
  cityRankList: {
    gap: 9,
  },
  rankRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  rankName: {
    width: 44,
    fontSize: 12.5,
    fontWeight: '600',
    color: mineralInk.primary,
  },
  rankTrack: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: mineralCanvas.recessedOnWhite,
    overflow: 'hidden',
  },
  rankFill: {
    height: '100%',
    borderRadius: 3,
  },
  rankValue: {
    minWidth: 68,
    textAlign: 'right',
    fontSize: 11.5,
    fontWeight: '600',
    color: mineralInk.secondary,
    fontVariant: ['tabular-nums'],
  },
  // Month bars
  bentoPeakText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: mineralInk.secondary,
    fontVariant: ['tabular-nums'],
  },
  bentoPeakHot: {
    color: mineralGlaze.cinnabar,
  },
  monthBarRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 98,
    gap: 3,
  },
  monthBarCol: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  monthCountText: {
    height: 14,
    fontSize: 10,
    fontWeight: '700',
    color: mineralGlaze.indigoInk,
    fontVariant: ['tabular-nums'],
  },
  monthCountEmpty: {
    opacity: 0,
  },
  monthCountPeak: {
    color: mineralGlaze.cinnabar,
  },
  monthBarTrack: {
    height: 60,
    justifyContent: 'flex-end',
  },
  monthBarPill: {
    width: 10,
    borderRadius: 5,
  },
  monthLabelText: {
    fontSize: 10,
    fontWeight: '500',
    color: mineralInk.tertiary,
    fontVariant: ['tabular-nums'],
  },
  monthLabelPeak: {
    color: mineralGlaze.cinnabar,
    fontWeight: '700',
  },
  seasonStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: mineralCanvas.recessedOnWhite,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  seasonItems: {
    flexDirection: 'row',
    gap: 12,
  },
  seasonText: {
    fontSize: 11.5,
    color: mineralInk.tertiary,
    fontWeight: '500',
  },
  seasonCount: {
    fontWeight: '700',
    color: mineralInk.primary,
    fontVariant: ['tabular-nums'],
  },
  seasonCountHot: {
    color: mineralGlaze.indigoInk,
  },
  weekendText: {
    fontSize: 11,
    fontWeight: '600',
    color: mineralInk.secondary,
    fontVariant: ['tabular-nums'],
  },
  // Category & Mood
  catList: {
    gap: 9,
  },
  catNameWrap: {
    width: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  catDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  catName: {
    fontSize: 12.5,
    fontWeight: '600',
    color: mineralInk.primary,
  },
  moodWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingTop: 2,
  },
  moodPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: mineralCanvas.recessedOnWhite,
  },
  moodPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: mineralInk.primary,
  },
  moodPillCount: {
    fontSize: 11,
    fontWeight: '600',
    color: mineralInk.tertiary,
    fontVariant: ['tabular-nums'],
  },
  // Duo Bento D
  duoRow: {
    flexDirection: 'row',
    gap: 12,
  },
  duoCard: {
    flex: 1,
    backgroundColor: mineralCanvas.surfacePure,
    borderRadius: 20,
    padding: 16,
    gap: 6,
    ...shadows.surfaceCard,
  },
  duoEyebrow: {
    fontSize: 11,
    fontWeight: '600',
    color: mineralInk.tertiary,
  },
  duoMainTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: mineralInk.primary,
    lineHeight: 20,
  },
  duoMainNum: {
    fontSize: 20,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  duoSub: {
    fontSize: 11.5,
    color: mineralInk.secondary,
    fontVariant: ['tabular-nums'],
  },
  // Full Chronicle Timeline
  chronicleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  chronicleTitleWrap: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
  },
  sectionHeading: {
    fontSize: 18,
    fontWeight: '800',
    color: mineralInk.primary,
  },
  sectionCount: {
    fontSize: 12,
    fontWeight: '600',
    color: mineralInk.tertiary,
    fontVariant: ['tabular-nums'],
  },
  groupSwitch: {
    flexDirection: 'row',
    backgroundColor: mineralCanvas.recessedOnCanvas,
    borderRadius: radii.pill,
    padding: 2,
  },
  groupBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.pill,
    ...(Platform.OS === 'web'
      ? ({ outlineStyle: 'none' } as unknown as ViewStyle)
      : null),
  },
  groupBtnActive: {
    backgroundColor: mineralCanvas.surfacePure,
    ...shadows.segmentedThumb,
  },
  groupBtnText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: mineralInk.tertiary,
  },
  groupBtnTextActive: {
    color: mineralInk.primary,
  },
  filterRail: {
    gap: 7,
    alignItems: 'center',
    paddingVertical: 2,
  },
  filterSep: {
    width: 1,
    height: 16,
    backgroundColor: 'rgba(18,20,27,0.12)',
    marginHorizontal: 2,
  },
  filterEmptyBox: {
    paddingVertical: 30,
    alignItems: 'center',
  },
  filterEmptyText: {
    fontSize: 13,
    color: mineralInk.tertiary,
  },
  groupBlock: {
    gap: 8,
    marginTop: 2,
  },
  groupHeaderRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
  },
  groupTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: mineralInk.primary,
    fontVariant: ['tabular-nums'],
  },
  groupSubtitle: {
    fontSize: 11.5,
    color: mineralInk.tertiary,
    fontVariant: ['tabular-nums'],
  },
  stripList: {
    gap: 10,
  },
  ticketStripCard: {
    flexDirection: 'row',
    backgroundColor: mineralCanvas.surfacePure,
    borderRadius: 18,
    padding: 12,
    gap: 12,
    ...shadows.surfaceCard,
    ...(Platform.OS === 'web'
      ? ({ outlineStyle: 'none' } as unknown as ViewStyle)
      : null),
  },
  ticketStripPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.988 }],
  },
  thumbBox: {
    width: 60,
    height: 76,
    borderRadius: 12,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1E2538',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(18,20,27,0.06)',
  },
  thumbDay: {
    fontSize: 22,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.82)',
    fontVariant: ['tabular-nums'],
  },
  stripBody: {
    flex: 1,
    minWidth: 0,
    gap: 4,
    justifyContent: 'center',
  },
  stripTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  stripDateText: {
    fontSize: 11.5,
    fontWeight: '500',
    color: mineralInk.tertiary,
    fontVariant: ['tabular-nums'],
  },
  hollowSealOuter: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: 'rgba(196,67,54,0.52)',
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '-6deg' }],
  },
  hollowSealInner: {
    width: 17,
    height: 17,
    borderRadius: 8.5,
    borderWidth: 0.6,
    borderColor: 'rgba(196,67,54,0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hollowSealText: {
    ...typeScale.sealGlyph,
    fontSize: 10,
    color: mineralGlaze.cinnabar,
  },
  stripTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: mineralInk.primary,
    lineHeight: 19,
  },
  stripMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  stripVenue: {
    flex: 1,
    fontSize: 11.5,
    color: mineralInk.secondary,
  },
  stripMoodTag: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radii.pill,
    backgroundColor: mineralCanvas.recessedOnWhite,
  },
  stripMoodText: {
    fontSize: 10.5,
    fontWeight: '600',
    color: mineralGlaze.indigoInk,
  },
  quoteRow: {
    flexDirection: 'row',
    gap: 7,
    marginTop: 2,
    alignItems: 'stretch',
  },
  quoteBar: {
    width: 2,
    borderRadius: 1,
    backgroundColor: '#DDE1E9',
  },
  quoteText: {
    flex: 1,
    fontSize: 11.5,
    lineHeight: 16,
    color: mineralInk.secondary,
  },
  // Poster Mode
  posterScroll: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.page,
    paddingTop: 8,
    paddingBottom: 16,
  },
  posterCard: {
    borderRadius: 24,
    padding: 22,
    overflow: 'hidden',
    gap: 16,
  },
  posterCardLightShadow: {
    ...shadows.surfaceCard,
  },
  posterCardDarkEdge: {
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  posterMasthead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  posterEyebrow: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 1.4,
    color: mineralInk.tertiary,
  },
  posterCode: {
    ...typeScale.telemetry,
    fontSize: 10.5,
    letterSpacing: 1.1,
    color: mineralInk.tertiary,
  },
  posterEyebrowDark: {
    color: 'rgba(255,255,255,0.48)',
  },
  posterHeroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  posterHeroLeft: {
    flex: 1,
    gap: 4,
  },
  posterYear: {
    fontSize: 44,
    fontWeight: '800',
    letterSpacing: -1.6,
    color: mineralInk.primary,
    fontVariant: ['tabular-nums'],
    lineHeight: 48,
  },
  posterArchetype: {
    fontSize: 12.5,
    fontWeight: '600',
    color: mineralInk.secondary,
  },
  posterMiniStats: {
    marginTop: 8,
    gap: 2,
  },
  posterStatLine: {
    fontSize: 13,
    fontWeight: '700',
    color: mineralInk.primary,
    fontVariant: ['tabular-nums'],
  },
  posterStatSub: {
    fontSize: 11,
    color: mineralInk.secondary,
    fontVariant: ['tabular-nums'],
  },
  posterTextDark: {
    color: '#FFFFFF',
  },
  posterSubDark: {
    color: 'rgba(255,255,255,0.72)',
  },
  posterMapFrame: {
    width: 116,
    height: 116,
    borderRadius: 16,
    overflow: 'hidden',
    padding: 4,
  },
  posterMapFrameLight: {
    backgroundColor: '#E5E9F1',
  },
  posterMapFrameDark: {
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  posterWaveRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 28,
    paddingHorizontal: 2,
  },
  posterWaveCol: {
    flex: 1,
    alignItems: 'center',
  },
  posterManifest: {
    gap: 7,
    paddingTop: 2,
  },
  posterTwinGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 10,
    paddingTop: 4,
  },
  posterTwinCell: {
    width: '48%',
    gap: 1.5,
  },
  posterTwinMeta: {
    fontSize: 9.5,
    fontWeight: '600',
    color: mineralInk.tertiary,
    fontVariant: ['tabular-nums'],
  },
  posterTwinTitle: {
    fontSize: 10.5,
    lineHeight: 14,
    fontWeight: '600',
    color: mineralInk.primary,
  },
  mastheadLedgerNote: {
    marginTop: 10,
    fontSize: 11,
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.56)',
    fontVariant: ['tabular-nums'],
  },
  miniOverseasTag: {
    position: 'absolute',
    left: 10,
    bottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.90)',
  },
  miniOverseasText: {
    fontSize: 10,
    fontWeight: '600',
    color: mineralGlaze.indigoInk,
  },
  insightBlock: {
    gap: 10,
  },
  insightBlockGap: {
    marginTop: 14,
    paddingTop: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(18, 20, 27, 0.06)',
  },
  venueTopList: {
    gap: 8,
  },
  venueTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  venueRankNum: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: mineralCanvas.recessedOnWhite,
    textAlign: 'center',
    lineHeight: 18,
    fontSize: 11,
    fontWeight: '700',
    color: mineralGlaze.indigoInk,
    fontVariant: ['tabular-nums'],
  },
  venueRankName: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '600',
    color: mineralInk.primary,
  },
  venueRankCount: {
    fontSize: 12.5,
    fontWeight: '600',
    color: mineralInk.secondary,
    fontVariant: ['tabular-nums'],
  },
  seriesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  seriesPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 6.5,
    borderRadius: radii.pill,
    backgroundColor: mineralGlaze.indigoBg,
  },
  seriesLabel: {
    fontSize: 12.5,
    fontWeight: '600',
    color: mineralGlaze.indigoInk,
  },
  seriesCount: {
    fontSize: 11.5,
    fontWeight: '700',
    color: mineralGlaze.cinnabar,
    fontVariant: ['tabular-nums'],
  },
  posterManifestRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  posterRowDate: {
    width: 38,
    fontSize: 11,
    fontWeight: '600',
    color: mineralInk.tertiary,
    fontVariant: ['tabular-nums'],
  },
  posterRowTitle: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: mineralInk.primary,
  },
  posterRowCity: {
    fontSize: 11,
    color: mineralInk.secondary,
  },
  posterPerfWrap: {
    position: 'relative',
    height: 16,
    justifyContent: 'center',
    marginHorizontal: -22,
    paddingHorizontal: 16,
  },
  posterPerfLine: {
    borderBottomWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'rgba(18,20,27,0.14)',
  },
  posterPerfLineDark: {
    borderColor: 'rgba(255,255,255,0.16)',
  },
  posterNotch: {
    position: 'absolute',
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: mineralCanvas.canvas,
    top: 0,
  },
  posterNotchDark: {
    width: 12,
    height: 12,
    borderRadius: 6,
    top: 2,
    backgroundColor: 'rgba(255,255,255,0.09)',
  },
  posterNotchL: {
    left: -8,
  },
  posterNotchR: {
    right: -8,
  },
  posterFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  posterFooterLeft: {
    flex: 1,
    gap: 3,
  },
  posterFooterLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: mineralInk.primary,
  },
  posterFooterSub: {
    fontSize: 10.5,
    color: mineralInk.tertiary,
  },
  posterSeal: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '-8deg' }],
  },
  posterSealText: {
    ...typeScale.sealGlyph,
    fontSize: 19,
    color: '#FFF9F7',
  },
  // Poster Bottom Bar
  posterBottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.page,
    paddingTop: 10,
    backgroundColor: mineralCanvas.canvas,
  },
  themePills: {
    flexDirection: 'row',
    gap: 8,
  },
  themeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    height: 38,
    borderRadius: radii.pill,
    backgroundColor: mineralCanvas.recessedOnCanvas,
    ...(Platform.OS === 'web'
      ? ({ outlineStyle: 'none' } as unknown as ViewStyle)
      : null),
  },
  themeBtnActive: {
    backgroundColor: mineralCanvas.surfacePure,
    ...shadows.segmentedThumb,
  },
  themeDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(18,20,27,0.2)',
  },
  themeBtnText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: mineralInk.secondary,
  },
  themeBtnTextActive: {
    color: mineralInk.primary,
  },
  posterActionGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  copyMiniOrb: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: mineralCanvas.recessedOnCanvas,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web'
      ? ({ outlineStyle: 'none' } as unknown as ViewStyle)
      : null),
  },
  copyMiniOrbDone: {
    backgroundColor: mineralGlaze.emeraldDot,
  },
  shareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 18,
    height: 40,
    borderRadius: radii.pill,
    backgroundColor: mineralGlaze.obsidianAction,
    ...(Platform.OS === 'web'
      ? ({ outlineStyle: 'none' } as unknown as ViewStyle)
      : null),
  },
  shareBtnCopied: {
    backgroundColor: mineralGlaze.emeraldDot,
  },
  shareBtnText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  // Empty state
  emptyWrap: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.page,
  },
  emptyCard: {
    backgroundColor: mineralCanvas.surfacePure,
    borderRadius: 26,
    paddingVertical: 48,
    paddingHorizontal: 24,
    alignItems: 'center',
    gap: 12,
    ...shadows.surfaceCard,
  },
  emptySealOuter: {
    width: 58,
    height: 58,
    borderRadius: 29,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: 'rgba(196,67,54,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '-6deg' }],
    marginBottom: 4,
  },
  emptySealInner: {
    width: 46,
    height: 46,
    borderRadius: 23,
    borderWidth: 0.75,
    borderColor: 'rgba(196,67,54,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptySealGlyph: {
    ...typeScale.sealGlyph,
    fontSize: 22,
    color: 'rgba(196,67,54,0.44)',
  },
  emptyYear: {
    fontSize: 34,
    fontWeight: '800',
    color: mineralInk.primary,
    fontVariant: ['tabular-nums'],
    letterSpacing: -1,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: mineralInk.primary,
    textAlign: 'center',
  },
  emptyDesc: {
    fontSize: 12.5,
    color: mineralInk.tertiary,
    textAlign: 'center',
    lineHeight: 18,
  },
  emptyAction: {
    marginTop: 8,
  },
});
