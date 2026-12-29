import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Dimensions,
  StyleSheet,
  View,
} from 'react-native';
import { motion, useReducedMotion } from '../../theme/motion';

export type FullScreenTransitionVariant = 'depth' | 'cover';

interface FullScreenModalHostProps {
  visible: boolean;
  variant: FullScreenTransitionVariant;
  zIndex: number;
  backgroundColor: string;
  paddingTop?: number;
  children: React.ReactNode;
}

/**
 * Unified L3 full-screen transition host:
 * - 'depth' (Shared Axis Z): in-app deep views (JapanMapModal, YearReviewModal)
 * - 'cover' (Bottom-to-top cover): external browser/map overlay (InAppBrowserModal)
 * Implements delayed unmount with direct Animated.Values so enter/exit travels
 * never lag or flash white during exit.
 */
export function FullScreenModalHost({
  visible,
  variant,
  zIndex,
  backgroundColor,
  paddingTop = 0,
  children,
}: FullScreenModalHostProps) {
  const reduced = useReducedMotion();
  const [mounted, setMounted] = useState(visible);

  const winH = Dimensions.get('window').height || 844;
  const coverEnterY = variant === 'cover' ? Math.round(winH * 0.48) : 20;
  const coverExitY = variant === 'cover' ? Math.round(winH * 0.38) : 14;

  const scrimOpacity = useRef(new Animated.Value(visible ? 1 : 0)).current;
  const panelOpacity = useRef(new Animated.Value(visible ? 1 : 0)).current;
  const translateY = useRef(new Animated.Value(visible ? 0 : coverEnterY)).current;
  const scale = useRef(new Animated.Value(visible ? 1 : variant === 'cover' ? 1 : 0.96)).current;
  const exitingRef = useRef(false);

  useEffect(() => {
    if (visible) {
      exitingRef.current = false;
      setMounted(true);
      scrimOpacity.stopAnimation();
      panelOpacity.stopAnimation();
      translateY.stopAnimation();
      scale.stopAnimation();

      if (reduced) {
        translateY.setValue(0);
        scale.setValue(1);
        Animated.parallel([
          Animated.timing(scrimOpacity, { toValue: 1, ...motion.timingReduced }),
          Animated.timing(panelOpacity, { toValue: 1, ...motion.timingReduced }),
        ]).start();
      } else {
        const timingCfg =
          variant === 'cover' ? motion.l3CoverEnter : motion.l3DepthEnter;
        scrimOpacity.setValue(0);
        panelOpacity.setValue(variant === 'cover' ? 0.65 : 0);
        translateY.setValue(coverEnterY);
        scale.setValue(variant === 'cover' ? 1 : 0.96);

        Animated.parallel([
          Animated.timing(scrimOpacity, { toValue: 1, ...timingCfg }),
          Animated.timing(panelOpacity, { toValue: 1, ...timingCfg }),
          Animated.timing(translateY, { toValue: 0, ...timingCfg }),
          ...(variant === 'depth'
            ? [Animated.timing(scale, { toValue: 1, ...timingCfg })]
            : []),
        ]).start();
      }
    } else if (mounted) {
      exitingRef.current = true;
      scrimOpacity.stopAnimation();
      panelOpacity.stopAnimation();
      translateY.stopAnimation();
      scale.stopAnimation();

      const anim = reduced
        ? Animated.parallel([
            Animated.timing(scrimOpacity, { toValue: 0, ...motion.timingReduced }),
            Animated.timing(panelOpacity, { toValue: 0, ...motion.timingReduced }),
          ])
        : (() => {
            const timingCfg =
              variant === 'cover' ? motion.l3CoverExit : motion.l3DepthExit;
            return Animated.parallel([
              Animated.timing(scrimOpacity, { toValue: 0, ...timingCfg }),
              Animated.timing(panelOpacity, { toValue: 0, ...timingCfg }),
              Animated.timing(translateY, { toValue: coverExitY, ...timingCfg }),
              ...(variant === 'depth'
                ? [Animated.timing(scale, { toValue: 0.97, ...timingCfg })]
                : []),
            ]);
          })();

      anim.start(({ finished }) => {
        if (finished && exitingRef.current) {
          setMounted(false);
        }
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, reduced, variant]);

  if (!mounted) return null;

  const scrimColor =
    variant === 'cover' ? 'rgba(15, 22, 34, 0.28)' : 'rgba(15, 22, 34, 0.16)';

  return (
    <View
      style={[styles.root, { zIndex }]}
      pointerEvents={visible ? 'auto' : 'none'}
      accessibilityViewIsModal={visible}
    >
      <Animated.View
        pointerEvents="none"
        style={[
          styles.scrim,
          { backgroundColor: scrimColor, opacity: scrimOpacity },
        ]}
      />
      <Animated.View
        style={[
          styles.panel,
          {
            backgroundColor,
            paddingTop,
            opacity: panelOpacity,
            transform: reduced
              ? []
              : variant === 'cover'
                ? [{ translateY }]
                : [{ translateY }, { scale }],
          },
        ]}
      >
        {children}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFill,
  },
  scrim: {
    ...StyleSheet.absoluteFill,
  },
  panel: {
    flex: 1,
    overflow: 'hidden',
  },
});
