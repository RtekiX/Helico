import React, { useCallback, useEffect, useRef } from 'react';
import {
  Animated,
  ImageProps,
  ImageSourcePropType,
  ImageStyle,
  StyleProp,
  StyleSheet,
} from 'react-native';
import { USE_NATIVE_DRIVER, motion, useReducedMotion } from '../../theme/motion';

interface SmoothImageProps extends Omit<ImageProps, 'source' | 'style'> {
  source: ImageSourcePropType;
  style?: StyleProp<ImageStyle>;
}

/**
 * Local bundled mood textures render instantaneously at 0ms (zero fade/scale drag).
 * User/remote photos perform a crisp 110ms opacity reveal with a short safety fallback.
 */
export function SmoothImage({
  source,
  style,
  resizeMode = 'cover',
  onLoad,
  onError,
  ...rest
}: SmoothImageProps) {
  const reduced = useReducedMotion();
  const isLocalAsset = typeof source === 'number';
  const opacity = useRef(
    new Animated.Value(isLocalAsset || reduced ? 1 : 0)
  ).current;
  const revealedRef = useRef(isLocalAsset || reduced);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const reveal = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (revealedRef.current) return;
    revealedRef.current = true;
    if (isLocalAsset || reduced) {
      opacity.setValue(1);
      return;
    }
    Animated.timing(opacity, {
      toValue: 1,
      duration: motion.timingMicro.duration,
      easing: motion.timingMicro.easing,
      useNativeDriver: USE_NATIVE_DRIVER,
    }).start();
  }, [isLocalAsset, opacity, reduced]);

  useEffect(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (isLocalAsset || reduced) {
      revealedRef.current = true;
      opacity.setValue(1);
      return;
    }
    revealedRef.current = false;
    opacity.setValue(0);
    timerRef.current = setTimeout(() => {
      reveal();
    }, 250);
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [isLocalAsset, opacity, reduced, reveal, source]);

  const handleLoad: ImageProps['onLoad'] = (e) => {
    reveal();
    onLoad?.(e);
  };

  const handleError: ImageProps['onError'] = (e) => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    onError?.(e);
  };

  return (
    <Animated.Image
      {...rest}
      source={source}
      resizeMode={resizeMode}
      onLoad={handleLoad}
      onError={handleError}
      style={[styles.base, style, { opacity }]}
    />
  );
}

const styles = StyleSheet.create({
  base: {
    width: '100%',
    height: '100%',
  },
});
