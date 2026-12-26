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
import {
  GlassLevelVariant,
  mineralCanvas,
  mineralGlaze,
  radii,
  shadows,
  webGlassFloating,
} from './tokens';

interface GlassSurfaceProps extends ViewProps {
  variant?: GlassLevelVariant;
  radius?: number;
  /** @deprecated kept optional for transitional compatibility */
  prismRim?: boolean;
  blurIntensity?: number;
  /** Pauses Web backdropFilter when a frosted sheet covers the viewport (keeps single active blur layer) */
  disableBlur?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
}

export function GlassSurface({
  variant = 'card',
  radius = radii.lg,
  blurIntensity,
  disableBlur = false,
  style,
  contentStyle,
  children,
  ...rest
}: GlassSurfaceProps) {
  const isFloating = variant === 'floating';
  const useNativeBlur =
    !disableBlur &&
    Platform.OS === 'ios' &&
    Boolean(blurIntensity) &&
    isFloating;

  const surfaceColor =
    variant === 'recessed'
      ? mineralCanvas.recessedOnWhite
      : variant === 'darkGlass'
        ? mineralGlaze.mediaSmoked
        : isFloating
          ? Platform.OS === 'android' || disableBlur
            ? mineralCanvas.dockGlassAndroid
            : mineralCanvas.dockGlass
          : mineralCanvas.surfacePure;

  const shadowStyle = isFloating
    ? shadows.floatingDock
    : variant === 'card'
      ? shadows.surfaceCard
      : undefined;

  const webBlur =
    isFloating && !disableBlur ? webGlassFloating : undefined;

  return (
    <View
      {...rest}
      style={[
        styles.outer,
        {
          borderRadius: radius,
          backgroundColor: surfaceColor,
        },
        isFloating ? styles.floatingTopCatch : null,
        shadowStyle,
        webBlur,
        style,
      ]}
    >
      {useNativeBlur ? (
        <BlurView
          intensity={blurIntensity}
          tint="systemChromeMaterialLight"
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
  floatingTopCatch: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255, 255, 255, 0.78)',
  },
});
