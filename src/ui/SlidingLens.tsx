import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet } from 'react-native';
import { motion, useReducedMotion } from '../theme/motion';
import { useSoraTheme } from '../theme/v8/ThemeContext';

interface SlidingLensProps {
  count: number;
  selectedIndex: number;
  trackWidth: number;
  padding?: number;
  radius?: number;
  variant?: 'dock' | 'segment';
}

export function SlidingLens({
  count,
  selectedIndex,
  trackWidth,
  padding = 5,
  radius = 24,
  variant = 'segment',
}: SlidingLensProps) {
  const { theme } = useSoraTheme();
  const reduced = useReducedMotion();
  const lensWidth =
    count > 0 && trackWidth > 0 ? (trackWidth - padding * 2) / count : 0;

  const translateX = useRef(new Animated.Value(0)).current;
  const hasInit = useRef(false);
  const prevIndexRef = useRef(selectedIndex);

  useEffect(() => {
    if (lensWidth <= 0) return;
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
  }, [lensWidth, reduced, selectedIndex, translateX]);

  if (lensWidth <= 0) return null;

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
          transform: [{ translateX }],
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
