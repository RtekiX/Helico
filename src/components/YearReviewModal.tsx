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
import Svg, {
  Circle,
  Defs,
  G,
  LinearGradient as SvgLinearGradient,
  Path,
  Stop,
} from 'react-native-svg';
import { EventItem } from '../types/event';
import {
  EAST_ASIA_PATHS,
  JAPAN_ISLAND_PATHS,
  aggregateMapData,
  computeDynamicMapViewBox,
} from '../data/japanGeo';
import {
  AppIcon,
  GlassChip,
  GlassIconButton,
  MorphIcon,
  SoraCard,
  SoraDiamondRule,
  SoraMedallion,
  SoraSkyCanvas,
  SoraStarMark,
  SoraStarScore,
  soraAccent,
  soraCanvas,
  soraFonts,
  soraInk,
  soraSemantics,
  soraShadows,
  soraTwilight,
  radii,
  spacing,
} from '../ui';
import { USE_NATIVE_DRIVER, motion, useReducedMotion } from '../theme/motion';
import { formatWeekdayJp, getJapanCurrentYear, parseDateParts } from '../utils/date';
import { copyText } from '../utils/clipboard';
import { exportYearReviewPoster, preparePosterForX } from '../utils/posterExport';
import { buildYearReviewXShareText, openXIntentSync } from '../utils/xShare';
import { parseDisplayTitle } from '../utils/titleFormat';
import {
  ChronicleEventItem,
  ReviewScope,
  buildYearReview,
  formatYearReviewShareText,
  getAvailableReviewYears,
} from '../utils/yearReview';
import * as haptics from '../utils/haptics';

type ReviewMode = 'chronicle' | 'poster';
type PosterTheme = 'light' | 'dark';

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

function formatNativeChapterCities(cities: string[]): string {
  if (cities.length === 0) return '';
  if (cities.length <= 2) return cities.join(' · ');
  return `${cities[0]} +${cities.length - 1}`;
}

/**
 * Dynamic East-Asia coastline star map (ZERO text, ZERO hardcoded 3-letter codes).
 * Auto-frames Japan alone or Japan + Korea + Hong Kong depending on real coordinates.
 */
function SoraMiniMap({
  events,
  dark = false,
  onPaper = false,
}: {
  events: EventItem[];
  dark?: boolean;
  onPaper?: boolean;
}) {
  const mapData = useMemo(
    () => aggregateMapData(events, 'attended'),
    [events]
  );
  const allGeoPins = useMemo(
    () => [...mapData.mappedPins, ...mapData.overseasPins],
    [mapData.mappedPins, mapData.overseasPins]
  );
  const viewBox = useMemo(
    () => computeDynamicMapViewBox(allGeoPins),
    [allGeoPins]
  );
  const scaleFactor = useMemo(() => {
    const w = Number(viewBox.split(' ')[2]) || 262;
    return Math.max(1, w / 280);
  }, [viewBox]);

  const hasOverseas = mapData.overseasPins.length > 0;
  const chinaGradId = dark
    ? 'soraChinaFadeDark'
    : onPaper
      ? 'soraChinaFadePaper'
      : 'soraChinaFadeSky';
  const islandFill = dark
    ? 'rgba(208, 224, 246, 0.12)'
    : onPaper
      ? '#DFEAF6'
      : 'rgba(255, 255, 255, 0.92)';
  const landStopColor = dark ? '#D0E0F6' : onPaper ? '#DFEAF6' : '#FFFFFF';
  const landStopPeak = dark ? 0.1 : onPaper ? 0.92 : 0.78;
  const islandStroke = dark
    ? 'rgba(208, 224, 246, 0.34)'
    : onPaper
      ? 'rgba(79, 96, 107, 0.34)'
      : 'rgba(79, 96, 107, 0.26)';
  const coastStroke = dark
    ? 'rgba(208, 224, 246, 0.24)'
    : onPaper
      ? 'rgba(79, 96, 107, 0.24)'
      : 'rgba(79, 96, 107, 0.20)';
  const arcStroke = dark
    ? 'rgba(184, 198, 216, 0.34)'
    : 'rgba(95, 78, 148, 0.30)';
  const starColor = dark ? soraAccent.irisLuminous : soraAccent.irisPrimary;

  // Build gentle constellation arcs connecting overseas stops to Osaka/Tokyo
  const extraArcs = useMemo(() => {
    if (!hasOverseas) return [];
    const anchor =
      mapData.mappedPins.find((p) => p.key === 'osaka')?.geo ??
      mapData.mappedPins[0]?.geo;
    if (!anchor) return [];
    return mapData.overseasPins
      .filter((p) => p.geo)
      .map((p) => {
        const g = p.geo!;
        const mx = (anchor.x + g.x) / 2;
        const my = (anchor.y + g.y) / 2 - 28;
        return {
          id: `ov-${p.key}`,
          d: `M ${anchor.x} ${anchor.y} Q ${mx} ${my} ${g.x} ${g.y}`,
        };
      });
  }, [hasOverseas, mapData.mappedPins, mapData.overseasPins]);

  return (
    <Svg
      width="100%"
      height="100%"
      viewBox={viewBox}
      preserveAspectRatio="xMidYMid meet"
      pointerEvents="none"
    >
      {hasOverseas ? (
        <Defs>
          <SvgLinearGradient
            id={chinaGradId}
            gradientUnits="userSpaceOnUse"
            x1="-310"
            y1="60"
            x2="-40"
            y2="340"
          >
            <Stop offset="0%" stopColor={landStopColor} stopOpacity={0} />
            <Stop
              offset="32%"
              stopColor={landStopColor}
              stopOpacity={landStopPeak * 0.28}
            />
            <Stop
              offset="72%"
              stopColor={landStopColor}
              stopOpacity={landStopPeak}
            />
            <Stop
              offset="100%"
              stopColor={landStopColor}
              stopOpacity={landStopPeak}
            />
          </SvgLinearGradient>
        </Defs>
      ) : null}

      {hasOverseas ? (
        <G>
          <Path
            d={EAST_ASIA_PATHS.chinaCoast}
            fill={`url(#${chinaGradId})`}
            stroke="none"
          />
          <Path
            d={EAST_ASIA_PATHS.chinaCoastLine}
            fill="none"
            stroke={coastStroke}
            strokeWidth={0.95 * scaleFactor}
            strokeLinecap="round"
          />
          <Path
            d={EAST_ASIA_PATHS.korea}
            fill={islandFill}
            stroke={islandStroke}
            strokeWidth={0.95 * scaleFactor}
          />
          <Path
            d={EAST_ASIA_PATHS.taiwan}
            fill={islandFill}
            stroke={coastStroke}
            strokeWidth={0.85 * scaleFactor}
          />
        </G>
      ) : null}

      <Path
        d={JAPAN_ISLAND_PATHS.hokkaido}
        fill={islandFill}
        stroke={islandStroke}
        strokeWidth={1.0 * scaleFactor}
      />
      <Path
        d={JAPAN_ISLAND_PATHS.honshu}
        fill={islandFill}
        stroke={islandStroke}
        strokeWidth={1.0 * scaleFactor}
      />
      <Path
        d={JAPAN_ISLAND_PATHS.shikoku}
        fill={islandFill}
        stroke={islandStroke}
        strokeWidth={1.0 * scaleFactor}
      />
      <Path
        d={JAPAN_ISLAND_PATHS.kyushu}
        fill={islandFill}
        stroke={islandStroke}
        strokeWidth={1.0 * scaleFactor}
      />

      {mapData.tripArcs.map((arc) => (
        <Path
          key={arc.id}
          d={arc.pathD}
          fill="none"
          stroke={arcStroke}
          strokeWidth={1.1 * scaleFactor}
          strokeDasharray={`${3.5 * scaleFactor} ${4 * scaleFactor}`}
          strokeLinecap="round"
        />
      ))}

      {extraArcs.map((a) => (
        <Path
          key={a.id}
          d={a.d}
          fill="none"
          stroke={arcStroke}
          strokeWidth={1.1 * scaleFactor}
          strokeDasharray={`${4 * scaleFactor} ${4.5 * scaleFactor}`}
          strokeLinecap="round"
        />
      ))}

      {allGeoPins.map((pin) => {
        const g = pin.geo!;
        const pr = (Math.min(6.4, 4.2 + (pin.totalCount - 1) * 0.45)) * scaleFactor;
        return (
          <G key={pin.key}>
            <Circle
              cx={g.x}
              cy={g.y}
              r={pr * 1.95}
              fill={dark ? 'rgba(158,143,255,0.22)' : 'rgba(95,78,148,0.16)'}
            />
            <Circle
              cx={g.x}
              cy={g.y}
              r={pr * 0.72}
              fill={starColor}
              stroke={dark ? soraTwilight.zenith : '#FFFFFF'}
              strokeWidth={1.2 * scaleFactor}
            />
          </G>
        );
      })}
    </Svg>
  );
}

interface PosterMonthGroup {
  month: number;
  isPeak: boolean;
  runDays: number;
  cities: string[];
  items: ChronicleEventItem[];
  inRun: Set<number>;
}

/**
 * 「空織 · 无言之器」v5.0.0 Yearbook (Flow B) & Zero-Language Exhibition Poster
 * - Yearbook: NO black KPI box, NO redundant headers, NO top [年鉴|海报] toggle!
 *   Open sunlit 2026 masthead -> Star-Score ([🎟] 14 / 10/12 / ×3) -> Dynamic East-Asia Map
 *   ([📍] 5 / [⤢]) + native city bars -> Twin zero-title bento -> Live 3:4 Poster Preview Card.
 * - Poster Studio: 0 Chinese UI chrome, 0 English UI chrome, 0 hardcoded 3-letter codes!
 *   Japanese seven-luminaries monochrome weekdays (月火水木金土日), pure native city names,
 *   hollow-diamond run spine ◇—◇—◇, single-ring '26 stamp, compact dock [☀|☾] [❐] [⤓].
 */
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

  const posterMonthGroups = useMemo<PosterMonthGroup[]>(() => {
    const asc = [...summary.chronicleEvents].sort((a, b) =>
      a.date.localeCompare(b.date)
    );
    const groups: PosterMonthGroup[] = [];
    for (const item of asc) {
      let g = groups[groups.length - 1];
      if (!g || g.month !== item.month) {
        g = {
          month: item.month,
          isPeak:
            summary.peakMonthCount >= 2 &&
            summary.peakMonths.includes(item.month) &&
            summary.peakMonths.length === 1,
          runDays: 1,
          cities: [],
          items: [],
          inRun: new Set<number>(),
        };
        groups.push(g);
      }
      g.items.push(item);
      if (item.cityLabel && !g.cities.includes(item.cityLabel)) {
        g.cities.push(item.cityLabel);
      }
    }
    for (const g of groups) {
      let maxRun = 1;
      let curRun = 1;
      for (let i = 1; i < g.items.length; i += 1) {
        const diff = dayDiffUtc(g.items[i - 1].date, g.items[i].date);
        if (diff <= 3) {
          g.inRun.add(i - 1);
          g.inRun.add(i);
          curRun += 1;
          if (curRun > maxRun) maxRun = curRun;
        } else {
          curRun = 1;
        }
      }
      g.runDays = maxRun;
    }
    return groups;
  }, [summary.chronicleEvents, summary.peakMonthCount, summary.peakMonths]);

  const runMonths = useMemo(
    () => posterMonthGroups.filter((g) => g.runDays >= 2).map((g) => g.month),
    [posterMonthGroups]
  );

  const handleExportPoster = async () => {
    const result = await exportYearReviewPoster(
      summary,
      posterTheme,
      mapScopedEvents
    );
    if (result === 'downloaded') {
      haptics.notifySuccess();
      setExported(true);
      onShowToast?.('已保存 PNG');
      if (exportTimerRef.current) clearTimeout(exportTimerRef.current);
      exportTimerRef.current = setTimeout(() => setExported(false), 1800);
    } else if (result === 'shared') {
      haptics.notifySuccess();
    } else if (result === 'copied') {
      haptics.notifySuccess();
      onShowToast?.('已复制摘要');
    } else {
      onShowToast?.('导出失败');
    }
  };

  const handleSharePosterToX = () => {
    haptics.selection();
    const shareText = buildYearReviewXShareText(summary);
    // Open X synchronously inside click handler to avoid popup blockers
    const opened = openXIntentSync(shareText);
    void preparePosterForX(summary, posterTheme, mapScopedEvents).then((imgState) => {
      if (!opened) {
        void copyText(shareText).then((ok) => {
          onShowToast?.(ok ? '已复制文案，请在 X 粘贴' : '暂时无法打开 X');
        });
        return;
      }
      if (imgState === 'copied_image') {
        onShowToast?.('海报已复制，到 X 粘贴即可');
      } else if (imgState === 'downloaded') {
        onShowToast?.('海报已保存，可在 X 附图');
      }
    });
  };

  const handleCopySummary = async () => {
    const text = formatYearReviewShareText(summary);
    if (Platform.OS !== 'web') {
      try {
        await Share.share({ message: text });
        haptics.notifySuccess();
        return;
      } catch {
        // Fallback below
      }
    }
    const ok = await copyText(text);
    if (ok) {
      haptics.notifySuccess();
      setCopied(true);
      onShowToast?.('已复制');
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 1800);
    } else {
      onShowToast?.('复制失败');
    }
  };

  if (!mounted) return null;

  const yearDisplay = scope === 'all' ? 'ALL' : String(scope);
  const hasMultipleYears = yearChipOptions.length >= 2;
  const maxCityCount = Math.max(1, summary.cityBreakdown[0]?.count ?? 1);
  const topVenue = summary.topVenues[0] ?? null;
  const topSeries = summary.seriesAffinity[0] ?? null;
  const streakDays = summary.longestStreak?.days ?? 0;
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
      <SoraSkyCanvas mode="crown">
        {/* Top Bar — NO abstract [年鉴|海报] segmented switcher! */}
        <View style={styles.topBar}>
          <View style={styles.topLeft}>
            {mode === 'poster' ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="返回年鉴"
                onPress={() => {
                  haptics.selection();
                  setMode('chronicle');
                }}
                style={styles.backOrb}
              >
                <View style={styles.flipLeft}>
                  <AppIcon
                    name="chevron-right"
                    size={15}
                    color={soraInk.cedarInk}
                  />
                </View>
              </Pressable>
            ) : null}

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="切换年份"
              onPress={() => {
                if (!hasMultipleYears) return;
                haptics.selection();
                setYearPickerOpen((prev) => !prev);
              }}
              style={styles.yearTrigger}
            >
              <Text style={styles.yearTriggerText}>{yearDisplay}</Text>
              {hasMultipleYears ? (
                <AppIcon
                  name={yearPickerOpen ? 'chevron-up' : 'chevron-down'}
                  size={13}
                  color={soraInk.cedarSlate}
                />
              ) : null}
            </Pressable>
          </View>

          <View style={styles.topRight}>
            {mode === 'chronicle' && summary.totalEvents > 0 ? (
              <GlassIconButton
                variant="light"
                size={34}
                iconSize={15.5}
                icon="share"
                iconColor={soraInk.cedarInk}
                accessibilityLabel="打开海报预览"
                onPress={() => {
                  haptics.selection();
                  setMode('poster');
                }}
              />
            ) : null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="关闭"
              hitSlop={6}
              onPress={() => {
                haptics.selection();
                onClose();
              }}
              style={styles.closeOrb}
            >
              <AppIcon name="close" size={16} color={soraInk.cedarInk} />
            </Pressable>
          </View>
        </View>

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
                label={opt === 'all' ? 'ALL' : String(opt)}
                active={scope === opt}
                onPress={() => {
                  setScope(opt);
                  setYearPickerOpen(false);
                }}
              />
            ))}
          </ScrollView>
        ) : null}

        {summary.totalEvents === 0 ? (
          <View
            style={[
              styles.emptyWrap,
              { paddingBottom: Math.max(insets.bottom, 24) + 32 },
            ]}
          >
            <SoraCard tone="paper" style={styles.emptyCard}>
              <SoraMedallion year={yearDisplay} size={62} />
              <Text style={styles.emptyYear}>{yearDisplay}</Text>
              <View style={styles.emptyAction}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={hasUpcomingEvents ? '去计划页' : '新增记录'}
                  onPress={() => {
                    onClose();
                    if (hasUpcomingEvents) onGoToPlan();
                    else onCreateMemory();
                  }}
                  style={styles.emptyOrbBtn}
                >
                  <AppIcon
                    name={hasUpcomingEvents ? 'calendar' : 'plus'}
                    size={20}
                    color={soraInk.stageIvory}
                  />
                </Pressable>
              </View>
            </SoraCard>
          </View>
        ) : (
          <>
            {/* VIEW 1: Clear-Sky Flow-B Yearbook (NO black KPI block, NO redundant titles!) */}
            <ScrollView
              style={mode === 'chronicle' ? styles.flex1 : styles.hiddenTab}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={[
                styles.chronicleScroll,
                { paddingBottom: Math.max(insets.bottom, 20) + 28 },
              ]}
            >
              {/* Open Sunlit Masthead */}
              <View style={styles.openMasthead}>
                <Text style={styles.openYear}>{yearDisplay}</Text>
                <SoraMedallion
                  year={scope === 'all' ? 'ALL' : scope}
                  size={48}
                />
              </View>

              {/* Card 1: Star-Score (NO title — figure is self-evident!) */}
              <SoraCard tone="paper" style={styles.starScoreCard}>
                <View style={styles.cardTopMeta}>
                  <View style={styles.inlineIconStat}>
                    <AppIcon name="ticket" size={14} color={soraInk.cedarInk} />
                    <Text style={styles.statBigNum}>{summary.totalEvents}</Text>
                  </View>
                  <Text style={styles.starScoreMeta}>
                    {`${summary.activeMonthsCount} / 12`}
                  </Text>
                </View>
                <SoraStarScore
                  monthlyCounts={summary.monthlyCounts}
                  runMonths={runMonths}
                  peakMonths={summary.peakMonths}
                  peakBadge={streakDays >= 2 ? `×${streakDays}` : undefined}
                />
              </SoraCard>

              {/* Card 2: Dynamic East-Asia Coastline Map + Native City Bars (NO title!) */}
              <SoraCard tone="paper" style={styles.sectionCard}>
                <View style={styles.miniMapBox}>
                  <SoraMiniMap events={mapScopedEvents} />
                  <View style={styles.mapPinOverlay}>
                    <AppIcon name="location" size={13} color={soraInk.cedarInk} />
                    <Text style={styles.mapPinOverlayNum}>
                      {summary.cityBreakdown.length}
                    </Text>
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="展开地图"
                    onPress={() => {
                      haptics.selection();
                      onOpenMapForYear(scope === 'all' ? null : scope);
                    }}
                    style={styles.mapExpandOrb}
                  >
                    <AppIcon name="expand" size={13.5} color={soraInk.cedarInk} />
                  </Pressable>
                </View>

                <View style={styles.cityBars}>
                  {summary.cityBreakdown.slice(0, 6).map((c, idx) => {
                    const pct = Math.max(
                      8,
                      Math.round((c.count / maxCityCount) * 100)
                    );
                    return (
                      <View key={c.key} style={styles.cityBarRow}>
                        <Text numberOfLines={1} style={styles.cityBarName}>
                          {c.city}
                        </Text>
                        <View style={styles.cityTrack}>
                          <View
                            style={[
                              styles.cityFill,
                              {
                                width: `${pct}%`,
                                backgroundColor:
                                  idx === 0
                                    ? soraAccent.irisPrimary
                                    : soraCanvas.silverMetallic,
                              },
                            ]}
                          />
                        </View>
                        <Text style={styles.cityBarVal}>{c.count}</Text>
                      </View>
                    );
                  })}
                </View>
              </SoraCard>

              {/* Twin Zero-Title Bento Cards */}
              <View style={styles.bentoRow}>
                <SoraCard tone="paper" style={styles.bentoCell}>
                  <AppIcon name="location" size={15} color={soraInk.cedarSlate} />
                  <Text numberOfLines={2} style={styles.bentoMain}>
                    {topVenue ? topVenue.venue : summary.topCity ?? '—'}
                  </Text>
                  {topVenue ? (
                    <Text style={styles.bentoMeta}>{`×${topVenue.count}`}</Text>
                  ) : null}
                </SoraCard>

                <SoraCard tone="paper" style={styles.bentoCell}>
                  <SoraStarMark size={14} color={soraAccent.irisPrimary} />
                  <Text numberOfLines={2} style={styles.bentoMain}>
                    {topSeries ? topSeries.label : '—'}
                  </Text>
                  {topSeries ? (
                    <Text style={styles.bentoMeta}>{`×${topSeries.count}`}</Text>
                  ) : null}
                </SoraCard>
              </View>

              {/* Tactile 3:4 Live Miniature Poster Preview Card (single-flow artifact reveal!) */}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="打开完整海报"
                onPress={() => {
                  haptics.selection();
                  setMode('poster');
                }}
                style={({ pressed }) => [
                  styles.posterPreviewFrame,
                  pressed && styles.pressed,
                ]}
              >
                <LinearGradient
                  colors={[
                    soraTwilight.deepEdge,
                    '#1D253E',
                    soraTwilight.horizon,
                  ]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 0.4, y: 1 }}
                  style={styles.posterPreviewCard}
                >
                  <View style={styles.previewHeadRow}>
                    <View style={styles.previewMastLeft}>
                      <Text style={styles.previewYear}>{yearDisplay}</Text>
                      <View style={styles.previewBareStats}>
                        <AppIcon
                          name="ticket"
                          size={10.5}
                          color={soraInk.stageTertiary}
                        />
                        <Text style={styles.previewStatNum}>
                          {summary.totalEvents}
                        </Text>
                        <Text style={styles.previewStatSep}>·</Text>
                        <AppIcon
                          name="location"
                          size={10.5}
                          color={soraInk.stageTertiary}
                        />
                        <Text style={styles.previewStatNum}>
                          {summary.cityBreakdown.length}
                        </Text>
                      </View>
                    </View>
                    <View style={styles.previewHeadRight}>
                      <SoraMedallion
                        year={scope === 'all' ? 'ALL' : scope}
                        size={30}
                        dark
                      />
                      <View style={styles.previewOpenOrb}>
                        <AppIcon
                          name="external-link"
                          size={13}
                          color={soraInk.stageIvory}
                        />
                      </View>
                    </View>
                  </View>

                  <View style={styles.previewRule} />

                  <View style={styles.previewCatalogList}>
                    {summary.chronicleEvents.slice(0, 3).map((item) => {
                      const dp = parseDateParts(item.event.date);
                      const mmdd = dp
                        ? `${String(dp.month).padStart(2, '0')}.${String(dp.day).padStart(2, '0')}`
                        : '';
                      const wk = formatWeekdayJp(item.event.date);
                      const parsed = parseDisplayTitle(item.event.title);
                      return (
                        <View key={item.event.id} style={styles.previewRow}>
                          <Text style={styles.previewDate}>
                            {wk ? `${mmdd} ${wk}` : mmdd}
                          </Text>
                          <View style={styles.previewStemCol}>
                            <View style={styles.previewStemDot} />
                          </View>
                          <View style={styles.previewInfo}>
                            <Text
                              numberOfLines={1}
                              style={styles.previewTitle}
                            >
                              {parsed.primary}
                            </Text>
                            {item.event.venue ? (
                              <Text
                                numberOfLines={1}
                                style={styles.previewVenue}
                              >
                                {item.event.venue}
                              </Text>
                            ) : null}
                          </View>
                        </View>
                      );
                    })}
                    {summary.chronicleEvents.length > 3 ? (
                      <Text style={styles.previewEllipsis}>···</Text>
                    ) : null}
                  </View>
                </LinearGradient>
              </Pressable>
            </ScrollView>

            {/* VIEW 2: Zero-Language Exhibition Monograph Poster (晴空 / 星夜) */}
            <View style={mode === 'poster' ? styles.flex1 : styles.hiddenTab}>
              <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={[
                  styles.posterScroll,
                  { paddingBottom: Math.max(insets.bottom, 16) + 90 },
                ]}
              >
                <LinearGradient
                  colors={
                    isPosterDark
                      ? [
                          soraTwilight.deepEdge,
                          '#1D253E',
                          soraTwilight.horizon,
                        ]
                      : ['#F8FBFF', '#E9F2FC', '#EEF2FA']
                  }
                  start={{ x: 0, y: 0 }}
                  end={{ x: 0.4, y: 1 }}
                  style={styles.posterCanvas}
                >
                  {/* Zero-Chrome Poster Masthead */}
                  <View style={styles.posterMasthead}>
                    <View style={styles.posterMastLeft}>
                      <Text
                        style={[
                          styles.posterYear,
                          !isPosterDark && { color: soraInk.cedarInk },
                        ]}
                      >
                        {yearDisplay}
                      </Text>
                      <View style={styles.posterBareStats}>
                        <View style={styles.posterStatPair}>
                          <AppIcon
                            name="ticket"
                            size={12.5}
                            color={
                              isPosterDark
                                ? soraInk.stageTertiary
                                : soraInk.cedarSlate
                            }
                          />
                          <Text
                            style={[
                              styles.posterStatNum,
                              !isPosterDark && { color: soraInk.cedarSlate },
                            ]}
                          >
                            {summary.totalEvents}
                          </Text>
                        </View>
                        <Text
                          style={[
                            styles.posterStatSep,
                            !isPosterDark && { color: soraInk.cedarMist },
                          ]}
                        >
                          ·
                        </Text>
                        <View style={styles.posterStatPair}>
                          <AppIcon
                            name="location"
                            size={12.5}
                            color={
                              isPosterDark
                                ? soraInk.stageTertiary
                                : soraInk.cedarSlate
                            }
                          />
                          <Text
                            style={[
                              styles.posterStatNum,
                              !isPosterDark && { color: soraInk.cedarSlate },
                            ]}
                          >
                            {summary.cityBreakdown.length}
                          </Text>
                        </View>
                      </View>
                    </View>

                    <View style={styles.posterMapFloat}>
                      <SoraMiniMap
                        events={mapScopedEvents}
                        dark={isPosterDark}
                        onPaper={!isPosterDark}
                      />
                    </View>
                  </View>

                  <SoraDiamondRule
                    dark={isPosterDark}
                    style={{ marginVertical: 12 }}
                  />

                  <View style={styles.posterScoreWrap}>
                    <SoraStarScore
                      monthlyCounts={summary.monthlyCounts}
                      runMonths={runMonths}
                      peakMonths={summary.peakMonths}
                      dark={isPosterDark}
                      compact
                    />
                  </View>

                  {/* Editorial Chapters: 01–12 + native city names + monochrome Japanese weekdays */}
                  <View style={styles.posterGroups}>
                    {posterMonthGroups.map((grp) => {
                      const cityRight = formatNativeChapterCities(grp.cities);
                      const isRunMonth = grp.runDays >= 2;
                      const accent = isPosterDark
                        ? soraAccent.irisLuminous
                        : soraAccent.irisPrimary;
                      const muted = isPosterDark
                        ? soraInk.stageMuted
                        : soraInk.cedarMist;
                      const ruleCol = isPosterDark
                        ? 'rgba(206,222,245,0.16)'
                        : soraCanvas.silverHairlineStrong;
                      const threadCol = isPosterDark
                        ? 'rgba(158, 143, 255, 0.56)'
                        : 'rgba(95, 78, 148, 0.38)';
                      const stemCol = isPosterDark
                        ? 'rgba(206, 222, 245, 0.20)'
                        : 'rgba(116, 142, 178, 0.28)';

                      return (
                        <View key={grp.month} style={styles.posterChapter}>
                          <View style={styles.posterChapterHead}>
                            <Text
                              style={[
                                styles.posterChapterMonth,
                                {
                                  color: isRunMonth
                                    ? accent
                                    : isPosterDark
                                      ? soraInk.stageSecondary
                                      : soraInk.cedarInk,
                                },
                              ]}
                            >
                              {String(grp.month).padStart(2, '0')}
                            </Text>
                            <View
                              style={[
                                styles.posterChapterRule,
                                {
                                  backgroundColor: isRunMonth
                                    ? threadCol
                                    : ruleCol,
                                },
                              ]}
                            />
                            <Text
                              numberOfLines={1}
                              ellipsizeMode="tail"
                              style={[
                                styles.posterChapterCity,
                                { color: muted },
                              ]}
                            >
                              {cityRight}
                            </Text>
                          </View>

                          <View style={styles.posterItemsCol}>
                            {grp.items.map((it, idx) => {
                              const dd = it.monthDay.split('/')[1] ?? it.monthDay;
                              const wkJp = formatWeekdayJp(it.date);
                              const parsed = parseDisplayTitle(it.event.title);
                              const isInRun = grp.inRun.has(idx);
                              const connectedPrev =
                                idx > 0 &&
                                isInRun &&
                                grp.inRun.has(idx - 1) &&
                                dayDiffUtc(grp.items[idx - 1].date, it.date) <= 3;
                              const connectedNext =
                                idx < grp.items.length - 1 &&
                                isInRun &&
                                grp.inRun.has(idx + 1) &&
                                dayDiffUtc(it.date, grp.items[idx + 1].date) <= 3;
                              const subLine = [
                                parsed.secondary,
                                grp.cities.length > 2 ? it.cityLabel : null,
                              ]
                                .filter(Boolean)
                                .join(' · ');

                              return (
                                <Pressable
                                  key={it.event.id}
                                  onPress={() => {
                                    haptics.selection();
                                    onSelectEvent(it.event);
                                  }}
                                  style={[
                                    styles.posterRow,
                                    !connectedNext &&
                                      idx < grp.items.length - 1 && {
                                        borderBottomWidth: StyleSheet.hairlineWidth,
                                        borderBottomColor: isPosterDark
                                          ? 'rgba(206,222,245,0.10)'
                                          : soraCanvas.silverHairline,
                                      },
                                  ]}
                                >
                                  <View style={styles.posterDayCol}>
                                    <Text
                                      style={[
                                        styles.posterDay,
                                        {
                                          color: isPosterDark
                                            ? soraInk.stageSecondary
                                            : soraInk.cedarInk,
                                        },
                                      ]}
                                    >
                                      {dd}
                                    </Text>
                                    <Text
                                      style={[
                                        styles.posterWeekday,
                                        { color: muted },
                                      ]}
                                    >
                                      {wkJp}
                                    </Text>
                                  </View>

                                  <View style={styles.posterThreadCol}>
                                    {connectedPrev ? (
                                      <View
                                        style={[
                                          styles.threadHalfTop,
                                          { backgroundColor: threadCol },
                                        ]}
                                      />
                                    ) : null}
                                    {connectedNext ? (
                                      <View
                                        style={[
                                          styles.threadHalfBot,
                                          { backgroundColor: threadCol },
                                        ]}
                                      />
                                    ) : null}
                                    {isInRun ? (
                                      <View
                                        style={[
                                          styles.runDiamond,
                                          {
                                            borderColor: accent,
                                            backgroundColor: isPosterDark
                                              ? '#1B2438'
                                              : '#F2F7FD',
                                          },
                                        ]}
                                      />
                                    ) : (
                                      <View
                                        style={[
                                          styles.soloStem,
                                          { backgroundColor: stemCol },
                                        ]}
                                      />
                                    )}
                                  </View>

                                  <View style={styles.posterEntryBody}>
                                    <View style={styles.posterTitleLine}>
                                      <Text
                                        numberOfLines={2}
                                        style={[
                                          styles.posterEntryTitle,
                                          !isPosterDark && {
                                            color: soraInk.cedarInk,
                                          },
                                        ]}
                                      >
                                        {parsed.primary}
                                      </Text>
                                      {parsed.badge ? (
                                        <View
                                          style={[
                                            styles.posterDayPill,
                                            {
                                              borderColor: isPosterDark
                                                ? 'rgba(158, 143, 255, 0.36)'
                                                : 'rgba(95, 78, 148, 0.28)',
                                              backgroundColor: isPosterDark
                                                ? 'rgba(158, 143, 255, 0.08)'
                                                : 'rgba(95, 78, 148, 0.06)',
                                            },
                                          ]}
                                        >
                                          <Text
                                            style={[
                                              styles.posterDayPillText,
                                              { color: accent },
                                            ]}
                                          >
                                            {parsed.badge.replace(/ · .*/, '')}
                                          </Text>
                                        </View>
                                      ) : null}
                                    </View>
                                    {subLine ? (
                                      <Text
                                        numberOfLines={2}
                                        style={[
                                          styles.posterEntrySub,
                                          {
                                            color: isPosterDark
                                              ? soraInk.stageTertiary
                                              : soraInk.cedarSlate,
                                          },
                                        ]}
                                      >
                                        {subLine}
                                      </Text>
                                    ) : null}
                                    {it.venue ? (
                                      <Text
                                        numberOfLines={1}
                                        style={[
                                          styles.posterEntryVenue,
                                          { color: muted },
                                        ]}
                                      >
                                        {it.venue}
                                      </Text>
                                    ) : null}
                                  </View>
                                </Pressable>
                              );
                            })}
                          </View>
                        </View>
                      );
                    })}
                  </View>

                  {/* Minimalist Colophon Footer (NO 3D STREAK / 5 CITIES!) */}
                  <View
                    style={[
                      styles.posterFooter,
                      {
                        borderTopColor: isPosterDark
                          ? 'rgba(206,222,245,0.14)'
                          : soraCanvas.silverHairline,
                      },
                    ]}
                  >
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.posterFootVenue,
                        !isPosterDark && { color: soraInk.cedarInk },
                      ]}
                    >
                      {topVenue
                        ? `${topVenue.venue} ×${topVenue.count}`
                        : summary.topCity ?? '—'}
                    </Text>
                    <SoraMedallion
                      year={scope === 'all' ? 'ALL' : scope}
                      size={44}
                      dark={isPosterDark}
                    />
                  </View>
                </LinearGradient>
              </ScrollView>

              {/* Compact Zero-Text Floating Action Dock: [☀|☾]   [❐] [⤓] */}
              <View
                style={[
                  styles.posterBar,
                  { paddingBottom: Math.max(insets.bottom, 14) },
                ]}
              >
                <View style={styles.themeToggle}>
                  {(
                    [
                      { key: 'light', icon: 'sun', a11y: '晴空' },
                      { key: 'dark', icon: 'moon', a11y: '星夜' },
                    ] as const
                  ).map((t) => {
                    const active = posterTheme === t.key;
                    return (
                      <Pressable
                        key={t.key}
                        accessibilityRole="button"
                        accessibilityLabel={t.a11y}
                        accessibilityState={{ selected: active }}
                        onPress={() => {
                          haptics.selection();
                          setPosterTheme(t.key);
                        }}
                        style={[
                          styles.themeIconPill,
                          active && styles.themePillActive,
                        ]}
                      >
                        <AppIcon
                          name={t.icon}
                          size={16}
                          color={active ? soraInk.cedarInk : soraInk.cedarMist}
                          active={active}
                        />
                      </Pressable>
                    );
                  })}
                </View>

                <View style={styles.posterRightActions}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="复制摘要"
                    onPress={handleCopySummary}
                    style={styles.copyIconBtn}
                  >
                    <MorphIcon
                      from="copy"
                      to="check"
                      morphed={copied}
                      size={17}
                      fromColor={soraInk.cedarSlate}
                      toColor={soraSemantics.pine.dot}
                    />
                  </Pressable>

                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="分享到 X"
                    onPress={handleSharePosterToX}
                    style={styles.copyIconBtn}
                  >
                    <AppIcon
                      name="x-logo"
                      size={16}
                      color={soraInk.cedarInk}
                    />
                  </Pressable>

                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="保存海报"
                    onPress={handleExportPoster}
                    style={({ pressed }) => [
                      styles.exportCompactBtn,
                      exported && styles.exportCompactDone,
                      pressed && styles.pressed,
                    ]}
                  >
                    <AppIcon
                      name={exported ? 'check' : 'download'}
                      size={19}
                      color={soraInk.stageIvory}
                    />
                  </Pressable>
                </View>
              </View>
            </View>
          </>
        )}
      </SoraSkyCanvas>
    </Animated.View>
  );
}

const noOutline =
  Platform.OS === 'web'
    ? ({ outlineStyle: 'none' } as unknown as ViewStyle)
    : undefined;

const styles = StyleSheet.create({
  rootOverlay: {
    ...StyleSheet.absoluteFill,
    zIndex: 40,
    backgroundColor: soraCanvas.skyCanvas,
  },
  flex1: {
    flex: 1,
  },
  hiddenTab: {
    display: 'none',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.page,
    paddingTop: 10,
    paddingBottom: 6,
  },
  topLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  topRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  backOrb: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: soraCanvas.veilRecessed,
    alignItems: 'center',
    justifyContent: 'center',
    ...noOutline,
  },
  flipLeft: {
    transform: [{ rotate: '180deg' }],
  },
  yearTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: soraCanvas.veilSurface,
    ...soraShadows.veilCard,
    ...noOutline,
  },
  yearTriggerText: {
    fontFamily: soraFonts.displaySemiBold,
    fontSize: 13.5,
    color: soraInk.cedarInk,
    fontVariant: ['tabular-nums'],
  },
  closeOrb: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: soraCanvas.veilRecessed,
    alignItems: 'center',
    justifyContent: 'center',
    ...noOutline,
  },
  yearChipsWrap: {
    flexGrow: 0,
    marginBottom: 8,
  },
  yearChips: {
    paddingHorizontal: spacing.page,
    gap: 8,
  },
  emptyWrap: {
    flex: 1,
    paddingHorizontal: spacing.page,
    justifyContent: 'center',
  },
  emptyCard: {
    alignItems: 'center',
    paddingVertical: 40,
    paddingHorizontal: 24,
    gap: 12,
  },
  emptyYear: {
    fontFamily: soraFonts.displayLight,
    fontSize: 40,
    color: soraInk.cedarInk,
  },
  emptyAction: {
    marginTop: 8,
  },
  emptyOrbBtn: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: soraInk.cedarInk,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chronicleScroll: {
    paddingHorizontal: spacing.page,
    paddingTop: 6,
    gap: 14,
  },
  openMasthead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    paddingVertical: 6,
  },
  openYear: {
    fontFamily: soraFonts.displayLight,
    fontSize: 46,
    lineHeight: 50,
    letterSpacing: -1.6,
    color: soraInk.cedarInk,
    fontVariant: ['tabular-nums'],
  },
  starScoreCard: {
    paddingHorizontal: 18,
    paddingVertical: 15,
    gap: 12,
  },
  cardTopMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  inlineIconStat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: soraCanvas.recessedSoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.pill,
  },
  statBigNum: {
    fontFamily: soraFonts.monoMedium,
    fontSize: 13.5,
    color: soraInk.cedarInk,
    fontVariant: ['tabular-nums'],
  },
  starScoreMeta: {
    fontFamily: soraFonts.monoMedium,
    fontSize: 12,
    color: soraInk.cedarMist,
    fontVariant: ['tabular-nums'],
  },
  sectionCard: {
    padding: 16,
    gap: 14,
  },
  miniMapBox: {
    height: 196,
    borderRadius: 18,
    backgroundColor: '#E7F0FA',
    overflow: 'hidden',
    position: 'relative',
    padding: 6,
  },
  mapPinOverlay: {
    position: 'absolute',
    left: 10,
    top: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255,255,255,0.88)',
  },
  mapPinOverlayNum: {
    fontFamily: soraFonts.monoMedium,
    fontSize: 12,
    color: soraInk.cedarInk,
    fontVariant: ['tabular-nums'],
  },
  mapExpandOrb: {
    position: 'absolute',
    right: 10,
    top: 10,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(255,255,255,0.88)',
    alignItems: 'center',
    justifyContent: 'center',
    ...noOutline,
  },
  cityBars: {
    gap: 9,
  },
  cityBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  cityBarName: {
    width: 72,
    fontFamily: soraFonts.uiMedium,
    fontSize: 12.5,
    color: soraInk.cedarInk,
  },
  cityTrack: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: soraCanvas.recessedSoft,
    overflow: 'hidden',
  },
  cityFill: {
    height: '100%',
    borderRadius: 3,
  },
  cityBarVal: {
    width: 24,
    textAlign: 'right',
    fontFamily: soraFonts.monoRegular,
    fontSize: 12,
    color: soraInk.cedarSlate,
    fontVariant: ['tabular-nums'],
  },
  bentoRow: {
    flexDirection: 'row',
    gap: 12,
  },
  bentoCell: {
    flex: 1,
    padding: 16,
    gap: 7,
    minHeight: 108,
    justifyContent: 'space-between',
  },
  bentoMain: {
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 14,
    lineHeight: 20,
    color: soraInk.cedarInk,
  },
  bentoMeta: {
    fontFamily: soraFonts.monoMedium,
    fontSize: 12,
    color: soraAccent.irisPrimary,
    alignSelf: 'flex-end',
  },
  posterPreviewFrame: {
    borderRadius: 24,
    backgroundColor: soraCanvas.readingPaper,
    padding: 12,
    ...soraShadows.veilCard,
    ...noOutline,
  },
  posterPreviewCard: {
    borderRadius: 18,
    paddingHorizontal: 20,
    paddingVertical: 20,
    gap: 16,
  },
  previewHeadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  previewMastLeft: {
    gap: 2,
  },
  previewHeadRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  previewOpenOrb: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewYear: {
    fontFamily: soraFonts.displayLight,
    fontSize: 30,
    lineHeight: 33,
    letterSpacing: -1,
    color: soraInk.stageIvory,
    fontVariant: ['tabular-nums'],
  },
  previewBareStats: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  previewStatNum: {
    fontFamily: soraFonts.monoMedium,
    fontSize: 10.5,
    color: soraInk.stageSecondary,
    fontVariant: ['tabular-nums'],
  },
  previewStatSep: {
    fontFamily: soraFonts.uiRegular,
    fontSize: 10.5,
    color: soraInk.stageTertiary,
    marginHorizontal: 1,
  },
  previewRule: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(206,222,245,0.16)',
  },
  previewCatalogList: {
    gap: 9,
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
  },
  previewDate: {
    width: 52,
    paddingTop: 2,
    fontFamily: soraFonts.monoMedium,
    fontSize: 10.5,
    color: soraInk.stageTertiary,
    fontVariant: ['tabular-nums'],
  },
  previewStemCol: {
    width: 8,
    alignItems: 'center',
    paddingTop: 5,
  },
  previewStemDot: {
    width: 5,
    height: 5,
    borderRadius: 1,
    transform: [{ rotate: '45deg' }],
    backgroundColor: soraAccent.irisLuminous,
  },
  previewInfo: {
    flex: 1,
    gap: 1,
  },
  previewTitle: {
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 12,
    color: soraInk.stageIvory,
  },
  previewVenue: {
    fontFamily: soraFonts.uiRegular,
    fontSize: 10,
    color: soraInk.stageTertiary,
  },
  previewEllipsis: {
    fontFamily: soraFonts.monoMedium,
    fontSize: 11,
    color: soraInk.stageTertiary,
    letterSpacing: 2,
    paddingLeft: 61,
    marginTop: -2,
  },
  pressed: {
    opacity: 0.84,
  },
  // Poster Studio
  posterScroll: {
    paddingHorizontal: spacing.page,
    paddingTop: 6,
  },
  posterCanvas: {
    borderRadius: 24,
    paddingHorizontal: 22,
    paddingVertical: 24,
    overflow: 'hidden',
    position: 'relative',
  },
  posterMasthead: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  posterMastLeft: {
    flex: 1,
    gap: 6,
  },
  posterYear: {
    fontFamily: soraFonts.displayLight,
    fontSize: 54,
    lineHeight: 58,
    letterSpacing: -1.8,
    color: soraInk.stageIvory,
    fontVariant: ['tabular-nums'],
  },
  posterBareStats: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  posterStatPair: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  posterStatNum: {
    fontFamily: soraFonts.monoMedium,
    fontSize: 12.5,
    color: soraInk.stageSecondary,
    fontVariant: ['tabular-nums'],
  },
  posterStatSep: {
    color: soraInk.stageMuted,
    fontSize: 12,
  },
  posterMapFloat: {
    width: 118,
    height: 112,
    marginTop: -4,
  },
  posterScoreWrap: {
    marginBottom: 18,
    paddingHorizontal: 2,
  },
  posterGroups: {
    gap: 16,
  },
  posterChapter: {
    gap: 4,
  },
  posterChapterHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  posterChapterMonth: {
    width: 26,
    fontFamily: soraFonts.displayLight,
    fontSize: 18,
    letterSpacing: -0.3,
    fontVariant: ['tabular-nums'],
  },
  posterChapterRule: {
    flex: 1,
    minWidth: 24,
    height: StyleSheet.hairlineWidth,
  },
  posterChapterCity: {
    maxWidth: '58%',
    fontFamily: soraFonts.uiRegular,
    fontSize: 11.5,
  },
  posterItemsCol: {
    gap: 0,
  },
  posterRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    paddingVertical: 8,
    gap: 8,
  },
  posterDayCol: {
    width: 26,
    alignItems: 'center',
    paddingTop: 1,
    gap: 2,
  },
  posterDay: {
    fontFamily: soraFonts.monoMedium,
    fontSize: 13,
    lineHeight: 15.5,
    fontVariant: ['tabular-nums'],
  },
  posterWeekday: {
    fontFamily: soraFonts.uiRegular,
    fontSize: 9.5,
    lineHeight: 12,
  },
  posterThreadCol: {
    width: 12,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  threadHalfTop: {
    position: 'absolute',
    top: -8,
    bottom: '50%',
    width: 1.5,
  },
  threadHalfBot: {
    position: 'absolute',
    top: '50%',
    bottom: -8,
    width: 1.5,
  },
  soloStem: {
    width: 1.5,
    height: 22,
    borderRadius: 1,
  },
  runDiamond: {
    width: 6.5,
    height: 6.5,
    transform: [{ rotate: '45deg' }],
    borderWidth: 1.35,
    zIndex: 2,
  },
  posterEntryBody: {
    flex: 1,
    gap: 2,
    minWidth: 0,
  },
  posterTitleLine: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
  },
  posterEntryTitle: {
    flexShrink: 1,
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 13.5,
    lineHeight: 18.5,
    color: soraInk.stageIvory,
  },
  posterDayPill: {
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
    borderWidth: StyleSheet.hairlineWidth,
    marginTop: 2,
  },
  posterDayPillText: {
    fontFamily: soraFonts.monoMedium,
    fontSize: 9,
  },
  posterEntrySub: {
    fontFamily: soraFonts.uiRegular,
    fontSize: 11.5,
    lineHeight: 16,
  },
  posterEntryVenue: {
    fontFamily: soraFonts.uiRegular,
    fontSize: 10.5,
    lineHeight: 14,
  },
  posterFooter: {
    marginTop: 18,
    paddingTop: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  posterFootVenue: {
    flex: 1,
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 13,
    color: soraInk.stageIvory,
  },
  posterBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.page,
    paddingTop: 12,
    backgroundColor: soraCanvas.skyCanvas,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: soraCanvas.silverHairline,
    zIndex: 6,
  },
  themeToggle: {
    flexDirection: 'row',
    backgroundColor: soraCanvas.veilRecessed,
    borderRadius: radii.pill,
    padding: 3,
    gap: 2,
  },
  themeIconPill: {
    width: 40,
    height: 36,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    ...noOutline,
  },
  themePillActive: {
    backgroundColor: soraCanvas.readingPaper,
  },
  posterRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  copyIconBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: soraCanvas.veilRecessed,
    alignItems: 'center',
    justifyContent: 'center',
    ...noOutline,
  },
  exportCompactBtn: {
    width: 78,
    height: 42,
    borderRadius: 21,
    backgroundColor: soraInk.cedarInk,
    alignItems: 'center',
    justifyContent: 'center',
    ...noOutline,
  },
  exportCompactDone: {
    backgroundColor: soraSemantics.pine.dot,
  },
});
