import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { mineralGlaze, typeScale } from '../ui';
import { motion, useReducedMotion } from '../theme/motion';

interface StampBadgeProps {
  label?: string;
  size?: 'sm' | 'md' | 'lg';
  onPhoto?: boolean;
  disableRotation?: boolean;
}

/**
 * Crafted double-ring SVG cinnabar seal (#C44336) with serif glyph.
 */
export function StampBadge({
  label = '済',
  size = 'md',
  onPhoto = false,
  disableRotation = false,
}: StampBadgeProps) {
  const dim = size === 'sm' ? 30 : size === 'lg' ? 50 : 34;
  const fontSize = size === 'sm' ? 12.5 : size === 'lg' ? 22 : 14.5;

  return (
    <View
      style={[
        styles.wrap,
        !disableRotation && styles.rotated,
        onPhoto && styles.onPhotoRelief,
        {
          width: dim,
          height: dim,
          borderRadius: dim / 2,
          backgroundColor: onPhoto
            ? 'rgba(255, 255, 255, 0.94)'
            : 'rgba(196, 67, 54, 0.06)',
        },
      ]}
    >
      <Svg
        width={dim}
        height={dim}
        viewBox="0 0 36 36"
        style={StyleSheet.absoluteFill}
      >
        <Circle
          cx="18"
          cy="18"
          r="16.2"
          fill="none"
          stroke={mineralGlaze.cinnabar}
          strokeOpacity={0.86}
          strokeWidth="1.5"
          strokeDasharray="48 2.2 38 1.8 12 1"
        />
        <Circle
          cx="18"
          cy="18"
          r="13.2"
          fill="none"
          stroke={mineralGlaze.cinnabar}
          strokeOpacity={0.36}
          strokeWidth="0.75"
        />
      </Svg>
      <Text style={[styles.text, { fontSize }]}>{label}</Text>
    </View>
  );
}

interface AnimatedStampProps extends StampBadgeProps {
  stamped: boolean;
}

export function AnimatedStamp({
  stamped,
  label = '済',
  size = 'lg',
  onPhoto = false,
}: AnimatedStampProps) {
  const reduced = useReducedMotion();
  const scale = useRef(new Animated.Value(1)).current;
  const opacity = useRef(new Animated.Value(stamped ? 1 : 0.48)).current;
  const rotate = useRef(new Animated.Value(stamped ? 1 : 0)).current;

  useEffect(() => {
    if (!stamped) {
      scale.setValue(1);
      opacity.setValue(0.48);
      rotate.setValue(0);
      return;
    }

    if (reduced) {
      Animated.timing(opacity, {
        toValue: 1,
        ...motion.timingReduced,
      }).start();
      return;
    }

    scale.setValue(1.7);
    opacity.setValue(0);
    rotate.setValue(0);

    Animated.parallel([
      Animated.spring(scale, {
        toValue: 1,
        ...motion.springStamp,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 120,
        useNativeDriver: motion.timingEnter.useNativeDriver,
      }),
      Animated.spring(rotate, {
        toValue: 1,
        ...motion.springStamp,
      }),
    ]).start();
  }, [opacity, reduced, rotate, scale, stamped]);

  const spin = rotate.interpolate({
    inputRange: [0, 1],
    outputRange: ['-20deg', '-6deg'],
  });

  return (
    <Animated.View
      style={{
        opacity,
        transform: reduced
          ? []
          : [{ scale }, { rotate: stamped ? spin : '-6deg' }],
      }}
    >
      <StampBadge
        label={label}
        size={size}
        onPhoto={onPhoto}
        disableRotation
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  rotated: {
    transform: [{ rotate: '-6deg' }],
  },
  onPhotoRelief: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.16,
    shadowRadius: 8,
    elevation: 4,
  },
  text: {
    ...typeScale.sealGlyph,
    color: mineralGlaze.cinnabar,
    includeFontPadding: false,
  },
});
