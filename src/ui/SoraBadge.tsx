import React from 'react';
import { StyleSheet, Text, View, ViewStyle } from 'react-native';
import { soraFonts, soraRadius } from '../theme/v8/tokens';
import { useSoraTheme } from '../theme/v8/ThemeContext';

export type SoraBadgeTone =
  | 'accent'
  | 'success'
  | 'warning'
  | 'danger'
  | 'neutral';

interface SoraBadgeProps {
  label: string;
  tone?: SoraBadgeTone;
  mono?: boolean;
  style?: ViewStyle;
}

/**
 * Closed-tone Soraori v8.1.0 semantic badge.
 * Uses label.md (12pt) for multi-char CJK safety and APCA >= 63 Lc contrast.
 */
export function SoraBadge({
  label,
  tone = 'accent',
  mono = false,
  style,
}: SoraBadgeProps) {
  const { theme } = useSoraTheme();
  const c = theme.color;

  const fg =
    tone === 'success'
      ? c.semantic.success
      : tone === 'warning'
        ? c.semantic.warning
        : tone === 'danger'
          ? c.semantic.danger
          : tone === 'neutral'
            ? c.text.secondary
            : c.semantic.accent;

  const bg =
    tone === 'success'
      ? theme.semanticSoft.success
      : tone === 'warning'
        ? theme.semanticSoft.warning
        : tone === 'danger'
          ? theme.semanticSoft.danger
          : tone === 'neutral'
            ? c.bg.layer.raisedSolid
            : theme.semanticSoft.accent;

  return (
    <View style={[styles.badge, { backgroundColor: bg }, style]}>
      <Text
        style={[
          styles.text,
          {
            color: fg,
            fontFamily: mono ? soraFonts.monoSemiBold : soraFonts.uiSemiBold,
          },
        ]}
      >
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: soraRadius.sm,
    alignSelf: 'flex-start',
  },
  text: {
    fontSize: 12,
    lineHeight: 16,
    fontVariant: ['tabular-nums'],
  },
});
