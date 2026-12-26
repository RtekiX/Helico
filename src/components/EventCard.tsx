import React, { useRef } from 'react';
import {
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { EventItem } from '../types/event';
import {
  StatusDisc,
  mineralGlaze,
  mineralInk,
  radii,
  typeScale,
} from '../ui';
import { USE_NATIVE_DRIVER, motion, useReducedMotion } from '../theme/motion';
import { formatShortDate, parseDateParts } from '../utils/date';
import type { StatusDiscRect } from '../ui/StatusDisc';

interface EventRowProps {
  event: EventItem;
  onPress: (event: EventItem) => void;
  onOpenStatusPopover?: (event: EventItem, rect: StatusDiscRect) => void;
  showSeparator?: boolean;
}

export function EventRow({
  event,
  onPress,
  onOpenStatusPopover,
  showSeparator = false,
}: EventRowProps) {
  const reduced = useReducedMotion();
  const parts = parseDateParts(event.date);
  const formatted = formatShortDate(event.date);

  const scale = useRef(new Animated.Value(1)).current;
  const washOpacity = useRef(new Animated.Value(0)).current;

  const coreTime = event.startTime || event.openTime || '';
  const whisper = [coreTime, event.city].filter(Boolean).join(' · ');

  const handlePressIn = () => {
    if (reduced) return;
    Animated.parallel([
      Animated.timing(scale, {
        toValue: 0.986,
        duration: 50,
        easing: motion.pressInEasing,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
      Animated.timing(washOpacity, {
        toValue: 1,
        duration: 50,
        easing: motion.pressInEasing,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
    ]).start();
  };

  const handlePressOut = () => {
    if (reduced) return;
    Animated.parallel([
      Animated.spring(scale, {
        toValue: 1,
        ...motion.springPressOut,
      }),
      Animated.timing(washOpacity, {
        toValue: 0,
        duration: motion.timingMicro.duration,
        easing: motion.timingMicro.easing,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
    ]).start();
  };

  const dayText = parts ? String(parts.day).padStart(2, '0') : '--';
  const monthWeekday = parts
    ? `${parts.month}月 ${formatted.weekday}`.trim()
    : '--';

  return (
    <View style={styles.container}>
      {showSeparator ? <View style={styles.separator} /> : null}
      <View style={styles.rowWrap}>
        <Pressable
          onPress={() => onPress(event)}
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
          style={[
            styles.mainHit,
            Platform.OS === 'web'
              ? ({ outlineStyle: 'none' } as unknown as ViewStyle)
              : null,
          ]}
        >
          <Animated.View
            style={[
              styles.rowInner,
              reduced ? null : { transform: [{ scale }] },
            ]}
          >
            <Animated.View
              pointerEvents="none"
              style={[
                StyleSheet.absoluteFill,
                styles.pressWash,
                { opacity: washOpacity },
              ]}
            />

            <View style={styles.dateCol}>
              <Text style={styles.dayNum}>{dayText}</Text>
              <Text style={styles.monthWeekday} numberOfLines={1}>
                {monthWeekday}
              </Text>
            </View>

            <View style={styles.centerCol}>
              <Text style={styles.title} numberOfLines={1}>
                {event.title}
              </Text>
              {whisper ? (
                <Text style={styles.whisper} numberOfLines={1}>
                  {whisper}
                </Text>
              ) : null}
            </View>
          </Animated.View>
        </Pressable>

        <View style={styles.statusSlot}>
          {event.ticketStatus !== 'none' ? (
            <StatusDisc
              status={event.ticketStatus}
              onPress={(rect) => {
                if (onOpenStatusPopover) {
                  onOpenStatusPopover(event, rect);
                } else {
                  onPress(event);
                }
              }}
            />
          ) : null}
        </View>
      </View>
    </View>
  );
}

export { EventRow as EventCard };

const styles = StyleSheet.create({
  container: {
    backgroundColor: 'transparent',
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(18, 20, 27, 0.048)',
    marginLeft: 66,
    marginRight: 6,
  },
  rowWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  mainHit: {
    flex: 1,
  },
  rowInner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 13,
    paddingHorizontal: 2,
    borderRadius: radii.md,
    position: 'relative',
    overflow: 'hidden',
  },
  pressWash: {
    backgroundColor: mineralGlaze.rowPressWash,
    borderRadius: radii.md,
  },
  dateCol: {
    width: 52,
    alignItems: 'flex-start',
    justifyContent: 'center',
    flexShrink: 0,
  },
  dayNum: {
    ...typeScale.numericTile,
    color: mineralInk.primary,
  },
  monthWeekday: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '500',
    color: mineralInk.tertiary,
    fontVariant: ['tabular-nums'],
    marginTop: 2,
  },
  centerCol: {
    flex: 1,
    marginLeft: 14,
    paddingRight: 10,
  },
  title: {
    ...typeScale.cardTitle,
    color: mineralInk.primary,
    marginBottom: 2,
  },
  whisper: {
    ...typeScale.meta,
    fontSize: 12,
    color: mineralInk.tertiary,
  },
  statusSlot: {
    width: 38,
    alignItems: 'flex-end',
    justifyContent: 'center',
    paddingRight: 2,
    flexShrink: 0,
  },
});
