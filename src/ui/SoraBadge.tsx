import React from 'react';
import { StyleSheet, Text, View, ViewStyle } from 'react-native';
import {
  SoraSemanticTone,
  soraFonts,
  soraSemantics,
} from '../theme/soraori';

interface SoraBadgeProps {
  label: string;
  tone?: SoraSemanticTone;
  mono?: boolean;
  style?: ViewStyle;
}

/**
 * Closed 5-tone photo-derived semantic badge (forbids arbitrary RGB).
 */
export function SoraBadge({
  label,
  tone = 'iris',
  mono = false,
  style,
}: SoraBadgeProps) {
  const palette = soraSemantics[tone];
  return (
    <View style={[styles.badge, { backgroundColor: palette.bg }, style]}>
      <Text
        style={[
          styles.text,
          {
            color: palette.ink,
            fontFamily: mono ? soraFonts.monoMedium : soraFonts.uiMedium,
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
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    alignSelf: 'flex-start',
  },
  text: {
    fontSize: 10.5,
    lineHeight: 14,
    fontVariant: ['tabular-nums'],
  },
});
