import React, { useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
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
  noOutline,
  soraFixedStage,
  soraFonts,
  soraRadius,
  useSoraTheme,
} from '../ui';
import { JAPAN_ISLAND_PATHS, aggregateMapData } from '../data/japanGeo';
import {
  formatCountdownParts,
  formatDotDateJp,
  getJapanTodayString,
  parseDateParts,
} from '../utils/date';
import { openVenueInMaps } from '../utils/maps';
import { parseDisplayTitle } from '../utils/titleFormat';
import * as haptics from '../utils/haptics';

interface PlanScreenProps {
  events: EventItem[];
  attendedEvents?: EventItem[];
  attendedCount?: number;
  loading: boolean;
  onSelectEvent: (event: EventItem) => void;
  onCheckInEvent: (event: EventItem) => void;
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

function ArchipelagoBackdrop({ attendedEvents }: { attendedEvents: EventItem[] }) {
  const { theme } = useSoraTheme();
  const geo = theme.extensions.geoMap;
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
      <Path d={JAPAN_ISLAND_PATHS.hokkaido} fill={geo.land} stroke={geo.coastline} strokeWidth={1.1} />
      <Path d={JAPAN_ISLAND_PATHS.honshu} fill={geo.land} stroke={geo.coastline} strokeWidth={1.1} />
      <Path d={JAPAN_ISLAND_PATHS.shikoku} fill={geo.land} stroke={geo.coastline} strokeWidth={1.1} />
      <Path d={JAPAN_ISLAND_PATHS.kyushu} fill={geo.land} stroke={geo.coastline} strokeWidth={1.1} />
      {mapData.tripArcs.map((arc) => (
        <Path
          key={arc.id}
          d={arc.pathD}
          stroke={geo.routeArc}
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
            <Circle cx={g.x} cy={g.y} r={r * 2.1} fill={geo.dotRing} />
            <Path
              d={`M${g.x} ${g.y - r * 1.15} L${g.x + r * 0.35} ${g.y - r * 0.35} L${g.x + r * 1.15} ${g.y} L${g.x + r * 0.35} ${g.y + r * 0.35} L${g.x} ${g.y + r * 1.15} L${g.x - r * 0.35} ${g.y + r * 0.35} L${g.x - r * 1.15} ${g.y} L${g.x - r * 0.35} ${g.y - r * 0.35} Z`}
              fill={geo.dotVisited}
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
  const { theme, isDark } = useSoraTheme();
  const c = theme.color;
  const insets = useSafeAreaInsets();
  const { height: winH } = useWindowDimensions();
  const todayStr = getJapanTodayString();
  const todayParts = parseDateParts(todayStr) ?? { year: 2026, month: 12, day: 26 };
  const [heroCoverFailed, setHeroCoverFailed] = useState(false);
  const [coverMenuOpen, setCoverMenuOpen] = useState(false);
  const [scrolledPastHero, setScrolledPastHero] = useState(false);
  const [activeUpcomingYear, setActiveUpcomingYear] = useState<number | null>(null);
  const [measuredH, setMeasuredH] = useState(0);
  const scrollViewRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const yearDividerYRef = useRef<{ year: number; y: number }[]>([]);
  const effectiveH = measuredH > 0 ? measuredH : winH;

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

  const sortedAttended = useMemo(
    () => [...attendedEvents].sort((a, b) => b.date.localeCompare(a.date)),
    [attendedEvents]
  );

  const latestYear = sortedAttended[0]
    ? (parseDateParts(sortedAttended[0].date)?.year ?? todayParts.year)
    : todayParts.year;
  const latestYearCoreEvents = sortedAttended.filter(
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
          <ActivityIndicator color={c.semantic.accent} />
        </View>
      </SoraSkyCanvas>
    );
  }

  // State 0: Clear-sky atmospheric art canvas (zero modal card, zero duplicate FAB)
  if (!heroEvent) {
    return (
      <SoraSkyCanvas mode="full">
        <View
          style={[
            styles.state0Wrap,
            {
              paddingTop: Math.max(insets.top, 14) + 10,
              paddingBottom: 96 + Math.max(insets.bottom, 12),
            },
          ]}
        >
          <View style={styles.topBar}>
            <View />
            <GlassIconButton
              variant="light"
              size={34}
              iconSize={16}
              icon="more"
              iconColor={c.text.secondary}
              accessibilityLabel="更多"
              onPress={onOpenUtility}
            />
          </View>

          <View style={styles.state0ArtField}>
            <Text
              style={[
                styles.state0WatermarkYear,
                {
                  color: c.text.ghost,
                  fontFamily: isDark ? soraFonts.displayLight : soraFonts.displayRegular,
                },
              ]}
            >
              {archiveSummary.year}
            </Text>
            <View style={styles.state0MapWrap}>
              <ArchipelagoBackdrop attendedEvents={attendedEvents} />
            </View>
          </View>

          <View style={styles.state0Anchor}>
            {archiveSummary.shows > 0 && onGoToMemories ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="查看历史足迹"
                onPress={onGoToMemories}
                style={({ pressed }) => [styles.state0ArchiveTouch, pressed && styles.rowPressed]}
              >
                <SoraCard
                  material="elevated"
                  radius={soraRadius.md}
                  padding={0}
                  style={styles.state0ArchivePill}
                >
                  <Text style={[styles.state0YearNum, { color: c.text.primary }]}>
                    {archiveSummary.year}
                  </Text>
                  <View style={styles.state0StatPair}>
                    <AppIcon name="ticket" size={14} color={c.semantic.accent} />
                    <Text style={[styles.state0StatNum, { color: c.text.secondary }]}>
                      {archiveSummary.shows}
                    </Text>
                  </View>
                  <View style={styles.state0StatPair}>
                    <AppIcon name="location" size={14} color={c.semantic.accent} />
                    <Text style={[styles.state0StatNum, { color: c.text.secondary }]}>
                      {archiveSummary.cities}
                    </Text>
                  </View>
                  <View style={styles.flex1} />
                  <AppIcon name="chevron-right" size={14} color={c.icon.muted} />
                </SoraCard>
              </Pressable>
            ) : (
              <GlassIconButton
                variant="light"
                size={44}
                iconSize={16}
                icon="paste"
                iconColor={c.semantic.accent}
                accessibilityLabel="粘贴日程"
                onPress={onQuickPastePress}
              />
            )}
          </View>
        </View>
      </SoraSkyCanvas>
    );
  }

  const isSingleState = restEvents.length === 0;
  const isDuoState = restEvents.length === 1;
  const heroCountdown = formatCountdownParts(heroEvent.date);
  const heroYear = parseDateParts(heroEvent.date)?.year ?? todayParts.year;
  const parsedHero = parseDisplayTitle(heroEvent.title);
  const hasHeroPhoto = Boolean(heroEvent.photoUri && !heroCoverFailed);
  const isCompactH = effectiveH <= 700;
  const heroHeight = isSingleState
    ? isCompactH
      ? Math.max(300, Math.round(effectiveH * 0.50))
      : Math.min(488, Math.max(430, Math.round(effectiveH * 0.56)))
    : isDuoState
      ? isCompactH
        ? 256
        : 340
      : isCompactH
        ? 228
        : 268;
  const venueUtilityLabel =
    (heroEvent.venue || heroEvent.city || '待补充')
      .replace(/\s*[（(]TOKYO[）)]\s*$/i, '')
      .trim();

  const restWithoutLinkedFlight = linkedFlight
    ? restEvents.filter((e) => e.id !== linkedFlight.id)
    : restEvents;

  const countdownFontFamily = isDark
    ? soraFonts.displayLight
    : soraFonts.displayRegular;

  const heroContent = (
    <>
      <LinearGradient
        colors={[soraFixedStage.base, soraFixedStage.horizon, soraFixedStage.deepEdge]}
        locations={[0, 0.58, 1]}
        start={{ x: 0.08, y: 0 }}
        end={{ x: 0.92, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} pointerEvents="none">
        <Defs>
          <RadialGradient id="skyBloom" cx="12%" cy="0%" r="68%">
            <Stop offset="0%" stopColor="#82B8FF" stopOpacity="0.24" />
            <Stop offset="100%" stopColor="#131822" stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id="goldGlint" cx="96%" cy="94%" r="55%">
            <Stop offset="0%" stopColor="#F7B98D" stopOpacity="0.14" />
            <Stop offset="100%" stopColor="#131822" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#skyBloom)" />
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#goldGlint)" />
      </Svg>

      <View style={styles.heroTopRow} />

      <View style={styles.heroCenter}>
        {heroCountdown.kind === 'today' ? (
          <View style={styles.todayStarRow}>
            <SoraStarMark size={24} color="#F7B98D" centerColor={soraFixedStage.inkPrimary} />
            <Text style={styles.heroTonight}>今天</Text>
          </View>
        ) : heroCountdown.kind === 'tomorrow' ? (
          <Text style={[styles.heroTomorrow, { color: soraFixedStage.inkPrimary }]}>
            明天
          </Text>
        ) : heroCountdown.kind === 'far' ? (
          <Text
            style={[
              isSingleState && !isCompactH ? styles.countdownNum : styles.countdownNumCompact,
              { fontFamily: countdownFontFamily },
            ]}
          >
            {heroCountdown.primary}
          </Text>
        ) : (
          <View style={styles.countdownRow}>
            <Text
              style={[
                isSingleState && !isCompactH ? styles.countdownNum : styles.countdownNumCompact,
                {
                  fontFamily:
                    heroCountdown.kind === 'soon' ? soraFonts.displaySemiBold : countdownFontFamily,
                  color:
                    heroCountdown.kind === 'soon'
                      ? soraFixedStage.accentLuminous
                      : soraFixedStage.inkPrimary,
                },
              ]}
            >
              {heroCountdown.primary}
            </Text>
            {heroCountdown.unit ? (
              <Text style={styles.countdownUnit}>{heroCountdown.unit}</Text>
            ) : null}
          </View>
        )}
        <View style={styles.filamentWrap}>
          <View style={styles.filamentLine} />
          <SoraStarMark size={10} color={soraFixedStage.accentLuminous} centerColor="#F7B98D" />
          <View style={styles.filamentLine} />
        </View>
      </View>

      <View style={styles.heroBottom}>
        <Text numberOfLines={2} style={styles.heroTitle}>
          {parsedHero.primary}
        </Text>
        {parsedHero.secondary ? (
          <Text numberOfLines={1} style={styles.heroSub}>
            {parsedHero.secondary}
          </Text>
        ) : null}
        <View style={styles.heroMetaRow}>
          <Text style={styles.heroMetaMono}>{formatDotDateJp(heroEvent.date)}</Text>
          {heroEvent.venue || heroEvent.city ? (
            <Text numberOfLines={1} style={[styles.heroMetaMono, styles.flexShrink1]}>
              {heroEvent.venue || heroEvent.city}
            </Text>
          ) : null}
        </View>
      </View>
    </>
  );

  return (
    <SoraSkyCanvas mode="crown">
      <View
        style={styles.flex1}
        onLayout={(e) => {
          const h = Math.round(e.nativeEvent.layout.height);
          if (h > 0 && Math.abs(h - measuredH) > 2) setMeasuredH(h);
        }}
      >
        <ScrollView
          ref={scrollViewRef}
          showsVerticalScrollIndicator={false}
          scrollEventThrottle={16}
          onScroll={(e) => {
            if (restWithoutLinkedFlight.length === 0) return;
            const y = e.nativeEvent.contentOffset.y;
            const past = y > heroHeight - 40;
            if (past !== scrolledPastHero) setScrolledPastHero(past);
            let nextYr = heroYear;
            for (const mark of yearDividerYRef.current) {
              if (mark.y <= y + 64) {
                nextYr = mark.year;
              }
            }
            if (nextYr !== activeUpcomingYear) setActiveUpcomingYear(nextYr);
          }}
          contentContainerStyle={[
            styles.scrollContent,
            {
              paddingTop: Math.max(insets.top, 14) + 10,
              paddingBottom: 120 + Math.max(insets.bottom, 12),
            },
          ]}
        >
          <View style={styles.topBar}>
            {restWithoutLinkedFlight.length > 0 && scrolledPastHero ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="回到顶部"
                onPress={() => {
                  haptics.selection();
                  scrollViewRef.current?.scrollTo({ y: 0, animated: true });
                }}
                style={[
                  styles.stickyYearPill,
                  { backgroundColor: c.bg.surface.elevated },
                ]}
              >
                <Text style={[styles.topEyebrowMono, { color: c.text.primary }]}>
                  {String(activeUpcomingYear ?? heroYear)}
                </Text>
                <AppIcon name="chevron-up" size={12} color={c.text.secondary} />
              </Pressable>
            ) : (
              <View />
            )}
            <View style={styles.topOrbs}>
              {onOpenMap ? (
                <GlassIconButton
                  variant="light"
                  size={34}
                  iconSize={16}
                  icon="map"
                  iconColor={c.text.secondary}
                  accessibilityLabel="足迹版图"
                  onPress={onOpenMap}
                />
              ) : null}
              <GlassIconButton
                variant="light"
                size={34}
                iconSize={16}
                icon="more"
                iconColor={c.text.secondary}
                accessibilityLabel="更多"
                onPress={onOpenUtility}
              />
            </View>
          </View>

          {/* Dual-Track Hero: 7-stop easing scrim on uploaded photos (top 44% crystal clear, Scrim-in-Chip countdown avoids signature collision) */}
          <View style={[styles.heroPressWrap, theme.shadow.drop.md]}>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                if (coverMenuOpen) {
                  setCoverMenuOpen(false);
                  return;
                }
                onSelectEvent(heroEvent);
              }}
              onLongPress={() => {
                if (!hasHeroPhoto) return;
                haptics.impactLight();
                setCoverMenuOpen(true);
              }}
              delayLongPress={380}
              style={({ pressed }) => [pressed && styles.heroPressed]}
            >
              {hasHeroPhoto ? (
                <SoraCoverFrame
                  source={{ uri: heroEvent.photoUri! }}
                  variant="hero"
                  onError={() => setHeroCoverFailed(true)}
                  style={[styles.photoHeroBox, { height: heroHeight }]}
                >
                  <View style={styles.photoHeroBottom}>
                    <View style={styles.photoHeroLeft}>
                      <Text numberOfLines={2} style={styles.splitHeroTitle}>
                        {parsedHero.primary}
                      </Text>
                      {parsedHero.secondary ? (
                        <Text numberOfLines={1} style={styles.splitHeroSub}>
                          {parsedHero.secondary}
                        </Text>
                      ) : null}
                      <Text style={styles.splitHeroDate}>
                        {formatDotDateJp(heroEvent.date)}
                      </Text>
                    </View>
                    <View style={styles.scrimChip}>
                      {heroCountdown.kind === 'today' ? (
                        <SoraStarMark size={14} color="#F7B98D" centerColor={soraFixedStage.inkPrimary} />
                      ) : null}
                      <Text style={styles.scrimChipPrimary}>
                        {heroCountdown.primary}
                      </Text>
                      {heroCountdown.unit ? (
                        <Text style={styles.scrimChipUnit}>
                          {heroCountdown.unit}
                        </Text>
                      ) : null}
                      <AppIcon name="chevron-right" size={12} color={soraFixedStage.inkSecondary} />
                    </View>
                  </View>
                </SoraCoverFrame>
              ) : (
                <View style={[styles.heroBox, { height: heroHeight }]}>
                  {heroContent}
                </View>
              )}
            </Pressable>

            {!hasHeroPhoto ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="添加封面"
                hitSlop={8}
                onPress={() => void handlePickHeroCover()}
                style={({ pressed }) => [
                  styles.coverActionOrb,
                  styles.coverActionOverlay,
                  pressed && styles.coverActionPillPressed,
                ]}
              >
                <AppIcon name="photo-plus" size={16} color={soraFixedStage.inkPrimary} />
              </Pressable>
            ) : null}

            {hasHeroPhoto && coverMenuOpen ? (
              <View
                style={[
                  styles.coverPopover,
                  { backgroundColor: c.bg.surface.elevated },
                  theme.shadow.drop.md,
                ]}
              >
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    setCoverMenuOpen(false);
                    void handlePickHeroCover();
                  }}
                  style={styles.coverPopoverItem}
                >
                  <AppIcon name="photo-plus" size={15} color={c.text.primary} />
                  <Text style={[styles.coverPopoverText, { color: c.text.primary }]}>
                    更换封面
                  </Text>
                </Pressable>
                <View
                  style={[styles.coverPopoverDivider, { backgroundColor: c.divider.hairline.subtle }]}
                />
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    setCoverMenuOpen(false);
                    haptics.selection();
                    onUpdateCover?.(heroEvent.id, '');
                  }}
                  style={styles.coverPopoverItem}
                >
                  <AppIcon name="trash" size={15} color={c.semantic.danger} />
                  <Text style={[styles.coverPopoverText, { color: c.semantic.danger }]}>
                    移除封面
                  </Text>
                </Pressable>
              </View>
            ) : null}
          </View>

          {/* Dual Utility Bento: Z1 elevated shadow.none cards */}
          <View style={styles.utilityRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`打开地图 ${venueUtilityLabel}`}
              onPress={() => {
                haptics.selection();
                if (onOpenVenueMap) {
                  onOpenVenueMap(heroEvent.venue, heroEvent.city, heroEvent.lat, heroEvent.lon);
                } else {
                  void openVenueInMaps(heroEvent.venue, heroEvent.city, heroEvent.lat, heroEvent.lon);
                }
              }}
              style={styles.utilityCell}
            >
              <SoraCard material="elevated" padding={14} radius={soraRadius.md} style={styles.utilityCard}>
                <View style={styles.utilityTopIcons}>
                  <AppIcon name="location" size={15} color={c.text.primary} />
                  <AppIcon name="external-link" size={14} color={c.icon.muted} />
                </View>
                <Text numberOfLines={1} style={[styles.utilityTitle, { color: c.text.primary }]}>
                  {venueUtilityLabel}
                </Text>
                <Text numberOfLines={1} style={[styles.utilityCity, { color: c.text.secondary }]}>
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
                <SoraCard material="elevated" padding={14} radius={soraRadius.md} style={styles.utilityCard}>
                  <View style={styles.utilityTopIcons}>
                    <AppIcon name="flight" size={15} color={c.text.secondary} />
                    <Text style={[styles.flightCodeRail, { color: c.text.secondary }]}>
                      {linkedFlight.flightNo || ''}
                    </Text>
                  </View>
                  <Text numberOfLines={1} style={[styles.utilityTitleMono, { color: c.text.primary }]}>
                    {linkedFlight.startTime || linkedFlight.title}
                  </Text>
                  <Text numberOfLines={1} style={[styles.utilityCity, { color: c.text.secondary }]}>
                    {[linkedFlight.departure, linkedFlight.arrival].filter(Boolean).join(' → ')}
                  </Text>
                </SoraCard>
              ) : (
                <View
                  style={[
                    styles.flightEmptyWell,
                    {
                      backgroundColor: c.bg.surface.elevated,
                      borderColor: c.divider.hairline.placeholder,
                    },
                  ]}
                >
                  <AppIcon name="flight" size={20} color={c.text.primary} />
                  <AppIcon name="plus" size={14} color={c.text.secondary} />
                </View>
              )}
            </Pressable>
          </View>

          {restWithoutLinkedFlight.length > 0 ? (
            <View
              style={styles.ledgerSection}
              onLayout={() => {
                yearDividerYRef.current = [];
              }}
            >
              <View style={styles.ledgerHeader}>
                <View
                  style={[
                    styles.ledgerHeaderLine,
                    { backgroundColor: c.divider.hairline.subtle },
                  ]}
                />
              </View>
              {(() => {
                let lastYear = heroYear;
                const ledgerBaseOffset = heroHeight + 132;
                return restWithoutLinkedFlight.map((item) => {
                  const p = parseDateParts(item.date);
                  const itemYear = p?.year ?? heroYear;
                  const showYearDivider = itemYear !== lastYear;
                  lastYear = itemYear;
                  const mmdd = p
                    ? `${String(p.month).padStart(2, '0')}.${String(p.day).padStart(2, '0')}`
                    : '--.--';

                  const yearHeaderNode = showYearDivider ? (
                    <View
                      onLayout={(e) => {
                        const absY = ledgerBaseOffset + e.nativeEvent.layout.y;
                        const existing = yearDividerYRef.current.filter(
                          (x) => x.year !== itemYear
                        );
                        existing.push({ year: itemYear, y: absY });
                        existing.sort((a, b) => a.y - b.y);
                        yearDividerYRef.current = existing;
                      }}
                      style={styles.ledgerYearDivider}
                    >
                      <Text style={[styles.ledgerYearText, { color: c.text.tertiary }]}>
                        {String(itemYear)}
                      </Text>
                      <View
                        style={[
                          styles.ledgerYearRule,
                          { backgroundColor: c.divider.hairline.subtle },
                        ]}
                      />
                    </View>
                  ) : null;

                  if (item.category === 'flight') {
                    const route =
                      item.departure && item.arrival
                        ? `${item.departure} → ${item.arrival}`
                        : item.title;
                    return (
                      <React.Fragment key={item.id}>
                        {yearHeaderNode}
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => onSelectEvent(item)}
                          style={({ pressed }) => [
                            styles.ledgerFlightThread,
                            { backgroundColor: c.bg.layer.recessed },
                            pressed && styles.rowPressed,
                          ]}
                        >
                          <AppIcon name="flight" size={14} color={c.text.secondary} />
                          <Text style={[styles.ledgerFlightDate, { color: c.text.tertiary }]}>
                            {mmdd}
                          </Text>
                          {item.startTime ? (
                            <Text style={[styles.ledgerFlightTime, { color: c.text.primary }]}>
                              {item.startTime}
                            </Text>
                          ) : null}
                          <Text
                            numberOfLines={1}
                            style={[styles.ledgerFlightRoute, { color: c.text.primary }]}
                          >
                            {route}
                          </Text>
                          {item.flightNo ? (
                            <Text style={[styles.ledgerFlightCode, { color: c.text.secondary }]}>
                              {item.flightNo}
                            </Text>
                          ) : null}
                        </Pressable>
                      </React.Fragment>
                    );
                  }

                  const parsed = parseDisplayTitle(item.title);
                  const cd = formatCountdownParts(item.date);
                  const isSoon =
                    cd.kind === 'today' ||
                    cd.kind === 'tomorrow' ||
                    cd.kind === 'soon';
                  return (
                    <React.Fragment key={item.id}>
                      {yearHeaderNode}
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => onSelectEvent(item)}
                        style={({ pressed }) => [
                          styles.ledgerRow,
                          { borderBottomColor: c.divider.hairline.subtle },
                          pressed && styles.rowPressed,
                        ]}
                      >
                        <View style={styles.ledgerDateRail}>
                          <Text style={[styles.ledgerDay, { color: c.text.primary }]}>
                            {p ? String(p.day).padStart(2, '0') : '--'}
                          </Text>
                          <Text style={[styles.ledgerMonth, { color: c.text.tertiary }]}>
                            {p ? String(p.month).padStart(2, '0') : ''}
                          </Text>
                        </View>
                        <View style={styles.ledgerBody}>
                          <Text numberOfLines={1} style={[styles.ledgerTitle, { color: c.text.primary }]}>
                            {parsed.primary}
                          </Text>
                          <Text numberOfLines={1} style={[styles.ledgerVenue, { color: c.text.secondary }]}>
                            {item.venue || item.city}
                          </Text>
                        </View>
                        {cd.primary ? (
                          <View style={styles.ledgerCountdownWrap}>
                            <Text
                              style={[
                                styles.ledgerCountdownPrimary,
                                {
                                  color: isSoon
                                    ? c.semantic.accent
                                    : c.text.primary,
                                },
                              ]}
                            >
                              {cd.primary}
                            </Text>
                            {cd.unit ? (
                              <Text
                                style={[
                                  styles.ledgerCountdownUnit,
                                  { color: c.text.secondary },
                                ]}
                              >
                                {cd.unit}
                              </Text>
                            ) : null}
                          </View>
                        ) : null}
                      </Pressable>
                    </React.Fragment>
                  );
                });
              })()}
            </View>
          ) : null}
        </ScrollView>
      </View>
    </SoraSkyCanvas>
  );
}

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  flexShrink1: { flexShrink: 1 },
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
    fontFamily: soraFonts.monoSemiBold,
    fontSize: 12,
    letterSpacing: 1.2,
    fontVariant: ['tabular-nums'],
  },
  topOrbs: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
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
    fontSize: 64,
    lineHeight: 64,
    letterSpacing: -2,
    fontVariant: ['tabular-nums'],
    top: '16%',
  },
  state0MapWrap: {
    marginTop: 20,
    opacity: 0.96,
  },
  state0Anchor: {
    paddingHorizontal: 20,
    alignItems: 'center',
  },
  state0ArchiveTouch: {
    width: '100%',
    ...noOutline,
  },
  state0ArchivePill: {
    width: '100%',
    height: 52,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  state0YearNum: {
    fontFamily: soraFonts.monoSemiBold,
    fontSize: 14,
    fontVariant: ['tabular-nums'],
  },
  state0StatPair: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  state0StatNum: {
    fontFamily: soraFonts.monoSemiBold,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
    flexShrink: 0,
  },
  scrollContent: {
    flexGrow: 1,
  },
  heroPressWrap: {
    marginHorizontal: 16,
    borderRadius: soraRadius.lg,
    position: 'relative',
    ...noOutline,
  },
  heroPressed: {
    transform: [{ scale: 0.992 }],
    opacity: 0.96,
  },
  heroBox: {
    borderRadius: soraRadius.lg,
    overflow: 'hidden',
    paddingHorizontal: 20,
    paddingVertical: 20,
    justifyContent: 'space-between',
    backgroundColor: soraFixedStage.base,
  },
  heroInnerFiligree: {
    position: 'absolute',
    top: 10,
    right: 10,
    bottom: 10,
    left: 10,
    borderRadius: soraRadius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: soraFixedStage.hairline,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 2,
  },
  coverActionOrb: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: soraFixedStage.overlayBtn,
    ...noOutline,
  },
  coverActionOverlay: {
    position: 'absolute',
    top: 16,
    right: 16,
    zIndex: 4,
  },
  coverActionPillPressed: {
    backgroundColor: soraFixedStage.overlayBtnPressed,
  },
  heroCenter: {
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  todayStarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  countdownRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
    gap: 6,
  },
  countdownUnit: {
    fontFamily: soraFonts.uiRegular,
    fontSize: 14,
    lineHeight: 20,
    color: soraFixedStage.inkSecondary,
  },
  heroTomorrow: {
    fontFamily: soraFonts.displaySemiBold,
    fontSize: 52,
    lineHeight: 56,
  },
  countdownNum: {
    fontSize: 64,
    lineHeight: 68,
    letterSpacing: -2,
    color: soraFixedStage.inkPrimary,
    fontVariant: ['tabular-nums'],
  },
  countdownNumCompact: {
    fontSize: 52,
    lineHeight: 56,
    letterSpacing: -1.5,
    color: soraFixedStage.inkPrimary,
    fontVariant: ['tabular-nums'],
  },
  heroTonight: {
    fontFamily: soraFonts.displaySemiBold,
    fontSize: 52,
    lineHeight: 56,
    color: '#F7B98D',
  },
  filamentWrap: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    width: 168,
    gap: 10,
  },
  filamentLine: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
    backgroundColor: soraFixedStage.hairlineStrong,
  },
  heroBottom: {
    zIndex: 2,
    gap: 4,
  },
  heroTitle: {
    fontFamily: soraFonts.displaySemiBold,
    fontSize: 20,
    lineHeight: 25,
    letterSpacing: -0.2,
    color: soraFixedStage.inkPrimary,
  },
  heroSub: {
    fontFamily: soraFonts.uiRegular,
    fontSize: 14,
    lineHeight: 20,
    color: soraFixedStage.inkSecondary,
  },
  heroMetaRow: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  heroMetaMono: {
    fontFamily: soraFonts.monoRegular,
    fontSize: 12,
    lineHeight: 16,
    color: soraFixedStage.inkSecondary,
    fontVariant: ['tabular-nums'],
  },
  utilityRow: {
    flexDirection: 'row',
    gap: 10,
    marginHorizontal: 16,
    marginTop: 12,
  },
  utilityCell: {
    flex: 1,
    minWidth: 0,
    ...noOutline,
  },
  utilityCard: {
    gap: 4,
    minHeight: 92,
    justifyContent: 'space-between',
  },
  utilityTopIcons: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  flightCodeRail: {
    fontFamily: soraFonts.monoSemiBold,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  utilityTitle: {
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 14,
    lineHeight: 20,
  },
  utilityTitleMono: {
    fontFamily: soraFonts.monoSemiBold,
    fontSize: 14,
    lineHeight: 20,
    fontVariant: ['tabular-nums'],
  },
  utilityCity: {
    fontFamily: soraFonts.uiRegular,
    fontSize: 12,
    lineHeight: 18,
  },
  flightEmptyWell: {
    flex: 1,
    minHeight: 92,
    borderRadius: soraRadius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  stickyYearPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    height: 34,
    borderRadius: soraRadius.full,
    ...noOutline,
  },
  photoHeroBox: {
    width: '100%',
    justifyContent: 'flex-end',
    paddingHorizontal: 20,
    paddingBottom: 18,
  },
  photoHeroBottom: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 12,
    zIndex: 2,
  },
  photoHeroLeft: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  scrimChip: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
    flexShrink: 0,
    backgroundColor: 'rgba(19, 24, 34, 0.68)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.22)',
    borderRadius: soraRadius.full,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  scrimChipPrimary: {
    fontFamily: soraFonts.displaySemiBold,
    fontSize: 17,
    lineHeight: 21,
    color: soraFixedStage.inkPrimary,
    fontVariant: ['tabular-nums'],
  },
  scrimChipUnit: {
    fontFamily: soraFonts.uiRegular,
    fontSize: 12,
    lineHeight: 16,
    color: soraFixedStage.inkSecondary,
  },
  splitHeroTitle: {
    fontFamily: soraFonts.displaySemiBold,
    fontSize: 20,
    lineHeight: 25,
    letterSpacing: -0.2,
    color: soraFixedStage.inkPrimary,
  },
  splitHeroSub: {
    fontFamily: soraFonts.uiRegular,
    fontSize: 12,
    lineHeight: 16,
    color: soraFixedStage.inkSecondary,
  },
  splitHeroDate: {
    fontFamily: soraFonts.monoRegular,
    fontSize: 12,
    lineHeight: 16,
    color: soraFixedStage.inkTertiary,
    fontVariant: ['tabular-nums'],
    marginTop: 2,
  },
  splitPlinthRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
  },
  splitCountdown: {
    fontSize: 28,
    lineHeight: 31,
    letterSpacing: -0.6,
    color: soraFixedStage.inkPrimary,
    fontVariant: ['tabular-nums'],
  },
  coverPopover: {
    position: 'absolute',
    top: 12,
    right: 12,
    zIndex: 20,
    borderRadius: soraRadius.md,
    minWidth: 136,
    overflow: 'hidden',
  },
  coverPopoverItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    ...noOutline,
  },
  coverPopoverText: {
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 14,
  },
  coverPopoverDivider: {
    height: StyleSheet.hairlineWidth,
    marginHorizontal: 12,
  },
  ledgerSection: {
    marginHorizontal: 16,
    marginTop: 20,
  },
  ledgerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  ledgerHeaderLine: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
  },
  ledgerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    ...noOutline,
  },
  rowPressed: {
    opacity: 0.72,
  },
  ledgerDateRail: {
    width: 36,
    alignItems: 'center',
    gap: 2,
  },
  ledgerDay: {
    fontFamily: soraFonts.monoSemiBold,
    fontSize: 14,
    lineHeight: 17,
    fontVariant: ['tabular-nums'],
  },
  ledgerMonth: {
    fontFamily: soraFonts.monoRegular,
    fontSize: 11,
    lineHeight: 13.5,
    fontVariant: ['tabular-nums'],
  },
  ledgerBody: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  ledgerTitle: {
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 14,
    lineHeight: 20,
  },
  ledgerVenue: {
    fontFamily: soraFonts.uiRegular,
    fontSize: 12,
    lineHeight: 18,
  },
  ledgerYearDivider: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingTop: 14,
    paddingBottom: 6,
  },
  ledgerYearText: {
    fontFamily: soraFonts.monoSemiBold,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  ledgerYearRule: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
  },
  ledgerFlightThread: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: soraRadius.sm,
    marginVertical: 6,
    ...noOutline,
  },
  ledgerFlightDate: {
    fontFamily: soraFonts.monoRegular,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  ledgerFlightTime: {
    fontFamily: soraFonts.monoSemiBold,
    fontSize: 14,
    fontVariant: ['tabular-nums'],
  },
  ledgerFlightRoute: {
    flex: 1,
    minWidth: 0,
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 14,
  },
  ledgerFlightCode: {
    fontFamily: soraFonts.monoSemiBold,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  ledgerCountdownWrap: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 2,
    flexShrink: 0,
  },
  ledgerCountdownPrimary: {
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 14,
    lineHeight: 20,
    fontVariant: ['tabular-nums'],
  },
  ledgerCountdownUnit: {
    fontFamily: soraFonts.uiRegular,
    fontSize: 12,
    lineHeight: 16,
  },
});
