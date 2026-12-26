import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TicketStatus } from '../types/event';
import {
  AppIcon,
  AppIconName,
  mineralCanvas,
  mineralGlaze,
  mineralInk,
  radii,
  shadows,
} from '../ui';
import { motion, useReducedMotion } from '../theme/motion';
import * as haptics from '../utils/haptics';

export interface AnchorRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

const OPTIONS: {
  key: TicketStatus;
  label: string;
  icon: AppIconName;
  ink: string;
  bg: string;
}[] = [
  {
    key: 'lottery',
    label: '待抽',
    icon: 'status-lottery',
    ink: mineralGlaze.ochreInk,
    bg: mineralGlaze.ochreBg,
  },
  {
    key: 'won',
    label: '中选',
    icon: 'status-won',
    ink: mineralGlaze.indigoInk,
    bg: mineralGlaze.indigoBg,
  },
  {
    key: 'issued',
    label: '出票',
    icon: 'status-issued',
    ink: mineralGlaze.slateInk,
    bg: mineralGlaze.slateBg,
  },
  {
    key: 'none',
    label: '免票',
    icon: 'ticket',
    ink: mineralInk.secondary,
    bg: mineralCanvas.recessedOnWhite,
  },
];

interface StatusPopoverProps {
  visible: boolean;
  currentStatus: TicketStatus;
  anchorRect: AnchorRect | null;
  frameRect: AnchorRect | null;
  onSelect: (status: TicketStatus) => void;
  onClose: () => void;
}

/**
 * Root-mounted 4-option inline popover anchored to a row's StatusDisc.
 * Zero accidental mutation on scroll, auto-flips upward near floating Dock,
 * and computes frame-relative coordinates so Web 480px centered shell never shifts.
 */
export function StatusPopover({
  visible,
  currentStatus,
  anchorRect,
  frameRect,
  onSelect,
  onClose,
}: StatusPopoverProps) {
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const scale = useRef(new Animated.Value(0.92)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible) return;
    if (reduced) {
      scale.setValue(1);
      opacity.setValue(1);
      return;
    }
    scale.setValue(0.92);
    opacity.setValue(0);
    Animated.parallel([
      Animated.spring(scale, {
        toValue: 1,
        ...motion.springSnappy,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        ...motion.timingMicro,
      }),
    ]).start();
  }, [opacity, reduced, scale, visible]);

  if (!visible || !anchorRect || !frameRect) return null;

  const relY = anchorRect.y - frameRect.y;
  const bottomLimit = frameRect.height - insets.bottom - 92;
  const spaceBelow = bottomLimit - (relY + anchorRect.height);
  const topPos =
    spaceBelow >= 64
      ? relY + anchorRect.height + 8
      : Math.max(insets.top + 56, relY - 56);

  return (
    <View style={styles.root} pointerEvents="box-none">
      <Pressable
        style={[
          StyleSheet.absoluteFill,
          Platform.OS === 'web'
            ? ({ outlineStyle: 'none' } as unknown as ViewStyle)
            : null,
        ]}
        onPress={onClose}
        accessibilityLabel="关闭状态菜单"
      />
      <Animated.View
        style={[
          styles.popover,
          {
            top: topPos,
            opacity,
            transform: reduced ? [] : [{ scale }],
          },
        ]}
      >
        {OPTIONS.map((opt) => {
          const active = opt.key === currentStatus;
          return (
            <Pressable
              key={opt.key}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => {
                haptics.selection();
                onSelect(opt.key);
              }}
              style={({ pressed }) => [
                styles.item,
                active && { backgroundColor: opt.bg },
                pressed && styles.itemPressed,
              ]}
            >
              <AppIcon
                name={opt.icon}
                size={15}
                color={active ? opt.ink : mineralInk.secondary}
                active={active}
              />
              <Text
                style={[
                  styles.itemText,
                  active && { color: opt.ink, fontWeight: '700' },
                ]}
              >
                {opt.label}
              </Text>
            </Pressable>
          );
        })}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFill,
    zIndex: 35,
  },
  popover: {
    position: 'absolute',
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    padding: 5,
    borderRadius: radii.pill,
    backgroundColor: mineralCanvas.surfacePure,
    ...shadows.floatingDock,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4.5,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: radii.pill,
    ...(Platform.OS === 'web'
      ? ({ outlineStyle: 'none' } as unknown as ViewStyle)
      : null),
  },
  itemPressed: {
    opacity: 0.7,
  },
  itemText: {
    fontSize: 12,
    fontWeight: '600',
    color: mineralInk.secondary,
    includeFontPadding: false,
  },
});
