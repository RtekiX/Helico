import React from 'react';
import {
  Image,
  ImageSourcePropType,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { soraFixedStage, soraRadius } from '../theme/v8/tokens';

interface SoraCoverFrameProps {
  source: ImageSourcePropType;
  variant?: 'hero' | 'preview' | 'thumb';
  style?: StyleProp<ViewStyle>;
  onError?: () => void;
  children?: React.ReactNode;
}

/**
 * Framed media cover with mandatory dark scrim gradient for legible ivory foreground.
 */
export function SoraCoverFrame({
  source,
  variant = 'hero',
  style,
  onError,
  children,
}: SoraCoverFrameProps) {
  const radius =
    variant === 'hero'
      ? soraRadius.lg
      : variant === 'preview'
        ? soraRadius.md
        : soraRadius.sm;
  const isThumb = variant === 'thumb';

  return (
    <View
      style={[
        styles.frame,
        { borderRadius: radius },
        isThumb && styles.thumbSize,
        style,
      ]}
    >
      <Image
        source={source}
        onError={onError}
        resizeMode="cover"
        style={StyleSheet.absoluteFill}
      />

      {!isThumb ? (
        <LinearGradient
          colors={
            variant === 'hero'
              ? [
                  'rgba(19, 24, 34, 0)',
                  'rgba(19, 24, 34, 0)',
                  'rgba(19, 24, 34, 0.14)',
                  'rgba(19, 24, 34, 0.36)',
                  'rgba(19, 24, 34, 0.60)',
                  'rgba(19, 24, 34, 0.78)',
                  'rgba(19, 24, 34, 0.90)',
                ]
              : [
                  'rgba(14, 19, 29, 0)',
                  'rgba(14, 19, 29, 0.35)',
                  'rgba(14, 19, 29, 0.72)',
                ]
          }
          locations={
            variant === 'hero'
              ? [0, 0.44, 0.56, 0.68, 0.78, 0.88, 1]
              : [0, 0.52, 1]
          }
          pointerEvents="none"
          style={StyleSheet.absoluteFill}
        />
      ) : null}

      {isThumb ? (
        <View
          pointerEvents="none"
          style={[
            styles.innerRing,
            {
              borderRadius: Math.max(4, radius),
              top: 0,
              bottom: 0,
              left: 0,
              right: 0,
              borderColor: 'rgba(255, 255, 255, 0.28)',
            },
          ]}
        />
      ) : null}

      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    overflow: 'hidden',
    backgroundColor: soraFixedStage.base,
  },
  thumbSize: {
    width: 42,
    height: 54,
    flexShrink: 0,
  },
  innerRing: {
    position: 'absolute',
    borderWidth: StyleSheet.hairlineWidth,
  },
});
