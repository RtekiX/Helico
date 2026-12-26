import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Image,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';
import { EventItem } from '../types/event';
import {
  JAPAN_ISLAND_PATHS,
  aggregateMapData,
} from '../data/japanGeo';
import {
  AppButton,
  AppIcon,
  GlassChip,
  MorphIcon,
  SlidingLens,
  SoraCard,
  SoraDiamondRule,
  SoraMedallion,
  SoraSkyCanvas,
  SoraStarScore,
  soraAccent,
  soraCanvas,
  soraFonts,
  soraInk,
  soraSemantics,
  soraTwilight,
  radii,
  spacing,
} from '../ui';
import type { AppIconName } from '../ui';
import { USE_NATIVE_DRIVER, motion, useReducedMotion } from '../theme/motion';
import { getJapanCurrentYear, parseDateParts } from '../utils/date';
import { copyText } from '../utils/clipboard';
import {
  formatCityCodeRail,
  formatPosterCityHeader,
  formatShortWeekdayEn,
  getCityCode,
} from '../utils/cityCodes';
import { exportYearReviewPoster } from '../utils/posterExport';
import { formatPosterEntryTitle, parseDisplayTitle } from '../utils/titleFormat';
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

const MODE_OPTIONS: { key: ReviewMode; label: string; icon: AppIconName }[] = [
  { key: 'chronicle', label: '年鉴', icon: 'sparkle' },
  { key: 'poster', label: '海报', icon: 'photo' },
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

function SoraMiniMap({
  events,
  dark = false,
}: {
  events: EventItem[];
  dark?: boolean;
}) {
  const mapData = useMemo(
    () => aggregateMapData(events, 'attended'),
    [events]
  );

  const islandFill = dark
    ? 'rgba(208, 224, 246, 0.09)'
    : 'rgba(123, 176, 236, 0.14)';
  const islandStroke = dark
    ? 'rgba(208, 224, 246, 0.34)'
    : 'rgba(79, 96, 107, 0.26)';
  const arcStroke = dark
    ? 'rgba(184, 198, 216, 0.42)'
    : 'rgba(95, 78, 148, 0.34)';
  const starColor = dark ? soraAccent.irisLuminous : soraAccent.irisPrimary;

  const hasSEL = useMemo(
    () => mapData.overseasPins.some((p) => getCityCode(p.label) === 'SEL'),
    [mapData.overseasPins]
  );
  const hasHKG = useMemo(
    () => mapData.overseasPins.some((p) => getCityCode(p.label) === 'HKG'),
    [mapData.overseasPins]
  );
  const overseasLabelColor = dark
    ? 'rgba(196, 214, 236, 0.72)'
    : soraInk.cedarSlate;
  const pointerColor = dark
    ? 'rgba(158, 143, 255, 0.56)'
    : 'rgba(95, 78, 148, 0.44)';

  return (
    <Svg
      width="100%"
      height="100%"
      viewBox="14 16 296 276"
      preserveAspectRatio="xMidYMid meet"
      pointerEvents="none"
    >
      <Path
        d={JAPAN_ISLAND_PATHS.hokkaido}
        fill={islandFill}
        stroke={islandStroke}
        strokeWidth={1.1}
      />
      <Path
        d={JAPAN_ISLAND_PATHS.honshu}
        fill={islandFill}
        stroke={islandStroke}
        strokeWidth={1.1}
      />
      <Path
        d={JAPAN_ISLAND_PATHS.shikoku}
        fill={islandFill}
        stroke={islandStroke}
        strokeWidth={1.1}
      />
      <Path
        d={JAPAN_ISLAND_PATHS.kyushu}
        fill={islandFill}
        stroke={islandStroke}
        strokeWidth={1.1}
      />

      {mapData.tripArcs.map((arc) => (
        <Path
          key={arc.id}
          d={arc.pathD}
          fill="none"
          stroke={arcStroke}
          strokeWidth={1.3}
          strokeDasharray="3.5 4"
          strokeLinecap="round"
        />
      ))}

      {hasSEL ? (
        <G>
          <Line
            x1={76}
            y1={154}
            x2={112}
            y2={182}
            stroke={pointerColor}
            strokeWidth={1.0}
            strokeDasharray="2.5 3.5"
          />
          <Circle cx={72} cy={150} r={3.6} fill={starColor} />
          <SvgText
            x={64}
            y={144}
            textAnchor="end"
            fontFamily={soraFonts.monoMedium}
            fontSize={15}
            fill={overseasLabelColor}
          >
            SEL
          </SvgText>
        </G>
      ) : null}

      {hasHKG ? (
        <G>
          <Line
            x1={38}
            y1={236}
            x2={64}
            y2={252}
            stroke={pointerColor}
            strokeWidth={1.0}
            strokeDasharray="2.5 3.5"
          />
          <Circle cx={34} cy={234} r={3.6} fill={starColor} />
          <SvgText
            x={34}
            y={222}
            textAnchor="middle"
            fontFamily={soraFonts.monoMedium}
            fontSize={15}
            fill={overseasLabelColor}
          >
            HKG
          </SvgText>
        </G>
      ) : null}

      {mapData.mappedPins.map((pin) => {
        const g = pin.geo!;
        const pr = Math.min(7, 4.4 + (pin.totalCount - 1) * 0.55);
        return (
          <G key={pin.key}>
            <Circle
              cx={g.x}
              cy={g.y}
              r={pr * 1.9}
              fill={
                dark ? 'rgba(158,143,255,0.22)' : 'rgba(95,78,148,0.14)'
              }
            />
            <Circle
              cx={g.x}
              cy={g.y}
              r={pr * 0.72}
              fill={starColor}
              stroke={dark ? soraTwilight.zenith : '#FFFFFF'}
              strokeWidth={1.4}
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

  // Editorial Monograph month-grouped poster data (ASC) matching MemoriesScreen soul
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
    () =>
      posterMonthGroups
        .filter((g) => g.runDays >= 2)
        .map((g) => g.month),
    [posterMonthGroups]
  );

  const cityCodeRail = useMemo(
    () => formatCityCodeRail(summary.cityBreakdown.map((c) => c.city)),
    [summary.cityBreakdown]
  );

  // Max 4 signature woven-spine highlights for the 年鉴 tab (zero dark "12" boxes!)
  const signatureHighlights = useMemo(() => {
    const out: ChronicleEventItem[] = [];
    const seen = new Set<string>();
    for (const h of summary.highlights) {
      const matched = summary.chronicleEvents.find((c) => c.event.id === h.id);
      if (matched && !seen.has(matched.event.id)) {
        seen.add(matched.event.id);
        out.push(matched);
      }
      if (out.length >= 4) break;
    }
    if (out.length < 4) {
      for (const c of summary.chronicleEvents) {
        if (seen.has(c.event.id)) continue;
        seen.add(c.event.id);
        out.push(c);
        if (out.length >= 4) break;
      }
    }
    return out;
  }, [summary.chronicleEvents, summary.highlights]);

  const handleExportPoster = async () => {
    const result = await exportYearReviewPoster(
      summary,
      posterTheme,
      mapScopedEvents
    );
    if (result === 'downloaded') {
      haptics.notifySuccess();
      setExported(true);
      onShowToast?.('已保存高清海报 PNG');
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

  const handleCopySummary = async () => {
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
        scope === 'all' ? '已复制巡礼总录' : `已复制 ${scope} 巡礼年鉴`
      );
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 1800);
    } else {
      onShowToast?.('复制失败，请稍后重试');
    }
  };

  if (!mounted) return null;

  const yearDisplay = scope === 'all' ? '全部' : String(scope);
  const modeIndex = mode === 'chronicle' ? 0 : 1;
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
        {/* Top Bar */}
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
              <Text style={styles.yearTriggerText}>{yearDisplay}</Text>
              {hasMultipleYears ? (
                <AppIcon
                  name={yearPickerOpen ? 'chevron-up' : 'chevron-down'}
                  size={14}
                  color={soraInk.cedarSlate}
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
                  <AppIcon
                    name={opt.icon}
                    size={12.5}
                    color={active ? soraInk.cedarInk : soraInk.cedarMist}
                    active={active}
                  />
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
              <Text style={styles.emptyTitle}>
                今年的第一枚星标，留给下一场现场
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
            </SoraCard>
          </View>
        ) : (
          <>
            {/* TAB 1: 巡礼年鉴 */}
            <ScrollView
              style={mode === 'chronicle' ? styles.flex1 : styles.hiddenTab}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={[
                styles.chronicleScroll,
                { paddingBottom: Math.max(insets.bottom, 20) + 28 },
              ]}
            >
              {/* Twilight Veil Hero */}
              <LinearGradient
                colors={[
                  soraTwilight.deepEdge,
                  soraTwilight.zenith,
                  soraTwilight.horizon,
                ]}
                start={{ x: 0.05, y: 0 }}
                end={{ x: 0.95, y: 1 }}
                style={styles.heroCard}
              >
                <View pointerEvents="none" style={styles.heroFiligree} />

                <View style={styles.heroTopRow}>
                  <View style={styles.heroTitleCol}>
                    <Text style={styles.heroEyebrow}>
                      {scope === 'all' ? '巡礼总录' : '巡礼年鉴'}
                    </Text>
                    <Text style={styles.heroYear}>{yearDisplay}</Text>
                  </View>
                  <SoraMedallion
                    year={scope === 'all' ? 'ALL' : scope}
                    size={54}
                    dark
                  />
                </View>

                <View style={styles.kpiRow}>
                  <View style={styles.kpiCell}>
                    <AppIcon name="live" size={13} color={soraInk.stageTertiary} />
                    <Text style={styles.kpiVal}>{summary.totalEvents}</Text>
                    <Text style={styles.kpiLbl}>场现场</Text>
                  </View>
                  <View style={styles.kpiDivider} />
                  <View style={styles.kpiCell}>
                    <AppIcon name="location" size={13} color={soraInk.stageTertiary} />
                    <Text style={styles.kpiVal}>{summary.cityBreakdown.length}</Text>
                    <Text style={styles.kpiLbl}>个城市</Text>
                  </View>
                  <View style={styles.kpiDivider} />
                  <View style={styles.kpiCell}>
                    <AppIcon name="calendar" size={13} color={soraInk.stageTertiary} />
                    <Text style={styles.kpiVal}>
                      {streakDays >= 2 ? `${streakDays}D` : `${summary.tripCount}`}
                    </Text>
                    <Text style={styles.kpiLbl}>
                      {streakDays >= 2 ? '连战' : '趟远征'}
                    </Text>
                  </View>
                </View>
              </LinearGradient>

              {/* Universal 12-Month Constellation Rhythm Strip (星譜 · Star-Score) */}
              <SoraCard tone="paper" style={styles.starScoreCard}>
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitle}>年度星谱</Text>
                  <Text style={styles.starScoreMeta}>
                    {`${summary.activeMonthsCount} / 12`}
                  </Text>
                </View>
                <SoraStarScore
                  monthlyCounts={summary.monthlyCounts}
                  runMonths={runMonths}
                  peakMonths={summary.peakMonths}
                />
              </SoraCard>

              {/* Star Map + Top 5 Cities */}
              <SoraCard tone="paper" style={styles.sectionCard}>
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitle}>年度足迹</Text>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      haptics.selection();
                      onOpenMapForYear(scope === 'all' ? null : scope);
                    }}
                    style={styles.mapLinkPill}
                  >
                    <Text style={styles.mapLinkText}>展开地图 ›</Text>
                  </Pressable>
                </View>

                <View style={styles.miniMapBox}>
                  <SoraMiniMap events={mapScopedEvents} />
                  {summary.overseasCities.length > 0 ? (
                    <View style={styles.overseasTag}>
                      <AppIcon
                        name="flight"
                        size={10.5}
                        color={soraAccent.irisPrimary}
                      />
                      <Text style={styles.overseasTagText}>
                        {summary.overseasCities
                          .map((c) => `${getCityCode(c.label) || c.label} ${c.count}`)
                          .join(' · ')}
                      </Text>
                    </View>
                  ) : null}
                </View>

                <View style={styles.cityBars}>
                  {summary.cityBreakdown.slice(0, 5).map((c, idx) => {
                    const pct = Math.max(
                      8,
                      Math.round((c.count / maxCityCount) * 100)
                    );
                    const code = getCityCode(c.city);
                    return (
                      <View key={c.key} style={styles.cityBarRow}>
                        <View style={styles.cityNameGroup}>
                          <Text style={styles.cityBarName}>{c.city}</Text>
                          {code ? (
                            <Text style={styles.cityBarCode}>{code}</Text>
                          ) : null}
                        </View>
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

              {/* Dual Bento: Top Venue & Series Affinity */}
              <View style={styles.bentoRow}>
                <SoraCard tone="paper" style={styles.bentoCell}>
                  <View style={styles.bentoEyebrowRow}>
                    <AppIcon name="location" size={12} color={soraInk.cedarMist} />
                    <Text style={styles.bentoEyebrow}>年度圣地</Text>
                  </View>
                  <Text numberOfLines={2} style={styles.bentoMain}>
                    {topVenue ? topVenue.venue : summary.topCity ?? '—'}
                  </Text>
                  <Text style={styles.bentoMeta}>
                    {topVenue ? `×${topVenue.count}` : '主舞台'}
                  </Text>
                </SoraCard>

                <SoraCard tone="paper" style={styles.bentoCell}>
                  <View style={styles.bentoEyebrowRow}>
                    <AppIcon name="sparkle" size={12} color={soraInk.cedarMist} />
                    <Text style={styles.bentoEyebrow}>本命企划</Text>
                  </View>
                  <Text numberOfLines={2} style={styles.bentoMain}>
                    {topSeries ? topSeries.label : '多元赴约'}
                  </Text>
                  <Text style={styles.bentoMeta}>
                    {topSeries
                      ? `×${topSeries.count}`
                      : `周末场 ${summary.cadence.weekendPercent}%`}
                  </Text>
                </SoraCard>
              </View>

              {/* Compact Woven-Spine Highlights (max 4 rows, ZERO dark "12" boxes) */}
              <SoraCard tone="paper" style={styles.sectionCard}>
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitle}>高光与圣地</Text>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      haptics.selection();
                      setMode('poster');
                    }}
                    style={styles.mapLinkPill}
                  >
                    <AppIcon name="photo" size={11.5} color={soraAccent.irisPrimary} />
                    <Text style={styles.mapLinkText}>看全部年报 ›</Text>
                  </Pressable>
                </View>

                <View style={styles.spineList}>
                  {signatureHighlights.map((item, idx) => (
                    <Pressable
                      key={item.event.id}
                      accessibilityRole="button"
                      onPress={() => {
                        haptics.selection();
                        onSelectEvent(item.event);
                      }}
                      style={[
                        styles.spineRow,
                        idx > 0 && styles.spineRowBorder,
                      ]}
                    >
                      <Text style={styles.spineDate}>
                        {item.monthDay.replace('/', '.')}
                      </Text>
                      <View style={styles.spineStem} />
                      <View style={styles.spineTextCol}>
                        <Text numberOfLines={1} style={styles.spineTitle}>
                          {formatPosterEntryTitle(item.event.title)}
                        </Text>
                        <Text numberOfLines={1} style={styles.spineSub}>
                          {[item.cityLabel, item.venue]
                            .filter(Boolean)
                            .join(' · ')}
                        </Text>
                      </View>
                      {item.event.photoUri ? (
                        <Image
                          source={{ uri: item.event.photoUri }}
                          style={styles.spineThumb}
                          resizeMode="cover"
                        />
                      ) : (
                        <AppIcon
                          name="chevron-right"
                          size={13}
                          color={soraInk.cedarMist}
                        />
                      )}
                    </Pressable>
                  ))}
                </View>
              </SoraCard>
            </ScrollView>

            {/* TAB 2: 巡礼年报海报（晴空 / 星夜） */}
            <View
              style={mode === 'poster' ? styles.flex1 : styles.hiddenTab}
            >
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
                  {/* Masthead + floating archipelago map (clean gallery canvas, no inner double box!) */}
                  <View style={styles.posterMasthead}>
                    <View style={styles.posterMastLeft}>
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.posterEyebrow,
                          !isPosterDark && { color: soraInk.cedarMist },
                        ]}
                      >
                        {cityCodeRail || 'ARCHIVE'}
                      </Text>
                      <Text
                        style={[
                          styles.posterYear,
                          !isPosterDark && { color: soraInk.cedarInk },
                        ]}
                      >
                        {yearDisplay}
                      </Text>
                      <Text
                        style={[
                          styles.posterStatLine,
                          !isPosterDark && { color: soraInk.cedarSlate },
                        ]}
                      >
                        {`${summary.totalEvents} SHOWS · ${summary.cityBreakdown.length} CITIES`}
                      </Text>
                    </View>

                    <View style={styles.posterMapFloat}>
                      <SoraMiniMap events={mapScopedEvents} dark={isPosterDark} />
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

                  {/* Editorial Chapter Month Catalog (mirrors & elevates MemoriesScreen!) */}
                  <View style={styles.posterGroups}>
                    {posterMonthGroups.map((grp) => {
                      const cityRight = formatPosterCityHeader(grp.cities);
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
                            {isRunMonth ? (
                              <Text
                                style={[
                                  styles.posterChapterRun,
                                  { color: accent },
                                ]}
                              >
                                {`×${grp.runDays}`}
                              </Text>
                            ) : null}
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
                                dayDiffUtc(grp.items[idx + 1].date, it.date) <= 3;
                              const wkEn = formatShortWeekdayEn(it.date);
                              const cityBit =
                                grp.cities.length > 1
                                  ? getCityCode(it.cityLabel) || it.cityLabel
                                  : null;
                              const subLine = [parsed.secondary, cityBit]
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
                                        { color: isPosterDark ? soraInk.stageSecondary : soraInk.cedarInk },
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
                                      {wkEn}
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
                                              backgroundColor: isPosterDark
                                                ? 'rgba(158, 143, 255, 0.20)'
                                                : soraAccent.irisWash,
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

                  {/* Colophon Footer */}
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
                    <View style={{ flex: 1, gap: 3 }}>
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
                      <Text
                        style={[
                          styles.posterFootMeta,
                          !isPosterDark && { color: soraInk.cedarMist },
                        ]}
                      >
                        {[
                          streakDays >= 2 ? `${streakDays}D STREAK` : null,
                          `${summary.cityBreakdown.length} CITIES`,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </Text>
                    </View>
                    <SoraMedallion
                      year={scope === 'all' ? 'ALL' : scope}
                      size={44}
                      dark={isPosterDark}
                    />
                  </View>
                </LinearGradient>
              </ScrollView>

              {/* Bottom Sticky Theme Toggle & Export Bar */}
              <View
                style={[
                  styles.posterBar,
                  { paddingBottom: Math.max(insets.bottom, 14) },
                ]}
              >
                <View style={styles.themeToggle}>
                  {(
                    [
                      { key: 'light', label: '晴空' },
                      { key: 'dark', label: '星夜' },
                    ] as const
                  ).map((t) => {
                    const active = posterTheme === t.key;
                    return (
                      <Pressable
                        key={t.key}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active }}
                        onPress={() => {
                          haptics.selection();
                          setPosterTheme(t.key);
                        }}
                        style={[
                          styles.themePill,
                          active && styles.themePillActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.themePillText,
                            active && styles.themePillTextActive,
                          ]}
                        >
                          {t.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="复制文字版年鉴"
                  onPress={handleCopySummary}
                  style={styles.copyIconBtn}
                >
                  <MorphIcon
                    from="copy"
                    to="check"
                    morphed={copied}
                    size={16}
                    fromColor={soraInk.cedarSlate}
                    toColor={soraSemantics.pine.dot}
                  />
                </Pressable>

                <View style={styles.exportBtnWrap}>
                  <AppButton
                    variant="primary"
                    size="md"
                    fullWidth
                    icon={exported ? 'check' : 'download'}
                    label={exported ? '已保存' : '保存海报'}
                    onPress={handleExportPoster}
                  />
                </View>
              </View>
            </View>
          </>
        )}
      </SoraSkyCanvas>
    </Animated.View>
  );
}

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
    paddingBottom: 10,
    gap: 10,
  },
  topLeft: {
    minWidth: 68,
    alignItems: 'flex-start',
  },
  topRight: {
    minWidth: 68,
    alignItems: 'flex-end',
  },
  yearTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: soraCanvas.veilRecessed,
  },
  yearTriggerText: {
    fontFamily: soraFonts.displaySemiBold,
    fontSize: 13.5,
    color: soraInk.cedarInk,
    fontVariant: ['tabular-nums'],
  },
  modeTrack: {
    flexDirection: 'row',
    position: 'relative',
    backgroundColor: soraCanvas.veilRecessed,
    borderRadius: radii.pill,
    padding: 3,
    width: 148,
    height: 36,
  },
  modeBtn: {
    flex: 1,
    flexDirection: 'row',
    gap: 4.5,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  modeLabel: {
    fontFamily: soraFonts.uiMedium,
    fontSize: 13,
    color: soraInk.cedarSlate,
  },
  modeLabelActive: {
    fontFamily: soraFonts.uiSemiBold,
    color: soraInk.cedarInk,
  },
  closeOrb: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: soraCanvas.veilRecessed,
    alignItems: 'center',
    justifyContent: 'center',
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
    paddingVertical: 36,
    paddingHorizontal: 24,
    gap: 10,
  },
  emptyYear: {
    fontFamily: soraFonts.displayLight,
    fontSize: 38,
    color: soraInk.cedarInk,
    marginTop: 4,
  },
  emptyTitle: {
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 15.5,
    color: soraInk.cedarInk,
    textAlign: 'center',
  },
  emptyDesc: {
    fontFamily: soraFonts.uiRegular,
    fontSize: 13,
    color: soraInk.cedarMist,
    textAlign: 'center',
    lineHeight: 19,
  },
  emptyAction: {
    marginTop: 10,
  },
  chronicleScroll: {
    paddingHorizontal: spacing.page,
    paddingTop: 6,
    gap: 14,
  },
  heroCard: {
    borderRadius: 26,
    paddingHorizontal: 22,
    paddingVertical: 22,
    gap: 20,
    overflow: 'hidden',
    position: 'relative',
  },
  heroFiligree: {
    position: 'absolute',
    top: 10,
    bottom: 10,
    left: 10,
    right: 10,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: soraTwilight.filigreeFrame,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  heroTitleCol: {
    gap: 2,
  },
  heroEyebrow: {
    fontFamily: soraFonts.uiMedium,
    fontSize: 12,
    color: soraInk.stageTertiary,
  },
  heroYear: {
    fontFamily: soraFonts.displayLight,
    fontSize: 56,
    lineHeight: 62,
    letterSpacing: -1.6,
    color: soraInk.stageIvory,
    fontVariant: ['tabular-nums'],
  },
  kpiRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 16,
    paddingVertical: 14,
  },
  kpiCell: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
  },
  kpiDivider: {
    width: StyleSheet.hairlineWidth,
    height: 26,
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  kpiVal: {
    fontFamily: soraFonts.displaySemiBold,
    fontSize: 20,
    color: soraInk.stageIvory,
    fontVariant: ['tabular-nums'],
  },
  kpiLbl: {
    fontFamily: soraFonts.uiRegular,
    fontSize: 11.5,
    color: soraInk.stageTertiary,
  },
  starScoreCard: {
    paddingHorizontal: 18,
    paddingVertical: 15,
    gap: 12,
  },
  starScoreMeta: {
    fontFamily: soraFonts.monoMedium,
    fontSize: 11.5,
    color: soraAccent.irisPrimary,
    fontVariant: ['tabular-nums'],
  },
  sectionCard: {
    padding: 18,
    gap: 14,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 15.5,
    color: soraInk.cedarInk,
  },
  mapLinkPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: soraCanvas.recessedSoft,
  },
  mapLinkText: {
    fontFamily: soraFonts.uiMedium,
    fontSize: 11.5,
    color: soraAccent.irisPrimary,
  },
  miniMapBox: {
    height: 176,
    borderRadius: 18,
    backgroundColor: '#EDF3FB',
    overflow: 'hidden',
    position: 'relative',
    padding: 8,
  },
  overseasTag: {
    position: 'absolute',
    left: 10,
    bottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255,255,255,0.90)',
  },
  overseasTagText: {
    fontFamily: soraFonts.monoMedium,
    fontSize: 10.5,
    color: soraAccent.irisPrimary,
  },
  cityBars: {
    gap: 9,
  },
  cityBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  cityNameGroup: {
    width: 66,
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
  },
  cityBarName: {
    fontFamily: soraFonts.uiMedium,
    fontSize: 12.5,
    color: soraInk.cedarInk,
  },
  cityBarCode: {
    fontFamily: soraFonts.monoRegular,
    fontSize: 9.5,
    color: soraInk.cedarMist,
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
    width: 20,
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
    gap: 6,
  },
  bentoEyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  bentoEyebrow: {
    fontFamily: soraFonts.uiMedium,
    fontSize: 11.5,
    color: soraInk.cedarMist,
  },
  bentoMain: {
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 13.5,
    lineHeight: 19,
    color: soraInk.cedarInk,
  },
  bentoMeta: {
    fontFamily: soraFonts.monoRegular,
    fontSize: 11.5,
    color: soraAccent.irisPrimary,
  },
  spineList: {
    gap: 2,
  },
  spineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 11,
  },
  spineRowBorder: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: soraCanvas.silverHairline,
  },
  spineDate: {
    width: 44,
    fontFamily: soraFonts.monoRegular,
    fontSize: 12,
    color: soraInk.cedarMist,
    fontVariant: ['tabular-nums'],
  },
  spineTextCol: {
    flex: 1,
    gap: 2,
  },
  spineTitle: {
    fontFamily: soraFonts.uiMedium,
    fontSize: 13.5,
    color: soraInk.cedarInk,
  },
  spineSub: {
    fontFamily: soraFonts.uiRegular,
    fontSize: 11.5,
    color: soraInk.cedarMist,
  },
  spineThumb: {
    width: 38,
    height: 38,
    borderRadius: 9,
  },
  spineStem: {
    width: 1.5,
    height: 22,
    borderRadius: 1,
    backgroundColor: soraCanvas.silverHairlineStrong,
  },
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
    gap: 2,
  },
  posterEyebrow: {
    fontFamily: soraFonts.monoMedium,
    fontSize: 9.5,
    letterSpacing: 0.4,
    color: soraInk.stageTertiary,
  },
  posterYear: {
    fontFamily: soraFonts.displayLight,
    fontSize: 54,
    lineHeight: 58,
    letterSpacing: -1.8,
    color: soraInk.stageIvory,
    fontVariant: ['tabular-nums'],
  },
  posterStatLine: {
    fontFamily: soraFonts.monoRegular,
    fontSize: 10.5,
    letterSpacing: 0.9,
    color: soraInk.stageTertiary,
    marginTop: 4,
  },
  posterMapFloat: {
    width: 112,
    height: 110,
    marginTop: -6,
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
    fontFamily: soraFonts.displayLight,
    fontSize: 18,
    letterSpacing: -0.3,
    fontVariant: ['tabular-nums'],
  },
  posterChapterRun: {
    fontFamily: soraFonts.monoMedium,
    fontSize: 10.5,
  },
  posterChapterRule: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
  },
  posterChapterCity: {
    fontFamily: soraFonts.monoRegular,
    fontSize: 10,
    letterSpacing: 0.3,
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
    width: 28,
    alignItems: 'center',
    paddingTop: 1,
    gap: 1,
  },
  posterDay: {
    fontFamily: soraFonts.monoMedium,
    fontSize: 13.5,
    fontVariant: ['tabular-nums'],
  },
  posterWeekday: {
    fontFamily: soraFonts.monoRegular,
    fontSize: 8.5,
    letterSpacing: 0.3,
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
    borderWidth: 1.4,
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
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 5,
    marginTop: 1,
  },
  posterDayPillText: {
    fontFamily: soraFonts.monoMedium,
    fontSize: 9.5,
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
    gap: 12,
  },
  posterFootVenue: {
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 12.5,
    color: soraInk.stageIvory,
  },
  posterFootMeta: {
    fontFamily: soraFonts.monoRegular,
    fontSize: 10.5,
    color: soraInk.stageMuted,
  },
  posterBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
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
  themePill: {
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: radii.pill,
  },
  themePillActive: {
    backgroundColor: soraCanvas.readingPaper,
  },
  themePillText: {
    fontFamily: soraFonts.uiMedium,
    fontSize: 12.5,
    color: soraInk.cedarSlate,
  },
  themePillTextActive: {
    fontFamily: soraFonts.uiSemiBold,
    color: soraInk.cedarInk,
  },
  copyIconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: soraCanvas.veilRecessed,
    alignItems: 'center',
    justifyContent: 'center',
  },
  exportBtnWrap: {
    flex: 1,
  },
});
