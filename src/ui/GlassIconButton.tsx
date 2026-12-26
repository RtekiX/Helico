import React from 'react';
import { StyleProp, StyleSheet, ViewStyle } from 'react-native';
import { AppIcon, AppIconName } from './AppIcon';
import { LuminousPressable } from './LuminousPressable';
import {
  mineralCanvas,
  mineralGlaze,
  mineralInk,
  shadows,
} from './tokens';
import { motion } from '../theme/motion';

export type GlassIconButtonVariant = 'light' | 'dark' | 'obsidian' | 'tonal';

interface GlassIconButtonProps {
  icon: AppIconName;
  size?: number;
  iconSize?: number;
  variant?: GlassIconButtonVariant;
  active?: boolean;
  iconColor?: string;
  onPress: () => void;
  accessibilityLabel: string;
  hitSlop?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * Zero-border circular icon orb built on tonal luminance separation & cool contact shadows.
 */
export function GlassIconButton({
  icon,
  size = 38,
  iconSize,
  variant = 'light',
  active = false,
  iconColor,
  onPress,
  accessibilityLabel,
  hitSlop = 5,
  style,
}: GlassIconButtonProps) {
  const resolvedIconSize = iconSize ?? Math.round(size * 0.48);

  const isDarkSurface =
    variant === 'obsidian' ||
    (variant === 'dark' && !active) ||
    ((variant === 'light' || variant === 'tonal') && active);

  const resolvedIconColor =
    iconColor ??
    (variant === 'obsidian'
      ? mineralInk.onDarkPrimary
      : variant === 'dark'
        ? active
          ? mineralInk.primary
          : mineralInk.onDarkPrimary
        : active
          ? mineralInk.onDarkPrimary
          : mineralInk.primary);

  const containerStyle: ViewStyle =
    variant === 'obsidian'
      ? {
          backgroundColor: mineralGlaze.obsidianAction,
          ...shadows.obsidianOrb,
        }
      : variant === 'dark'
        ? {
            backgroundColor: active
              ? mineralCanvas.surfacePure
              : mineralGlaze.mediaSmoked,
          }
        : variant === 'tonal'
          ? {
              backgroundColor: active
                ? mineralGlaze.obsidianAction
                : mineralCanvas.recessedOnSheet,
            }
          : {
              backgroundColor: active
                ? mineralGlaze.obsidianAction
                : mineralCanvas.surfacePure,
              ...shadows.floatingOrb,
            };

  return (
    <LuminousPressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={hitSlop}
      onPress={onPress}
      scaleTo={motion.pressScale.orb}
      sheenTone={isDarkSurface ? 'dark' : 'light'}
      haptic={variant === 'obsidian' ? 'light' : 'selection'}
      style={style}
      contentStyle={[
        styles.orb,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
        },
        containerStyle,
      ]}
    >
      <AppIcon
        name={icon}
        size={resolvedIconSize}
        color={resolvedIconColor}
        active={active || variant === 'obsidian'}
        animatePop
      />
    </LuminousPressable>
  );
}

const styles = StyleSheet.create({
  orb: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    position: 'relative',
  },
});
