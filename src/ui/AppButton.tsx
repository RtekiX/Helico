import React from 'react';
import { StyleProp, StyleSheet, Text, ViewStyle } from 'react-native';
import { AppIcon, AppIconName } from './AppIcon';
import { LuminousHaptic, LuminousPressable } from './LuminousPressable';
import { soraFixedStage, soraFonts, soraRadius } from '../theme/v8/tokens';
import { useSoraTheme } from '../theme/v8/ThemeContext';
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
  haptic?: LuminousHaptic;
}

const SIZE_MAP: Record<
  AppButtonSize,
  { height: number; px: number; fontSize: number; iconSize: number; gap: number }
> = {
  sm: { height: 36, px: 14, fontSize: 12, iconSize: 14, gap: 6 },
  md: { height: 42, px: 16, fontSize: 14, iconSize: 15, gap: 6 },
  lg: { height: 48, px: 20, fontSize: 14, iconSize: 16, gap: 8 },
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
  haptic = 'none',
}: AppButtonProps) {
  const { theme } = useSoraTheme();
  const c = theme.color;
  const s = SIZE_MAP[size];

  const isDisabledPrimary = disabled && variant === 'primary';

  const textColor = isDisabledPrimary
    ? c.text.tertiary
    : variant === 'primary'
      ? c.text.onPrimary
      : variant === 'glassDark'
        ? soraFixedStage.inkPrimary
        : variant === 'danger'
          ? c.semantic.danger
          : c.text.primary;

  const bgStyle: ViewStyle = isDisabledPrimary
    ? { backgroundColor: c.bg.layer.raisedSolid }
    : variant === 'primary'
      ? { backgroundColor: c.bg.action.strong }
      : variant === 'glass'
        ? { backgroundColor: c.bg.surface.elevated }
        : variant === 'glassDark'
          ? { backgroundColor: soraFixedStage.overlayBtn }
          : variant === 'tonal'
            ? { backgroundColor: c.bg.action.subtle }
            : variant === 'danger'
              ? { backgroundColor: theme.semanticSoft.danger }
              : { backgroundColor: 'transparent' };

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
            ? theme.isDark && variant === 'primary'
              ? 'light'
              : 'dark'
            : 'light'
      }
      haptic={haptic}
      style={[fullWidth ? styles.fullWidth : null, style]}
      contentStyle={[
        styles.base,
        {
          height: s.height,
          paddingHorizontal: s.px,
          gap: s.gap,
          borderRadius: soraRadius.full,
        },
        bgStyle,
        theme.shadow.none,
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
            color: disabled && !isDisabledPrimary ? c.text.disabled : textColor,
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
    fontFamily: soraFonts.uiSemiBold,
    includeFontPadding: false,
  },
});
