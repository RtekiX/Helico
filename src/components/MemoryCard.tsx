import React, { useEffect, useState } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { EventItem } from '../types/event';
import { CATEGORY_META, MOOD_META } from '../data/seed';
import { resolveEventSurface } from '../assets/visuals';
import {
  AppIcon,
  LuminousPressable,
  mineralCanvas,
  mineralGlaze,
  mineralInk,
  radii,
  shadows,
  typeScale,
} from '../ui';
import { motion } from '../theme/motion';
import { formatShortDate, parseDateParts } from '../utils/date';
import { parseDisplayTitle } from '../utils/titleFormat';
import { StampBadge } from './StampBadge';
import { SmoothImage } from './motion/SmoothImage';

interface MemoryCardProps {
  event: EventItem;
  onPress: (event: EventItem) => void;
}

/**
 * Photo-Honest Photographic Plate — used ONLY when the user has uploaded a real photo.
 */
export function MemoryCard({ event, onPress }: MemoryCardProps) {
  const formatted = formatShortDate(event.date);
  const mood = event.mood ? MOOD_META[event.mood] : null;
  const surface = resolveEventSurface(event);
  const [photoFailed, setPhotoFailed] = useState(false);

  useEffect(() => {
    setPhotoFailed(false);
  }, [event.photoUri]);

  const showUserPhoto = surface.hasUserPhoto && !photoFailed;
  const parsedTitle = parseDisplayTitle(event.title);
  const dateImprint = [formatted.monthDay, event.city]
    .filter(Boolean)
    .join(' · ');

  return (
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
          'rgba(14, 17, 26, 0.34)',
          'rgba(14, 17, 26, 0)',
          'rgba(14, 17, 26, 0.54)',
          'rgba(14, 17, 26, 0.90)',
        ]}
        locations={[0, 0.32, 0.62, 1]}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />

      <View style={styles.overlay}>
        <View style={styles.topRow}>
          <View style={styles.topLeftRow}>
            <Text style={styles.imprint}>{dateImprint}</Text>
            {parsedTitle.badge ? (
              <View style={styles.photoBadge}>
                <Text style={styles.photoBadgeText}>{parsedTitle.badge}</Text>
              </View>
            ) : null}
          </View>
          <StampBadge size="md" onPhoto />
        </View>

        <View style={styles.bottomBlock}>
          <Text style={styles.title} numberOfLines={2}>
            {parsedTitle.primary}
          </Text>
          {parsedTitle.secondary ? (
            <Text style={styles.photoSubtitle} numberOfLines={1}>
              {parsedTitle.secondary}
            </Text>
          ) : null}

          {event.memoryLine || mood ? (
            <View style={styles.noteRow}>
              {event.memoryLine ? (
                <View style={styles.quoteBlock}>
                  <View style={styles.quoteBar} />
                  <Text style={styles.memoryLine} numberOfLines={1}>
                    {event.memoryLine}
                  </Text>
                </View>
              ) : (
                <View style={styles.spacer} />
              )}
              {mood ? (
                <Text style={styles.moodTag}>
                  {mood.symbol} {mood.label}
                </Text>
              ) : null}
            </View>
          ) : null}
        </View>
      </View>
    </LuminousPressable>
  );
}

interface MemoryArchivalStubProps {
  event: EventItem;
  onPress: (event: EventItem) => void;
  inTripChain?: boolean;
  isFirstInTrip?: boolean;
  isLastInTrip?: boolean;
}

/**
 * Photo-Honest Ceramic Archival Stub — crisp borderless #FFFFFF card for attended
 * events without user photos. Zero fake dark gradient bricks! Full room for long
 * Japanese Live titles + DAY1/DAY2 badges + venue + optional memory quote.
 */
export function MemoryArchivalStub({
  event,
  onPress,
  inTripChain = false,
  isFirstInTrip = false,
  isLastInTrip = false,
}: MemoryArchivalStubProps) {
  const parts = parseDateParts(event.date);
  const formatted = formatShortDate(event.date);
  const parsedTitle = parseDisplayTitle(event.title);
  const catMeta = CATEGORY_META[event.category];
  const mood = event.mood ? MOOD_META[event.mood] : null;
  const dayText = parts ? String(parts.day).padStart(2, '0') : '--';
  const placeText = [event.city, event.venue]
    .filter((v, i, arr) => Boolean(v) && arr.indexOf(v) === i)
    .join(' · ');

  return (
    <View style={styles.stubOuter}>
      {inTripChain ? (
        <View
          pointerEvents="none"
          style={[
            styles.stubRail,
            isFirstInTrip && styles.stubRailFirst,
            isLastInTrip && styles.stubRailLast,
          ]}
        />
      ) : null}
      <Pressable
        accessibilityRole="button"
        onPress={() => onPress(event)}
        style={({ pressed }) => [
          styles.stubCard,
          pressed && styles.stubCardPressed,
          noOutlineWeb,
        ]}
      >
        {/* Left sculpted date column + miniature hollow cinnabar seal */}
        <View style={styles.stubDateCol}>
          <Text style={styles.stubDay}>{dayText}</Text>
          <Text style={styles.stubWeekday}>{formatted.weekday}</Text>
          <View style={styles.miniSeal}>
            <Text style={styles.miniSealText}>済</Text>
          </View>
        </View>

        {/* Right full-width editorial stage */}
        <View style={styles.stubBody}>
          <View style={styles.stubEyebrowRow}>
            <View
              style={[
                styles.catDot,
                { backgroundColor: catMeta.color },
              ]}
            />
            <Text style={styles.catLabel}>{catMeta.label}</Text>
            {parsedTitle.badge ? (
              <View style={styles.stubBadge}>
                <Text style={styles.stubBadgeText}>{parsedTitle.badge}</Text>
              </View>
            ) : null}
            {mood ? (
              <Text style={styles.stubMood}>
                {mood.symbol} {mood.label}
              </Text>
            ) : null}
          </View>

          <Text style={styles.stubTitle} numberOfLines={2}>
            {parsedTitle.primary}
          </Text>
          {parsedTitle.secondary ? (
            <Text style={styles.stubSecondary} numberOfLines={2}>
              {parsedTitle.secondary}
            </Text>
          ) : null}

          {placeText ? (
            <View style={styles.stubPlaceRow}>
              <Text style={styles.stubPlace} numberOfLines={1}>
                {placeText}
              </Text>
              <AppIcon
                name="camera"
                size={12}
                color="rgba(102, 109, 124, 0.36)"
              />
            </View>
          ) : null}

          {event.memoryLine ? (
            <View style={styles.stubQuote}>
              <View style={styles.stubQuoteBar} />
              <Text style={styles.stubQuoteText} numberOfLines={2}>
                {event.memoryLine}
              </Text>
            </View>
          ) : null}
        </View>
      </Pressable>
    </View>
  );
}

const noOutlineWeb =
  Platform.OS === 'web'
    ? ({ outlineStyle: 'none' } as unknown as ViewStyle)
    : undefined;

const styles = StyleSheet.create({
  card: {
    height: 196,
    borderRadius: radii.lg,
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
  topLeftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  imprint: {
    ...typeScale.telemetry,
    fontSize: 11.5,
    letterSpacing: 0.6,
    color: 'rgba(255, 255, 255, 0.92)',
    textShadowColor: 'rgba(12, 14, 22, 0.48)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 6,
  },
  photoBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 5,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
  },
  photoBadgeText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 0.4,
  },
  bottomBlock: {
    gap: 4,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    lineHeight: 23,
    letterSpacing: -0.3,
    color: mineralInk.onDarkPrimary,
  },
  photoSubtitle: {
    fontSize: 12.5,
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.80)',
  },
  noteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginTop: 4,
  },
  quoteBlock: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 8,
  },
  quoteBar: {
    width: 2,
    borderRadius: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.48)',
  },
  memoryLine: {
    flex: 1,
    fontSize: 13,
    fontWeight: '400',
    color: 'rgba(255, 255, 255, 0.88)',
    lineHeight: 18,
  },
  spacer: {
    flex: 1,
  },
  moodTag: {
    ...typeScale.telemetry,
    fontSize: 11,
    letterSpacing: 0.4,
    color: 'rgba(255, 255, 255, 0.84)',
    flexShrink: 0,
  },

  /* Ceramic Archival Stub (Photo-Honest Mode) */
  stubOuter: {
    position: 'relative',
  },
  stubRail: {
    position: 'absolute',
    left: -10,
    top: 0,
    bottom: 0,
    width: 2,
    backgroundColor: 'rgba(61, 84, 130, 0.16)',
  },
  stubRailFirst: {
    top: 16,
    borderTopLeftRadius: 1,
    borderTopRightRadius: 1,
  },
  stubRailLast: {
    bottom: 16,
    borderBottomLeftRadius: 1,
    borderBottomRightRadius: 1,
  },
  stubCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    backgroundColor: mineralCanvas.surfacePure,
    borderRadius: 18,
    paddingVertical: 13,
    paddingHorizontal: 14,
    ...shadows.surfaceCard,
  },
  stubCardPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.992 }],
  },
  stubDateCol: {
    width: 42,
    alignItems: 'center',
    paddingTop: 1,
    flexShrink: 0,
    gap: 2,
  },
  stubDay: {
    fontSize: 20,
    lineHeight: 23,
    fontWeight: '700',
    color: mineralInk.primary,
    fontVariant: ['tabular-nums'],
  },
  stubWeekday: {
    fontSize: 10,
    fontWeight: '500',
    color: mineralInk.tertiary,
  },
  miniSeal: {
    marginTop: 5,
    width: 19,
    height: 19,
    borderRadius: 9.5,
    backgroundColor: 'rgba(196, 67, 54, 0.10)',
    borderWidth: 1,
    borderColor: 'rgba(196, 67, 54, 0.42)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniSealText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: mineralGlaze.cinnabar,
    lineHeight: 11,
  },
  stubBody: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  stubEyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 1,
  },
  catDot: {
    width: 5.5,
    height: 5.5,
    borderRadius: 2.75,
  },
  catLabel: {
    fontSize: 10.5,
    fontWeight: '600',
    color: mineralInk.tertiary,
    letterSpacing: 0.2,
  },
  stubBadge: {
    paddingHorizontal: 5.5,
    paddingVertical: 1,
    borderRadius: 5,
    backgroundColor: mineralGlaze.indigoBg,
  },
  stubBadgeText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: mineralGlaze.indigoInk,
    letterSpacing: 0.3,
    fontVariant: ['tabular-nums'],
  },
  stubMood: {
    fontSize: 10.5,
    fontWeight: '500',
    color: mineralInk.secondary,
    marginLeft: 'auto',
  },
  stubTitle: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '700',
    letterSpacing: -0.2,
    color: mineralInk.primary,
  },
  stubSecondary: {
    fontSize: 12.5,
    lineHeight: 17,
    fontWeight: '500',
    color: mineralInk.secondary,
  },
  stubPlaceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 2,
  },
  stubPlace: {
    flex: 1,
    fontSize: 11.5,
    fontWeight: '500',
    color: mineralInk.tertiary,
  },
  stubQuote: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 7,
    marginTop: 5,
  },
  stubQuoteBar: {
    width: 2,
    borderRadius: 1,
    backgroundColor: mineralInk.hairlineStrong,
  },
  stubQuoteText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
    color: mineralInk.secondary,
  },
});
