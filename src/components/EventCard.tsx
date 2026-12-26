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
import {
  formatShortDate,
  getUrgentDeadlineWhisper,
  parseDateParts,
} from '../utils/date';
import { parseDisplayTitle } from '../utils/titleFormat';
import type { StatusDiscRect } from '../ui/StatusDisc';
import { FlightStrip } from './FlightStrip';

interface EventRowProps {
  event: EventItem;
  onPress: (event: EventItem) => void;
  onOpenStatusPopover?: (event: EventItem, rect: StatusDiscRect) => void;
  onShowToast?: (msg: string) => void;
  showSeparator?: boolean;
  isSameDayContinuation?: boolean;
  hideDeadlinePill?: boolean;
  inTripChain?: boolean;
  isFirstInTrip?: boolean;
  isLastInTrip?: boolean;
}

export function EventRow({
  event,
  onPress,
  onOpenStatusPopover,
  onShowToast,
  showSeparator = false,
  isSameDayContinuation = false,
  hideDeadlinePill = false,
  inTripChain = false,
  isFirstInTrip = false,
  isLastInTrip = false,
}: EventRowProps) {
  const reduced = useReducedMotion();
  const scale = useRef(new Animated.Value(1)).current;
  const washOpacity = useRef(new Animated.Value(0)).current;

  if (event.category === 'flight') {
    return (
      <View style={styles.flightWrap}>
        <FlightStrip
          event={event}
          onPress={onPress}
          onShowToast={onShowToast}
          inTripChain={inTripChain}
          isFirstInTrip={isFirstInTrip}
          isLastInTrip={isLastInTrip}
        />
      </View>
    );
  }

  const parts = parseDateParts(event.date);
  const formatted = formatShortDate(event.date);
  const deadlineWhisper = hideDeadlinePill
    ? null
    : getUrgentDeadlineWhisper(event);
  const parsedTitle = parseDisplayTitle(event.title);

  const coreTime = event.startTime || event.openTime || '';
  const placeLabel = event.venue || event.city;
  const whisper = [coreTime, placeLabel].filter(Boolean).join(' · ');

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
        {inTripChain ? (
          <View
            pointerEvents="none"
            style={[
              styles.tripRail,
              isFirstInTrip && styles.tripRailFirst,
              isLastInTrip && styles.tripRailLast,
            ]}
          />
        ) : null}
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
              inTripChain && styles.rowInnerInTrip,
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
              {isSameDayContinuation ? (
                <View style={styles.continuationMark}>
                  <View style={styles.continuationLine} />
                  <View style={styles.continuationDot} />
                </View>
              ) : (
                <>
                  <Text style={styles.dayNum}>{dayText}</Text>
                  <Text style={styles.monthWeekday} numberOfLines={1}>
                    {monthWeekday}
                  </Text>
                </>
              )}
            </View>

            <View style={styles.centerCol}>
              <View style={styles.titleRow}>
                <Text style={styles.title} numberOfLines={2}>
                  {parsedTitle.primary}
                </Text>
                {parsedTitle.badge ? (
                  <View style={styles.editionBadge}>
                    <Text style={styles.editionBadgeText}>
                      {parsedTitle.badge}
                    </Text>
                  </View>
                ) : null}
              </View>
              {parsedTitle.secondary ? (
                <Text style={styles.secondaryTitle} numberOfLines={1}>
                  {parsedTitle.secondary}
                </Text>
              ) : null}
              {whisper || deadlineWhisper ? (
                <View style={styles.whisperRow}>
                  {whisper ? (
                    <Text style={styles.whisper} numberOfLines={1}>
                      {whisper}
                    </Text>
                  ) : null}
                  {deadlineWhisper ? (
                    <View
                      style={[
                        styles.deadlinePill,
                        deadlineWhisper.urgent
                          ? styles.deadlineUrgent
                          : styles.deadlineSoon,
                      ]}
                    >
                      <Text
                        style={[
                          styles.deadlineText,
                          deadlineWhisper.urgent
                            ? styles.deadlineUrgentText
                            : styles.deadlineSoonText,
                        ]}
                      >
                        {deadlineWhisper.text}
                      </Text>
                    </View>
                  ) : null}
                </View>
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
  flightWrap: {
    paddingVertical: 6,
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
    position: 'relative',
  },
  tripRail: {
    position: 'absolute',
    left: -10,
    top: 0,
    bottom: 0,
    width: 2,
    backgroundColor: 'rgba(61, 84, 130, 0.16)',
  },
  tripRailFirst: {
    top: 14,
    borderTopLeftRadius: 1,
    borderTopRightRadius: 1,
  },
  tripRailLast: {
    bottom: 14,
    borderBottomLeftRadius: 1,
    borderBottomRightRadius: 1,
  },
  mainHit: {
    flex: 1,
  },
  rowInner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 2,
    borderRadius: radii.md,
    position: 'relative',
    overflow: 'hidden',
  },
  rowInnerInTrip: {
    paddingVertical: 12,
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
    gap: 2,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    flexWrap: 'wrap',
    gap: 6,
  },
  title: {
    ...typeScale.cardTitle,
    lineHeight: 20,
    color: mineralInk.primary,
    flexShrink: 1,
  },
  editionBadge: {
    paddingHorizontal: 5.5,
    paddingVertical: 1.5,
    borderRadius: 5,
    backgroundColor: mineralGlaze.indigoBg,
    marginTop: 1.5,
  },
  editionBadgeText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: mineralGlaze.indigoInk,
    letterSpacing: 0.3,
    fontVariant: ['tabular-nums'],
  },
  secondaryTitle: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '500',
    color: mineralInk.secondary,
  },
  whisperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginTop: 1,
  },
  whisper: {
    ...typeScale.meta,
    fontSize: 12,
    color: mineralInk.tertiary,
  },
  deadlinePill: {
    paddingHorizontal: 6.5,
    paddingVertical: 1.5,
    borderRadius: radii.pill,
  },
  deadlineUrgent: {
    backgroundColor: mineralGlaze.cinnabarWash,
  },
  deadlineSoon: {
    backgroundColor: mineralGlaze.ochreBg,
  },
  deadlineText: {
    fontSize: 10.5,
    fontWeight: '600',
    includeFontPadding: false,
  },
  deadlineUrgentText: {
    color: mineralGlaze.cinnabar,
  },
  deadlineSoonText: {
    color: mineralGlaze.ochreInk,
  },
  continuationMark: {
    width: 24,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 4,
  },
  continuationLine: {
    width: 1.5,
    height: 12,
    borderRadius: 1,
    backgroundColor: mineralInk.hairlineStrong,
  },
  continuationDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: mineralInk.placeholder,
  },
  statusSlot: {
    width: 38,
    alignItems: 'flex-end',
    justifyContent: 'center',
    paddingRight: 2,
    flexShrink: 0,
  },
});
