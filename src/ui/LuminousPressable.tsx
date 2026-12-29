import React, { useRef } from 'react';
import {
  Animated,
  GestureResponderEvent,
  Platform,
  Pressable,
  PressableProps,
  StyleProp,
  StyleSheet,
  ViewStyle,
} from 'react-native';
import { USE_NATIVE_DRIVER, motion, useReducedMotion } from '../theme/motion';
import * as haptics from '../utils/haptics';

export type LuminousHaptic = 'none' | 'light' | 'selection' | 'medium';
export type LuminousSheenTone = 'light' | 'dark' | 'none';

export interface LuminousPressableProps extends Omit<PressableProps, 'style'> {
  scaleTo?: number;
  /** 'light' darkens light surfaces (0.075 ink wash); 'dark' brightens dark/solid surfaces (0.15 white wash) */
  sheenTone?: LuminousSheenTone;
  haptic?: LuminousHaptic;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

function triggerHaptic(kind: LuminousHaptic) {
  if (kind === 'none') return;
  if (kind === 'selection') {
    haptics.selection();
    return;
  }
  haptics.impactLight();
}

export function LuminousPressable({
  scaleTo = motion.pressScale.button,
  sheenTone = 'light',
  haptic = 'none',
  disabled,
  style,
  contentStyle,
  onPressIn,
  onPressOut,
  onHoverIn,
  onHoverOut,
  children,
  ...rest
}: LuminousPressableProps) {
  const reduced = useReducedMotion();
  const scale = useRef(new Animated.Value(1)).current;
  const washOpacity = useRef(new Animated.Value(0)).current;

  const isDarkSurface = sheenTone === 'dark';
  const targetPressOpacity =
    sheenTone === 'none' ? 0 : isDarkSurface ? 0.16 : 0.075;
  const hoverOpacity =
    sheenTone === 'none' ? 0 : isDarkSurface ? 0.07 : 0.032;

  const handlePressIn = (e: GestureResponderEvent) => {
    if (!disabled) {
      triggerHaptic(haptic);
      if (!reduced) {
        Animated.parallel([
          Animated.timing(scale, {
            toValue: scaleTo,
            duration: motion.pressInDuration,
            easing: motion.pressInEasing,
            useNativeDriver: USE_NATIVE_DRIVER,
          }),
          Animated.timing(washOpacity, {
            toValue: targetPressOpacity,
            duration: motion.pressInDuration,
            easing: motion.pressInEasing,
            useNativeDriver: USE_NATIVE_DRIVER,
          }),
        ]).start();
      }
    }
    onPressIn?.(e);
  };

  const handlePressOut = (e: GestureResponderEvent) => {
    if (!reduced) {
      Animated.parallel([
        Animated.spring(scale, {
          toValue: 1,
          ...motion.springPressOut,
        }),
        Animated.timing(washOpacity, {
          toValue: 0,
          duration: motion.timingMicro.duration,
          easing: motion.timingMicro.easing,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ]).start();
    }
    onPressOut?.(e);
  };

  const handleHoverIn: PressableProps['onHoverIn'] = (e) => {
    if (!disabled && Platform.OS === 'web' && !reduced) {
      Animated.timing(washOpacity, {
        toValue: hoverOpacity,
        duration: 100,
        useNativeDriver: USE_NATIVE_DRIVER,
      }).start();
    }
    onHoverIn?.(e);
  };

  const handleHoverOut: PressableProps['onHoverOut'] = (e) => {
    if (!reduced && Platform.OS === 'web') {
      Animated.timing(washOpacity, {
        toValue: 0,
        duration: motion.timingMicro.duration,
        useNativeDriver: USE_NATIVE_DRIVER,
      }).start();
    }
    onHoverOut?.(e);
  };

  return (
    <Pressable
      {...rest}
      disabled={disabled}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      onHoverIn={handleHoverIn}
      onHoverOut={handleHoverOut}
      style={[
        Platform.OS === 'web'
          ? ({ outlineStyle: 'none' } as unknown as ViewStyle)
          : null,
        style,
      ]}
    >
      <Animated.View
        style={[
          contentStyle,
          reduced ? null : { transform: [{ scale }] },
        ]}
      >
        {children}
        {sheenTone !== 'none' ? (
          <Animated.View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              {
                backgroundColor: isDarkSurface ? '#FFFFFF' : '#12141B',
                opacity: washOpacity,
              },
            ]}
          />
        ) : null}
      </Animated.View>
    </Pressable>
  );
}
