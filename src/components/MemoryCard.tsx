import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { EventItem } from '../types/event';
import { MOOD_META } from '../data/seed';
import { resolveEventSurface } from '../assets/visuals';
import {
  LuminousPressable,
  mineralInk,
  radii,
  shadows,
  typeScale,
} from '../ui';
import { motion } from '../theme/motion';
import { formatShortDate } from '../utils/date';
import { StampBadge } from './StampBadge';
import { SmoothImage } from './motion/SmoothImage';

interface MemoryCardProps {
  event: EventItem;
  onPress: (event: EventItem) => void;
}

export function MemoryCard({ event, onPress }: MemoryCardProps) {
  const formatted = formatShortDate(event.date);
  const mood = event.mood ? MOOD_META[event.mood] : null;
  const surface = resolveEventSurface(event);
  const [photoFailed, setPhotoFailed] = useState(false);

  useEffect(() => {
    setPhotoFailed(false);
  }, [event.photoUri]);

  const showUserPhoto = surface.hasUserPhoto && !photoFailed;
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
          'rgba(14, 17, 26, 0.88)',
        ]}
        locations={[0, 0.32, 0.66, 1]}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />

      <View style={styles.overlay}>
        <View style={styles.topRow}>
          <Text style={styles.imprint}>{dateImprint}</Text>
          <StampBadge size="md" onPhoto />
        </View>

        <View style={styles.bottomBlock}>
          <Text style={styles.title} numberOfLines={2}>
            {event.title}
          </Text>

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

const styles = StyleSheet.create({
  card: {
    height: 216,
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
  imprint: {
    ...typeScale.telemetry,
    fontSize: 11.5,
    letterSpacing: 0.6,
    color: 'rgba(255, 255, 255, 0.92)',
    textShadowColor: 'rgba(12, 14, 22, 0.48)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 6,
  },
  bottomBlock: {
    gap: 8,
  },
  title: {
    fontSize: 19,
    fontWeight: '700',
    lineHeight: 25,
    letterSpacing: -0.35,
    color: mineralInk.onDarkPrimary,
  },
  noteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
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
});
