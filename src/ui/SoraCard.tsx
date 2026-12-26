import React from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';
import {
  soraCanvas,
  soraRadii,
  soraShadows,
} from '../theme/soraori';

export type SoraCardTone = 'paper' | 'veil' | 'mist';

/**
 * Closed-world card container.
 * By design, borderWidth and borderColor are NOT exposed as props to prevent 1px-border-crutch regression.
 */
interface SoraCardProps {
  tone?: SoraCardTone;
  spineColor?: string;
  radius?: number;
  padding?: number;
  style?: Omit<ViewStyle, 'borderWidth' | 'borderColor'>;
  children: React.ReactNode;
}

export function SoraCard({
  tone = 'paper',
  spineColor,
  radius = soraRadii.folio,
  padding = 16,
  style,
  children,
}: SoraCardProps) {
  return (
    <View
      style={[
        styles.base,
        { borderRadius: radius, padding },
        tone === 'paper' && styles.paper,
        tone === 'veil' && styles.veil,
        tone === 'mist' && styles.mist,
        style,
      ]}
    >
      {spineColor ? (
        <View
          pointerEvents="none"
          style={[
            styles.spine,
            { backgroundColor: spineColor },
          ]}
        />
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    overflow: 'hidden',
    position: 'relative',
  },
  paper: {
    backgroundColor: soraCanvas.readingPaper,
    ...soraShadows.veilCard,
  },
  veil: {
    backgroundColor: soraCanvas.veilSurface,
    ...soraShadows.veilCard,
  },
  mist: {
    backgroundColor: soraCanvas.veilRecessed,
  },
  spine: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 2.5,
  },
});
