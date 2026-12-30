import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet } from 'react-native';
import { motion, useReducedMotion } from '../theme/motion';
import { useSoraTheme } from '../theme/v8/ThemeContext';

export type AnimatedProgressValue =
  | Animated.Value
  | Animated.AnimatedInterpolation<number>
  | Animated.AnimatedAddition;

interface SlidingLensProps {
  count: number;
  selectedIndex: number;
  trackWidth: number;
  padding?: number;
  radius?: number;
  variant?: 'dock' | 'segment';
  progress?: AnimatedProgressValue;
}

export function SlidingLens({
  count,
  selectedIndex,
  trackWidth,
  padding = 5,
  radius = 24,
  variant = 'segment',
  progress,
}: SlidingLensProps) {
  const { theme } = useSoraTheme();
  const reduced = useReducedMotion();
  const lensWidth =
    count > 0 && trackWidth > 0 ? (trackWidth - padding * 2) / count : 0;

  const translateX = useRef(new Animated.Value(0)).current;
  const hasInit = useRef(false);
  const prevIndexRef = useRef(selectedIndex);

  useEffect(() => {
    if (progress || lensWidth <= 0) return;
    const target = selectedIndex * lensWidth;
    const indexChanged = prevIndexRef.current !== selectedIndex;
    prevIndexRef.current = selectedIndex;

    if (!hasInit.current || !indexChanged || reduced) {
      translateX.stopAnimation();
      translateX.setValue(target);
      hasInit.current = true;
      return;
    }

    Animated.spring(translateX, {
      toValue: target,
      ...motion.springSnappy,
    }).start();
  }, [lensWidth, progress, reduced, selectedIndex, translateX]);

  if (lensWidth <= 0) return null;

  const maxSpan = Math.max(1, count - 1);
  const interpConfig = {
    inputRange: [0, maxSpan],
    outputRange: [0, maxSpan * lensWidth],
    extrapolate: 'clamp' as const,
  };
  const animatedTranslateX = progress
    ? (progress as Animated.Value).interpolate(interpConfig)
    : translateX;

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.lens,
        {
          width: lensWidth,
          top: padding,
          bottom: padding,
          left: padding,
          borderRadius: radius,
          backgroundColor:
            variant === 'dock'
              ? theme.color.bg.layer.raisedAlpha
              : theme.color.bg.surface.elevated,
          transform: [{ translateX: animatedTranslateX }],
        },
        variant === 'segment' ? theme.shadow.none : null,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  lens: {
    position: 'absolute',
  },
});
