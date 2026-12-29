import React from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSoraTheme } from '../theme/v8/ThemeContext';

interface SoraSkyCanvasProps {
  children: React.ReactNode;
  style?: ViewStyle;
  mode?: 'crown' | 'full' | 'paper';
}

/**
 * Soraori v8.1.0 Z0 base canvas with subtle atmospheric top wash.
 */
export function SoraSkyCanvas({
  children,
  style,
  mode = 'crown',
}: SoraSkyCanvasProps) {
  const { theme } = useSoraTheme();
  const surface = theme.color.bg.surface;

  return (
    <View
      style={[
        styles.root,
        {
          backgroundColor:
            mode === 'paper' ? surface.elevated : surface.base,
        },
        style,
      ]}
    >
      {mode !== 'paper' ? (
        <LinearGradient
          colors={[surface.ambientWashTop, surface.ambientWashBottom]}
          locations={[0, 1]}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          pointerEvents="none"
          style={mode === 'full' ? styles.fullWash : styles.crownBand}
        />
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  crownBand: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '42%',
  },
  fullWash: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '65%',
  },
});
