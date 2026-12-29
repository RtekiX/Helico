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
import { AppIcon, soraFonts, soraRadius, useSoraTheme } from '../ui';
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
  const { theme } = useSoraTheme();
  const c = theme.color;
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
          { backgroundColor: c.bg.action.strong },
          theme.shadow.drop.md,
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
            size={14}
            color={c.text.onPrimary}
            active
          />
          <Text
            numberOfLines={1}
            style={[styles.text, { color: c.text.onPrimary }]}
          >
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
                  {
                    backgroundColor: theme.isDark
                      ? 'rgba(19, 24, 34, 0.14)'
                      : 'rgba(255, 255, 255, 0.20)',
                  },
                  pressed && styles.actionPressed,
                ]}
              >
                <Text style={[styles.primaryActionText, { color: c.text.onPrimary }]}>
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
                  {
                    backgroundColor: theme.isDark
                      ? 'rgba(19, 24, 34, 0.08)'
                      : 'rgba(255, 255, 255, 0.10)',
                  },
                  pressed && styles.actionPressed,
                ]}
              >
                <Text
                  style={[
                    styles.secondaryActionText,
                    { color: c.text.onPrimary },
                  ]}
                >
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
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: soraRadius.full,
    maxWidth: '100%',
  },
  pillInteractive: {
    paddingRight: 10,
  },
  msgRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
  },
  text: {
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 14,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexShrink: 0,
  },
  primaryAction: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: soraRadius.full,
    ...(Platform.OS === 'web'
      ? ({ outlineStyle: 'none' } as unknown as ViewStyle)
      : null),
  },
  primaryActionText: {
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 12,
  },
  secondaryAction: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: soraRadius.full,
    ...(Platform.OS === 'web'
      ? ({ outlineStyle: 'none' } as unknown as ViewStyle)
      : null),
  },
  secondaryActionText: {
    fontFamily: soraFonts.uiRegular,
    fontSize: 12,
  },
  actionPressed: {
    opacity: 0.72,
  },
});
