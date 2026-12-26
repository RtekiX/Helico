import React from 'react';
import { StyleProp, StyleSheet, Text, ViewStyle } from 'react-native';
import { AppIcon, AppIconName } from './AppIcon';
import { LuminousPressable } from './LuminousPressable';
import { mineralCanvas, mineralGlaze, mineralInk, radii } from './tokens';
import { motion } from '../theme/motion';

interface GlassChipProps {
  label: string;
  icon?: AppIconName;
  active?: boolean;
  accentColor?: string;
  accentWash?: string;
  tone?: 'glass' | 'tonal';
  size?: 'sm' | 'md';
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

export function GlassChip({
  label,
  icon,
  active = false,
  accentColor,
  accentWash,
  tone = 'glass',
  size = 'md',
  onPress,
  style,
  accessibilityLabel,
}: GlassChipProps) {
  const height = size === 'sm' ? 30 : 34;
  const px = size === 'sm' ? 11 : 13;
  const fontSize = size === 'sm' ? 12 : 12.5;
  const iconSize = size === 'sm' ? 13 : 14;

  const hasCustomAccent = Boolean(active && accentColor && accentWash);

  const textColor = active
    ? hasCustomAccent
      ? accentColor!
      : mineralInk.onDarkPrimary
    : mineralInk.secondary;

  const surfaceStyle: ViewStyle = active
    ? hasCustomAccent
      ? { backgroundColor: accentWash! }
      : { backgroundColor: mineralGlaze.obsidianAction }
    : {
        backgroundColor:
          tone === 'tonal'
            ? mineralCanvas.recessedOnSheet
            : mineralCanvas.surfacePure,
      };

  return (
    <LuminousPressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected: active }}
      onPress={onPress}
      scaleTo={motion.pressScale.chip}
      sheenTone={active && !hasCustomAccent ? 'dark' : 'light'}
      haptic="selection"
      style={style}
      contentStyle={[
        styles.chip,
        {
          height,
          paddingHorizontal: px,
          borderRadius: radii.pill,
        },
        surfaceStyle,
      ]}
    >
      {icon ? (
        <AppIcon
          name={icon}
          size={iconSize}
          color={textColor}
          active={active}
          animatePop
        />
      ) : null}
      <Text
        numberOfLines={1}
        style={[
          styles.label,
          {
            fontSize,
            color: textColor,
            fontWeight: active ? '600' : '500',
          },
        ]}
      >
        {label}
      </Text>
    </LuminousPressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    overflow: 'hidden',
    position: 'relative',
  },
  label: {
    fontVariant: ['tabular-nums'],
    includeFontPadding: false,
  },
});
