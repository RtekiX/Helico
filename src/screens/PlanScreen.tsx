import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  ViewStyle,
  useWindowDimensions,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, {
  Circle,
  Defs,
  G,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EventItem } from '../types/event';
import {
  AppIcon,
  GlassIconButton,
  SoraCard,
  SoraCoverFrame,
  SoraDiamondRule,
  SoraSkyCanvas,
  SoraStarMark,
  soraAccent,
  soraCanvas,
  soraFonts,
  soraInk,
  soraRadii,
  soraSemantics,
  soraShadows,
  soraTwilight,
} from '../ui';
import { JAPAN_ISLAND_PATHS, aggregateMapData } from '../data/japanGeo';
import {
  getDaysUntil as getDaysUntilInfo,
  getJapanTodayString,
  parseDateParts,
} from '../utils/date';
import { openVenueInMaps } from '../utils/maps';
import {
  formatFlightRouteUniversal,
  formatShortWeekdayEn,
} from '../utils/cityCodes';
import { parseDisplayTitle } from '../utils/titleFormat';
import * as haptics from '../utils/haptics';
import type { StatusDiscRect } from '../ui/StatusDisc';

interface PlanScreenProps {
  events: EventItem[];
  attendedEvents?: EventItem[];
  attendedCount?: number;
  loading: boolean;
  onSelectEvent: (event: EventItem) => void;
  onCheckInEvent: (event: EventItem) => void;
  onOpenStatusPopover: (event: EventItem, rect: StatusDiscRect) => void;
  onDismissStatusPopover: () => void;
  onAddPress: () => void;
  onAddFlightPress?: (suggestedDate?: string, suggestedCity?: string) => void;
  onQuickPastePress: () => void;
  onUpdateCover?: (eventId: string, photoUri: string) => void;
  onOpenUtility: () => void;
  onOpenMap?: () => void;
  onOpenTripOnMap?: (tripId: string) => void;
  onGoToMemories?: () => void;
  onOpenYearReview?: () => void;
  onShowToast?: (msg: string) => void;
}

function formatDotDate(dateStr: string): string {
  const p = parseDateParts(dateStr);
  if (!p) return dateStr;
  return `${p.year}.${String(p.month).padStart(2, '0')}.${String(p.day).padStart(2, '0')} ${formatShortWeekdayEn(dateStr)}`;
}

function getCityAirportCode(event: EventItem): string {
  const hay = `${event.venue ?? ''} ${event.city}`;
  if (/haneda|羽田/i.test(hay)) return 'HND';
  if (/narita|成田/i.test(hay)) return 'NRT';
  if (/大阪|osaka/i.test(hay)) return 'KIX';
  if (/横滨|横浜|yokohama/i.test(hay)) return 'YOK';
  if (/香港|hong kong/i.test(hay)) return 'HKG';
  if (/首尔|seoul/i.test(hay)) return 'ICN';
  if (/福冈|福岡|fukuoka/i.test(hay)) return 'FUK';
  if (/名古屋|nagoya/i.test(hay)) return 'NGO';
  if (/札幌|sapporo/i.test(hay)) return 'CTS';
  return 'TYO';
}

function getDaysUntil(targetDate: string, _todayStr: string): number {
  const info = getDaysUntilInfo(targetDate);
  return Math.max(0, info.diff);
}

function ArchipelagoBackdrop({ attendedEvents }: { attendedEvents: EventItem[] }) {
  const mapData = useMemo(
    () => aggregateMapData(attendedEvents, 'attended'),
    [attendedEvents]
  );

  return (
    <Svg
      width={260}
      height={272}
      viewBox="48 16 250 268"
      fill="none"
      pointerEvents="none"
    >
      <Path
        d={JAPAN_ISLAND_PATHS.hokkaido}
        fill="rgba(123,176,236,0.14)"
        stroke="rgba(79,96,107,0.28)"
        strokeWidth={1.1}
      />
      <Path
        d={JAPAN_ISLAND_PATHS.honshu}
        fill="rgba(123,176,236,0.14)"
        stroke="rgba(79,96,107,0.28)"
        strokeWidth={1.1}
      />
      <Path
        d={JAPAN_ISLAND_PATHS.shikoku}
        fill="rgba(123,176,236,0.14)"
        stroke="rgba(79,96,107,0.28)"
        strokeWidth={1.1}
      />
      <Path
        d={JAPAN_ISLAND_PATHS.kyushu}
        fill="rgba(123,176,236,0.14)"
        stroke="rgba(79,96,107,0.28)"
        strokeWidth={1.1}
      />
      {mapData.tripArcs.map((arc) => (
        <Path
          key={arc.id}
          d={arc.pathD}
          stroke="rgba(95,78,148,0.34)"
          strokeWidth={1.1}
          strokeDasharray="3.5 3.5"
          fill="none"
        />
      ))}
      {mapData.mappedPins.map((pin) => {
        const g = pin.geo!;
        const r = Math.min(5.6, 3.6 + (pin.totalCount - 1) * 0.45);
        return (
          <G key={pin.key}>
            <Circle
              cx={g.x}
              cy={g.y}
              r={r * 2.1}
              fill="rgba(95,78,148,0.15)"
            />
            <Path
              d={`M${g.x} ${g.y - r * 1.15} L${g.x + r * 0.35} ${g.y - r * 0.35} L${g.x + r * 1.15} ${g.y} L${g.x + r * 0.35} ${g.y + r * 0.35} L${g.x} ${g.y + r * 1.15} L${g.x - r * 0.35} ${g.y + r * 0.35} L${g.x - r * 1.15} ${g.y} L${g.x - r * 0.35} ${g.y - r * 0.35} Z`}
              fill={soraAccent.irisPrimary}
            />
          </G>
        );
      })}
    </Svg>
  );
}

export function PlanScreen({
  events,
  attendedEvents = [],
  attendedCount = 0,
  loading,
  onSelectEvent,
  onAddPress,
  onAddFlightPress,
  onQuickPastePress,
  onUpdateCover,
  onOpenUtility,
  onOpenMap,
  onGoToMemories,
  onOpenYearReview,
  onShowToast,
}: PlanScreenProps) {
  const insets = useSafeAreaInsets();
  const { height: winH } = useWindowDimensions();
  const todayStr = getJapanTodayString();
  const todayParts = parseDateParts(todayStr) ?? { year: 2026, month: 12, day: 26 };
  const [heroCoverFailed, setHeroCoverFailed] = useState(false);
  const [measuredH, setMeasuredH] = useState(0);
  const effectiveH = measuredH > 0 ? measuredH : winH;

  // Separate core upcoming shows from flight connectors
  const sortedUpcoming = useMemo(
    () =>
      [...events].sort((a, b) =>
        `${a.date} ${a.startTime || '23:59'}`.localeCompare(
          `${b.date} ${b.startTime || '23:59'}`
        )
      ),
    [events]
  );

  const coreUpcoming = useMemo(
    () => sortedUpcoming.filter((e) => e.category !== 'flight'),
    [sortedUpcoming]
  );

  const heroEvent = coreUpcoming[0] ?? sortedUpcoming[0] ?? null;
  const restEvents = useMemo(
    () => (heroEvent ? sortedUpcoming.filter((e) => e.id !== heroEvent.id) : []),
    [heroEvent, sortedUpcoming]
  );

  const linkedFlight = useMemo(() => {
    if (!heroEvent) return null;
    const hDate = parseDateParts(heroEvent.date);
    if (!hDate) return null;
    const hMs = Date.UTC(hDate.year, hDate.month - 1, hDate.day);
    return (
      sortedUpcoming.find((e) => {
        if (e.category !== 'flight') return false;
        const fp = parseDateParts(e.date);
        if (!fp) return false;
        const diffDays = Math.abs(
          Math.round((hMs - Date.UTC(fp.year, fp.month - 1, fp.day)) / 86_400_000)
        );
        return diffDays <= 3;
      }) ?? null
    );
  }, [heroEvent, sortedUpcoming]);

  const latestYear = attendedEvents[0]
    ? (parseDateParts(attendedEvents[0].date)?.year ?? todayParts.year)
    : todayParts.year;
  const latestYearCoreEvents = attendedEvents.filter(
    (e) =>
      (parseDateParts(e.date)?.year ?? todayParts.year) === latestYear &&
      e.category !== 'flight' &&
      e.category !== 'pilgrimage'
  );
  const attendedCityCount = new Set(
    latestYearCoreEvents.map((e) => e.city.trim()).filter(Boolean)
  ).size;
  const archiveSummary = {
    shows: latestYearCoreEvents.length || attendedCount,
    cities: attendedCityCount,
    year: latestYear,
  };

  const handlePickHeroCover = async () => {
    if (!heroEvent || !onUpdateCover) return;
    haptics.selection();
    try {
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [3, 4],
        quality: 0.85,
      });
      if (!res.canceled && res.assets[0]?.uri) {
        setHeroCoverFailed(false);
        onUpdateCover(heroEvent.id, res.assets[0].uri);
      }
    } catch {
      onShowToast?.('暂无法读取相册');
    }
  };

  if (loading) {
    return (
      <SoraSkyCanvas mode="full">
        <View style={styles.centerState}>
          <ActivityIndicator color={soraAccent.irisPrimary} />
        </View>
      </SoraSkyCanvas>
    );
  }

  // =========================================================================
  // STATE 0: Empty Upcoming -> Full-Viewport Clear-Sky Horizon Art Canvas
  // Zero floating white dialog box, zero duplicate + button!
  // =========================================================================
  if (!heroEvent) {
    return (
      <SoraSkyCanvas mode="full">
        <View
          style={[
            styles.state0Wrap,
            {
              paddingTop: Math.max(insets.top, 14) + 8,
              paddingBottom: 96 + Math.max(insets.bottom, 12),
            },
          ]}
        >
          <View style={styles.topBar}>
            <Text style={styles.topEyebrowMono}>
              {`${todayParts.year} · ${todayParts.month}月`}
            </Text>
            <GlassIconButton
              variant="light"
              size={34}
              iconSize={16}
              icon="more"
              iconColor={soraInk.cedarSlate}
              accessibilityLabel="更多"
              onPress={onOpenUtility}
            />
          </View>

          <View style={styles.state0ArtField}>
            <Text style={styles.state0WatermarkYear}>
              {archiveSummary.year}
            </Text>
            <View style={styles.state0MapWrap}>
              <ArchipelagoBackdrop attendedEvents={attendedEvents} />
            </View>
          </View>

          <View style={styles.state0Anchor}>
            <View style={styles.state0EyebrowRow}>
              <SoraStarMark
                size={11}
                color={soraAccent.irisPrimary}
                centerColor={soraSemantics.amber.dot}
              />
              <Text style={styles.state0Eyebrow}>
                {archiveSummary.shows > 0
                  ? `${archiveSummary.year} · 已归档`
                  : '新旅程'}
              </Text>
            </View>

            <Text style={styles.state0Headline}>
              {archiveSummary.shows > 0
                ? '今年已归档\n记下下一场赴约'
                : '留出下一场\n值得期待的晴空'}
            </Text>

            {archiveSummary.shows > 0 ? (
              <Pressable
                accessibilityRole="button"
                onPress={onGoToMemories}
                style={noOutline}
              >
                <Text style={styles.state0Stat}>
                  {`${archiveSummary.shows} 场现场 · ${archiveSummary.cities} 个城市`}
                </Text>
              </Pressable>
            ) : null}

            <View style={styles.state0Actions}>
              <Pressable
                accessibilityRole="button"
                onPress={onAddPress}
                style={({ pressed }) => [
                  styles.primaryBtn,
                  pressed && styles.primaryBtnPressed,
                ]}
              >
                <AppIcon name="plus" size={15} color={soraInk.stageIvory} />
                <Text style={styles.primaryBtnText}>记下下一场</Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                onPress={onQuickPastePress}
                style={({ pressed }) => [
                  styles.veilBtn,
                  pressed && styles.pressed,
                ]}
              >
                <AppIcon name="paste" size={14} color={soraInk.cedarInk} />
                <Text style={styles.veilBtnText}>粘贴日程</Text>
              </Pressable>
            </View>

            {archiveSummary.shows > 0 && onOpenYearReview ? (
              <>
                <SoraDiamondRule style={styles.state0Rule} />
                <Pressable
                  accessibilityRole="button"
                  onPress={onOpenYearReview}
                  style={styles.state0PosterLink}
                >
                  <Text style={styles.state0PosterLinkText}>
                    {`翻阅 ${archiveSummary.year} 晴空海报 ↗`}
                  </Text>
                </Pressable>
              </>
            ) : null}
          </View>
        </View>
      </SoraSkyCanvas>
    );
  }

  // =========================================================================
  // STATE 1 & STATE N: Full-Stage Twilight Countdown Poster + Utility / Ledger
  // =========================================================================
  const isSingleState = restEvents.length === 0;
  const isDuoState = restEvents.length === 1;
  const daysLeft = getDaysUntil(heroEvent.date, todayStr);
  const parsedHero = parseDisplayTitle(heroEvent.title);
  const airportCode = getCityAirportCode(heroEvent);
  const hasHeroPhoto = Boolean(heroEvent.photoUri && !heroCoverFailed);
  const isCompactH = effectiveH <= 700;
  const heroHeight = isSingleState
    ? isCompactH
      ? Math.max(264, Math.min(320, Math.round(effectiveH * 0.44)))
      : 432
    : isDuoState
      ? isCompactH
        ? 248
        : 328
      : isCompactH
        ? 220
        : 268;
  const venueUtilityLabel =
    (heroEvent.venue || heroEvent.city || '待补充')
      .replace(/\s*[（(]TOKYO[）)]\s*$/i, '')
      .trim();

  const restWithoutLinkedFlight = linkedFlight
    ? restEvents.filter((e) => e.id !== linkedFlight.id)
    : restEvents;

  const heroContent = (
    <>
      {!hasHeroPhoto ? (
        <>
          <LinearGradient
            colors={[soraTwilight.zenith, soraTwilight.horizon, '#1A2136']}
            locations={[0, 0.58, 1]}
            start={{ x: 0.08, y: 0 }}
            end={{ x: 0.92, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          <Svg
            width="100%"
            height="100%"
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          >
            <Defs>
              <RadialGradient id="skyBloom" cx="12%" cy="0%" r="68%">
                <Stop offset="0%" stopColor="#9BC6F5" stopOpacity="0.28" />
                <Stop offset="100%" stopColor="#1B2438" stopOpacity="0" />
              </RadialGradient>
              <RadialGradient id="goldGlint" cx="96%" cy="94%" r="55%">
                <Stop offset="0%" stopColor="#D6A54B" stopOpacity="0.16" />
                <Stop offset="100%" stopColor="#1B2438" stopOpacity="0" />
              </RadialGradient>
            </Defs>
            <Rect x="0" y="0" width="100%" height="100%" fill="url(#skyBloom)" />
            <Rect x="0" y="0" width="100%" height="100%" fill="url(#goldGlint)" />
          </Svg>
          <View pointerEvents="none" style={styles.heroWatermarkWrap}>
            <Text style={styles.heroCodeWatermark}>{airportCode}</Text>
          </View>
          <View pointerEvents="none" style={styles.heroInnerFiligree} />
        </>
      ) : null}

      <View style={styles.heroTopRow}>
        <View style={styles.heroEyebrowRow}>
          <SoraStarMark
            size={11}
            color={soraAccent.irisLuminous}
            centerColor={soraSemantics.amber.dot}
          />
          <Text style={styles.heroEyebrow}>下一站</Text>
        </View>
      </View>

      <View style={styles.heroCenter}>
        {daysLeft === 0 ? (
          <Text style={styles.heroTonight}>今夜开演</Text>
        ) : (
          <View style={styles.countdownRow}>
            <Text style={styles.countdownPrefix}>D-</Text>
            <Text
              style={[
                styles.countdownNum,
                (!isSingleState || isCompactH) && styles.countdownNumCompact,
              ]}
            >
              {daysLeft}
            </Text>
          </View>
        )}
        <View style={styles.filamentWrap}>
          <View style={styles.filamentLine} />
          <SoraStarMark
            size={10}
            color={soraAccent.irisLuminous}
            centerColor={soraSemantics.amber.dot}
          />
          <View style={styles.filamentLine} />
        </View>
      </View>

      <View style={styles.heroBottom}>
        <Text
          numberOfLines={2}
          style={[
            styles.heroTitle,
            !isSingleState && styles.heroTitleCompact,
          ]}
        >
          {parsedHero.primary}
        </Text>
        {parsedHero.secondary ? (
          <Text numberOfLines={1} style={styles.heroSub}>
            {parsedHero.secondary}
          </Text>
        ) : null}
        <Text numberOfLines={1} style={styles.heroMetaMono}>
          {[formatDotDate(heroEvent.date), heroEvent.venue || heroEvent.city]
            .filter(Boolean)
            .join(' · ')}
        </Text>
      </View>
    </>
  );

  return (
    <SoraSkyCanvas mode="crown">
      <View
        style={{ flex: 1 }}
        onLayout={(e) => {
          const h = Math.round(e.nativeEvent.layout.height);
          if (h > 0 && Math.abs(h - measuredH) > 2) setMeasuredH(h);
        }}
      >
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: Math.max(insets.top, 14) + 8,
            paddingBottom: 120 + Math.max(insets.bottom, 12),
          },
        ]}
      >
        {/* Minimal Pure-Chinese Top Bar (<= 2 right orbs) */}
        <View style={styles.topBar}>
          <Text style={styles.topEyebrowMono}>
            {`${parseDateParts(heroEvent.date)?.year ?? todayParts.year} · ${isSingleState ? '下一站' : `${coreUpcoming.length} 场待去`}`}
          </Text>
          <View style={styles.topOrbs}>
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
            <GlassIconButton
              variant="light"
              size={34}
              iconSize={16}
              icon="more"
              iconColor={soraInk.cedarSlate}
              accessibilityLabel="更多"
              onPress={onOpenUtility}
            />
          </View>
        </View>

        {/* Full-Stage Twilight Countdown Hero Poster (sibling Pressables — zero nested <button>!) */}
        <View style={styles.heroPressWrap}>
          <Pressable
            accessibilityRole="button"
            onPress={() => onSelectEvent(heroEvent)}
            style={({ pressed }) => [pressed && styles.heroPressed]}
          >
            {hasHeroPhoto ? (
              <SoraCoverFrame
                source={{ uri: heroEvent.photoUri! }}
                variant="hero"
                onError={() => setHeroCoverFailed(true)}
                style={[styles.heroBox, { height: heroHeight }]}
              >
                {heroContent}
              </SoraCoverFrame>
            ) : (
              <View style={[styles.heroBox, { height: heroHeight }]}>
                {heroContent}
              </View>
            )}
          </Pressable>
          <Pressable
            accessibilityRole="button"
            hitSlop={8}
            onPress={() => void handlePickHeroCover()}
            style={({ pressed }) => [
              styles.coverActionPill,
              styles.coverActionOverlay,
              pressed && styles.coverActionPillPressed,
            ]}
          >
            <AppIcon name="photo" size={12} color={soraInk.stageIvory} />
            <Text style={styles.coverActionText}>
              {hasHeroPhoto ? '换封面' : '封面'}
            </Text>
          </Pressable>
        </View>

        {/* Dual Sky-Veil Utility Bento (Venue + Flight) */}
        <View style={styles.utilityRow}>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              haptics.selection();
              void openVenueInMaps(heroEvent.venue, heroEvent.city);
            }}
            style={styles.utilityCell}
          >
            <SoraCard tone="veil" padding={14} radius={16} style={styles.utilityCard}>
              <View style={styles.utilityEyebrowRow}>
                <AppIcon name="location" size={11.5} color={soraInk.cedarMist} />
                <Text style={styles.utilityEyebrow}>场馆</Text>
              </View>
              <Text numberOfLines={1} style={styles.utilityTitle}>
                {venueUtilityLabel}
              </Text>
              <Text style={styles.utilityLink}>打开地图 ↗</Text>
            </SoraCard>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={() => {
              haptics.selection();
              if (linkedFlight) {
                onSelectEvent(linkedFlight);
              } else {
                onAddFlightPress?.(heroEvent.date, heroEvent.city);
              }
            }}
            style={styles.utilityCell}
          >
            <SoraCard tone="veil" padding={14} radius={16} style={styles.utilityCard}>
              <View style={styles.utilityEyebrowRow}>
                <AppIcon name="flight" size={11.5} color={soraInk.cedarMist} />
                <Text style={styles.utilityEyebrow}>航班</Text>
              </View>
              <Text numberOfLines={1} style={styles.utilityTitle}>
                {linkedFlight
                  ? linkedFlight.flightNo || linkedFlight.title
                  : '关联往返航班'}
              </Text>
              <Text style={styles.utilitySub}>
                {linkedFlight
                  ? formatFlightRouteUniversal(
                      linkedFlight.departure,
                      linkedFlight.arrival
                    ) || `${linkedFlight.departure ?? ''} → ${linkedFlight.arrival ?? ''}`
                  : '+ 添加航段'}
              </Text>
            </SoraCard>
          </Pressable>
        </View>

        {/* Additional Upcoming Items (Hairline Editorial Ledger, ZERO white card stacks) */}
        {restWithoutLinkedFlight.length > 0 ? (
          <View style={styles.ledgerSection}>
            <View style={styles.ledgerHeader}>
              <Text style={styles.ledgerHeaderTitle}>后续行程</Text>
              <View style={styles.ledgerHeaderLine} />
            </View>
            {restWithoutLinkedFlight.map((item) => {
              const p = parseDateParts(item.date);
              const parsed = parseDisplayTitle(item.title);
              const diff = getDaysUntil(item.date, todayStr);
              return (
                <Pressable
                  key={item.id}
                  accessibilityRole="button"
                  onPress={() => onSelectEvent(item)}
                  style={({ pressed }) => [
                    styles.ledgerRow,
                    pressed && styles.rowPressed,
                  ]}
                >
                  <View style={styles.ledgerDateRail}>
                    <Text style={styles.ledgerDay}>
                      {p ? String(p.day).padStart(2, '0') : '--'}
                    </Text>
                    <Text style={styles.ledgerMonth}>
                      {p ? `${p.month}月` : ''}
                    </Text>
                  </View>
                  <View style={styles.ledgerBody}>
                    <Text numberOfLines={1} style={styles.ledgerTitle}>
                      {parsed.primary}
                    </Text>
                    <Text numberOfLines={1} style={styles.ledgerVenue}>
                      {item.venue || item.city}
                    </Text>
                  </View>
                  <Text style={styles.ledgerCountdown}>{`D-${diff}`}</Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}

        {/* Slim Archive Glance Row */}
        {archiveSummary.shows > 0 && onGoToMemories ? (
          <Pressable
            accessibilityRole="button"
            onPress={onGoToMemories}
            style={({ pressed }) => [
              styles.archiveBar,
              pressed && styles.rowPressed,
            ]}
          >
            <Text style={styles.archiveBarText}>
              {`${archiveSummary.year} 已归档 · ${archiveSummary.shows} 场足迹`}
            </Text>
            <AppIcon
              name="chevron-right"
              size={13}
              color={soraInk.cedarMist}
            />
          </Pressable>
        ) : null}
      </ScrollView>
      </View>
    </SoraSkyCanvas>
  );
}

const noOutline =
  Platform.OS === 'web'
    ? ({ outlineStyle: 'none' } as unknown as ViewStyle)
    : undefined;

const styles = StyleSheet.create({
  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 12,
  },
  topEyebrowMono: {
    fontFamily: soraFonts.monoMedium,
    fontSize: 11.5,
    letterSpacing: 1.4,
    color: soraInk.cedarSlate,
    fontVariant: ['tabular-nums'],
  },
  topOrbs: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  // State 0
  state0Wrap: {
    flex: 1,
    justifyContent: 'space-between',
  },
  state0ArtField: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  state0WatermarkYear: {
    position: 'absolute',
    fontFamily: soraFonts.displayLight,
    fontSize: 124,
    letterSpacing: -4,
    color: 'rgba(123, 176, 236, 0.22)',
    fontVariant: ['tabular-nums'],
    top: '16%',
  },
  state0MapWrap: {
    marginTop: 22,
    opacity: 0.96,
  },
  state0Anchor: {
    paddingHorizontal: 28,
    gap: 10,
  },
  state0EyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  state0Eyebrow: {
    fontFamily: soraFonts.monoMedium,
    fontSize: 11.5,
    letterSpacing: 1.6,
    color: soraInk.cedarSlate,
  },
  state0Headline: {
    fontFamily: soraFonts.uiRegular,
    fontSize: 28,
    lineHeight: 38,
    color: soraInk.cedarInk,
    letterSpacing: 0.2,
  },
  state0Stat: {
    fontFamily: soraFonts.monoRegular,
    fontSize: 12.5,
    color: soraInk.cedarSlate,
    fontVariant: ['tabular-nums'],
  },
  state0Actions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 14,
  },
  primaryBtn: {
    height: 46,
    paddingHorizontal: 22,
    borderRadius: soraRadii.pill,
    backgroundColor: soraInk.cedarInk,
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
    justifyContent: 'center',
    ...soraShadows.dock,
    ...noOutline,
  },
  primaryBtnPressed: {
    backgroundColor: soraAccent.cedarActionPressed,
  },
  primaryBtnText: {
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 14.5,
    color: soraInk.stageIvory,
  },
  veilBtn: {
    height: 46,
    paddingHorizontal: 20,
    borderRadius: soraRadii.pill,
    backgroundColor: soraCanvas.veilSurface,
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
    justifyContent: 'center',
    ...soraShadows.veilCard,
    ...noOutline,
  },
  veilBtnText: {
    fontFamily: soraFonts.uiMedium,
    fontSize: 14,
    color: soraInk.cedarInk,
  },
  state0Rule: {
    marginTop: 16,
  },
  state0PosterLink: {
    alignSelf: 'center',
    paddingVertical: 6,
    ...noOutline,
  },
  state0PosterLinkText: {
    fontFamily: soraFonts.uiMedium,
    fontSize: 12.5,
    color: soraAccent.irisPrimary,
  },
  // State 1 & N
  scrollContent: {
    flexGrow: 1,
  },
  heroPressWrap: {
    marginHorizontal: 14,
    borderRadius: soraRadii.poster,
    position: 'relative',
    ...soraShadows.twilightHero,
    ...noOutline,
  },
  heroPressed: {
    transform: [{ scale: 0.992 }],
    opacity: 0.96,
  },
  heroBox: {
    borderRadius: soraRadii.poster,
    overflow: 'hidden',
    paddingHorizontal: 22,
    paddingVertical: 20,
    justifyContent: 'space-between',
    backgroundColor: soraTwilight.zenith,
  },
  heroInnerFiligree: {
    position: 'absolute',
    top: 10,
    right: 10,
    bottom: 10,
    left: 10,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: soraTwilight.filigreeFrame,
  },
  heroWatermarkWrap: {
    position: 'absolute',
    top: '30%',
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  heroCodeWatermark: {
    fontFamily: soraFonts.displayLight,
    fontSize: 104,
    letterSpacing: 12,
    color: 'rgba(220, 232, 248, 0.055)',
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 2,
  },
  heroEyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  heroEyebrow: {
    fontFamily: soraFonts.uiMedium,
    fontSize: 11.5,
    letterSpacing: 1.6,
    color: soraInk.stageSecondary,
  },
  coverActionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: soraRadii.pill,
    backgroundColor: soraTwilight.mistButton,
    ...noOutline,
  },
  coverActionOverlay: {
    position: 'absolute',
    top: 18,
    right: 18,
    zIndex: 4,
  },
  coverActionPillPressed: {
    backgroundColor: soraTwilight.mistButtonPressed,
  },
  coverActionText: {
    fontFamily: soraFonts.uiMedium,
    fontSize: 11.5,
    color: soraInk.stageIvory,
  },
  heroCenter: {
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  countdownRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
    position: 'relative',
  },
  countdownPrefix: {
    position: 'absolute',
    left: -34,
    bottom: 18,
    fontFamily: soraFonts.monoMedium,
    fontSize: 20,
    letterSpacing: 0.4,
    color: soraInk.stageTertiary,
    fontVariant: ['tabular-nums'],
  },
  countdownNum: {
    fontFamily: soraFonts.displayLight,
    fontSize: 96,
    lineHeight: 98,
    letterSpacing: -3.5,
    color: soraInk.stageIvory,
    fontVariant: ['tabular-nums'],
  },
  countdownNumCompact: {
    fontSize: 70,
    lineHeight: 72,
    letterSpacing: -2.5,
  },
  heroTonight: {
    fontFamily: soraFonts.displaySemiBold,
    fontSize: 34,
    letterSpacing: 2,
    color: soraSemantics.amber.dot,
  },
  filamentWrap: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    width: 170,
    gap: 8,
  },
  filamentLine: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(200, 216, 238, 0.36)',
  },
  heroBottom: {
    zIndex: 2,
    gap: 3,
  },
  heroTitle: {
    fontFamily: soraFonts.displaySemiBold,
    fontSize: 22.5,
    lineHeight: 28,
    letterSpacing: -0.3,
    color: soraInk.stageIvory,
  },
  heroTitleCompact: {
    fontSize: 19,
    lineHeight: 24,
  },
  heroSub: {
    fontFamily: soraFonts.uiRegular,
    fontSize: 13,
    color: soraInk.stageSecondary,
  },
  heroMetaMono: {
    marginTop: 3,
    fontFamily: soraFonts.monoRegular,
    fontSize: 12,
    color: soraInk.stageSecondary,
    fontVariant: ['tabular-nums'],
  },
  heroCitySub: {
    fontFamily: soraFonts.uiRegular,
    fontSize: 11.5,
    color: soraInk.stageTertiary,
  },
  utilityRow: {
    flexDirection: 'row',
    gap: 10,
    marginHorizontal: 14,
    marginTop: 12,
  },
  utilityCell: {
    flex: 1,
    minWidth: 0,
    ...noOutline,
  },
  utilityCard: {
    gap: 4,
  },
  utilityEyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  utilityEyebrow: {
    fontFamily: soraFonts.uiMedium,
    fontSize: 10.5,
    letterSpacing: 0.8,
    color: soraInk.cedarMist,
  },
  utilityTitle: {
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 14,
    color: soraInk.cedarInk,
  },
  utilityLink: {
    fontFamily: soraFonts.uiMedium,
    fontSize: 11.5,
    color: soraAccent.irisPrimary,
    marginTop: 2,
  },
  utilitySub: {
    fontFamily: soraFonts.uiRegular,
    fontSize: 11.5,
    color: soraInk.cedarSlate,
    marginTop: 2,
  },
  ledgerSection: {
    marginHorizontal: 18,
    marginTop: 22,
  },
  ledgerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 6,
  },
  ledgerHeaderTitle: {
    fontFamily: soraFonts.uiMedium,
    fontSize: 11.5,
    color: soraInk.cedarMist,
  },
  ledgerHeaderLine: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
    backgroundColor: soraCanvas.silverHairline,
  },
  ledgerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: soraCanvas.silverHairline,
    ...noOutline,
  },
  rowPressed: {
    opacity: 0.72,
  },
  ledgerDateRail: {
    width: 36,
    alignItems: 'center',
  },
  ledgerDay: {
    fontFamily: soraFonts.monoMedium,
    fontSize: 15,
    color: soraInk.cedarSlate,
    fontVariant: ['tabular-nums'],
  },
  ledgerMonth: {
    fontFamily: soraFonts.uiRegular,
    fontSize: 10,
    color: soraInk.cedarMist,
  },
  ledgerBody: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  ledgerTitle: {
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 15,
    color: soraInk.cedarInk,
  },
  ledgerVenue: {
    fontFamily: soraFonts.uiRegular,
    fontSize: 12,
    color: soraInk.cedarMist,
  },
  ledgerCountdown: {
    fontFamily: soraFonts.monoMedium,
    fontSize: 11.5,
    color: soraAccent.irisPrimary,
    fontVariant: ['tabular-nums'],
  },
  archiveBar: {
    marginHorizontal: 18,
    marginTop: 18,
    paddingVertical: 13,
    paddingHorizontal: 2,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: soraCanvas.silverHairline,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    ...noOutline,
  },
  archiveBarText: {
    fontFamily: soraFonts.uiMedium,
    fontSize: 12.5,
    color: soraInk.cedarSlate,
  },
  pressed: {
    opacity: 0.78,
  },
});
