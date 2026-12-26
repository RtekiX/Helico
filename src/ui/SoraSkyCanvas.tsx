import React from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { soraCanvas } from '../theme/soraori';

interface SoraSkyCanvasProps {
  children: React.ReactNode;
  style?: ViewStyle;
  /** 'crown' keeps blue sky strictly in top 32% so photos/prose sit on neutral #F4F7FB; 'full' fills 0-state art canvas */
  mode?: 'crown' | 'full' | 'paper';
}

/**
 * Closed-world Soraori background canvas.
 * Signature 1: Diagonal Skylight Crown — pale sunlit sky wash from upper-left fading cleanly into low-blue-cast #F4F7FB.
 */
export function SoraSkyCanvas({
  children,
  style,
  mode = 'crown',
}: SoraSkyCanvasProps) {
  return (
    <View
      style={[
        styles.root,
        mode === 'paper' && styles.paperRoot,
        style,
      ]}
    >
      {mode === 'full' ? (
        <LinearGradient
          colors={[
            soraCanvas.skySunflare,
            '#E6F1FC',
            '#EAF0FA',
            soraCanvas.skyCanvas,
          ]}
          locations={[0, 0.36, 0.72, 1]}
          start={{ x: 0, y: 0 }}
          end={{ x: 0.7, y: 1 }}
          pointerEvents="none"
          style={StyleSheet.absoluteFill}
        />
      ) : mode === 'crown' ? (
        <View pointerEvents="none" style={styles.crownBand}>
          <LinearGradient
            colors={[
              '#EAF3FD',
              'rgba(229, 240, 252, 0.56)',
              'rgba(244, 247, 251, 0.16)',
              'rgba(244, 247, 251, 0)',
            ]}
            locations={[0, 0.36, 0.72, 1]}
            start={{ x: 0.08, y: 0 }}
            end={{ x: 0.55, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
            <Defs>
              <RadialGradient id="sunflare" cx="12%" cy="0%" r="68%">
                <Stop offset="0%" stopColor="#FFFBEF" stopOpacity="0.72" />
                <Stop offset="50%" stopColor="#F4F8FD" stopOpacity="0.22" />
                <Stop offset="100%" stopColor="#F4F7FB" stopOpacity="0" />
              </RadialGradient>
            </Defs>
            <Rect x="0" y="0" width="100%" height="100%" fill="url(#sunflare)" />
          </Svg>
        </View>
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: soraCanvas.skyCanvas,
  },
  paperRoot: {
    backgroundColor: soraCanvas.readingPaper,
  },
  crownBand: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '58%',
  },
});
