import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Dimensions,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { EventItem } from '../types/event';
import { MOOD_META } from '../data/seed';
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
  GlassIconButton,
  MorphIcon,
  mineralCanvas,
  mineralGlaze,
  mineralInk,
  radii,
  shadows,
  spacing,
  typeScale,
} from '../ui';
import { USE_NATIVE_DRIVER, motion, useReducedMotion } from '../theme/motion';
import { formatShortDate, getJapanCurrentYear } from '../utils/date';
import { copyText } from '../utils/clipboard';
import {
  ReviewScope,
  buildYearReview,
  formatYearReviewShareText,
  getAvailableReviewYears,
} from '../utils/yearReview';
import * as haptics from '../utils/haptics';
import { BottomSheet } from './motion/BottomSheet';
import { SmoothImage } from './motion/SmoothImage';

const TOTAL_SLIDES = 4;

interface YearReviewModalProps {
  visible: boolean;
  attendedEvents: EventItem[];
  hasUpcomingEvents: boolean;
  initialScope?: ReviewScope;
  onClose: () => void;
  onGoToPlan: () => void;
  onCreateMemory: () => void;
  onShowToast?: (msg: string) => void;
}

function HighlightThumb({
  event,
  primary = false,
}: {
  event: EventItem;
  primary?: boolean;
}) {
  const surface = resolveEventSurface(event);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [event.photoUri]);

  const showUserPhoto = surface.hasUserPhoto && !failed;
  const mood = event.mood ? MOOD_META[event.mood] : null;
  const short = formatShortDate(event.date);

  return (
    <View style={primary ? styles.heroMoment : styles.subMoment}>
      <SmoothImage
        source={showUserPhoto ? surface.source : surface.fallbackSource}
        onError={showUserPhoto ? () => setFailed(true) : undefined}
        style={StyleSheet.absoluteFill}
      />
      <LinearGradient
        colors={[
          'rgba(14,17,26,0.18)',
          'rgba(14,17,26,0.12)',
          'rgba(14,17,26,0.82)',
        ]}
        locations={[0, 0.35, 1]}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      <View style={styles.momentTopRow}>
        <Text style={styles.momentDate}>{`${short.monthDay} · ${event.city}`}</Text>
        {mood ? (
          <Text style={styles.momentMood}>{`${mood.symbol} ${mood.label}`}</Text>
        ) : null}
      </View>
      <View style={styles.momentBottom}>
        <Text
          numberOfLines={primary ? 2 : 1}
          style={primary ? styles.momentTitlePrimary : styles.momentTitleSub}
        >
          {event.title}
        </Text>
        {primary && event.memoryLine?.trim() ? (
          <Text numberOfLines={2} style={styles.momentQuote}>
            {`「${event.memoryLine.trim()}」`}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

export function YearReviewModal({
  visible,
  attendedEvents,
  hasUpcomingEvents,
  initialScope,
  onClose,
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

  const [scope, setScope] = useState<ReviewScope>(
    initialScope ?? availableYears[0] ?? fallbackYear
  );
  const [yearPickerOpen, setYearPickerOpen] = useState(false);
  const [slide, setSlide] = useState(0);
  const [copied, setCopied] = useState(false);
  const [winHeight, setWinHeight] = useState(
    () => Dimensions.get('window').height
  );
  const wasVisibleRef = useRef(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const slideRef = useRef(0);
  const reducedRef = useRef(reduced);
  slideRef.current = slide;
  reducedRef.current = reduced;

  useEffect(() => {
    const sub = Dimensions.addEventListener(
      'change',
      ({ window }: { window: { height: number } }) => {
        setWinHeight(window.height);
      }
    );
    return () => sub.remove();
  }, []);

  const cardAnim = useRef(new Animated.Value(1)).current;
  const cardOffset = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible && !wasVisibleRef.current) {
      const nextScope =
        initialScope !== undefined
          ? initialScope
          : availableYears[0] ?? fallbackYear;
      setScope(nextScope);
      setYearPickerOpen(false);
      setSlide(0);
      setCopied(false);
      cardAnim.setValue(1);
      cardOffset.setValue(0);
    }
    wasVisibleRef.current = visible;
  }, [availableYears, cardAnim, cardOffset, fallbackYear, initialScope, visible]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const summary = useMemo(
    () => buildYearReview(attendedEvents, scope),
    [attendedEvents, scope]
  );

  const miniMapData = useMemo(
    () => aggregateMapData(summary.manifestEvents, 'attended'),
    [summary.manifestEvents]
  );

  const coverHighlight = summary.highlights[0] ?? null;
  const coverSurface = coverHighlight
    ? resolveEventSurface(coverHighlight)
    : null;
  const [coverFailed, setCoverFailed] = useState(false);

  useEffect(() => {
    setCoverFailed(false);
  }, [coverHighlight?.photoUri]);

  const animateToSlide = (nextIdx: number) => {
    const clamped = Math.max(0, Math.min(TOTAL_SLIDES - 1, nextIdx));
    if (clamped === slideRef.current) return;
    const dir = clamped > slideRef.current ? 1 : -1;
    haptics.selection();
    setSlide(clamped);
    if (reducedRef.current) {
      cardAnim.setValue(1);
      cardOffset.setValue(0);
      return;
    }
    cardAnim.setValue(0.35);
    cardOffset.setValue(dir * 14);
    Animated.parallel([
      Animated.timing(cardAnim, {
        toValue: 1,
        duration: motion.timingMicro.duration,
        easing: motion.timingEnter.easing,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
      Animated.timing(cardOffset, {
        toValue: 0,
        duration: 185,
        easing: motion.timingEnter.easing,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
    ]).start();
  };

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_evt, gs) =>
        Math.abs(gs.dx) > Math.abs(gs.dy) * 1.4 && Math.abs(gs.dx) > 12,
      onPanResponderRelease: (_evt, gs) => {
        if (gs.dx <= -40 && slideRef.current < TOTAL_SLIDES - 1) {
          animateToSlide(slideRef.current + 1);
        } else if (gs.dx >= 40 && slideRef.current > 0) {
          animateToSlide(slideRef.current - 1);
        }
      },
    })
  ).current;

  const handleCopySummary = async () => {
    const text = formatYearReviewShareText(summary);
    const ok = await copyText(text);
    if (ok) {
      haptics.notifySuccess();
      setCopied(true);
      onShowToast?.(
        scope === 'all' ? '已复制巡礼总录' : `已复制 ${scope} 年度巡礼总结`
      );
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 1800);
    } else {
      onShowToast?.('复制失败，请稍后重试');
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

  const maxMonthVal = Math.max(1, summary.peakMonthCount);
  const activeMonthCount = summary.monthlyCounts.filter((c) => c > 0).length;
  const peakMonthTieCount =
    summary.peakMonthCount > 0
      ? summary.monthlyCounts.filter((c) => c === summary.peakMonthCount).length
      : 0;
  const hasSolePeakMonth =
    summary.peakMonthCount >= 2 && peakMonthTieCount === 1;
  const rhythmHeading =
    summary.peakMonthCount <= 1
      ? activeMonthCount > 0
        ? `分布于 ${activeMonthCount} 个月份 · 各 1 场`
        : '月度节律'
      : peakMonthTieCount >= 2
        ? `${peakMonthTieCount} 个月并列最密 · 各 ${summary.peakMonthCount} 场`
        : `${summary.peakMonthIndex + 1} 月赴约最密 · ${summary.peakMonthCount} 场`;

  const cats = summary.categoryBreakdown;
  const categorySummaryLabel =
    cats.length >= 2 && cats[0].count === cats[cats.length - 1].count
      ? `品类均衡 · ${cats.length} 类各 ${cats[0].count} 场`
      : cats[0]
        ? `${cats[0].label} 占 ${cats[0].percent}%`
        : null;

  const stageCardHeight = Math.min(
    452,
    Math.max(336, winHeight - (yearPickerOpen ? 290 : 246) - insets.bottom)
  );

  const manifestCap = 7;
  const visibleManifest = summary.manifestEvents.slice(0, manifestCap);
  const extraManifestCount = Math.max(
    0,
    summary.manifestEvents.length - manifestCap
  );

  const headerScopeText = scope === 'all' ? '全部' : String(scope);
  const cardIndexLabel = `0${slide + 1} / 0${TOTAL_SLIDES}`;
  const coverYearText = scope === 'all' ? 'ALL' : String(scope);

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      surface="frosted"
      maxHeight="92%"
      zIndex={38}
    >
      <View style={styles.container}>
        {/* Top Bar */}
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="切换总结年份"
            onPress={() => {
              haptics.selection();
              setYearPickerOpen((prev) => !prev);
            }}
            style={styles.yearBtn}
          >
            <Text style={styles.yearBtnText}>{headerScopeText}</Text>
            <AppIcon
              name={yearPickerOpen ? 'chevron-up' : 'chevron-down'}
              size={15}
              color={mineralInk.secondary}
            />
          </Pressable>

          <View style={styles.headerActions}>
            {summary.totalEvents > 0 ? (
              <GlassIconButton
                variant="light"
                size={36}
                iconSize={15}
                icon={copied ? 'check' : 'copy'}
                iconColor={
                  copied ? mineralGlaze.emeraldDot : mineralInk.secondary
                }
                accessibilityLabel="复制年度总结"
                onPress={handleCopySummary}
              />
            ) : null}
            <GlassIconButton
              variant="light"
              size={36}
              iconSize={16}
              icon="close"
              accessibilityLabel="关闭年度总结"
              onPress={onClose}
            />
          </View>
        </View>

        {/* Inline Year Chips */}
        {yearPickerOpen ? (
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
                  setSlide(0);
                  setYearPickerOpen(false);
                }}
              />
            ))}
          </ScrollView>
        ) : null}

        {summary.totalEvents === 0 ? (
          <View
            style={[
              styles.emptyBody,
              { paddingBottom: Math.max(insets.bottom, 20) + 16 },
            ]}
          >
            <View style={styles.emptyStub}>
              <View style={styles.emptySealOuter}>
                <View style={styles.emptySealInner}>
                  <Text style={styles.emptySealGlyph}>済</Text>
                </View>
              </View>
              <Text style={styles.emptyYear}>
                {scope === 'all' ? '巡礼档案' : `${scope}`}
              </Text>
              <Text style={styles.emptyTitle}>
                今年的第一枚印记，留给下一场现场
              </Text>
              <Text style={styles.emptyDesc}>
                年报仅收录已打卡的真实足迹，不会用未赴约计划凑数
              </Text>
              <View style={styles.emptyActions}>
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
            {/* 4 Clickable Progress Segments */}
            <View style={styles.progressRow}>
              {[0, 1, 2, 3].map((idx) => {
                const isCurrent = idx === slide;
                const isPast = idx < slide;
                return (
                  <Pressable
                    key={idx}
                    accessibilityRole="button"
                    accessibilityLabel={`查看第 ${idx + 1} 页`}
                    hitSlop={{ top: 10, bottom: 10 }}
                    onPress={() => animateToSlide(idx)}
                    style={styles.progressHit}
                  >
                    <View
                      style={[
                        styles.progressBar,
                        isPast && styles.progressBarPast,
                        isCurrent && styles.progressBarActive,
                      ]}
                    />
                  </Pressable>
                );
              })}
            </View>

            {/* Swipeable Monograph Stage */}
            <View {...panResponder.panHandlers} style={styles.stageWrap}>
              <Animated.View
                style={[
                  styles.stageCardOuter,
                  {
                    height: stageCardHeight,
                    opacity: cardAnim,
                    transform: reduced ? [] : [{ translateX: cardOffset }],
                  },
                ]}
              >
                {/* Invisible left / right tap zones for effortless one-hand paging */}
                <View pointerEvents="box-none" style={styles.tapZones}>
                  <Pressable
                    accessibilityLabel="上一页"
                    onPress={() => {
                      if (slide > 0) animateToSlide(slide - 1);
                    }}
                    style={styles.tapLeft}
                  />
                  <Pressable
                    accessibilityLabel="下一页"
                    onPress={() => {
                      if (slide < TOTAL_SLIDES - 1) animateToSlide(slide + 1);
                    }}
                    style={styles.tapRight}
                  />
                </View>

                {/* CARD 01: COVER */}
                {slide === 0 ? (
                  <LinearGradient
                    colors={['#131722', '#1E2538']}
                    start={{ x: 0.1, y: 0 }}
                    end={{ x: 0.9, y: 1 }}
                    style={styles.coverCard}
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
                        style={styles.coverBgImage}
                      />
                    ) : null}
                    <LinearGradient
                      colors={[
                        'rgba(19,23,34,0.62)',
                        'rgba(19,23,34,0.74)',
                        'rgba(19,23,34,0.96)',
                      ]}
                      locations={[0, 0.45, 1]}
                      style={StyleSheet.absoluteFill}
                      pointerEvents="none"
                    />

                    <View style={styles.mastheadRow}>
                      <Text style={styles.mastheadDark}>
                        {`FLASHGUIDE · ${coverYearText}`}
                      </Text>
                      <Text style={styles.mastheadDark}>{cardIndexLabel}</Text>
                    </View>

                    <View style={styles.coverCenter}>
                      <Text style={styles.archetypePill}>
                        {summary.archetypeTitle}
                      </Text>
                      <Text style={styles.coverYearDisplay}>
                        {coverYearText}
                      </Text>
                    </View>

                    <View style={styles.coverBottom}>
                      <View style={styles.coverStatsCol}>
                        <Text style={styles.coverStatsLine}>
                          {`${summary.totalEvents} 场现场 · ${summary.uniqueCities} 座城市 · ${summary.tripCount} 趟远征`}
                        </Text>
                        {summary.maxEventsInTrip >= 2 ? (
                          <Text style={styles.coverSubStat}>
                            {`单趟最多连看 ${summary.maxEventsInTrip} 场`}
                          </Text>
                        ) : summary.topCity ? (
                          <Text style={styles.coverSubStat}>
                            {`巡礼足迹 · ${summary.topCity}`}
                          </Text>
                        ) : null}
                      </View>
                      <View style={styles.coverSeal}>
                        <Text style={styles.coverSealText}>済</Text>
                      </View>
                    </View>
                  </LinearGradient>
                ) : null}

                {/* CARD 02: ATLAS & RHYTHM */}
                {slide === 1 ? (
                  <View style={styles.atlasCard}>
                    <View style={styles.mastheadRow}>
                      <Text style={styles.mastheadLight}>
                        {`ATLAS · ${coverYearText}`}
                      </Text>
                      <Text style={styles.mastheadLight}>{cardIndexLabel}</Text>
                    </View>

                    <View style={styles.miniMapBox}>
                      <Svg
                        width="100%"
                        height="100%"
                        viewBox="0 0 340 340"
                        preserveAspectRatio="xMidYMid meet"
                        pointerEvents="none"
                      >
                        <G transform="translate(0, 2.5)">
                          <Path
                            d={JAPAN_ISLAND_PATHS.hokkaido}
                            fill="rgba(15,23,42,0.06)"
                          />
                          <Path
                            d={JAPAN_ISLAND_PATHS.honshu}
                            fill="rgba(15,23,42,0.06)"
                          />
                          <Path
                            d={JAPAN_ISLAND_PATHS.shikoku}
                            fill="rgba(15,23,42,0.06)"
                          />
                          <Path
                            d={JAPAN_ISLAND_PATHS.kyushu}
                            fill="rgba(15,23,42,0.06)"
                          />
                          <Path
                            d={JAPAN_ISLAND_PATHS.okinawa}
                            fill="rgba(15,23,42,0.06)"
                          />
                        </G>
                        <Path
                          d={JAPAN_ISLAND_PATHS.hokkaido}
                          fill="#FFFFFF"
                          stroke="rgba(18,20,27,0.08)"
                          strokeWidth={0.9}
                        />
                        <Path
                          d={JAPAN_ISLAND_PATHS.honshu}
                          fill="#FFFFFF"
                          stroke="rgba(18,20,27,0.08)"
                          strokeWidth={0.9}
                        />
                        <Path
                          d={JAPAN_ISLAND_PATHS.shikoku}
                          fill="#FFFFFF"
                          stroke="rgba(18,20,27,0.08)"
                          strokeWidth={0.9}
                        />
                        <Path
                          d={JAPAN_ISLAND_PATHS.kyushu}
                          fill="#FFFFFF"
                          stroke="rgba(18,20,27,0.08)"
                          strokeWidth={0.9}
                        />
                        <Path
                          d={OKINAWA_BRACKET_PATH}
                          fill="none"
                          stroke="rgba(18,20,27,0.1)"
                          strokeWidth={0.8}
                        />
                        <Path
                          d={JAPAN_ISLAND_PATHS.okinawa}
                          fill="#FFFFFF"
                          stroke="rgba(18,20,27,0.08)"
                          strokeWidth={0.8}
                        />
                        {miniMapData.tripArcs.map((arc) => (
                          <Path
                            key={arc.id}
                            d={arc.pathD}
                            fill="none"
                            stroke="rgba(18,20,27,0.28)"
                            strokeWidth={1.3}
                            strokeDasharray="3.5 3.8"
                            strokeLinecap="round"
                          />
                        ))}
                        {miniMapData.mappedPins.map((pin) => {
                          const g = pin.geo!;
                          const r = Math.min(7, 4.6 + (pin.totalCount - 1) * 0.9);
                          return (
                            <G key={pin.key}>
                              <Circle
                                cx={g.x}
                                cy={g.y}
                                r={r + 4.5}
                                fill="rgba(196,67,54,0.14)"
                              />
                              <Circle
                                cx={g.x}
                                cy={g.y}
                                r={r}
                                fill={mineralGlaze.cinnabar}
                                stroke="#FFFFFF"
                                strokeWidth={1.8}
                              />
                            </G>
                          );
                        })}
                      </Svg>
                    </View>

                    <Text numberOfLines={1} style={styles.cityLine}>
                      {summary.cityBreakdown
                        .slice(0, 4)
                        .map((c) => `${c.city} ${c.count}`)
                        .join(' · ')}
                    </Text>

                    {summary.totalEvents >= 3 ? (
                      <View style={styles.rhythmWrap}>
                        <Text style={styles.rhythmTitle}>{rhythmHeading}</Text>
                        <View style={styles.barRow}>
                          {summary.monthlyCounts.map((count, mIdx) => {
                            const isPeak =
                              hasSolePeakMonth &&
                              count > 0 &&
                              mIdx === summary.peakMonthIndex;
                            const barH =
                              count === 0
                                ? 4
                                : Math.max(12, Math.round((count / maxMonthVal) * 58));
                            return (
                              <View key={mIdx} style={styles.barCol}>
                                <View style={styles.barTrack}>
                                  <View
                                    style={[
                                      styles.barPill,
                                      {
                                        height: barH,
                                        backgroundColor:
                                          count === 0
                                            ? '#DCE0E8'
                                            : isPeak
                                              ? mineralGlaze.cinnabar
                                              : mineralGlaze.indigoInk,
                                      },
                                    ]}
                                  />
                                </View>
                                <Text
                                  style={[
                                    styles.barLabel,
                                    isPeak && styles.barLabelPeak,
                                  ]}
                                >
                                  {mIdx + 1}
                                </Text>
                              </View>
                            );
                          })}
                        </View>
                      </View>
                    ) : (
                      <View style={styles.lowDataCard}>
                        <Text style={styles.lowDataEyebrow}>年度精选驻足</Text>
                        <Text style={styles.lowDataMain}>
                          {summary.topVenue?.venue ?? summary.topCity ?? '日本现场'}
                        </Text>
                        <Text style={styles.lowDataSub}>
                          {`共 ${summary.totalEvents} 场现场 · ${summary.uniqueCities} 座城市，少而珍贵`}
                        </Text>
                      </View>
                    )}
                  </View>
                ) : null}

                {/* CARD 03: MOMENTS & MOOD */}
                {slide === 2 ? (
                  <View style={styles.momentsCard}>
                    <View style={styles.mastheadRow}>
                      <Text style={styles.mastheadLight}>
                        {`MOMENTS · ${coverYearText}`}
                      </Text>
                      <Text style={styles.mastheadLight}>{cardIndexLabel}</Text>
                    </View>

                    <View style={styles.momentsGrid}>
                      {summary.highlights[0] ? (
                        <HighlightThumb event={summary.highlights[0]} primary />
                      ) : null}
                      {summary.highlights.length >= 2 ? (
                        <View style={styles.subMomentRow}>
                          {summary.highlights.slice(1, 3).map((ev) => (
                            <HighlightThumb key={ev.id} event={ev} />
                          ))}
                        </View>
                      ) : null}
                    </View>

                    <View style={styles.spectrumWrap}>
                      <View style={styles.spectrumTrack}>
                        {summary.categoryBreakdown.map((seg) => (
                          <View
                            key={seg.category}
                            style={{
                              flex: seg.count,
                              backgroundColor: seg.color,
                            }}
                          />
                        ))}
                      </View>
                      <Text numberOfLines={1} style={styles.spectrumCaption}>
                        {[
                          categorySummaryLabel,
                          summary.topVenue
                            ? summary.topVenue.count >= 2
                              ? `最常抵达 ${summary.topVenue.venue} ×${summary.topVenue.count}`
                              : `代表会场 ${summary.topVenue.venue}`
                            : null,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </Text>
                    </View>
                  </View>
                ) : null}

                {/* CARD 04: COMMEMORATIVE STUB */}
                {slide === 3 ? (
                  <View style={styles.stubOuterCard}>
                    <View style={styles.mastheadRow}>
                      <Text style={styles.mastheadLight}>
                        {`ARCHIVE · ${coverYearText}`}
                      </Text>
                      <Text style={styles.mastheadLight}>{cardIndexLabel}</Text>
                    </View>

                    <View style={styles.ticketStub}>
                      <View style={styles.ticketTop}>
                        <Text style={styles.ticketHeading}>
                          {scope === 'all'
                            ? '日本巡礼总录'
                            : `${scope} 年度巡礼存根`}
                        </Text>
                        <View style={styles.manifestList}>
                          {visibleManifest.map((ev) => {
                            const s = formatShortDate(ev.date);
                            return (
                              <View key={ev.id} style={styles.manifestRow}>
                                <Text style={styles.manifestDate}>
                                  {s.monthDay}
                                </Text>
                                <Text
                                  numberOfLines={1}
                                  style={styles.manifestTitle}
                                >
                                  {ev.title}
                                </Text>
                                <Text style={styles.manifestCity}>
                                  {ev.city}
                                </Text>
                              </View>
                            );
                          })}
                          {extraManifestCount > 0 ? (
                            <Text style={styles.manifestMore}>
                              {`+ 其余 ${extraManifestCount} 场`}
                            </Text>
                          ) : null}
                        </View>
                      </View>

                      {/* Perforated Midline + Notches */}
                      <View style={styles.perfWrap}>
                        <View style={[styles.stubNotch, styles.stubNotchL]} />
                        <View style={styles.perfLine} />
                        <View style={[styles.stubNotch, styles.stubNotchR]} />
                      </View>

                      <View style={styles.ticketBottom}>
                        <View style={styles.ticketCodeCol}>
                          <Text style={styles.archiveCode}>
                            {summary.archiveCode}
                          </Text>
                          <Text style={styles.ticketSummaryMeta}>
                            {`${summary.totalEvents} 场 · ${summary.uniqueCities} 城 · ${summary.tripCount} 趟`}
                          </Text>
                        </View>
                        <View style={styles.stubSeal}>
                          <Text style={styles.stubSealText}>済</Text>
                        </View>
                      </View>
                    </View>

                    <Text style={styles.privacyHint}>
                      分享摘要不含私人备注与座位号
                    </Text>
                  </View>
                ) : null}
              </Animated.View>
            </View>

            {/* Bottom Thumb Controls */}
            <View
              style={[
                styles.bottomBar,
                { paddingBottom: Math.max(insets.bottom, 16) + 4 },
              ]}
            >
              <View style={styles.prevSlot}>
                {slide > 0 ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="上一页"
                    onPress={() => animateToSlide(slide - 1)}
                    style={styles.prevOrb}
                  >
                    <View style={{ transform: [{ rotate: '180deg' }] }}>
                      <AppIcon
                        name="chevron-right"
                        size={16}
                        color={mineralInk.primary}
                      />
                    </View>
                  </Pressable>
                ) : null}
              </View>

              <Text style={styles.counterText}>{`${slide + 1} / ${TOTAL_SLIDES}`}</Text>

              {slide < TOTAL_SLIDES - 1 ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => animateToSlide(slide + 1)}
                  style={styles.nextBtn}
                >
                  <Text style={styles.nextBtnText}>下一页</Text>
                </Pressable>
              ) : (
                <Pressable
                  accessibilityRole="button"
                  onPress={handleCopySummary}
                  style={[
                    styles.nextBtn,
                    copied && styles.nextBtnCopied,
                  ]}
                >
                  <MorphIcon
                    from="copy"
                    to="check"
                    morphed={copied}
                    size={14}
                    fromColor="#FFFFFF"
                    toColor="#FFFFFF"
                  />
                  <Text style={styles.nextBtnText}>
                    {copied ? '已复制' : '复制年度总结'}
                  </Text>
                </Pressable>
              )}
            </View>
          </>
        )}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  container: {
    flexShrink: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.page,
    paddingTop: 10,
    paddingBottom: 10,
  },
  yearBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: radii.pill,
    backgroundColor: mineralCanvas.recessedOnSheet,
    ...(Platform.OS === 'web'
      ? ({ outlineStyle: 'none' } as unknown as ViewStyle)
      : null),
  },
  yearBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: mineralInk.primary,
    fontVariant: ['tabular-nums'],
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  yearChipsWrap: {
    marginBottom: 8,
  },
  yearChips: {
    paddingHorizontal: spacing.page,
    gap: 8,
  },
  progressRow: {
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: spacing.page,
    marginBottom: 12,
  },
  progressHit: {
    flex: 1,
    paddingVertical: 4,
    ...(Platform.OS === 'web'
      ? ({ outlineStyle: 'none' } as unknown as ViewStyle)
      : null),
  },
  progressBar: {
    height: 3,
    borderRadius: 2,
    backgroundColor: 'rgba(18,20,27,0.12)',
  },
  progressBarPast: {
    backgroundColor: 'rgba(18,20,27,0.42)',
  },
  progressBarActive: {
    backgroundColor: mineralInk.primary,
  },
  stageWrap: {
    flexShrink: 1,
    paddingHorizontal: spacing.page,
    marginBottom: 14,
  },
  stageCardOuter: {
    position: 'relative',
    width: '100%',
    borderRadius: 26,
    overflow: 'hidden',
    ...shadows.surfaceCard,
  },
  tapZones: {
    ...StyleSheet.absoluteFill,
    flexDirection: 'row',
    zIndex: 4,
  },
  tapLeft: {
    width: '28%',
    height: '100%',
    ...(Platform.OS === 'web'
      ? ({ outlineStyle: 'none' } as unknown as ViewStyle)
      : null),
  },
  tapRight: {
    width: '72%',
    height: '100%',
    ...(Platform.OS === 'web'
      ? ({ outlineStyle: 'none' } as unknown as ViewStyle)
      : null),
  },
  mastheadRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  mastheadDark: {
    ...typeScale.telemetry,
    fontSize: 10.5,
    letterSpacing: 1.5,
    color: 'rgba(255,255,255,0.68)',
  },
  mastheadLight: {
    ...typeScale.telemetry,
    fontSize: 10.5,
    letterSpacing: 1.5,
    color: mineralInk.tertiary,
  },
  // Card 01
  coverCard: {
    flex: 1,
    padding: 24,
    justifyContent: 'space-between',
  },
  coverBgImage: {
    ...StyleSheet.absoluteFill,
    opacity: 0.44,
  },
  coverCenter: {
    alignItems: 'flex-start',
    gap: 8,
  },
  archetypePill: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 1.6,
    color: 'rgba(255,255,255,0.78)',
  },
  coverYearDisplay: {
    fontSize: 68,
    fontWeight: '300',
    color: 'rgba(255,255,255,0.92)',
    letterSpacing: -2.4,
    fontVariant: ['tabular-nums'],
    lineHeight: 74,
  },
  coverBottom: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 12,
  },
  coverStatsCol: {
    flex: 1,
    gap: 4,
  },
  coverStatsLine: {
    fontSize: 14,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.88)',
    fontVariant: ['tabular-nums'],
  },
  coverSubStat: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.64)',
    fontVariant: ['tabular-nums'],
  },
  coverSeal: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: mineralGlaze.cinnabar,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '-6deg' }],
  },
  coverSealText: {
    ...typeScale.sealGlyph,
    fontSize: 22,
    color: '#FFF9F7',
  },
  // Card 02
  atlasCard: {
    flex: 1,
    backgroundColor: mineralCanvas.canvas,
    padding: 22,
    justifyContent: 'space-between',
  },
  miniMapBox: {
    flex: 1,
    marginVertical: 6,
    maxHeight: 220,
  },
  cityLine: {
    ...typeScale.telemetry,
    fontSize: 12,
    color: mineralInk.secondary,
    marginBottom: 8,
  },
  rhythmWrap: {
    gap: 8,
  },
  rhythmTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: mineralInk.primary,
    fontVariant: ['tabular-nums'],
  },
  barRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 78,
    gap: 4,
  },
  barCol: {
    flex: 1,
    alignItems: 'center',
    gap: 5,
  },
  barTrack: {
    height: 60,
    justifyContent: 'flex-end',
  },
  barPill: {
    width: 8,
    borderRadius: 4,
  },
  barLabel: {
    fontSize: 10,
    color: mineralInk.tertiary,
    fontVariant: ['tabular-nums'],
  },
  barLabelPeak: {
    color: mineralGlaze.cinnabar,
    fontWeight: '700',
  },
  lowDataCard: {
    backgroundColor: mineralCanvas.surfacePure,
    borderRadius: 18,
    padding: 16,
    gap: 4,
  },
  lowDataEyebrow: {
    fontSize: 11,
    fontWeight: '600',
    color: mineralInk.tertiary,
    letterSpacing: 0.6,
  },
  lowDataMain: {
    fontSize: 17,
    fontWeight: '700',
    color: mineralInk.primary,
  },
  lowDataSub: {
    fontSize: 12.5,
    color: mineralInk.secondary,
    fontVariant: ['tabular-nums'],
  },
  // Card 03
  momentsCard: {
    flex: 1,
    backgroundColor: mineralCanvas.surfacePure,
    padding: 22,
    justifyContent: 'space-between',
    gap: 14,
  },
  momentsGrid: {
    flex: 1,
    gap: 10,
  },
  heroMoment: {
    flex: 1.4,
    borderRadius: 16,
    overflow: 'hidden',
    padding: 14,
    justifyContent: 'space-between',
    backgroundColor: '#1E2538',
  },
  subMomentRow: {
    flex: 1,
    flexDirection: 'row',
    gap: 10,
  },
  subMoment: {
    flex: 1,
    borderRadius: 14,
    overflow: 'hidden',
    padding: 11,
    justifyContent: 'space-between',
    backgroundColor: '#1E2538',
  },
  momentTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 6,
  },
  momentDate: {
    fontSize: 10.5,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.82)',
    fontVariant: ['tabular-nums'],
  },
  momentMood: {
    fontSize: 10.5,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.9)',
  },
  momentBottom: {
    gap: 3,
  },
  momentTitlePrimary: {
    fontSize: 17,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  momentTitleSub: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  momentQuote: {
    fontSize: 11.5,
    color: 'rgba(255,255,255,0.82)',
    lineHeight: 16,
  },
  spectrumWrap: {
    gap: 8,
  },
  spectrumTrack: {
    flexDirection: 'row',
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
    gap: 2,
  },
  spectrumCaption: {
    fontSize: 12,
    fontWeight: '500',
    color: mineralInk.secondary,
    fontVariant: ['tabular-nums'],
  },
  // Card 04
  stubOuterCard: {
    flex: 1,
    backgroundColor: mineralCanvas.canvas,
    padding: 20,
    justifyContent: 'space-between',
  },
  ticketStub: {
    backgroundColor: mineralCanvas.surfacePure,
    borderRadius: 22,
    marginVertical: 8,
    overflow: 'hidden',
    ...shadows.surfaceCard,
  },
  ticketTop: {
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 14,
    gap: 12,
  },
  ticketHeading: {
    fontSize: 16,
    fontWeight: '700',
    color: mineralInk.primary,
    fontVariant: ['tabular-nums'],
  },
  manifestList: {
    gap: 8,
  },
  manifestRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  manifestDate: {
    width: 40,
    fontSize: 11.5,
    fontWeight: '600',
    color: mineralInk.tertiary,
    fontVariant: ['tabular-nums'],
  },
  manifestTitle: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
    color: mineralInk.primary,
  },
  manifestCity: {
    fontSize: 11.5,
    color: mineralInk.secondary,
  },
  manifestMore: {
    fontSize: 11.5,
    color: mineralInk.tertiary,
    marginTop: 2,
  },
  perfWrap: {
    position: 'relative',
    height: 18,
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  perfLine: {
    borderBottomWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'rgba(18,20,27,0.12)',
  },
  stubNotch: {
    position: 'absolute',
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: mineralCanvas.canvas,
    top: 1,
  },
  stubNotchL: {
    left: -8,
  },
  stubNotchR: {
    right: -8,
  },
  ticketBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 16,
  },
  ticketCodeCol: {
    gap: 2,
  },
  archiveCode: {
    ...typeScale.telemetry,
    fontSize: 11.5,
    letterSpacing: 1.1,
    color: mineralInk.primary,
    fontWeight: '700',
  },
  ticketSummaryMeta: {
    fontSize: 11.5,
    color: mineralInk.tertiary,
    fontVariant: ['tabular-nums'],
  },
  stubSeal: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: mineralGlaze.cinnabar,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '-8deg' }],
  },
  stubSealText: {
    ...typeScale.sealGlyph,
    fontSize: 19,
    color: '#FFF9F7',
  },
  privacyHint: {
    textAlign: 'center',
    fontSize: 11,
    color: mineralInk.tertiary,
  },
  // Bottom Controls
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.page,
  },
  prevSlot: {
    width: 44,
    alignItems: 'flex-start',
  },
  prevOrb: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: mineralCanvas.recessedOnSheet,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web'
      ? ({ outlineStyle: 'none' } as unknown as ViewStyle)
      : null),
  },
  counterText: {
    ...typeScale.telemetry,
    fontSize: 12,
    color: mineralInk.secondary,
  },
  nextBtn: {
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
  nextBtnCopied: {
    backgroundColor: mineralGlaze.emeraldDot,
  },
  nextBtnText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  // Empty state
  emptyBody: {
    paddingHorizontal: spacing.page,
    paddingTop: 12,
  },
  emptyStub: {
    backgroundColor: mineralCanvas.surfacePure,
    borderRadius: 26,
    paddingVertical: 44,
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
    fontSize: 32,
    fontWeight: '300',
    color: mineralInk.primary,
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.8,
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
  emptyActions: {
    marginTop: 8,
  },
});
