import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppIcon, mineralGlaze, mineralInk, shadows } from '../ui';
import { motion, useReducedMotion } from '../theme/motion';

export interface ToastPayload {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
}

interface ToastProps {
  toast: ToastPayload | null;
  onDismiss?: () => void;
}

export function Toast({ toast, onDismiss }: ToastProps) {
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const [rendered, setRendered] = useState<ToastPayload | null>(null);
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(10)).current;

  useEffect(() => {
    if (toast) {
      setRendered(toast);
      opacity.stopAnimation();
      translateY.stopAnimation();
      if (reduced) {
        translateY.setValue(0);
        Animated.timing(opacity, {
          toValue: 1,
          ...motion.timingReduced,
        }).start();
      } else {
        translateY.setValue(10);
        Animated.parallel([
          Animated.timing(opacity, {
            toValue: 1,
            ...motion.timingMicro,
          }),
          Animated.spring(translateY, {
            toValue: 0,
            ...motion.springSnappy,
          }),
        ]).start();
      }
    } else if (rendered) {
      Animated.timing(opacity, {
        toValue: 0,
        ...motion.timingExit,
      }).start(({ finished }) => {
        if (finished) setRendered(null);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toast, reduced]);

  if (!rendered) return null;

  const hasActions = Boolean(rendered.actionLabel || rendered.secondaryLabel);

  return (
    <View
      pointerEvents="box-none"
      style={[styles.wrap, { bottom: Math.max(insets.bottom, 12) + 82 }]}
    >
      <Animated.View
        pointerEvents="auto"
        style={[
          styles.pill,
          hasActions && styles.pillInteractive,
          {
            opacity,
            transform: reduced ? [] : [{ translateY }],
          },
        ]}
      >
        <View style={styles.msgRow}>
          <AppIcon
            name="check"
            size={13.5}
            color={mineralInk.onDarkPrimary}
            active
          />
          <Text numberOfLines={1} style={styles.text}>
            {rendered.message}
          </Text>
        </View>

        {hasActions ? (
          <View style={styles.actions}>
            {rendered.actionLabel && rendered.onAction ? (
              <Pressable
                accessibilityRole="button"
                hitSlop={6}
                onPress={() => {
                  const fn = rendered.onAction;
                  onDismiss?.();
                  fn?.();
                }}
                style={({ pressed }) => [
                  styles.primaryAction,
                  pressed && styles.actionPressed,
                ]}
              >
                <Text style={styles.primaryActionText}>
                  {rendered.actionLabel}
                </Text>
              </Pressable>
            ) : null}

            {rendered.secondaryLabel && rendered.onSecondary ? (
              <Pressable
                accessibilityRole="button"
                hitSlop={6}
                onPress={() => {
                  const fn = rendered.onSecondary;
                  onDismiss?.();
                  fn?.();
                }}
                style={({ pressed }) => [
                  styles.secondaryAction,
                  pressed && styles.actionPressed,
                ]}
              >
                <Text style={styles.secondaryActionText}>
                  {rendered.secondaryLabel}
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 16,
    right: 16,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 60,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: mineralGlaze.obsidianAction,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 9999,
    maxWidth: '100%',
    ...shadows.obsidianOrb,
  },
  pillInteractive: {
    paddingRight: 9,
  },
  msgRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
  },
  text: {
    fontSize: 13,
    fontWeight: '600',
    color: mineralInk.onDarkPrimary,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexShrink: 0,
  },
  primaryAction: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 9999,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    ...(Platform.OS === 'web'
      ? ({ outlineStyle: 'none' } as unknown as ViewStyle)
      : null),
  },
  primaryActionText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  secondaryAction: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 9999,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    ...(Platform.OS === 'web'
      ? ({ outlineStyle: 'none' } as unknown as ViewStyle)
      : null),
  },
  secondaryActionText: {
    fontSize: 12,
    fontWeight: '500',
    color: mineralInk.onDarkSecondary,
  },
  actionPressed: {
    opacity: 0.72,
  },
});
