import React from 'react';
import { StyleProp, StyleSheet, Text, ViewStyle } from 'react-native';
import { AppIcon, AppIconName } from './AppIcon';
import { LuminousPressable } from './LuminousPressable';
import {
  mineralCanvas,
  mineralGlaze,
  mineralInk,
  radii,
  shadows,
} from './tokens';
import { motion } from '../theme/motion';

export type AppButtonVariant =
  | 'primary'
  | 'glass'
  | 'glassDark'
  | 'tonal'
  | 'danger'
  | 'ghost';

export type AppButtonSize = 'sm' | 'md' | 'lg';

interface AppButtonProps {
  label: string;
  icon?: AppIconName;
  iconPosition?: 'left' | 'right';
  variant?: AppButtonVariant;
  size?: AppButtonSize;
  fullWidth?: boolean;
  disabled?: boolean;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

const SIZE_MAP: Record<
  AppButtonSize,
  { height: number; px: number; fontSize: number; iconSize: number; gap: number }
> = {
  sm: { height: 36, px: 14, fontSize: 12.5, iconSize: 14, gap: 5 },
  md: { height: 40, px: 16, fontSize: 13.5, iconSize: 15, gap: 6 },
  lg: { height: 46, px: 18, fontSize: 14.5, iconSize: 16, gap: 7 },
};

export function AppButton({
  label,
  icon,
  iconPosition = 'left',
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  disabled = false,
  onPress,
  style,
  contentStyle,
  accessibilityLabel,
}: AppButtonProps) {
  const s = SIZE_MAP[size];

  const isDisabledPrimary = disabled && variant === 'primary';

  const textColor = isDisabledPrimary
    ? mineralInk.placeholder
    : variant === 'primary' || variant === 'glassDark'
      ? mineralInk.onDarkPrimary
      : variant === 'danger'
        ? mineralGlaze.cinnabar
        : mineralInk.primary;

  const bgStyle: ViewStyle = isDisabledPrimary
    ? { backgroundColor: mineralCanvas.recessedOnSheet }
    : variant === 'primary'
      ? {
          backgroundColor: mineralGlaze.obsidianAction,
          ...shadows.floatingOrb,
        }
      : variant === 'glass'
        ? {
            backgroundColor: mineralCanvas.surfacePure,
            ...shadows.floatingOrb,
          }
        : variant === 'glassDark'
          ? {
              backgroundColor: mineralGlaze.mediaSmoked,
            }
          : variant === 'tonal'
            ? {
                backgroundColor: mineralCanvas.recessedOnSheet,
              }
            : variant === 'danger'
              ? {
                  backgroundColor: mineralGlaze.cinnabarWash,
                }
              : {
                  backgroundColor: 'transparent',
                };

  const iconEl = icon ? (
    <AppIcon
      name={icon}
      size={s.iconSize}
      color={textColor}
      active={variant === 'primary' || variant === 'glass'}
    />
  ) : null;

  return (
    <LuminousPressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      disabled={disabled}
      onPress={onPress}
      scaleTo={motion.pressScale.button}
      sheenTone={
        isDisabledPrimary
          ? 'none'
          : variant === 'primary' || variant === 'glassDark'
            ? 'dark'
            : 'light'
      }
      haptic={variant === 'primary' ? 'light' : 'selection'}
      style={[fullWidth ? styles.fullWidth : null, style]}
      contentStyle={[
        styles.base,
        {
          height: s.height,
          paddingHorizontal: s.px,
          gap: s.gap,
          borderRadius: radii.pill,
          opacity: disabled && !isDisabledPrimary ? 0.45 : 1,
        },
        bgStyle,
        contentStyle,
      ]}
    >
      {iconPosition === 'left' ? iconEl : null}
      <Text
        numberOfLines={1}
        style={[
          styles.label,
          {
            fontSize: s.fontSize,
            color: textColor,
          },
        ]}
      >
        {label}
      </Text>
      {iconPosition === 'right' ? iconEl : null}
    </LuminousPressable>
  );
}

const styles = StyleSheet.create({
  fullWidth: {
    flex: 1,
  },
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    position: 'relative',
  },
  label: {
    fontWeight: '600',
    letterSpacing: -0.1,
    includeFontPadding: false,
  },
});
