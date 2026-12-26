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
import {
  soraRadii,
  soraShadows,
  soraTwilight,
} from '../theme/soraori';

interface SoraCoverFrameProps {
  source: ImageSourcePropType;
  variant?: 'hero' | 'preview' | 'thumb';
  style?: StyleProp<ViewStyle>;
  onError?: () => void;
  children?: React.ReactNode;
}

/**
 * 4-Layer Veil Containment Protocol:
 * 1) Museum-mat subtle inner silver ring
 * 2) Mandatory 2-stop cool twilight scrim on hero/preview covers (tempers loud neon/crimson concert posters)
 * 3) Zero dynamic canvas re-theming (chroma quarantine)
 * 4) Jewel-scale 42x54 framed vertical stamp in list thumbnails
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
      ? soraRadii.poster
      : variant === 'preview'
        ? 18
        : 8;
  const isThumb = variant === 'thumb';

  return (
    <View
      style={[
        styles.frame,
        { borderRadius: radius },
        isThumb && styles.thumbSize,
        isThumb && soraShadows.coverThumb,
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
                  soraTwilight.tulleTop,
                  soraTwilight.tulleMid,
                  soraTwilight.tulleLow,
                  soraTwilight.tulleBottom,
                ]
              : [
                  'rgba(24, 29, 46, 0.08)',
                  'rgba(24, 29, 46, 0.22)',
                  'rgba(21, 27, 44, 0.68)',
                ]
          }
          locations={variant === 'hero' ? [0, 0.36, 0.72, 1] : [0, 0.48, 1]}
          pointerEvents="none"
          style={StyleSheet.absoluteFill}
        />
      ) : null}

      {/* Museum-mat inner silver hairline ring */}
      <View
        pointerEvents="none"
        style={[
          styles.innerRing,
          {
            borderRadius: Math.max(4, radius - (isThumb ? 0 : 8)),
            top: isThumb ? 0 : 9,
            bottom: isThumb ? 0 : 9,
            left: isThumb ? 0 : 9,
            right: isThumb ? 0 : 9,
            borderColor: isThumb
              ? 'rgba(255, 255, 255, 0.72)'
              : soraTwilight.filigreeFrame,
          },
        ]}
      />

      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    overflow: 'hidden',
    backgroundColor: soraTwilight.zenith,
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
