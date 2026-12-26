import React, { useRef } from 'react';
import {
  Animated,
  GestureResponderEvent,
  Pressable,
  PressableProps,
  StyleProp,
  ViewStyle,
} from 'react-native';
import { motion, useReducedMotion } from '../../theme/motion';

interface SpringPressableProps extends Omit<PressableProps, 'style'> {
  scaleTo?: number;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

export function SpringPressable({
  scaleTo = 0.97,
  style,
  contentStyle,
  onPressIn,
  onPressOut,
  disabled,
  children,
  ...rest
}: SpringPressableProps) {
  const reduced = useReducedMotion();
  const scale = useRef(new Animated.Value(1)).current;
  const opacity = useRef(new Animated.Value(1)).current;

  const handlePressIn = (e: GestureResponderEvent) => {
    if (!disabled) {
      if (reduced) {
        Animated.timing(opacity, {
          toValue: 0.72,
          ...motion.timingReduced,
        }).start();
      } else {
        Animated.spring(scale, {
          toValue: scaleTo,
          ...motion.springSnappy,
        }).start();
      }
    }
    onPressIn?.(e);
  };

  const handlePressOut = (e: GestureResponderEvent) => {
    if (reduced) {
      Animated.timing(opacity, {
        toValue: 1,
        ...motion.timingReduced,
      }).start();
    } else {
      Animated.spring(scale, {
        toValue: 1,
        ...motion.springSnappy,
      }).start();
    }
    onPressOut?.(e);
  };

  return (
    <Pressable
      {...rest}
      disabled={disabled}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={style}
    >
      <Animated.View
        style={[
          contentStyle,
          reduced ? { opacity } : { transform: [{ scale }] },
        ]}
      >
        {children}
      </Animated.View>
    </Pressable>
  );
}
