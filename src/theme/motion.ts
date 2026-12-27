import { useEffect, useState } from 'react';
import { AccessibilityInfo, Easing, Platform } from 'react-native';

export const USE_NATIVE_DRIVER = Platform.OS !== 'web';

/**
 * 「矿雾 · Mineral Light v5」 Crisp Kinetic Motion — Single Physics Source of Truth
 * All regular interactions target ζ ∈ [0.89, 0.94] (zero mushy tail, zero jelly bounce).
 * Only `springStamp` (vermilion 済 ritual) permits controlled overshoot.
 */
export const motion = {
  pressScale: {
    card: 0.986,
    button: 0.96,
    orb: 0.91,
    chip: 0.94,
    micro: 0.92,
  },
  pressInDuration: 55,
  pressInEasing: Easing.out(Easing.quad),
  springPressOut: {
    stiffness: 680,
    damping: 38,
    mass: 0.65,
    useNativeDriver: USE_NATIVE_DRIVER,
  },
  springSnappy: {
    stiffness: 580,
    damping: 36,
    mass: 0.7,
    useNativeDriver: USE_NATIVE_DRIVER,
  },
  springSheet: {
    stiffness: 420,
    damping: 34,
    mass: 0.75,
    useNativeDriver: USE_NATIVE_DRIVER,
  },
  springStamp: {
    stiffness: 480,
    damping: 19,
    mass: 0.7,
    useNativeDriver: USE_NATIVE_DRIVER,
  },
  timingEnter: {
    duration: 180,
    easing: Easing.out(Easing.cubic),
    useNativeDriver: USE_NATIVE_DRIVER,
  },
  timingExit: {
    duration: 140,
    easing: Easing.out(Easing.cubic),
    useNativeDriver: USE_NATIVE_DRIVER,
  },
  timingMicro: {
    duration: 110,
    easing: Easing.out(Easing.cubic),
    useNativeDriver: USE_NATIVE_DRIVER,
  },
  timingReduced: {
    duration: 100,
    easing: Easing.out(Easing.ease),
    useNativeDriver: USE_NATIVE_DRIVER,
  },
  l3DepthEnter: {
    duration: 300,
    easing: Easing.out(Easing.cubic),
    useNativeDriver: USE_NATIVE_DRIVER,
  },
  l3DepthExit: {
    duration: 210,
    easing: Easing.in(Easing.cubic),
    useNativeDriver: USE_NATIVE_DRIVER,
  },
  l3CoverEnter: {
    duration: 340,
    easing: Easing.out(Easing.cubic),
    useNativeDriver: USE_NATIVE_DRIVER,
  },
  l3CoverExit: {
    duration: 230,
    easing: Easing.in(Easing.cubic),
    useNativeDriver: USE_NATIVE_DRIVER,
  },
  staggerStepMs: 0,
  staggerMaxMs: 0,
} as const;

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted) setReduced(Boolean(enabled));
      })
      .catch(() => {});

    const sub = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      (enabled) => {
        setReduced(Boolean(enabled));
      }
    );
    return () => {
      mounted = false;
      sub.remove();
    };
  }, []);

  return reduced;
}
