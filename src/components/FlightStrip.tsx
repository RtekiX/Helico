import React from 'react';
import {
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { EventItem } from '../types/event';
import {
  AppIcon,
  mineralGlaze,
  mineralInk,
  radii,
} from '../ui';
import { copyText } from '../utils/clipboard';
import { parseDateParts } from '../utils/date';
import * as haptics from '../utils/haptics';

interface FlightStripProps {
  event: EventItem;
  onPress: (event: EventItem) => void;
  onOpenUrl?: (url: string, title?: string) => void;
  onShowToast?: (msg: string) => void;
  inTripChain?: boolean;
  isFirstInTrip?: boolean;
  isLastInTrip?: boolean;
  showDateBadge?: boolean;
}

/**
 * Recessed mineral boarding ribbon for flight/transit legs.
 * Visually lighter and shorter than Live/Expo cards — ZERO lottery disc, ZERO check-in seal.
 */
export function FlightStrip({
  event,
  onPress,
  onOpenUrl,
  onShowToast,
  inTripChain = false,
  isFirstInTrip = false,
  isLastInTrip = false,
  showDateBadge = true,
}: FlightStripProps) {
  const parts = parseDateParts(event.date);
  const dayText = parts ? `${parts.month}/${String(parts.day).padStart(2, '0')}` : '--';
  const flightCode = event.flightNo || event.title.match(/\b([A-Z]{2}\d{2,4})\b/i)?.[1]?.toUpperCase();
  const routeText =
    event.departure && event.arrival
      ? `${event.departure} → ${event.arrival}`
      : event.arrival
        ? `飞往 ${event.arrival}`
        : event.title;
  const timeRange =
    event.startTime && event.endTime
      ? `${event.startTime}–${event.endTime}`
      : event.startTime || event.endTime || '';

  const handleAction = async () => {
    haptics.selection();
    if (event.externalUrl) {
      if (onOpenUrl) {
        onOpenUrl(event.externalUrl, flightCode || event.title);
        return;
      }
      try {
        await Linking.openURL(event.externalUrl);
      } catch {
        const ok = await copyText(event.externalUrl);
        onShowToast?.(ok ? '已复制订单链接' : '无法打开链接');
      }
      return;
    }
    const toCopy = flightCode || event.title;
    const ok = await copyText(toCopy);
    if (ok) {
      onShowToast?.(`已复制航班号 ${toCopy}`);
    }
  };

  return (
    <View style={styles.outerWrap}>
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

      <View style={styles.ribbon}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${flightCode ?? '航班'} ${routeText}`}
          onPress={() => onPress(event)}
          style={({ pressed }) => [
            styles.mainTouch,
            pressed && styles.ribbonPressed,
            noOutlineWeb,
          ]}
        >
          <View style={styles.leftIconWell}>
            <AppIcon
              name="flight"
              size={14.5}
              color={mineralGlaze.indigoInk}
              active
            />
          </View>

          <View style={styles.centerCol}>
            <View style={styles.topRow}>
              {showDateBadge ? (
                <Text style={styles.dateMicro}>{dayText}</Text>
              ) : null}
              {flightCode ? (
                <View style={styles.codeChip}>
                  <Text style={styles.codeText}>{flightCode}</Text>
                </View>
              ) : null}
              <Text style={styles.routeText} numberOfLines={1}>
                {routeText}
              </Text>
            </View>
            {timeRange ? (
              <Text style={styles.timeText}>{timeRange}</Text>
            ) : null}
          </View>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={event.externalUrl ? '打开订单链接' : '复制航班号'}
          hitSlop={8}
          onPress={() => {
            void handleAction();
          }}
          style={({ pressed }) => [
            styles.actionOrb,
            pressed && styles.actionOrbPressed,
            noOutlineWeb,
          ]}
        >
          <AppIcon
            name={event.externalUrl ? 'external-link' : 'copy'}
            size={13.5}
            color={mineralGlaze.indigoInk}
          />
        </Pressable>
      </View>
    </View>
  );
}

const noOutlineWeb =
  Platform.OS === 'web'
    ? ({ outlineStyle: 'none' } as unknown as ViewStyle)
    : undefined;

const styles = StyleSheet.create({
  outerWrap: {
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
    top: 12,
    borderTopLeftRadius: 1,
    borderTopRightRadius: 1,
  },
  tripRailLast: {
    bottom: 12,
    borderBottomLeftRadius: 1,
    borderBottomRightRadius: 1,
  },
  ribbon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#E7EAF1',
    borderRadius: 14,
    minHeight: 48,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  mainTouch: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  ribbonPressed: {
    opacity: 0.84,
    transform: [{ scale: 0.992 }],
  },
  leftIconWell: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#DDE3EF',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  centerCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dateMicro: {
    fontSize: 11,
    fontWeight: '600',
    color: mineralInk.tertiary,
    fontVariant: ['tabular-nums'],
    flexShrink: 0,
  },
  codeChip: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.78)',
    flexShrink: 0,
  },
  codeText: {
    fontSize: 11,
    fontWeight: '700',
    color: mineralGlaze.indigoInk,
    fontVariant: ['tabular-nums'],
    letterSpacing: 0.25,
  },
  routeText: {
    flex: 1,
    minWidth: 0,
    fontSize: 13,
    fontWeight: '600',
    color: mineralInk.primary,
  },
  timeText: {
    fontSize: 11.5,
    fontWeight: '500',
    color: mineralInk.secondary,
    fontVariant: ['tabular-nums'],
  },
  actionOrb: {
    width: 30,
    height: 30,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  actionOrbPressed: {
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
  },
});
