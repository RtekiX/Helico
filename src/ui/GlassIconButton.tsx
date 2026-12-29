import React from 'react';
import { StyleProp, StyleSheet, ViewStyle } from 'react-native';
import { AppIcon, AppIconName } from './AppIcon';
import { LuminousHaptic, LuminousPressable } from './LuminousPressable';
import { soraFixedStage } from '../theme/v8/tokens';
import { useSoraTheme } from '../theme/v8/ThemeContext';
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
  haptic?: LuminousHaptic;
}

/**
 * Soraori v8.1.0 zero-border circular icon orb.
 * - 'tonal' stays shadow.none (safe inside Z3 frosted sheets)
 * - 'light' / 'obsidian' use subtle Z2 shadow.drop.sm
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
  haptic = 'none',
}: GlassIconButtonProps) {
  const { theme } = useSoraTheme();
  const c = theme.color;
  const resolvedIconSize = iconSize ?? Math.round(size * 0.48);

  const isStrongFill =
    variant === 'obsidian' ||
    ((variant === 'light' || variant === 'tonal') && active);

  const resolvedIconColor =
    iconColor ??
    (variant === 'obsidian'
      ? c.text.onPrimary
      : variant === 'dark'
        ? active
          ? c.text.primary
          : soraFixedStage.inkPrimary
        : active
          ? c.text.onPrimary
          : c.text.primary);

  const containerStyle: ViewStyle =
    variant === 'obsidian'
      ? {
          backgroundColor: c.bg.action.strong,
          ...theme.shadow.drop.sm,
        }
      : variant === 'dark'
        ? {
            backgroundColor: active
              ? c.bg.surface.elevated
              : soraFixedStage.overlayBtn,
          }
        : variant === 'tonal'
          ? {
              backgroundColor: active
                ? c.bg.action.strong
                : c.bg.layer.raisedSolid,
              ...theme.shadow.none,
            }
          : {
              backgroundColor: active
                ? c.bg.action.strong
                : c.bg.surface.elevated,
              ...theme.shadow.drop.sm,
            };

  return (
    <LuminousPressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={hitSlop}
      onPress={onPress}
      scaleTo={motion.pressScale.orb}
      sheenTone={
        isStrongFill
          ? theme.isDark
            ? 'light'
            : 'dark'
          : variant === 'dark' && !active
            ? 'dark'
            : 'light'
      }
      haptic={haptic}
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
