import React from 'react';
import { Text, TextProps, TextStyle } from 'react-native';
import {
  TypeLeading,
  TypeNumeral,
  TypeStep,
  TypeVoice,
  TypeWeight,
  cleanDisplayCopy,
  hasLeadingBracket,
  resolveTypeStyle,
  soraFixedStage,
} from '../theme/v8/tokens';
import { useSoraTheme } from '../theme/v8/ThemeContext';

export type SoraTextTone =
  | 'primary'
  | 'secondary'
  | 'tertiary'
  | 'onPrimary'
  | 'disabled'
  | 'ghost'
  | 'link'
  | 'accent'
  | 'success'
  | 'warning'
  | 'danger'
  | 'stage'
  | 'stageSub'
  | 'stageTertiary';

interface SoraTextProps extends TextProps {
  step?: TypeStep;
  voice?: TypeVoice;
  weight?: TypeWeight;
  numeral?: TypeNumeral;
  leading?: TypeLeading;
  tone?: SoraTextTone;
  /** Collapses duplicate Japanese spaces & optically hangs leading 「 / 『 */
  editorialClean?: boolean;
}

/**
 * Content-agnostic Soraori v8.1.0 typography primitive.
 * Enforces the closed 8-step abstract scale x 4 orthogonal modifiers.
 */
export function SoraText({
  step = 'body.md',
  voice,
  weight,
  numeral,
  leading,
  tone = 'primary',
  editorialClean = true,
  style,
  children,
  ...rest
}: SoraTextProps) {
  const { theme, isDark } = useSoraTheme();
  const c = theme.color;

  const toneColor: Record<SoraTextTone, string> = {
    primary: c.text.primary,
    secondary: c.text.secondary,
    tertiary: c.text.tertiary,
    onPrimary: c.text.onPrimary,
    disabled: c.text.disabled,
    ghost: c.text.ghost,
    link: c.text.link,
    accent: c.semantic.accent,
    success: c.semantic.success,
    warning: c.semantic.warning,
    danger: c.semantic.danger,
    stage: soraFixedStage.inkPrimary,
    stageSub: soraFixedStage.inkSecondary,
    stageTertiary: soraFixedStage.inkTertiary,
  };

  let content = children;
  let opticalMargin: TextStyle | undefined;

  if (editorialClean && typeof children === 'string') {
    const cleaned = cleanDisplayCopy(children);
    content = cleaned;
    if (hasLeadingBracket(cleaned)) {
      opticalMargin = { marginLeft: -5 };
    }
  }

  return (
    <Text
      style={[
        resolveTypeStyle(step, { voice, weight, numeral, leading, isDark }),
        { color: toneColor[tone] },
        opticalMargin,
        style,
      ]}
      {...rest}
    >
      {content}
    </Text>
  );
}
