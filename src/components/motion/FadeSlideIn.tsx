import React, { useEffect, useRef } from 'react';
import { Animated, StyleProp, ViewStyle } from 'react-native';
import { motion, useReducedMotion } from '../../theme/motion';

interface FadeSlideInProps {
  children: React.ReactNode;
  delay?: number;
  distance?: number;
  style?: StyleProp<ViewStyle>;
}

export function FadeSlideIn({
  children,
  delay = 0,
  distance = 10,
  style,
}: FadeSlideInProps) {
  const reduced = useReducedMotion();
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(reduced ? 0 : distance)).current;

  useEffect(() => {
    const cappedDelay = Math.min(delay, motion.staggerMaxMs);
    opacity.setValue(0);
    translateY.setValue(reduced ? 0 : distance);

    const anim = reduced
      ? Animated.timing(opacity, {
          toValue: 1,
          ...motion.timingReduced,
        })
      : Animated.parallel([
          Animated.timing(opacity, {
            toValue: 1,
            delay: cappedDelay,
            ...motion.timingEnter,
          }),
          Animated.timing(translateY, {
            toValue: 0,
            delay: cappedDelay,
            ...motion.timingEnter,
          }),
        ]);

    anim.start();
    return () => anim.stop();
  }, [delay, distance, opacity, reduced, translateY]);

  return (
    <Animated.View
      style={[
        style,
        {
          opacity,
          transform: reduced ? [] : [{ translateY }],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}
