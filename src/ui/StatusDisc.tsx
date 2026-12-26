import React, { useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { TicketStatus } from '../types/event';
import { AppIconName, RatchetIcon } from './AppIcon';
import { LuminousPressable } from './LuminousPressable';
import { mineralGlaze } from './tokens';
import { motion } from '../theme/motion';

export interface StatusDiscRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

const STATUS_DISC_META: Record<
  Exclude<TicketStatus, 'none'>,
  { bg: string; ink: string; icon: AppIconName; label: string }
> = {
  lottery: {
    bg: mineralGlaze.ochreBg,
    ink: mineralGlaze.ochreInk,
    icon: 'status-lottery',
    label: '待抽选',
  },
  won: {
    bg: mineralGlaze.indigoBg,
    ink: mineralGlaze.indigoInk,
    icon: 'status-won',
    label: '已中选',
  },
  issued: {
    bg: mineralGlaze.slateBg,
    ink: mineralGlaze.slateInk,
    icon: 'status-issued',
    label: '已出票',
  },
};

interface StatusDiscProps {
  status: TicketStatus;
  onPress: (rect: StatusDiscRect) => void;
}

/**
 * 30×30pt borderless Mineral Glaze circular status button (hitSlop -> 44×44pt target).
 * Reports exact window bounds so StatusPopover anchors reliably across scroll offsets.
 */
export function StatusDisc({ status, onPress }: StatusDiscProps) {
  const anchorRef = useRef<React.ComponentRef<typeof View> | null>(null);
  if (status === 'none') return null;
  const meta = STATUS_DISC_META[status];

  const handlePress = () => {
    const node = anchorRef.current;
    if (node && typeof node.measureInWindow === 'function') {
      node.measureInWindow((x, y, width, height) => {
        onPress({ x, y, width, height });
      });
    } else {
      onPress({ x: 340, y: 300, width: 30, height: 30 });
    }
  };

  return (
    <View ref={anchorRef} collapsable={false}>
      <LuminousPressable
        accessibilityRole="button"
        accessibilityLabel={`票务状态：${meta.label}，轻点选择`}
        hitSlop={7}
        scaleTo={motion.pressScale.micro}
        sheenTone="light"
        haptic="selection"
        onPress={(e) => {
          e.stopPropagation();
          handlePress();
        }}
        contentStyle={[
          styles.disc,
          {
            backgroundColor: meta.bg,
          },
        ]}
      >
        <RatchetIcon
          name={meta.icon}
          color={meta.ink}
          size={16}
          active
        />
      </LuminousPressable>
    </View>
  );
}

const styles = StyleSheet.create({
  disc: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
});
