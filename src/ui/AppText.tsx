import React from 'react';
import { Text, TextProps } from 'react-native';
import { opticalInk, spectral, typeScale } from './tokens';

export type AppTextVariant = keyof typeof typeScale;
export type AppTextTone =
  | 'primary'
  | 'secondary'
  | 'tertiary'
  | 'onDark'
  | 'onDarkSecondary'
  | 'onDarkTertiary'
  | 'accent'
  | 'stamp'
  | 'jade'
  | 'amber';

const TONE_COLOR: Record<AppTextTone, string> = {
  primary: opticalInk.primary,
  secondary: opticalInk.secondary,
  tertiary: opticalInk.tertiary,
  onDark: opticalInk.onDarkPrimary,
  onDarkSecondary: opticalInk.onDarkSecondary,
  onDarkTertiary: opticalInk.onDarkTertiary,
  accent: spectral.prismCobalt,
  stamp: spectral.vermilionSeal,
  jade: spectral.jadeSignal,
  amber: spectral.amberDrift,
};

interface AppTextProps extends TextProps {
  variant?: AppTextVariant;
  tone?: AppTextTone;
}

export function AppText({
  variant = 'body',
  tone = 'primary',
  style,
  ...rest
}: AppTextProps) {
  return (
    <Text
      {...rest}
      style={[typeScale[variant], { color: TONE_COLOR[tone] }, style]}
    />
  );
}
