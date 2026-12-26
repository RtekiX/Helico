import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet } from 'react-native';
import { motion, useReducedMotion } from '../theme/motion';
import { mineralCanvas, shadows } from './tokens';

interface SlidingLensProps {
  count: number;
  selectedIndex: number;
  trackWidth: number;
  padding?: number;
  radius?: number;
  variant?: 'dock' | 'segment';
}

/**
 * Crisp zero-border sliding pill shared by Floating Dock & Segmented Control.
 * Pure translateX spring (ζ = 0.893, ~155ms, zero wobble).
 */
export function SlidingLens({
  count,
  selectedIndex,
  trackWidth,
  padding = 5,
  radius = 23,
  variant = 'segment',
}: SlidingLensProps) {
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

    // Snap immediately on first measurement, width-only relayout, or Reduce Motion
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
        variant === 'dock' ? styles.dockLens : styles.segmentLens,
        {
          width: lensWidth,
          top: padding,
          bottom: padding,
          left: padding,
          borderRadius: radius,
          transform: [{ translateX }],
        },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  lens: {
    position: 'absolute',
  },
  dockLens: {
    backgroundColor: mineralCanvas.dockLens,
  },
  segmentLens: {
    backgroundColor: mineralCanvas.surfacePure,
    ...shadows.segmentedThumb,
  },
});
