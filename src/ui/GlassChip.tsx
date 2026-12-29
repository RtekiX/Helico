import React from 'react';
import { StyleProp, StyleSheet, Text, ViewStyle } from 'react-native';
import { AppIcon, AppIconName } from './AppIcon';
import { LuminousHaptic, LuminousPressable } from './LuminousPressable';
import { soraFonts, soraRadius } from '../theme/v8/tokens';
import { useSoraTheme } from '../theme/v8/ThemeContext';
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
  haptic?: LuminousHaptic;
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
  haptic = 'none',
}: GlassChipProps) {
  const { theme } = useSoraTheme();
  const c = theme.color;

  const height = size === 'sm' ? 32 : 36;
  const px = size === 'sm' ? 12 : 14;
  const iconSize = size === 'sm' ? 13 : 14;

  const hasCustomAccent = Boolean(active && accentColor && accentWash);

  const textColor = active
    ? hasCustomAccent
      ? accentColor!
      : c.text.onPrimary
    : c.text.secondary;

  const surfaceStyle: ViewStyle = active
    ? hasCustomAccent
      ? { backgroundColor: accentWash! }
      : { backgroundColor: c.bg.action.strong }
    : {
        backgroundColor:
          tone === 'tonal' ? c.bg.layer.raisedSolid : c.bg.surface.elevated,
      };

  return (
    <LuminousPressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected: active }}
      onPress={onPress}
      scaleTo={motion.pressScale.chip}
      sheenTone={
        active && !hasCustomAccent
          ? theme.isDark
            ? 'light'
            : 'dark'
          : 'light'
      }
      haptic={haptic}
      style={style}
      contentStyle={[
        styles.chip,
        {
          height,
          paddingHorizontal: px,
          borderRadius: soraRadius.full,
        },
        surfaceStyle,
        theme.shadow.none,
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
            color: textColor,
            fontFamily: active ? soraFonts.uiSemiBold : soraFonts.uiRegular,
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
    fontSize: 12,
    lineHeight: 16,
    fontVariant: ['tabular-nums'],
    includeFontPadding: false,
  },
});
