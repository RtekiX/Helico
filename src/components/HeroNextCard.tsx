import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { EventItem } from '../types/event';
import { resolveEventSurface } from '../assets/visuals';
import {
  AppIcon,
  GlassIconButton,
  LuminousPressable,
  mineralGlaze,
  mineralInk,
  radii,
  shadows,
  typeScale,
} from '../ui';
import { motion, useReducedMotion } from '../theme/motion';
import {
  formatHeroEyebrowTime,
  formatShortDate,
  getDaysUntil,
} from '../utils/date';
import { openVenueInMaps } from '../utils/maps';
import { parseDisplayTitle } from '../utils/titleFormat';
import * as haptics from '../utils/haptics';
import { SmoothImage } from './motion/SmoothImage';

type HeroMode = 'today' | 'overdue' | 'tomorrow' | 'upcoming';

interface HeroNextCardProps {
  event: EventItem;
  onPress: (event: EventItem) => void;
  onCheckIn: (event: EventItem) => void;
}

export function HeroNextCard({
  event,
  onPress,
  onCheckIn,
}: HeroNextCardProps) {
  const reduced = useReducedMotion();
  const countdown = getDaysUntil(event.date);
  const formatted = formatShortDate(event.date);
  const surface = resolveEventSurface(event);
  const [photoFailed, setPhotoFailed] = useState(false);

  useEffect(() => {
    setPhotoFailed(false);
  }, [event.photoUri]);

  const showUserPhoto = surface.hasUserPhoto && !photoFailed;

  const mode: HeroMode =
    countdown.diff === 0
      ? 'today'
      : countdown.diff < 0
        ? 'overdue'
        : countdown.diff === 1
          ? 'tomorrow'
          : 'upcoming';

  const isActionReady = mode === 'today' || mode === 'overdue';
  const showSeatWhisper =
    (mode === 'today' || mode === 'tomorrow') && Boolean(event.seatInfo);

  const dotOpacity = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (mode !== 'today' || reduced) {
      dotOpacity.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(dotOpacity, {
          toValue: 0.32,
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
  }, [dotOpacity, mode, reduced]);

  const parsedTitle = parseDisplayTitle(event.title);
  const isLongTitle = parsedTitle.primary.length > 18;
  const timeLabel = formatHeroEyebrowTime(
    event.openTime,
    event.startTime,
    event.category
  );
  const eyebrowText = [
    `${formatted.monthDay} ${formatted.weekday}`.trim(),
    timeLabel,
    parsedTitle.badge,
  ]
    .filter(Boolean)
    .join(' · ');
  const place = event.venue || event.city;

  const pillLabel =
    mode === 'today'
      ? '今日'
      : mode === 'overdue'
        ? '待补记'
        : mode === 'tomorrow'
          ? '明天'
          : `D-${countdown.diff}`;

  return (
    <View style={styles.outerWrap}>
      <LuminousPressable
        scaleTo={motion.pressScale.card}
        sheenTone="dark"
        onPress={() => onPress(event)}
        contentStyle={styles.card}
      >
        <SmoothImage
          source={showUserPhoto ? surface.source : surface.fallbackSource}
          onError={showUserPhoto ? () => setPhotoFailed(true) : undefined}
          style={StyleSheet.absoluteFill}
        />

        <LinearGradient
          colors={[
            'rgba(14, 17, 26, 0)',
            'rgba(14, 17, 26, 0)',
            'rgba(14, 17, 26, 0.56)',
            'rgba(14, 17, 26, 0.90)',
          ]}
          locations={[0, 0.40, 0.64, 1]}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />

        <View style={styles.overlay}>
          <View style={styles.topRow}>
            <View style={styles.statusPill}>
              {mode === 'today' ? (
                <Animated.View
                  style={[styles.statusDot, { opacity: dotOpacity }]}
                />
              ) : mode === 'overdue' ? (
                <View style={styles.overdueDot} />
              ) : (
                <AppIcon
                  name={event.category}
                  size={12}
                  color={mineralInk.onDarkPrimary}
                  active
                />
              )}
              <Text style={styles.statusPillText}>{pillLabel}</Text>
            </View>
          </View>

          {/* Full-width eyebrow & title above bottom-right controls; reserve right space ONLY on bottom venue/seat line */}
          <View style={styles.bottomBlock}>
            <Text style={styles.eyebrow} numberOfLines={1}>
              {eyebrowText}
            </Text>
            <Text
              style={[styles.title, isLongTitle && styles.titleCompact]}
              numberOfLines={2}
            >
              {parsedTitle.primary}
            </Text>
            {parsedTitle.secondary ? (
              <Text style={styles.secondaryLine} numberOfLines={1}>
                {parsedTitle.secondary}
              </Text>
            ) : null}
            <View
              style={[
                styles.bottomMetaRow,
                isActionReady
                  ? styles.bottomReserveWide
                  : styles.bottomReserveNarrow,
              ]}
            >
              {place ? (
                <Text style={styles.metaText} numberOfLines={1}>
                  {place}
                </Text>
              ) : null}
              {showSeatWhisper ? (
                <Text style={styles.seatWhisper} numberOfLines={1}>
                  {event.seatInfo}
                </Text>
              ) : null}
            </View>
          </View>
        </View>
      </LuminousPressable>

      {/* Sibling touch-blocking controls separated by safe 16pt gap (zero inward hitSlop overlap) */}
      <View pointerEvents="box-none" style={styles.controlRow}>
        <GlassIconButton
          variant="dark"
          size={40}
          iconSize={16}
          hitSlop={0}
          icon="navigate"
          accessibilityLabel="地图导航"
          onPress={() => {
            haptics.impactLight();
            void openVenueInMaps(event.venue, event.city);
          }}
        />

        {isActionReady ? (
          <LuminousPressable
            accessibilityRole="button"
            accessibilityLabel="打卡"
            hitSlop={0}
            scaleTo={motion.pressScale.button}
            sheenTone="dark"
            haptic="light"
            onPress={() => onCheckIn(event)}
            contentStyle={styles.checkInPill}
          >
            <AppIcon
              name="check"
              size={14}
              color={mineralInk.onDarkPrimary}
              active
            />
            <Text style={styles.checkInText}>打卡</Text>
          </LuminousPressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outerWrap: {
    position: 'relative',
  },
  card: {
    height: 228,
    borderRadius: radii.xl,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: '#181C26',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(18, 20, 27, 0.08)',
    ...shadows.photoCard,
  },
  overlay: {
    flex: 1,
    justifyContent: 'space-between',
    padding: 18,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: mineralGlaze.mediaSmoked,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#F26252',
  },
  overdueDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#E8B87D',
  },
  statusPillText: {
    ...typeScale.telemetry,
    fontSize: 11,
    letterSpacing: 0.5,
    color: mineralInk.onDarkPrimary,
  },
  bottomBlock: {
    gap: 3,
  },
  eyebrow: {
    ...typeScale.telemetry,
    fontSize: 11.5,
    letterSpacing: 0.25,
    color: mineralInk.onDarkSecondary,
    marginBottom: 1,
  },
  title: {
    ...typeScale.heroTitle,
    color: mineralInk.onDarkPrimary,
  },
  titleCompact: {
    fontSize: 18,
    lineHeight: 23,
  },
  secondaryLine: {
    fontSize: 13,
    lineHeight: 17,
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.78)',
  },
  bottomMetaRow: {
    minHeight: 40,
    justifyContent: 'center',
    marginTop: 4,
    gap: 2,
  },
  bottomReserveWide: {
    paddingRight: 146,
  },
  bottomReserveNarrow: {
    paddingRight: 54,
  },
  metaText: {
    fontSize: 13,
    fontWeight: '500',
    color: mineralInk.onDarkSecondary,
  },
  seatWhisper: {
    ...typeScale.telemetry,
    fontSize: 10.5,
    letterSpacing: 0.35,
    color: mineralInk.onDarkTertiary,
  },
  controlRow: {
    position: 'absolute',
    right: 18,
    bottom: 18,
    zIndex: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  checkInPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    height: 40,
    paddingHorizontal: 14,
    borderRadius: radii.pill,
    backgroundColor: mineralGlaze.cinnabar,
    overflow: 'hidden',
    ...shadows.cinnabarSeal,
  },
  checkInText: {
    fontSize: 13,
    fontWeight: '700',
    color: mineralInk.onDarkPrimary,
    includeFontPadding: false,
  },
});
