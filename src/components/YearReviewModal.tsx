import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Dimensions,
  Image,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg,
  {
  Circle,
  Defs,
  G,
  Path,
  RadialGradient,
  Rect,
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
  soraFonts,
  soraFixedStage,
  soraRadius,
  useSoraTheme,
  SoraTheme,
} from '../ui';
import { FullScreenModalHost } from './motion/FullScreenModalHost';
import { formatWeekdayJp, getJapanCurrentYear, parseDateParts } from '../utils/date';
import { copyText } from '../utils/clipboard';
import {
  exportYearReviewPoster,
  exportYearReviewPosterDeck,
  preparePosterDeckForX,
  preparePosterForX,
} from '../utils/posterExport';
import {
  PosterDeckPage,
  PosterFormatMode,
  PosterMonthGroup,
  buildPosterDeckPlan,
  buildPosterMonthGroups,
  dayDiffUtc,
} from '../utils/posterDeck';
import { buildYearReviewXShareText, openXIntentSync } from '../utils/xShare';
import { parseDisplayTitle } from '../utils/titleFormat';
import { formatVenueWithSmartCity } from '../utils/venueNormalize';
import {
  ReviewScope,
  buildYearReview,
  formatYearReviewShareText,
  getAvailableReviewYears,
} from '../utils/yearReview';
import * as haptics from '../utils/haptics';

type ReviewMode = 'chronicle' | 'poster';

const STARLIGHT_MICRO_STARS: readonly [number, number, number, number][] = [
  [26, 42, 1.2, 0.34], [74, 24, 0.9, 0.22], [148, 58, 1.3, 0.30],
  [212, 32, 0.9, 0.22], [296, 86, 1.4, 0.34], [332, 48, 0.9, 0.24],
  [62, 140, 0.9, 0.18], [182, 112, 1.0, 0.22], [280, 168, 0.9, 0.20],
  [34, 210, 1.0, 0.18], [318, 240, 1.1, 0.22], [92, 62, 0.8, 0.18],
  [250, 40, 1.2, 0.26], [168, 84, 0.8, 0.16],
];

const STARLIGHT_LOWER_STARS: readonly [number, number, number, number][] = [
  [0.16, 0.56, 0.9, 0.16], [0.88, 0.63, 1.0, 0.18],
  [0.11, 0.76, 1.1, 0.18], [0.79, 0.83, 0.9, 0.16],
  [0.32, 0.91, 1.0, 0.18], [0.91, 0.93, 0.8, 0.15],
];

const STARLIGHT_ARC_SPECS: readonly [number, number, number][] = [
  [118, 0.12, 0.8],
  [178, 0.085, 0.7],
  [248, 0.06, 0.6],
  [330, 0.04, 0.6],
  [425, 0.03, 0.6],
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
  const { theme } = useSoraTheme();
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
  const {
    scaleFactor,
    chinaRadialCx,
    chinaRadialCy,
    chinaRadialR,
  } = useMemo(() => {
    const [vx = 44, vy = 18, vw = 262, vh = 284] = viewBox
      .split(' ')
      .map(Number);
    return {
      scaleFactor: Math.max(1, vw / 280),
      chinaRadialCx: vx + vw * 0.44,
      chinaRadialCy: vy + vh * 0.54,
      chinaRadialR: Math.min(vw * 0.42, vh * 0.48),
    };
  }, [viewBox]);

  const hasOverseas = mapData.overseasPins.length > 0;
  const chinaGradId = dark
    ? 'soraChinaFadeDark'
    : onPaper
      ? 'soraChinaFadePaper'
      : 'soraChinaFadeSky';
  const chinaStrokeGradId = `${chinaGradId}Stroke`;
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
  const coastStrokeColor = dark ? '#D0E0F6' : '#4F606B';
  const coastStrokeOpacity = dark ? 0.24 : onPaper ? 0.24 : 0.2;
  const coastStroke = dark
    ? 'rgba(208, 224, 246, 0.24)'
    : onPaper
      ? 'rgba(79, 96, 107, 0.24)'
      : 'rgba(79, 96, 107, 0.20)';
  const arcStroke = dark
    ? 'rgba(184, 198, 216, 0.34)'
    : 'rgba(95, 78, 148, 0.30)';
  const starColor = dark ? soraFixedStage.accentLuminous : theme.color.semantic.accent;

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
          <RadialGradient
            id={chinaGradId}
            gradientUnits="userSpaceOnUse"
            cx={chinaRadialCx}
            cy={chinaRadialCy}
            r={chinaRadialR}
          >
            <Stop
              offset="0%"
              stopColor={landStopColor}
              stopOpacity={landStopPeak}
            />
            <Stop
              offset="58%"
              stopColor={landStopColor}
              stopOpacity={landStopPeak * 0.65}
            />
            <Stop offset="95%" stopColor={landStopColor} stopOpacity={0} />
            <Stop offset="100%" stopColor={landStopColor} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient
            id={chinaStrokeGradId}
            gradientUnits="userSpaceOnUse"
            cx={chinaRadialCx}
            cy={chinaRadialCy}
            r={chinaRadialR}
          >
            <Stop
              offset="0%"
              stopColor={coastStrokeColor}
              stopOpacity={coastStrokeOpacity}
            />
            <Stop
              offset="60%"
              stopColor={coastStrokeColor}
              stopOpacity={coastStrokeOpacity * 0.78}
            />
            <Stop offset="95%" stopColor={coastStrokeColor} stopOpacity={0} />
            <Stop offset="100%" stopColor={coastStrokeColor} stopOpacity={0} />
          </RadialGradient>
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
            stroke={`url(#${chinaStrokeGradId})`}
            strokeWidth={0.95 * scaleFactor}
            strokeLinecap="round"
          />
          <Path
            d={EAST_ASIA_PATHS.korea}
            fill={islandFill}
            stroke={islandStroke}
            strokeOpacity={0.62}
            strokeWidth={0.8 * scaleFactor}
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
              stroke={dark ? soraFixedStage.base : '#FFFFFF'}
              strokeWidth={1.2 * scaleFactor}
            />
          </G>
        );
      })}
    </Svg>
  );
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
  const { theme } = useSoraTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const insets = useSafeAreaInsets();
  const fallbackYear = getJapanCurrentYear();

  const availableYears = useMemo(
    () => getAvailableReviewYears(attendedEvents),
    [attendedEvents]
  );

  const [scope, setScope] = useState<ReviewScope>(
    initialScope ?? availableYears[0] ?? fallbackYear
  );
  const [mode, setMode] = useState<ReviewMode>('chronicle');
  const [selectedPhotoUri, setSelectedPhotoUri] = useState<string | null>(null);
  const [customPhotoUri, setCustomPhotoUri] = useState<string | null>(null);
  const [photoStripOpen, setPhotoStripOpen] = useState(false);
  const [yearPickerOpen, setYearPickerOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [exported, setExported] = useState(false);
  const [posterFormat, setPosterFormat] = useState<PosterFormatMode>('deck');
  const [activeDeckPage, setActiveDeckPage] = useState(0);
  const [deckViewportW, setDeckViewportW] = useState(() =>
    Dimensions.get('window').width
  );
  const [posterSize, setPosterSize] = useState({ width: 0, height: 0 });

  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const exportTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const posterCaptureRef = useRef<React.ComponentRef<typeof View> | null>(null);
  const deckPageRefs = useRef<(React.ComponentRef<typeof View> | null)[]>([]);
  const deckScrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const wasVisibleRef = useRef(false);

  useEffect(() => {
    const justOpened = visible && !wasVisibleRef.current;
    wasVisibleRef.current = visible;

    if (justOpened) {
      const nextScope =
        initialScope !== undefined
          ? initialScope
          : availableYears[0] ?? fallbackYear;
      setScope(nextScope);
      setMode('chronicle');
      setPosterFormat('deck');
      setActiveDeckPage(0);
      setPhotoStripOpen(false);
      setYearPickerOpen(false);
      setCopied(false);
    }
  }, [availableYears, fallbackYear, initialScope, visible]);

  useEffect(() => {
    setActiveDeckPage(0);
    deckScrollRef.current?.scrollTo({ x: 0, animated: false });
  }, [scope, selectedPhotoUri]);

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

  const availableCoverPhotos = useMemo(() => {
    const seen = new Set<string>();
    const list: { id: string; uri: string; title: string }[] = [];
    const pushIf = (ev: EventItem) => {
      if (!ev.photoUri || seen.has(ev.photoUri)) return;
      seen.add(ev.photoUri);
      list.push({ id: ev.id, uri: ev.photoUri, title: ev.title });
    };
    const scopedSorted = [...mapScopedEvents].sort((a, b) =>
      b.date.localeCompare(a.date)
    );
    const allSorted = [...attendedEvents].sort((a, b) =>
      b.date.localeCompare(a.date)
    );
    scopedSorted.forEach(pushIf);
    allSorted.forEach(pushIf);
    return list;
  }, [attendedEvents, mapScopedEvents]);

  const handlePickPosterPhoto = async () => {
    haptics.selection();
    try {
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.85,
      });
      if (!res.canceled && res.assets[0]?.uri) {
        setCustomPhotoUri(res.assets[0].uri);
        setSelectedPhotoUri(res.assets[0].uri);
      }
    } catch {
      onShowToast?.('暂无法读取相册');
    }
  };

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

  const posterMonthGroups = useMemo<PosterMonthGroup[]>(
    () =>
      buildPosterMonthGroups(
        summary.chronicleEvents,
        summary.peakMonths,
        summary.peakMonthCount,
        fallbackYear
      ),
    [fallbackYear, summary.chronicleEvents, summary.peakMonthCount, summary.peakMonths]
  );

  const deckPlan = useMemo(
    () =>
      buildPosterDeckPlan(
        posterMonthGroups,
        summary.totalEvents,
        scope,
        Boolean(selectedPhotoUri)
      ),
    [posterMonthGroups, scope, selectedPhotoUri, summary.totalEvents]
  );
  const useDeckView = posterFormat === 'deck' || !deckPlan.isMultiPage;
  const deckCardW = Math.min(350, Math.max(300, deckViewportW - 40));
  const deckCardH = Math.round((deckCardW * 4) / 3);
  const deckGap = 14;
  const deckSnapInterval = deckCardW + deckGap;
  const deckSidePad = Math.max(16, Math.round((deckViewportW - deckCardW) / 2));

  const runMonths = useMemo(
    () => posterMonthGroups.filter((g) => g.runDays >= 2).map((g) => g.month),
    [posterMonthGroups]
  );

  const handleExportPoster = async () => {
    if (useDeckView) {
      const { result, count } = await exportYearReviewPosterDeck(
        summary,
        mapScopedEvents,
        deckPageRefs.current.slice(0, deckPlan.pages.length),
        selectedPhotoUri ?? undefined
      );
      if (result === 'saved_gallery') {
        haptics.notifySuccess();
        setExported(true);
        onShowToast?.(
          count > 1
            ? `已按序保存 ${count} 张海报（01–${String(count).padStart(2, '0')}）`
            : '海报已保存到相册'
        );
        if (exportTimerRef.current) clearTimeout(exportTimerRef.current);
        exportTimerRef.current = setTimeout(() => setExported(false), 1800);
      } else if (result === 'downloaded') {
        haptics.notifySuccess();
        setExported(true);
        onShowToast?.(count > 1 ? `已保存 ${count} 张高清 PNG` : '已保存 PNG');
        if (exportTimerRef.current) clearTimeout(exportTimerRef.current);
        exportTimerRef.current = setTimeout(() => setExported(false), 1800);
      } else if (result === 'denied') {
        onShowToast?.('请在系统设置中允许保存图片');
      } else if (result === 'shared') {
        haptics.notifySuccess();
      } else if (result === 'copied') {
        haptics.notifySuccess();
        onShowToast?.('已复制摘要');
      } else {
        onShowToast?.('导出失败');
      }
      return;
    }

    const result = await exportYearReviewPoster(
      summary,
      mapScopedEvents,
      posterCaptureRef,
      selectedPhotoUri ?? undefined
    );
    if (result === 'saved_gallery') {
      haptics.notifySuccess();
      setExported(true);
      onShowToast?.('海报已保存到相册');
      if (exportTimerRef.current) clearTimeout(exportTimerRef.current);
      exportTimerRef.current = setTimeout(() => setExported(false), 1800);
    } else if (result === 'downloaded') {
      haptics.notifySuccess();
      setExported(true);
      onShowToast?.('已保存 PNG');
      if (exportTimerRef.current) clearTimeout(exportTimerRef.current);
      exportTimerRef.current = setTimeout(() => setExported(false), 1800);
    } else if (result === 'denied') {
      onShowToast?.('请在系统设置中允许保存图片');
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

    const reportOutcome = (opened: boolean, imgState: string, count: number) => {
      if (!opened) {
        void copyText(shareText).then((ok) => {
          onShowToast?.(ok ? '已复制文案，请在 X 粘贴' : '暂时无法打开 X');
        });
        return;
      }
      if (imgState === 'copied_image') {
        onShowToast?.('海报已复制，到 X 粘贴即可');
      } else if (imgState === 'saved_gallery') {
        onShowToast?.(
          count > 1
            ? `已按序存 ${count} 张图，进 X 从左往右选即可`
            : '海报已存相册，可在 X 附图'
        );
      } else if (imgState === 'downloaded') {
        onShowToast?.(
          count > 1
            ? `已保存 ${count} 张高清 PNG，可一次发 X`
            : '海报已保存，可在 X 附图'
        );
      }
    };

    if (Platform.OS === 'web') {
      // Open X synchronously inside click handler to avoid browser popup blockers
      const opened = openXIntentSync(shareText);
      if (useDeckView) {
        void preparePosterDeckForX(
          summary,
          mapScopedEvents,
          deckPageRefs.current.slice(0, deckPlan.pages.length),
          selectedPhotoUri ?? undefined
        ).then(({ result, count }) => reportOutcome(opened, result, count));
      } else {
        void preparePosterForX(
          summary,
          mapScopedEvents,
          posterCaptureRef,
          selectedPhotoUri ?? undefined
        ).then((imgState) => reportOutcome(opened, imgState, 1));
      }
      return;
    }

    // Native (Android/iOS): capture & reverse-save BEFORE launching X intent (no background race!)
    void (async () => {
      if (useDeckView) {
        const { result, count } = await preparePosterDeckForX(
          summary,
          mapScopedEvents,
          deckPageRefs.current.slice(0, deckPlan.pages.length),
          selectedPhotoUri ?? undefined
        );
        const opened = openXIntentSync(shareText);
        reportOutcome(opened, result, count);
      } else {
        const imgState = await preparePosterForX(
          summary,
          mapScopedEvents,
          posterCaptureRef,
          selectedPhotoUri ?? undefined
        );
        const opened = openXIntentSync(shareText);
        reportOutcome(opened, imgState, 1);
      }
    })();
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

  const yearDisplay = scope === 'all' ? 'ALL' : String(scope);
  const hasMultipleYears = yearChipOptions.length >= 2;
  const maxCityCount = Math.max(1, summary.cityBreakdown[0]?.count ?? 1);
  const topVenue = summary.topVenues[0] ?? null;
  const topSeries = summary.seriesAffinity[0] ?? null;
  const streakDays = summary.longestStreak?.days ?? 0;
  const hasPosterPhoto = Boolean(selectedPhotoUri);

  return (
    <FullScreenModalHost
      visible={visible}
      variant="depth"
      zIndex={40}
      backgroundColor={theme.color.bg.surface.base}
      paddingTop={insets.top}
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
                    color={theme.color.text.primary}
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
                  color={theme.color.text.secondary}
                />
              ) : null}
            </Pressable>
          </View>

          <View style={styles.topRight}>
            {mode === 'poster' && deckPlan.isMultiPage ? (
              <View style={styles.themeToggle}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="套卡模式"
                  accessibilityState={{ selected: posterFormat === 'deck' }}
                  onPress={() => {
                    haptics.selection();
                    setPosterFormat('deck');
                  }}
                  style={[
                    styles.themeIconPill,
                    posterFormat === 'deck' && styles.themePillActive,
                  ]}
                >
                  <AppIcon
                    name="deck"
                    size={15.5}
                    color={
                      posterFormat === 'deck'
                        ? theme.color.text.primary
                        : theme.color.text.tertiary
                    }
                    active={posterFormat === 'deck'}
                  />
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="长图模式"
                  accessibilityState={{ selected: posterFormat === 'long' }}
                  onPress={() => {
                    haptics.selection();
                    setPosterFormat('long');
                  }}
                  style={[
                    styles.themeIconPill,
                    posterFormat === 'long' && styles.themePillActive,
                  ]}
                >
                  <AppIcon
                    name="scroll"
                    size={15.5}
                    color={
                      posterFormat === 'long'
                        ? theme.color.text.primary
                        : theme.color.text.tertiary
                    }
                    active={posterFormat === 'long'}
                  />
                </Pressable>
              </View>
            ) : null}
            {mode === 'chronicle' && summary.totalEvents > 0 ? (
              <GlassIconButton
                variant="light"
                size={34}
                iconSize={15.5}
                icon="share"
                iconColor={theme.color.text.primary}
                accessibilityLabel="打开海报预览"
                onPress={() => {
                  haptics.selection();
                  setMode('poster');
                }}
              />
            ) : null}
            {mode !== 'poster' ? (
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
                <AppIcon name="close" size={16} color={theme.color.text.primary} />
              </Pressable>
            ) : null}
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
            <SoraCard material="elevated" style={styles.emptyCard}>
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
                    color={soraFixedStage.inkPrimary}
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
              <SoraCard material="elevated" style={styles.starScoreCard}>
                <View style={styles.cardTopMeta}>
                  <View style={styles.inlineIconStat}>
                    <AppIcon name="ticket" size={14} color={theme.color.text.primary} />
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
              <SoraCard material="elevated" style={styles.sectionCard}>
                <View style={styles.miniMapBox}>
                  <SoraMiniMap events={mapScopedEvents} />
                  <View style={styles.mapPinOverlay}>
                    <AppIcon name="location" size={13} color={theme.color.text.primary} />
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
                    <AppIcon name="expand" size={13.5} color={theme.color.text.primary} />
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
                                    ? theme.color.semantic.accent
                                    : theme.color.icon.muted,
                              },
                            ]}
                          />
                        </View>
                        <Text style={styles.cityBarVal}>{c.count}</Text>
                      </View>
                    );
                  })}
                  {summary.cityBreakdown.length > 6 ? (() => {
                    const extraCities = summary.cityBreakdown.slice(6);
                    const extraSum = extraCities.reduce((s, x) => s + x.count, 0);
                    const pct = Math.max(8, Math.round((extraSum / maxCityCount) * 100));
                    return (
                      <View style={styles.cityBarRow}>
                        <Text numberOfLines={1} style={styles.cityBarName}>
                          {`其他 +${extraCities.length}`}
                        </Text>
                        <View style={styles.cityTrack}>
                          <View
                            style={[
                              styles.cityFill,
                              {
                                width: `${pct}%`,
                                backgroundColor: theme.color.divider.hairline.strong,
                              },
                            ]}
                          />
                        </View>
                        <Text style={styles.cityBarVal}>{extraSum}</Text>
                      </View>
                    );
                  })() : null}
                </View>
              </SoraCard>

              {/* Twin Read-Only Stat Tiles (raisedTint distinguishes from clickable cards) */}
              <View style={styles.bentoRow}>
                <SoraCard material="raisedTint" style={styles.bentoCell}>
                  <AppIcon name="location" size={15} color={theme.color.text.secondary} />
                  <Text
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.85}
                    style={styles.bentoMain}
                  >
                    {topVenue ? topVenue.venue : summary.topCity ?? '—'}
                  </Text>
                  {topVenue ? (
                    <Text style={styles.bentoMeta}>{`×${topVenue.count}`}</Text>
                  ) : null}
                </SoraCard>

                <SoraCard material="raisedTint" style={styles.bentoCell}>
                  <SoraStarMark size={14} color={theme.color.semantic.accent} />
                  <Text
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.85}
                    style={styles.bentoMain}
                  >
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
                    soraFixedStage.deepEdge,
                    '#1D253E',
                    soraFixedStage.horizon,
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
                          color={soraFixedStage.inkTertiary}
                        />
                        <Text style={styles.previewStatNum}>
                          {summary.totalEvents}
                        </Text>
                        <Text style={styles.previewStatSep}>·</Text>
                        <AppIcon
                          name="location"
                          size={10.5}
                          color={soraFixedStage.inkTertiary}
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
                          name="expand"
                          size={13}
                          color={soraFixedStage.inkPrimary}
                        />
                      </View>
                    </View>
                  </View>

                  <View style={styles.previewRule} />

                  <View style={styles.previewCatalogList}>
                    {[...summary.chronicleEvents].slice(-3).reverse().map((item) => {
                      const dp = parseDateParts(item.event.date);
                      const mmdd = dp
                        ? scope === 'all'
                          ? `${String(dp.year).slice(-2)}.${String(dp.month).padStart(2, '0')}.${String(dp.day).padStart(2, '0')}`
                          : `${String(dp.month).padStart(2, '0')}.${String(dp.day).padStart(2, '0')}`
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

            {/* VIEW 2: Starlight Meridian — Default 3:4 Deck (1–4 cards for X) + Optional Long Scroll */}
            <View
              style={mode === 'poster' ? styles.flex1 : styles.hiddenTab}
              onLayout={(e) => {
                const w = Math.round(e.nativeEvent.layout.width);
                if (w >= 280 && Math.abs(w - deckViewportW) >= 2) {
                  setDeckViewportW(w);
                }
              }}
            >
              {useDeckView ? (
                <ScrollView
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={[
                    styles.deckOuterScroll,
                    {
                      paddingBottom:
                        Math.max(insets.bottom, 16) + (photoStripOpen ? 148 : 88),
                    },
                  ]}
                >
                  <ScrollView
                    ref={deckScrollRef}
                    horizontal
                    style={{ width: deckViewportW, flexGrow: 0 }}
                    showsHorizontalScrollIndicator={false}
                    snapToInterval={deckSnapInterval}
                    decelerationRate="fast"
                    disableIntervalMomentum
                    contentContainerStyle={{
                      paddingHorizontal: deckSidePad,
                      gap: deckGap,
                      alignItems: 'center',
                    }}
                    onScroll={(e) => {
                      const x = e.nativeEvent.contentOffset.x;
                      const idx = Math.max(
                        0,
                        Math.min(
                          deckPlan.pages.length - 1,
                          Math.round(x / deckSnapInterval)
                        )
                      );
                      if (idx !== activeDeckPage) setActiveDeckPage(idx);
                    }}
                    scrollEventThrottle={32}
                    onMomentumScrollEnd={(e) => {
                      const x = e.nativeEvent.contentOffset.x;
                      const idx = Math.max(
                        0,
                        Math.min(
                          deckPlan.pages.length - 1,
                          Math.round(x / deckSnapInterval)
                        )
                      );
                      setActiveDeckPage(idx);
                    }}
                  >
                    {deckPlan.pages.map((page: PosterDeckPage, pageIdx: number) => {
                      const isCover =
                        page.kind === 'cover' || page.kind === 'combined';
                      const gradIdPrefix = `dk-${pageIdx}`;
                      const bgScale = deckCardW / 350;
                      const arcCx = deckCardW * 0.81;
                      const arcCy = deckCardH * (isCover ? 0.18 : 0.12);
                      const arcSpecs = isCover
                        ? hasPosterPhoto
                          ? STARLIGHT_ARC_SPECS.slice(2)
                          : STARLIGHT_ARC_SPECS
                        : STARLIGHT_ARC_SPECS.slice(2);
                      const cardDensity = page.density;
                      const isDense = cardDensity === 'dense';
                      const isCompact = cardDensity === 'compact';

                      return (
                        <View
                          key={`deck-page-${pageIdx}`}
                          accessibilityLabel={`星夜画册第 ${pageIdx + 1} 页`}
                          ref={(node) => {
                            deckPageRefs.current[pageIdx] = node;
                          }}
                          collapsable={false}
                          style={{
                            width: deckCardW,
                            height: deckCardH,
                            borderRadius: soraRadius.lg,
                            overflow: 'hidden',
                            backgroundColor: '#0F141F',
                          }}
                        >
                          <LinearGradient
                            colors={
                              isCover && hasPosterPhoto
                                ? ['#0F141F', '#0F141F', '#182032', '#1E253D']
                                : ['#0F141F', '#182032', '#1E253D']
                            }
                            locations={
                              isCover && hasPosterPhoto
                                ? [0, 0.48, 0.74, 1]
                                : [0, 0.52, 1]
                            }
                            start={{ x: 0, y: 0 }}
                            end={{ x: 0.45, y: 1 }}
                            style={[
                              styles.deckCardCanvas,
                              {
                                paddingHorizontal: 15,
                                paddingVertical: 15,
                              },
                            ]}
                          >
                            <Svg
                              width={deckCardW}
                              height={deckCardH}
                              viewBox={`0 0 ${deckCardW} ${deckCardH}`}
                              pointerEvents="none"
                              style={StyleSheet.absoluteFill}
                            >
                              <Defs>
                                {!(isCover && hasPosterPhoto) ? (
                                  <RadialGradient
                                    id={`${gradIdPrefix}-iris`}
                                    gradientUnits="userSpaceOnUse"
                                    cx={deckCardW * 0.82}
                                    cy={deckCardH * (isCover ? 0.16 : 0.08)}
                                    r={deckCardW * (isCover ? 0.65 : 0.55)}
                                  >
                                    <Stop
                                      offset="0%"
                                      stopColor="#6B51B8"
                                      stopOpacity={isCover ? '0.36' : '0.18'}
                                    />
                                    <Stop
                                      offset="55%"
                                      stopColor="#45357E"
                                      stopOpacity={isCover ? '0.14' : '0.07'}
                                    />
                                    <Stop
                                      offset="100%"
                                      stopColor="#0F141F"
                                      stopOpacity="0"
                                    />
                                  </RadialGradient>
                                ) : null}
                                <RadialGradient
                                  id={`${gradIdPrefix}-warm`}
                                  gradientUnits="userSpaceOnUse"
                                  cx={deckCardW * 0.14}
                                  cy={deckCardH * 0.92}
                                  r={deckCardW * 0.65}
                                >
                                  <Stop
                                    offset="0%"
                                    stopColor="#A85722"
                                    stopOpacity={isCover ? '0.20' : '0.13'}
                                  />
                                  <Stop
                                    offset="55%"
                                    stopColor="#6A381D"
                                    stopOpacity={isCover ? '0.07' : '0.04'}
                                  />
                                  <Stop
                                    offset="100%"
                                    stopColor="#1E253D"
                                    stopOpacity="0"
                                  />
                                </RadialGradient>
                              </Defs>
                              {!(isCover && hasPosterPhoto) ? (
                                <Rect
                                  x={0}
                                  y={0}
                                  width={deckCardW}
                                  height={deckCardH}
                                  fill={`url(#${gradIdPrefix}-iris)`}
                                />
                              ) : null}
                              <Rect
                                x={0}
                                y={0}
                                width={deckCardW}
                                height={deckCardH}
                                fill={`url(#${gradIdPrefix}-warm)`}
                              />
                              {arcSpecs.map(([r, op, sw]) => (
                                <Circle
                                  key={r}
                                  cx={arcCx}
                                  cy={arcCy}
                                  r={r * bgScale}
                                  fill="none"
                                  stroke="#D6C6FE"
                                  strokeOpacity={
                                    isCover && !hasPosterPhoto ? op : op * 0.55
                                  }
                                  strokeWidth={sw}
                                />
                              ))}
                              {STARLIGHT_LOWER_STARS.map(([fx, fy, sr, so], i) => (
                                <Circle
                                  key={`dl-${i}`}
                                  cx={fx * deckCardW}
                                  cy={fy * deckCardH}
                                  r={sr * bgScale}
                                  fill="#E8EFF8"
                                  opacity={so}
                                />
                              ))}
                              {!hasPosterPhoto
                                ? STARLIGHT_MICRO_STARS.slice(0, 6).map(
                                    ([sx, sy, sr, so], i) => (
                                      <Circle
                                        key={`du-${i}`}
                                        cx={sx * bgScale}
                                        cy={sy * bgScale * 0.85}
                                        r={sr * bgScale}
                                        fill="#E8EFF8"
                                        opacity={so * (isCover ? 1 : 0.6)}
                                      />
                                    )
                                  )
                                : null}
                            </Svg>

                            {isCover && selectedPhotoUri ? (
                              <View
                                pointerEvents="none"
                                style={[
                                  styles.deckPhotoBanner,
                                  { height: Math.round(deckCardH * 0.5) },
                                ]}
                              >
                                <Image
                                  source={{ uri: selectedPhotoUri }}
                                  resizeMode="cover"
                                  style={StyleSheet.absoluteFill}
                                />
                                <LinearGradient
                                  colors={[
                                    'rgba(15, 20, 31, 0.44)',
                                    'rgba(15, 20, 31, 0.16)',
                                    'rgba(15, 20, 31, 0.48)',
                                    'rgba(15, 20, 31, 0.92)',
                                    '#0F141F',
                                  ]}
                                  locations={[0, 0.28, 0.62, 0.9, 1]}
                                  style={StyleSheet.absoluteFill}
                                />
                              </View>
                            ) : null}

                            {/* Card Body */}
                            {page.kind === 'cover' ? (
                              <View style={styles.deckCoverBody}>
                                <View
                                  style={[
                                    styles.deckCoverMast,
                                    hasPosterPhoto && {
                                      marginTop: Math.round(deckCardH * 0.34),
                                    },
                                  ]}
                                >
                                  <Text
                                    style={[
                                      styles.deckCoverYear,
                                      hasPosterPhoto && {
                                        fontSize: 52,
                                        lineHeight: 56,
                                        fontFamily: soraFonts.displayRegular,
                                      },
                                    ]}
                                  >
                                    {yearDisplay}
                                  </Text>
                                  <View style={styles.posterBareStats}>
                                    <View style={styles.posterStatPair}>
                                      <AppIcon
                                        name="ticket"
                                        size={12.5}
                                        color={soraFixedStage.inkTertiary}
                                      />
                                      <Text style={styles.posterStatNum}>
                                        {summary.totalEvents}
                                      </Text>
                                    </View>
                                    <Text style={styles.posterStatSep}>·</Text>
                                    <View style={styles.posterStatPair}>
                                      <AppIcon
                                        name="location"
                                        size={12.5}
                                        color={soraFixedStage.inkTertiary}
                                      />
                                      <Text style={styles.posterStatNum}>
                                        {summary.cityBreakdown.length}
                                      </Text>
                                    </View>
                                  </View>
                                </View>

                                {!hasPosterPhoto ? (
                                  <View style={styles.deckCoverMapWrap}>
                                    <SoraMiniMap events={mapScopedEvents} dark />
                                  </View>
                                ) : (
                                  <View style={styles.flex1} />
                                )}

                                <View style={styles.deckCoverBottom}>
                                  <SoraDiamondRule
                                    dark
                                    style={{ marginBottom: 10 }}
                                  />
                                  <SoraStarScore
                                    monthlyCounts={summary.monthlyCounts}
                                    runMonths={runMonths}
                                    peakMonths={summary.peakMonths}
                                    dark
                                    compact
                                  />
                                </View>
                              </View>
                            ) : page.kind === 'combined' ? (
                              <View style={styles.deckManifestBody}>
                                <View style={styles.deckCombinedMast}>
                                  <View style={{ gap: 4 }}>
                                    <Text style={styles.deckCombinedYear}>
                                      {yearDisplay}
                                    </Text>
                                    <View style={styles.posterBareStats}>
                                      <View style={styles.posterStatPair}>
                                        <AppIcon
                                          name="ticket"
                                          size={12}
                                          color={soraFixedStage.inkTertiary}
                                        />
                                        <Text style={styles.posterStatNum}>
                                          {summary.totalEvents}
                                        </Text>
                                      </View>
                                      <Text style={styles.posterStatSep}>·</Text>
                                      <View style={styles.posterStatPair}>
                                        <AppIcon
                                          name="location"
                                          size={12}
                                          color={soraFixedStage.inkTertiary}
                                        />
                                        <Text style={styles.posterStatNum}>
                                          {summary.cityBreakdown.length}
                                        </Text>
                                      </View>
                                    </View>
                                  </View>
                                  {!hasPosterPhoto ? (
                                    <View style={styles.deckCombinedMap}>
                                      <SoraMiniMap events={mapScopedEvents} dark />
                                    </View>
                                  ) : null}
                                </View>

                                <SoraStarScore
                                  monthlyCounts={summary.monthlyCounts}
                                  runMonths={runMonths}
                                  peakMonths={summary.peakMonths}
                                  dark
                                  compact
                                />

                                <View style={{ gap: 6, marginTop: 6 }}>
                                  {page.groups.map((grp) => {
                                    const isRunMonth = grp.runDays >= 2;
                                    const accent = soraFixedStage.accentLuminous;
                                    const muted = soraFixedStage.inkTertiary;
                                    const ruleCol = 'rgba(206,222,245,0.16)';
                                    const threadCol = 'rgba(158, 143, 255, 0.56)';
                                    const stemCol = 'rgba(206, 222, 245, 0.20)';
                                    return (
                                      <View key={grp.key} style={{ gap: 2 }}>
                                        <View style={styles.deckChapterHead}>
                                          <Text
                                            style={[
                                              styles.deckChapterMonth,
                                              scope === 'all' && { width: 52 },
                                              {
                                                color: isRunMonth
                                                  ? accent
                                                  : soraFixedStage.inkSecondary,
                                              },
                                            ]}
                                          >
                                            {scope === 'all'
                                              ? `${grp.year}.${String(grp.month).padStart(2, '0')}`
                                              : String(grp.month).padStart(2, '0')}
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
                                        </View>
                                        {grp.items.map((it, idx) => {
                                          const dd =
                                            it.monthDay.split('/')[1] ?? it.monthDay;
                                          const wkJp = formatWeekdayJp(it.date);
                                          const parsed = parseDisplayTitle(it.event.title);
                                          const badgeStr = parsed.badge
                                            ? parsed.badge.replace(/ · .*/, '')
                                            : '';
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
                                              style={styles.deckRowCompact}
                                            >
                                              <View style={styles.deckDayCol}>
                                                <Text style={styles.deckDayText}>
                                                  {dd}
                                                </Text>
                                                <Text style={styles.deckWkText}>
                                                  {wkJp}
                                                </Text>
                                              </View>
                                              <View style={styles.deckThreadCol}>
                                                <View
                                                  style={[
                                                    styles.deckSoloStem,
                                                    { backgroundColor: stemCol },
                                                  ]}
                                                />
                                              </View>
                                              <View style={styles.deckEntryBody}>
                                                <Text
                                                  numberOfLines={2}
                                                  style={styles.deckTitleCompact}
                                                >
                                                  {parsed.primary}
                                                </Text>
                                                {badgeStr || subLine ? (
                                                  <View style={styles.deckMetaLine}>
                                                    {badgeStr ? (
                                                      <View
                                                        style={[
                                                          styles.deckBadge,
                                                          {
                                                            borderColor:
                                                              'rgba(158, 143, 255, 0.36)',
                                                            backgroundColor:
                                                              'rgba(158, 143, 255, 0.08)',
                                                          },
                                                        ]}
                                                      >
                                                        <Text
                                                          style={[
                                                            styles.deckBadgeText,
                                                            { color: accent },
                                                          ]}
                                                        >
                                                          {badgeStr}
                                                        </Text>
                                                      </View>
                                                    ) : null}
                                                    {subLine ? (
                                                      <Text
                                                        numberOfLines={1}
                                                        style={[
                                                          styles.deckSubCompact,
                                                          { color: muted, flex: 1 },
                                                        ]}
                                                      >
                                                        {subLine}
                                                      </Text>
                                                    ) : null}
                                                  </View>
                                                ) : null}
                                                {it.venue ? (
                                                  <Text
                                                    numberOfLines={1}
                                                    style={styles.deckVenueText}
                                                  >
                                                    {formatVenueWithSmartCity(
                                                      it.venue,
                                                      it.cityLabel
                                                    )}
                                                  </Text>
                                                ) : null}
                                              </View>
                                              {idx < grp.items.length - 1 ? null : null}
                                            </Pressable>
                                          );
                                        })}
                                      </View>
                                    );
                                  })}
                                </View>
                              </View>
                            ) : (
                              <View style={styles.deckManifestBody}>
                                {/* Minimalist Manifest Header */}
                                <View style={styles.deckManifestHeader}>
                                  <Text style={styles.deckHeaderYear}>
                                    {yearDisplay}
                                  </Text>
                                  <Text style={styles.deckHeaderRange}>
                                    {page.monthRangeLabel}
                                  </Text>
                                </View>

                                {/* Whole-Month Entries */}
                                <View
                                  style={[
                                    styles.deckGroupsWrap,
                                    {
                                      gap: isDense
                                        ? 4
                                        : isCompact
                                          ? page.groups.length <= 2
                                            ? 12
                                            : 6
                                          : 8,
                                    },
                                  ]}
                                >
                                  {page.groups.map((grp) => {
                                    const isRunMonth = grp.runDays >= 2;
                                    const accent = soraFixedStage.accentLuminous;
                                    const muted = soraFixedStage.inkTertiary;
                                    const ruleCol = 'rgba(206,222,245,0.16)';
                                    const threadCol = 'rgba(158, 143, 255, 0.56)';
                                    const stemCol = 'rgba(206, 222, 245, 0.20)';

                                    return (
                                      <View key={grp.key}>
                                        <View style={styles.deckChapterHead}>
                                          <Text
                                            style={[
                                              isDense
                                                ? styles.deckChapterMonthDense
                                                : styles.deckChapterMonth,
                                              scope === 'all' && { width: 52 },
                                              {
                                                color: isRunMonth
                                                  ? accent
                                                  : soraFixedStage.inkSecondary,
                                              },
                                            ]}
                                          >
                                            {scope === 'all'
                                              ? `${grp.year}.${String(grp.month).padStart(2, '0')}`
                                              : String(grp.month).padStart(2, '0')}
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
                                        </View>

                                        {grp.items.map((it, idx) => {
                                          const dd =
                                            it.monthDay.split('/')[1] ?? it.monthDay;
                                          const wkJp = formatWeekdayJp(it.date);
                                          const parsed = parseDisplayTitle(it.event.title);
                                          const isInRun = grp.inRun.has(idx);
                                          const connectedPrev =
                                            idx > 0 &&
                                            isInRun &&
                                            grp.inRun.has(idx - 1) &&
                                            dayDiffUtc(grp.items[idx - 1].date, it.date) <=
                                              3;
                                          const connectedNext =
                                            idx < grp.items.length - 1 &&
                                            isInRun &&
                                            grp.inRun.has(idx + 1) &&
                                            dayDiffUtc(it.date, grp.items[idx + 1].date) <=
                                              3;
                                          const badgeStr = isDense
                                            ? ''
                                            : parsed.badge
                                              ? parsed.badge.replace(/ · .*/, '')
                                              : '';
                                          const subLine = isDense
                                            ? ''
                                            : [
                                                parsed.secondary,
                                                grp.cities.length > 2
                                                  ? it.cityLabel
                                                  : null,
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
                                                isDense
                                                  ? styles.deckRowDense
                                                  : isCompact
                                                    ? styles.deckRowCompact
                                                    : styles.deckRowNormal,
                                                !connectedNext &&
                                                  idx < grp.items.length - 1 && {
                                                    borderBottomWidth:
                                                      StyleSheet.hairlineWidth,
                                                    borderBottomColor:
                                                      'rgba(206,222,245,0.08)',
                                                  },
                                              ]}
                                            >
                                              <View style={styles.deckDayCol}>
                                                <Text
                                                  style={
                                                    isDense || isCompact
                                                      ? styles.deckDayText
                                                      : styles.deckDayTextNormal
                                                  }
                                                >
                                                  {dd}
                                                </Text>
                                                <Text style={styles.deckWkText}>
                                                  {wkJp}
                                                </Text>
                                              </View>

                                              <View style={styles.deckThreadCol}>
                                                {connectedPrev ? (
                                                  <View
                                                    style={[
                                                      styles.deckThreadTop,
                                                      { backgroundColor: threadCol },
                                                    ]}
                                                  />
                                                ) : null}
                                                {connectedNext ? (
                                                  <View
                                                    style={[
                                                      styles.deckThreadBot,
                                                      { backgroundColor: threadCol },
                                                    ]}
                                                  />
                                                ) : null}
                                                {isInRun ? (
                                                  <View
                                                    style={[
                                                      styles.deckRunDot,
                                                      { backgroundColor: accent },
                                                    ]}
                                                  />
                                                ) : (
                                                  <View
                                                    style={[
                                                      styles.deckSoloStem,
                                                      { backgroundColor: stemCol },
                                                    ]}
                                                  />
                                                )}
                                              </View>

                                              <View style={styles.deckEntryBody}>
                                                <Text
                                                  numberOfLines={isDense ? 1 : 2}
                                                  style={
                                                    isDense
                                                      ? styles.deckTitleDense
                                                      : isCompact
                                                        ? styles.deckTitleCompact
                                                        : styles.deckTitleNormal
                                                  }
                                                >
                                                  {parsed.primary}
                                                </Text>
                                                {badgeStr || subLine ? (
                                                  <View style={styles.deckMetaLine}>
                                                    {badgeStr ? (
                                                      <View
                                                        style={[
                                                          styles.deckBadge,
                                                          {
                                                            borderColor:
                                                              'rgba(158, 143, 255, 0.36)',
                                                            backgroundColor:
                                                              'rgba(158, 143, 255, 0.08)',
                                                          },
                                                        ]}
                                                      >
                                                        <Text
                                                          style={[
                                                            styles.deckBadgeText,
                                                            { color: accent },
                                                          ]}
                                                        >
                                                          {badgeStr}
                                                        </Text>
                                                      </View>
                                                    ) : null}
                                                    {subLine ? (
                                                      <Text
                                                        numberOfLines={2}
                                                        style={[
                                                          isCompact
                                                            ? styles.deckSubCompact
                                                            : styles.deckSubNormal,
                                                          { color: muted, flex: 1 },
                                                        ]}
                                                      >
                                                        {subLine}
                                                      </Text>
                                                    ) : null}
                                                  </View>
                                                ) : null}
                                                {it.venue ? (
                                                  <Text
                                                    numberOfLines={1}
                                                    style={styles.deckVenueText}
                                                  >
                                                    {formatVenueWithSmartCity(
                                                      it.venue,
                                                      it.cityLabel
                                                    )}
                                                  </Text>
                                                ) : null}
                                              </View>
                                            </Pressable>
                                          );
                                        })}
                                      </View>
                                    );
                                  })}
                                </View>
                              </View>
                            )}

                            {/* Unified Deck Footer */}
                            <View style={styles.deckFooter}>
                              <Text style={styles.deckFootBrand}>
                                {page.overflowCount > 0
                                  ? `FLASHGUIDE · +${page.overflowCount}`
                                  : 'FLASHGUIDE'}
                              </Text>
                              {page.totalPages > 1 ? (
                                <Text style={styles.deckFootPager}>
                                  {`${String(page.pageIndex + 1).padStart(2, '0')} / ${String(page.totalPages).padStart(2, '0')}`}
                                </Text>
                              ) : null}
                              <SoraMedallion
                                year={scope === 'all' ? 'ALL' : scope}
                                size={isCover ? 34 : 26}
                                dark
                              />
                            </View>
                          </LinearGradient>
                        </View>
                      );
                    })}
                  </ScrollView>

                  {deckPlan.pages.length > 1 ? (
                    <View style={styles.deckDotsWrap}>
                      <View style={styles.deckDotsRow}>
                        {deckPlan.pages.map((p, idx) => {
                          const active = idx === activeDeckPage;
                          return (
                            <Pressable
                              key={`dot-${p.pageIndex}`}
                              accessibilityRole="button"
                              accessibilityLabel={`跳转至第 ${idx + 1} 页`}
                              hitSlop={8}
                              onPress={() => {
                                haptics.selection();
                                setActiveDeckPage(idx);
                                deckScrollRef.current?.scrollTo({
                                  x: idx * deckSnapInterval,
                                  animated: true,
                                });
                              }}
                              style={[
                                styles.deckDot,
                                active && styles.deckDotActive,
                              ]}
                            />
                          );
                        })}
                      </View>
                      <Text style={styles.deckDotsLabel}>
                        {`${String(activeDeckPage + 1).padStart(2, '0')} / ${String(deckPlan.pages.length).padStart(2, '0')}`}
                      </Text>
                    </View>
                  ) : null}
                </ScrollView>
              ) : (
                <ScrollView
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={[
                    styles.posterScroll,
                    {
                      paddingBottom:
                        Math.max(insets.bottom, 16) + (photoStripOpen ? 148 : 90),
                    },
                  ]}
                >
                  <View
                    ref={posterCaptureRef}
                    collapsable={false}
                    style={{
                      borderRadius: soraRadius.lg,
                      overflow: 'hidden',
                      backgroundColor: '#0F141F',
                    }}
                  >
                  <LinearGradient
                    colors={
                      hasPosterPhoto
                        ? ['#0F141F', '#0F141F', '#182032', '#1E253D']
                        : ['#0F141F', '#182032', '#1E253D']
                    }
                    locations={
                      hasPosterPhoto
                        ? (() => {
                            const bgH = posterSize.height > 0 ? posterSize.height : 900;
                            const veilStop = Math.min(0.32, 232 / Math.max(bgH, 480));
                            return [0, veilStop, Math.max(veilStop + 0.25, 0.62), 1] as const;
                          })()
                        : [0, 0.52, 1]
                    }
                    start={{ x: 0, y: 0 }}
                    end={{ x: 0.45, y: 1 }}
                    style={styles.posterCanvas}
                    onLayout={(e) => {
                      const w = Math.round(e.nativeEvent.layout.width);
                      const h = Math.round(e.nativeEvent.layout.height);
                      if (w > 0 && h > 0) {
                        setPosterSize((prev) =>
                          Math.abs(prev.width - w) >= 1 || Math.abs(prev.height - h) >= 1
                            ? { width: w, height: h }
                            : prev
                        );
                      }
                    }}
                  >
                    {/* Adaptive full-height Starlight Meridian backdrop inside capture ref (zero clipping, 100% native view-shot safe) */}
                    {(() => {
                      const bgW = posterSize.width > 0 ? posterSize.width : 360;
                      const bgH = posterSize.height > 0 ? posterSize.height : 900;
                      const bgScale = bgW / 360;
                      const arcCx = bgW * 0.805;
                      const arcCy = 96 * bgScale;
                      const warmCy = bgH - Math.min(84 * bgScale, bgH * 0.08);
                      const arcSpecs = hasPosterPhoto
                        ? STARLIGHT_ARC_SPECS.slice(2)
                        : STARLIGHT_ARC_SPECS;
                      return (
                        <Svg
                          width={bgW}
                          height={bgH}
                          viewBox={`0 0 ${bgW} ${bgH}`}
                          pointerEvents="none"
                          style={StyleSheet.absoluteFill}
                        >
                          <Defs>
                            {!hasPosterPhoto ? (
                              <RadialGradient
                                id="slIrisGlow"
                                gradientUnits="userSpaceOnUse"
                                cx={bgW * 0.82}
                                cy={96 * bgScale}
                                r={Math.min(bgW * 0.62, bgH * 0.45)}
                              >
                                <Stop offset="0%" stopColor="#6B51B8" stopOpacity="0.36" />
                                <Stop offset="55%" stopColor="#45357E" stopOpacity="0.14" />
                                <Stop offset="100%" stopColor="#0F141F" stopOpacity="0" />
                              </RadialGradient>
                            ) : null}
                            <RadialGradient
                              id="slWarmGlow"
                              gradientUnits="userSpaceOnUse"
                              cx={bgW * 0.14}
                              cy={warmCy}
                              r={Math.min(bgW * 0.64, bgH * 0.36)}
                            >
                              <Stop offset="0%" stopColor="#A85722" stopOpacity="0.20" />
                              <Stop offset="55%" stopColor="#6A381D" stopOpacity="0.07" />
                              <Stop offset="100%" stopColor="#1E253D" stopOpacity="0" />
                            </RadialGradient>
                          </Defs>
                          {!hasPosterPhoto ? (
                            <Rect x={0} y={0} width={bgW} height={bgH} fill="url(#slIrisGlow)" />
                          ) : null}
                          <Rect x={0} y={0} width={bgW} height={bgH} fill="url(#slWarmGlow)" />
                          {arcSpecs.map(([r, op, sw]) => (
                            <Circle
                              key={r}
                              cx={arcCx}
                              cy={arcCy}
                              r={r * bgScale}
                              fill="none"
                              stroke="#D6C6FE"
                              strokeOpacity={hasPosterPhoto ? op * 0.6 : op}
                              strokeWidth={sw}
                            />
                          ))}
                          {STARLIGHT_MICRO_STARS.map(([sx, sy, sr, so], i) => {
                            const py = sy * bgScale;
                            if (hasPosterPhoto && py < 236) return null;
                            return (
                              <Circle
                                key={`u-${i}`}
                                cx={sx * bgScale}
                                cy={py}
                                r={sr * bgScale}
                                fill="#E8EFF8"
                                opacity={so}
                              />
                            );
                          })}
                          {STARLIGHT_LOWER_STARS.map(([fx, fy, sr, so], i) => (
                            <Circle
                              key={`l-${i}`}
                              cx={fx * bgW}
                              cy={fy * bgH}
                              r={sr * bgScale}
                              fill="#E8EFF8"
                              opacity={so}
                            />
                          ))}
                        </Svg>
                      );
                    })()}

                    {selectedPhotoUri ? (
                      <View pointerEvents="none" style={styles.photoBannerWrap}>
                        <Image
                          source={{ uri: selectedPhotoUri }}
                          resizeMode="cover"
                          style={StyleSheet.absoluteFill}
                        />
                        <LinearGradient
                          colors={[
                            'rgba(15, 20, 31, 0.52)',
                            'rgba(15, 20, 31, 0.24)',
                            'rgba(15, 20, 31, 0.42)',
                            'rgba(15, 20, 31, 0.90)',
                            '#0F141F',
                          ]}
                          locations={[0, 0.26, 0.58, 0.88, 1]}
                          style={StyleSheet.absoluteFill}
                        />
                      </View>
                    ) : null}

                  {/* Zero-Chrome Poster Masthead */}
                  <View
                    style={[
                      styles.posterMasthead,
                      hasPosterPhoto && styles.posterMastheadPhoto,
                    ]}
                  >
                    <View style={styles.posterMastLeft}>
                      <Text
                        style={[
                          styles.posterYear,
                          hasPosterPhoto && { fontFamily: soraFonts.displayRegular },
                        ]}
                      >
                        {yearDisplay}
                      </Text>
                      <View style={styles.posterBareStats}>
                        <View style={styles.posterStatPair}>
                          <AppIcon
                            name="ticket"
                            size={12.5}
                            color={soraFixedStage.inkTertiary}
                          />
                          <Text style={styles.posterStatNum}>
                            {summary.totalEvents}
                          </Text>
                        </View>
                        <Text style={styles.posterStatSep}>·</Text>
                        <View style={styles.posterStatPair}>
                          <AppIcon
                            name="location"
                            size={12.5}
                            color={soraFixedStage.inkTertiary}
                          />
                          <Text style={styles.posterStatNum}>
                            {summary.cityBreakdown.length}
                          </Text>
                        </View>
                      </View>
                    </View>

                    {!hasPosterPhoto ? (
                      <View style={styles.posterMapFloat}>
                        <SoraMiniMap events={mapScopedEvents} dark />
                      </View>
                    ) : null}
                  </View>

                  <SoraDiamondRule dark style={{ marginVertical: 12 }} />

                  <View style={styles.posterScoreWrap}>
                    <SoraStarScore
                      monthlyCounts={summary.monthlyCounts}
                      runMonths={runMonths}
                      peakMonths={summary.peakMonths}
                      dark
                      compact
                    />
                  </View>

                  {/* Editorial Chapters: 01–12 + native city names + monochrome Japanese weekdays */}
                  <View style={styles.posterGroups}>
                    {posterMonthGroups.map((grp) => {
                      const isRunMonth = grp.runDays >= 2;
                      const accent = soraFixedStage.accentLuminous;
                      const muted = soraFixedStage.inkTertiary;
                      const ruleCol = 'rgba(206,222,245,0.16)';
                      const threadCol = 'rgba(158, 143, 255, 0.56)';
                      const stemCol = 'rgba(206, 222, 245, 0.20)';

                      return (
                        <View key={grp.key} style={styles.posterChapter}>
                          <View style={styles.posterChapterHead}>
                            <Text
                              style={[
                                styles.posterChapterMonth,
                                scope === 'all' && { width: 58 },
                                {
                                  color: isRunMonth
                                    ? accent
                                    : soraFixedStage.inkSecondary,
                                },
                              ]}
                            >
                              {scope === 'all'
                                ? `${grp.year}.${String(grp.month).padStart(2, '0')}`
                                : String(grp.month).padStart(2, '0')}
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
                                        borderBottomColor: 'rgba(206,222,245,0.10)',
                                      },
                                  ]}
                                >
                                  <View style={styles.posterDayCol}>
                                    <Text
                                      style={[
                                        styles.posterDay,
                                        { color: soraFixedStage.inkSecondary },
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
                                          styles.runDot,
                                          { backgroundColor: accent },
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
                                    <Text
                                      numberOfLines={2}
                                      style={styles.posterEntryTitle}
                                    >
                                      {parsed.primary}
                                    </Text>
                                    {parsed.badge || subLine ? (
                                      <View style={styles.posterMetaLine}>
                                        {parsed.badge ? (
                                          <View
                                            style={[
                                              styles.posterDayPill,
                                              {
                                                borderColor: 'rgba(158, 143, 255, 0.36)',
                                                backgroundColor: 'rgba(158, 143, 255, 0.08)',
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
                                        {subLine ? (
                                          <Text
                                            numberOfLines={2}
                                            style={[
                                              styles.posterEntrySub,
                                              {
                                                color: soraFixedStage.inkTertiary,
                                                flex: 1,
                                              },
                                            ]}
                                          >
                                            {subLine}
                                          </Text>
                                        ) : null}
                                      </View>
                                    ) : null}
                                    {it.venue ? (
                                      <Text
                                        numberOfLines={1}
                                        style={[
                                          styles.posterEntryVenue,
                                          { color: muted },
                                        ]}
                                      >
                                        {formatVenueWithSmartCity(it.venue, it.cityLabel)}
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

                  {/* Minimalist Colophon Footer */}
                  <View
                    style={[
                      styles.posterFooter,
                      { borderTopColor: 'rgba(206,222,245,0.14)' },
                    ]}
                  >
                    <Text
                      style={[
                        styles.posterFootBrand,
                        { color: soraFixedStage.inkTertiary },
                      ]}
                    >
                      FLASHGUIDE
                    </Text>
                    <SoraMedallion
                      year={scope === 'all' ? 'ALL' : scope}
                      size={44}
                      dark
                    />
                  </View>
                </LinearGradient>
                </View>
                </ScrollView>
              )}

              {/* On-demand optional cover-photo source strip (pure Starlight + event covers + gallery) */}
              {photoStripOpen ? (
                <View
                  style={[
                    styles.photoPickerStrip,
                    { bottom: Math.max(insets.bottom, 14) + 64 },
                  ]}
                >
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.photoPickerContent}
                  >
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="纯星夜星轨"
                      onPress={() => {
                        haptics.selection();
                        setSelectedPhotoUri(null);
                      }}
                      style={[
                        styles.pureStarTile,
                        !selectedPhotoUri && styles.photoThumbActive,
                      ]}
                    >
                      <SoraStarMark
                        size={16}
                        color={soraFixedStage.accentLuminous}
                        centerColor={soraFixedStage.inkPrimary}
                      />
                    </Pressable>

                    {customPhotoUri &&
                    !availableCoverPhotos.some((p) => p.uri === customPhotoUri) ? (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="已选相册照片"
                        onPress={() => {
                          haptics.selection();
                          setSelectedPhotoUri(customPhotoUri);
                        }}
                        style={[
                          styles.photoThumbBtn,
                          selectedPhotoUri === customPhotoUri &&
                            styles.photoThumbActive,
                        ]}
                      >
                        <Image
                          source={{ uri: customPhotoUri }}
                          style={styles.photoThumbImg}
                        />
                      </Pressable>
                    ) : null}

                    {availableCoverPhotos.map((cov) => {
                      const active = selectedPhotoUri === cov.uri;
                      return (
                        <Pressable
                          key={cov.id}
                          accessibilityRole="button"
                          accessibilityLabel={`使用封面 ${cov.title}`}
                          onPress={() => {
                            haptics.selection();
                            setSelectedPhotoUri(cov.uri);
                          }}
                          style={[
                            styles.photoThumbBtn,
                            active && styles.photoThumbActive,
                          ]}
                        >
                          <Image
                            source={{ uri: cov.uri }}
                            style={styles.photoThumbImg}
                          />
                        </Pressable>
                      );
                    })}

                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="从相册选取照片"
                      onPress={() => void handlePickPosterPhoto()}
                      style={styles.photoAddTile}
                    >
                      <AppIcon
                        name="plus"
                        size={17}
                        color={theme.color.text.primary}
                      />
                    </Pressable>
                  </ScrollView>
                </View>
              ) : null}

              {/* Ultra-Clean 4-Button Dock: [🖼]     [❐] [𝕏] [⤓] */}
              <View
                style={[
                  styles.posterBar,
                  { paddingBottom: Math.max(insets.bottom, 14) },
                ]}
              >
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="设置海报头图"
                  accessibilityState={{ expanded: photoStripOpen }}
                  onPress={() => {
                    haptics.selection();
                    setPhotoStripOpen((prev) => !prev);
                  }}
                  style={[
                    styles.copyIconBtn,
                    (photoStripOpen || hasPosterPhoto) && styles.photoTriggerActive,
                  ]}
                >
                  <AppIcon
                    name="photo-plus"
                    size={17}
                    color={
                      photoStripOpen || hasPosterPhoto
                        ? theme.color.semantic.accent
                        : theme.color.text.secondary
                    }
                    active={photoStripOpen || hasPosterPhoto}
                  />
                </Pressable>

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
                      fromColor={theme.color.text.secondary}
                      toColor={theme.color.semantic.success}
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
                      color={theme.color.text.primary}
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
                      color={soraFixedStage.inkPrimary}
                    />
                  </Pressable>
                </View>
              </View>
            </View>
          </>
        )}
      </SoraSkyCanvas>
    </FullScreenModalHost>
  );
}

const noOutline =
  Platform.OS === 'web'
    ? ({ outlineStyle: 'none' } as unknown as ViewStyle)
    : undefined;

const makeStyles = (theme: SoraTheme) => StyleSheet.create({
  rootOverlay: {
    ...StyleSheet.absoluteFill,
    zIndex: 40,
    backgroundColor: theme.color.bg.surface.base,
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
    paddingHorizontal: 20,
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
    backgroundColor: theme.color.bg.layer.raisedSolid,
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
    borderRadius: soraRadius.full,
    backgroundColor: theme.color.bg.surface.elevated,
    
    ...noOutline,
  },
  yearTriggerText: {
    fontFamily: soraFonts.displaySemiBold,
    fontSize: 14,
    color: theme.color.text.primary,
    fontVariant: ['tabular-nums'],
  },
  closeOrb: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: theme.color.bg.layer.raisedSolid,
    alignItems: 'center',
    justifyContent: 'center',
    ...noOutline,
  },
  yearChipsWrap: {
    flexGrow: 0,
    marginBottom: 8,
  },
  yearChips: {
    paddingHorizontal: 20,
    gap: 8,
  },
  emptyWrap: {
    flex: 1,
    paddingHorizontal: 20,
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
    fontSize: 52,
    color: theme.color.text.primary,
  },
  emptyAction: {
    marginTop: 8,
  },
  emptyOrbBtn: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: theme.color.text.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chronicleScroll: {
    paddingHorizontal: 20,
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
    fontSize: 52,
    lineHeight: 50,
    letterSpacing: -1.6,
    color: theme.color.text.primary,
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
    backgroundColor: theme.color.bg.layer.raisedSolid,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: soraRadius.full,
  },
  statBigNum: {
    fontFamily: soraFonts.monoSemiBold,
    fontSize: 14,
    color: theme.color.text.primary,
    fontVariant: ['tabular-nums'],
  },
  starScoreMeta: {
    fontFamily: soraFonts.monoSemiBold,
    fontSize: 12,
    color: theme.color.text.tertiary,
    fontVariant: ['tabular-nums'],
  },
  sectionCard: {
    padding: 16,
    gap: 14,
  },
  miniMapBox: {
    height: 196,
    borderRadius: 18,
    backgroundColor: theme.extensions.geoMap.sea,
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
    borderRadius: soraRadius.full,
    backgroundColor: 'rgba(255,255,255,0.88)',
  },
  mapPinOverlayNum: {
    fontFamily: soraFonts.monoSemiBold,
    fontSize: 12,
    color: theme.color.text.primary,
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
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 12,
    color: theme.color.text.primary,
  },
  cityTrack: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: theme.color.bg.layer.raisedSolid,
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
    color: theme.color.text.secondary,
    fontVariant: ['tabular-nums'],
  },
  bentoRow: {
    flexDirection: 'row',
    gap: 12,
  },
  bentoCell: {
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 14,
    gap: 10,
    minHeight: 102,
    justifyContent: 'space-between',
  },
  bentoMain: {
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 12,
    lineHeight: 18,
    color: theme.color.text.primary,
  },
  bentoMeta: {
    fontFamily: soraFonts.monoSemiBold,
    fontSize: 12,
    color: theme.color.semantic.accent,
    alignSelf: 'flex-end',
  },
  posterPreviewFrame: {
    borderRadius: 24,
    backgroundColor: theme.color.bg.surface.elevated,
    padding: 12,
    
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
    fontSize: 28,
    lineHeight: 33,
    letterSpacing: -1,
    color: soraFixedStage.inkPrimary,
    fontVariant: ['tabular-nums'],
  },
  previewBareStats: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  previewStatNum: {
    fontFamily: soraFonts.monoSemiBold,
    fontSize: 12,
    color: soraFixedStage.inkSecondary,
    fontVariant: ['tabular-nums'],
  },
  previewStatSep: {
    fontFamily: soraFonts.uiRegular,
    fontSize: 12,
    color: soraFixedStage.inkTertiary,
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
    fontFamily: soraFonts.monoSemiBold,
    fontSize: 12,
    color: soraFixedStage.inkTertiary,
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
    backgroundColor: soraFixedStage.accentLuminous,
  },
  previewInfo: {
    flex: 1,
    gap: 1,
  },
  previewTitle: {
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 12,
    color: soraFixedStage.inkPrimary,
  },
  previewVenue: {
    fontFamily: soraFonts.uiRegular,
    fontSize: 11,
    color: soraFixedStage.inkTertiary,
  },
  previewEllipsis: {
    fontFamily: soraFonts.monoSemiBold,
    fontSize: 11,
    color: soraFixedStage.inkTertiary,
    letterSpacing: 2,
    paddingLeft: 61,
    marginTop: -2,
  },
  pressed: {
    opacity: 0.84,
  },
  // Poster Studio
  posterScroll: {
    paddingHorizontal: 20,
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
    fontSize: 52,
    lineHeight: 58,
    letterSpacing: -1.8,
    color: soraFixedStage.inkPrimary,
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
    fontFamily: soraFonts.monoSemiBold,
    fontSize: 12,
    color: soraFixedStage.inkSecondary,
    fontVariant: ['tabular-nums'],
  },
  posterStatSep: {
    color: soraFixedStage.inkTertiary,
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
    gap: 20,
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
    fontSize: 17,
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
    fontSize: 12,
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
    fontFamily: soraFonts.monoSemiBold,
    fontSize: 14,
    lineHeight: 15.5,
    fontVariant: ['tabular-nums'],
  },
  posterWeekday: {
    fontFamily: soraFonts.uiRegular,
    fontSize: 11,
    lineHeight: 12,
  },
  posterThreadCol: {
    width: 12,
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingTop: 6,
    position: 'relative',
  },
  threadHalfTop: {
    position: 'absolute',
    top: -8,
    height: 17,
    width: 1.5,
  },
  threadHalfBot: {
    position: 'absolute',
    top: 9,
    bottom: -8,
    width: 1.5,
  },
  soloStem: {
    width: 1.5,
    height: 22,
    borderRadius: 1,
    marginTop: -2,
  },
  runDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    zIndex: 2,
  },
  posterEntryBody: {
    flex: 1,
    gap: 2,
    minWidth: 0,
  },
  posterMetaLine: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    marginTop: 1,
  },
  posterEntryTitle: {
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 14,
    lineHeight: 18.5,
    color: soraFixedStage.inkPrimary,
  },
  posterDayPill: {
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
    borderWidth: StyleSheet.hairlineWidth,
  },
  posterDayPillText: {
    fontFamily: soraFonts.monoSemiBold,
    fontSize: 11,
  },
  posterEntrySub: {
    fontFamily: soraFonts.uiRegular,
    fontSize: 12,
    lineHeight: 16,
  },
  posterEntryVenue: {
    fontFamily: soraFonts.uiRegular,
    fontSize: 12,
    lineHeight: 14,
  },
  photoBannerWrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 232,
    overflow: 'hidden',
  },
  pureStarTile: {
    width: 42,
    height: 42,
    borderRadius: 10,
    backgroundColor: '#0F141F',
    borderWidth: 1.5,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
    ...noOutline,
  },
  photoTriggerActive: {
    backgroundColor: theme.semanticSoft.accent,
  },
  posterMastheadPhoto: {
    minHeight: 112,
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
  posterFootBrand: {
    fontFamily: soraFonts.monoRegular,
    fontSize: 11,
    letterSpacing: 2,
  },
  photoPickerStrip: {
    position: 'absolute',
    left: 0,
    right: 0,
    paddingVertical: 8,
    backgroundColor: theme.color.bg.surface.base,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: theme.color.divider.hairline.subtle,
    zIndex: 6,
  },
  photoPickerContent: {
    paddingHorizontal: 20,
    gap: 10,
    alignItems: 'center',
  },
  photoThumbBtn: {
    width: 42,
    height: 42,
    borderRadius: 10,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: 'transparent',
    ...noOutline,
  },
  photoThumbActive: {
    borderColor: theme.color.semantic.accent,
  },
  photoThumbImg: {
    width: '100%',
    height: '100%',
  },
  photoAddTile: {
    width: 42,
    height: 42,
    borderRadius: 10,
    backgroundColor: theme.color.bg.layer.raisedSolid,
    alignItems: 'center',
    justifyContent: 'center',
    ...noOutline,
  },
  posterBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 12,
    backgroundColor: theme.color.bg.surface.base,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: theme.color.divider.hairline.subtle,
    zIndex: 6,
  },
  themeToggle: {
    flexDirection: 'row',
    backgroundColor: theme.color.bg.layer.raisedSolid,
    borderRadius: soraRadius.full,
    padding: 3,
    gap: 2,
  },
  themeIconPill: {
    width: 36,
    height: 36,
    borderRadius: soraRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
    ...noOutline,
  },
  themePillActive: {
    backgroundColor: theme.color.bg.surface.elevated,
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
    backgroundColor: theme.color.bg.layer.raisedSolid,
    alignItems: 'center',
    justifyContent: 'center',
    ...noOutline,
  },
  exportCompactBtn: {
    width: 78,
    height: 42,
    borderRadius: 21,
    backgroundColor: theme.color.text.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...noOutline,
  },
  exportCompactDone: {
    backgroundColor: theme.color.semantic.success,
  },
  // Starlight Meridian 3:4 Deck
  deckOuterScroll: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingTop: 12,
  },
  deckCardCanvas: {
    flex: 1,
    justifyContent: 'space-between',
    position: 'relative',
  },
  deckPhotoBanner: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    overflow: 'hidden',
  },
  deckCoverBody: {
    flex: 1,
    justifyContent: 'space-between',
  },
  deckCoverMast: {
    gap: 6,
  },
  deckCoverYear: {
    fontFamily: soraFonts.displayLight,
    fontSize: 64,
    lineHeight: 68,
    letterSpacing: -2,
    color: soraFixedStage.inkPrimary,
    fontVariant: ['tabular-nums'],
  },
  deckCoverMapWrap: {
    flex: 1,
    marginVertical: 6,
    minHeight: 140,
  },
  deckCoverBottom: {
    paddingBottom: 6,
  },
  deckCombinedMast: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  deckCombinedYear: {
    fontFamily: soraFonts.displayLight,
    fontSize: 52,
    lineHeight: 56,
    letterSpacing: -1.8,
    color: soraFixedStage.inkPrimary,
    fontVariant: ['tabular-nums'],
  },
  deckCombinedMap: {
    width: 112,
    height: 100,
    marginTop: -4,
  },
  deckManifestBody: {
    flex: 1,
  },
  deckManifestHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingBottom: 6,
    marginBottom: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(206,222,245,0.14)',
  },
  deckHeaderYear: {
    fontFamily: soraFonts.displayLight,
    fontSize: 17,
    letterSpacing: -0.3,
    color: soraFixedStage.inkPrimary,
    fontVariant: ['tabular-nums'],
  },
  deckHeaderRange: {
    fontFamily: soraFonts.monoRegular,
    fontSize: 11,
    color: soraFixedStage.inkTertiary,
    fontVariant: ['tabular-nums'],
  },
  deckGroupsWrap: {
    flex: 1,
  },
  deckChapterHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  deckChapterMonth: {
    width: 24,
    fontFamily: soraFonts.displayLight,
    fontSize: 14,
    lineHeight: 16,
    letterSpacing: -0.2,
    fontVariant: ['tabular-nums'],
  },
  deckChapterMonthDense: {
    width: 22,
    fontFamily: soraFonts.displayLight,
    fontSize: 12,
    lineHeight: 14,
    fontVariant: ['tabular-nums'],
  },
  deckRowNormal: {
    flexDirection: 'row',
    alignItems: 'stretch',
    paddingVertical: 4,
    gap: 6,
  },
  deckRowCompact: {
    flexDirection: 'row',
    alignItems: 'stretch',
    paddingVertical: 3.5,
    gap: 5,
  },
  deckRowDense: {
    flexDirection: 'row',
    alignItems: 'stretch',
    paddingVertical: 2,
    gap: 6,
  },
  deckDayCol: {
    width: 20,
    alignItems: 'center',
    paddingTop: 1,
    gap: 1,
  },
  deckDayTextNormal: {
    fontFamily: soraFonts.monoSemiBold,
    fontSize: 14,
    lineHeight: 15,
    color: soraFixedStage.inkSecondary,
    fontVariant: ['tabular-nums'],
  },
  deckDayText: {
    fontFamily: soraFonts.monoSemiBold,
    fontSize: 12,
    lineHeight: 13.5,
    color: soraFixedStage.inkSecondary,
    fontVariant: ['tabular-nums'],
  },
  deckWkText: {
    fontFamily: soraFonts.uiRegular,
    fontSize: 11,
    lineHeight: 12,
    color: soraFixedStage.inkTertiary,
  },
  deckThreadCol: {
    width: 10,
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingTop: 5,
    position: 'relative',
  },
  deckThreadTop: {
    position: 'absolute',
    top: -5,
    height: 12.5,
    width: 1.5,
  },
  deckThreadBot: {
    position: 'absolute',
    top: 7.5,
    bottom: -5,
    width: 1.5,
  },
  deckRunDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    zIndex: 2,
  },
  deckSoloStem: {
    width: 1.5,
    height: 16,
    borderRadius: 1,
    marginTop: -2,
  },
  deckEntryBody: {
    flex: 1,
    gap: 1,
    minWidth: 0,
  },
  deckTitleNormal: {
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 14,
    lineHeight: 17,
    color: soraFixedStage.inkPrimary,
  },
  deckTitleCompact: {
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 12,
    lineHeight: 15,
    color: soraFixedStage.inkPrimary,
  },
  deckTitleDense: {
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 12,
    lineHeight: 14,
    color: soraFixedStage.inkPrimary,
  },
  deckMetaLine: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 4,
    marginTop: 1,
  },
  deckBadge: {
    paddingHorizontal: 3.5,
    paddingVertical: 0.5,
    borderRadius: 3,
    borderWidth: StyleSheet.hairlineWidth,
  },
  deckBadgeText: {
    fontFamily: soraFonts.monoSemiBold,
    fontSize: 11,
    lineHeight: 12,
  },
  deckSubNormal: {
    fontFamily: soraFonts.uiRegular,
    fontSize: 12,
    lineHeight: 15,
  },
  deckSubCompact: {
    fontFamily: soraFonts.uiRegular,
    fontSize: 11,
    lineHeight: 13.5,
  },
  deckVenueText: {
    fontFamily: soraFonts.uiRegular,
    fontSize: 11,
    lineHeight: 13,
    color: soraFixedStage.inkTertiary,
  },
  deckFooter: {
    marginTop: 8,
    paddingTop: 7,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(206,222,245,0.14)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  deckFootBrand: {
    fontFamily: soraFonts.monoRegular,
    fontSize: 11,
    letterSpacing: 1.5,
    color: soraFixedStage.inkTertiary,
  },
  deckFootPager: {
    fontFamily: soraFonts.monoRegular,
    fontSize: 11,
    color: soraFixedStage.inkTertiary,
    fontVariant: ['tabular-nums'],
  },
  deckDotsWrap: {
    marginTop: 14,
    alignItems: 'center',
    gap: 6,
  },
  deckDotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  deckDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: theme.color.divider.hairline.strong,
  },
  deckDotActive: {
    width: 18,
    backgroundColor: theme.color.text.primary,
  },
  deckDotsLabel: {
    fontFamily: soraFonts.monoRegular,
    fontSize: 11,
    color: theme.color.text.tertiary,
    fontVariant: ['tabular-nums'],
  },
});
