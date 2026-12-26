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
  formatDotDateJp,
  getDaysUntil as getDaysUntilInfo,
  getJapanTodayString,
  parseDateParts,
} from '../utils/date';
import { openVenueInMaps } from '../utils/maps';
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
  onOpenVenueMap?: (venue?: string, city?: string, lat?: number, lon?: number) => void;
  onGoToMemories?: () => void;
  onOpenYearReview?: () => void;
  onShowToast?: (msg: string) => void;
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
  onOpenVenueMap,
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
              {`${todayParts.year}.${String(todayParts.month).padStart(2, '0')}`}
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
            {archiveSummary.shows > 0 ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="翻阅年度年鉴"
                onPress={onOpenYearReview ?? onGoToMemories}
                style={({ pressed }) => [
                  styles.state0ArchivePill,
                  pressed && styles.rowPressed,
                ]}
              >
                <Text style={styles.state0YearNum}>{archiveSummary.year}</Text>
                <View style={styles.state0Dot} />
                <View style={styles.state0StatPair}>
                  <AppIcon name="ticket" size={13} color={soraAccent.irisPrimary} />
                  <Text style={styles.state0StatNum}>{archiveSummary.shows}</Text>
                </View>
                <View style={styles.state0StatPair}>
                  <AppIcon name="location" size={13} color={soraAccent.irisPrimary} />
                  <Text style={styles.state0StatNum}>{archiveSummary.cities}</Text>
                </View>
                <AppIcon
                  name="chevron-right"
                  size={13}
                  color={soraInk.cedarMist}
                />
              </Pressable>
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="粘贴日程"
                onPress={onQuickPastePress}
                style={({ pressed }) => [
                  styles.state0PasteOrb,
                  pressed && styles.rowPressed,
                ]}
              >
                <AppIcon name="paste" size={16} color={soraAccent.irisPrimary} />
              </Pressable>
            )}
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
          <View pointerEvents="none" style={styles.heroInnerFiligree} />
        </>
      ) : null}

      <View style={styles.heroTopRow} />

      <View style={styles.heroCenter}>
        {daysLeft === 0 ? (
          <View style={styles.todayStarRow}>
            <SoraStarMark
              size={26}
              color={soraSemantics.amber.dot}
              centerColor={soraInk.stageIvory}
            />
            <Text style={styles.heroTonight}>0</Text>
          </View>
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
          {[formatDotDateJp(heroEvent.date), heroEvent.venue || heroEvent.city]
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
        {/* Minimal Zero-Chrome Top Bar */}
        <View style={styles.topBar}>
          <Text style={styles.topEyebrowMono}>
            {String(parseDateParts(heroEvent.date)?.year ?? todayParts.year)}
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
            accessibilityLabel={hasHeroPhoto ? '更换封面' : '添加封面'}
            hitSlop={8}
            onPress={() => void handlePickHeroCover()}
            style={({ pressed }) => [
              styles.coverActionOrb,
              styles.coverActionOverlay,
              pressed && styles.coverActionPillPressed,
            ]}
          >
            <AppIcon name="photo-plus" size={16} color={soraInk.stageIvory} />
          </Pressable>
        </View>

        {/* Dual Utility Bento: Raised Frosted Venue + Borderless Recessed Flight Well */}
        <View style={styles.utilityRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`打开地图 ${venueUtilityLabel}`}
            onPress={() => {
              haptics.selection();
              if (onOpenVenueMap) {
                onOpenVenueMap(
                  heroEvent.venue,
                  heroEvent.city,
                  heroEvent.lat,
                  heroEvent.lon
                );
              } else {
                void openVenueInMaps(
                  heroEvent.venue,
                  heroEvent.city,
                  heroEvent.lat,
                  heroEvent.lon
                );
              }
            }}
            style={styles.utilityCell}
          >
            <SoraCard tone="veil" padding={14} radius={18} style={styles.utilityCard}>
              <View style={styles.utilityTopIcons}>
                <AppIcon name="location" size={15} color={soraInk.cedarInk} />
                <AppIcon name="external-link" size={13.5} color={soraInk.cedarMist} />
              </View>
              <Text numberOfLines={1} style={styles.utilityTitle}>
                {venueUtilityLabel}
              </Text>
              <Text numberOfLines={1} style={styles.utilityCity}>
                {heroEvent.city}
              </Text>
            </SoraCard>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={linkedFlight ? '查看航班' : '添加航班'}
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
            {linkedFlight ? (
              <SoraCard tone="veil" padding={14} radius={18} style={styles.utilityCard}>
                <View style={styles.utilityTopIcons}>
                  <AppIcon name="flight" size={15} color={soraAccent.irisPrimary} />
                  <AppIcon name="chevron-right" size={13} color={soraInk.cedarMist} />
                </View>
                <Text numberOfLines={1} style={styles.utilityTitle}>
                  {linkedFlight.flightNo || linkedFlight.title}
                </Text>
                <Text numberOfLines={1} style={styles.utilityCity}>
                  {[linkedFlight.departure, linkedFlight.arrival]
                    .filter(Boolean)
                    .join(' → ')}
                </Text>
              </SoraCard>
            ) : (
              <View style={styles.flightEmptyWell}>
                <AppIcon name="flight" size={21} color={soraInk.cedarSlate} />
                <AppIcon name="plus" size={14} color={soraInk.cedarMist} />
              </View>
            )}
          </Pressable>
        </View>

        {/* Additional Upcoming Items (Zero-Chrome Hairline Editorial Ledger) */}
        {restWithoutLinkedFlight.length > 0 ? (
          <View style={styles.ledgerSection}>
            <View style={styles.ledgerHeader}>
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
                      {p ? String(p.month).padStart(2, '0') : ''}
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

        {/* Slim Zero-Chrome Archive Glance Row */}
        {archiveSummary.shows > 0 && onGoToMemories ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="查看历史足迹"
            onPress={onGoToMemories}
            style={({ pressed }) => [
              styles.archiveBar,
              pressed && styles.rowPressed,
            ]}
          >
            <View style={styles.archiveBarLeft}>
              <Text style={styles.archiveBarYear}>{archiveSummary.year}</Text>
              <View style={styles.state0Dot} />
              <AppIcon name="ticket" size={12.5} color={soraInk.cedarMist} />
              <Text style={styles.archiveBarText}>{archiveSummary.shows}</Text>
            </View>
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
    paddingHorizontal: 22,
    alignItems: 'center',
  },
  state0ArchivePill: {
    width: '100%',
    height: 52,
    borderRadius: soraRadii.module,
    backgroundColor: soraCanvas.veilSurface,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    ...soraShadows.veilCard,
    ...noOutline,
  },
  state0YearNum: {
    fontFamily: soraFonts.monoMedium,
    fontSize: 13.5,
    color: soraInk.cedarInk,
    fontVariant: ['tabular-nums'],
  },
  state0Dot: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: soraCanvas.silverMetallic,
  },
  state0StatPair: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4.5,
  },
  state0StatNum: {
    fontFamily: soraFonts.monoMedium,
    fontSize: 13,
    color: soraInk.cedarSlate,
    fontVariant: ['tabular-nums'],
    flexShrink: 0,
  },
  state0PasteOrb: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: soraCanvas.veilSurface,
    alignItems: 'center',
    justifyContent: 'center',
    ...soraShadows.veilCard,
    ...noOutline,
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
  coverActionOrb: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: soraTwilight.mistButton,
    ...noOutline,
  },
  todayStarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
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
    left: -27,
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
    gap: 5,
    minHeight: 92,
    justifyContent: 'space-between',
  },
  utilityTopIcons: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  utilityTitle: {
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 14.5,
    color: soraInk.cedarInk,
  },
  utilityCity: {
    fontFamily: soraFonts.uiRegular,
    fontSize: 12,
    color: soraInk.cedarMist,
  },
  flightEmptyWell: {
    flex: 1,
    minHeight: 92,
    borderRadius: 18,
    backgroundColor: '#EAF1FA',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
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
  archiveBarLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  archiveBarYear: {
    fontFamily: soraFonts.monoMedium,
    fontSize: 12.5,
    color: soraInk.cedarInk,
    fontVariant: ['tabular-nums'],
  },
  archiveBarText: {
    fontFamily: soraFonts.monoRegular,
    fontSize: 12.5,
    color: soraInk.cedarSlate,
    fontVariant: ['tabular-nums'],
  },
  pressed: {
    opacity: 0.78,
  },
});
