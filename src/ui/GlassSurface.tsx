import React from 'react';
import {
  Platform,
  StyleProp,
  StyleSheet,
  View,
  ViewProps,
  ViewStyle,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { soraFixedStage, soraRadius } from '../theme/v8/tokens';
import { useSoraTheme } from '../theme/v8/ThemeContext';

export type GlassSurfaceVariant =
  | 'recessed'
  | 'card'
  | 'floating'
  | 'darkGlass';

interface GlassSurfaceProps extends ViewProps {
  variant?: GlassSurfaceVariant;
  radius?: number;
  blurIntensity?: number;
  disableBlur?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
}

/**
 * Soraori v8.1.0 Material Glass host:
 * - 'floating' uses material.glass.dense (alpha + blur + specularTopStrong + shadow.drop.sm)
 * - Tier B fallback (disableBlur) switches to denseSolid + blur.none
 * - 'card' / 'recessed' stay strictly shadow.none & blur.none
 */
export function GlassSurface({
  variant = 'card',
  radius = soraRadius.lg,
  blurIntensity,
  disableBlur = false,
  style,
  contentStyle,
  children,
  ...rest
}: GlassSurfaceProps) {
  const { theme } = useSoraTheme();
  const c = theme.color;
  const isFloating = variant === 'floating';
  const denseBlur = theme.blur.glass.dense;

  const useNativeBlur = !disableBlur && Platform.OS === 'ios' && isFloating;
  const webBlurStyle: ViewStyle | undefined =
    isFloating && !disableBlur && Platform.OS === 'web'
      ? ({
          backdropFilter: denseBlur.css,
          WebkitBackdropFilter: denseBlur.css,
        } as unknown as ViewStyle)
      : undefined;

  const surfaceColor =
    variant === 'recessed'
      ? c.bg.layer.recessed
      : variant === 'darkGlass'
        ? soraFixedStage.scrimLow
        : isFloating
          ? Platform.OS === 'android' || disableBlur
            ? c.bg.glass.denseSolid
            : c.bg.glass.denseAlpha
          : c.bg.surface.elevated;

  return (
    <View
      {...rest}
      style={[
        styles.outer,
        {
          borderRadius: radius,
          backgroundColor: surfaceColor,
        },
        isFloating
          ? {
              borderTopWidth: StyleSheet.hairlineWidth,
              borderTopColor: c.border.edge.specularTopStrong,
              ...theme.shadow.drop.sm,
            }
          : theme.shadow.none,
        webBlurStyle,
        style,
      ]}
    >
      {useNativeBlur ? (
        <BlurView
          intensity={blurIntensity ?? denseBlur.intensity}
          tint={denseBlur.tint}
          style={StyleSheet.absoluteFill}
        />
      ) : null}

      <View style={contentStyle}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    overflow: 'hidden',
    position: 'relative',
  },
});
