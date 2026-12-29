import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { soraRadius } from '../theme/v8/tokens';
import { useSoraTheme } from '../theme/v8/ThemeContext';

export type SoraCardMaterial =
  | 'elevated'
  | 'opaqueReset'
  | 'raisedTint'
  | 'recessed';

interface SoraCardProps {
  material?: SoraCardMaterial;
  spineColor?: string;
  radius?: number;
  padding?: number;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

/**
 * Closed-world Soraori v8.1.0 Z1 planar container.
 * - Strictly shadow.none and blur.none
 * - ZERO 4-sided borders: Light uses bottom crease hairline; Dark uses top specular hairline
 * - 'opaqueReset' renders solid opaque surface inside Z3 frosted sheets
 */
export function SoraCard({
  material = 'elevated',
  spineColor,
  radius = soraRadius.md,
  padding = 16,
  style,
  children,
}: SoraCardProps) {
  const { theme, isDark } = useSoraTheme();
  const c = theme.color;

  const surfaceStyle: ViewStyle =
    material === 'recessed'
      ? { backgroundColor: c.bg.layer.recessed }
      : material === 'raisedTint'
        ? { backgroundColor: c.bg.layer.raisedAlpha }
        : material === 'opaqueReset'
          ? { backgroundColor: c.bg.surface.elevated }
          : {
              backgroundColor: c.bg.surface.elevated,
              ...(isDark
                ? {
                    borderTopWidth: StyleSheet.hairlineWidth,
                    borderTopColor: c.border.edge.specularTop,
                  }
                : {
                    borderBottomWidth: StyleSheet.hairlineWidth,
                    borderBottomColor: c.border.edge.creaseBottom,
                  }),
            };

  return (
    <View
      style={[
        styles.base,
        { borderRadius: radius, padding },
        surfaceStyle,
        theme.shadow.none,
        style,
      ]}
    >
      {spineColor ? (
        <View
          pointerEvents="none"
          style={[styles.spine, { backgroundColor: spineColor }]}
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
  spine: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 2.5,
  },
});
