import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Animated,
  DimensionValue,
  Dimensions,
  Easing,
  Keyboard,
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
  PanResponder,
  PanResponderInstance,
  Platform,
  Pressable,
  ScrollView,
  ScrollViewProps,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { soraRadius, useSoraTheme } from '../../ui';
import { USE_NATIVE_DRIVER, motion, useReducedMotion } from '../../theme/motion';

const DISMISS_DISTANCE = 76;
const DISMISS_VELOCITY = 0.6;
const SKIRT_HEIGHT = 420;
const IOS_KEYBOARD_EASING = Easing.bezier(0.38, 0.7, 0.125, 1);

interface BottomSheetGestureCtxValue {
  setScrollOffsetY: (y: number) => void;
  headerPanResponder: PanResponderInstance;
}

const BottomSheetScrollContext = createContext<BottomSheetGestureCtxValue | null>(
  null
);

/**
 * Coordinates an inner ScrollView with BottomSheet pull-down dismissal.
 * Writes contentOffset.y purely to a ref via callback (zero re-renders during scrolling).
 */
export function useBottomSheetScroll() {
  const ctx = useContext(BottomSheetScrollContext);
  const onScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      ctx?.setScrollOffsetY(e.nativeEvent.contentOffset.y);
    },
    [ctx]
  );

  const webScrollStyle: ViewStyle | undefined =
    Platform.OS === 'web'
      ? ({ overscrollBehaviorY: 'contain' } as unknown as ViewStyle)
      : undefined;

  return {
    onScroll,
    scrollProps: {
      onScroll,
      scrollEventThrottle: 16 as const,
      bounces: false,
      overScrollMode: 'never' as const,
      style: webScrollStyle,
    },
  };
}

/**
 * Wraps a sheet's fixed top header bar so dragging down anywhere across the header
 * dismisses the sheet immediately (without blocking taps on child buttons).
 */
export function BottomSheetDragHeader({
  style,
  children,
}: {
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) {
  const ctx = useContext(BottomSheetScrollContext);
  return (
    <View
      style={style}
      {...(ctx ? ctx.headerPanResponder.panHandlers : undefined)}
    >
      {children}
    </View>
  );
}

/**
 * Drop-in ScrollView that sits inside <BottomSheet> and automatically reports
 * its scroll offset to the parent sheet for seamless pull-down dismissal.
 */
export function BottomSheetScrollView({
  onScroll,
  style,
  scrollEventThrottle = 16,
  bounces = false,
  overScrollMode = 'never',
  ...rest
}: ScrollViewProps) {
  const ctx = useContext(BottomSheetScrollContext);
  const handleScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      ctx?.setScrollOffsetY(e.nativeEvent.contentOffset.y);
      onScroll?.(e);
    },
    [ctx, onScroll]
  );
  const webScrollStyle: ViewStyle | undefined =
    Platform.OS === 'web'
      ? ({ overscrollBehaviorY: 'contain' } as unknown as ViewStyle)
      : undefined;

  return (
    <ScrollView
      {...rest}
      onScroll={handleScroll}
      scrollEventThrottle={scrollEventThrottle}
      bounces={bounces}
      overScrollMode={overScrollMode}
      style={[webScrollStyle, style]}
    />
  );
}

interface BottomSheetProps {
  visible: boolean;
  onClose: () => void;
  maxHeight?: DimensionValue;
  height?: DimensionValue;
  showHandle?: boolean;
  overlayHandle?: boolean;
  /** 'frosted' = Mineral frosted glass (Composer, Utility, CheckIn); 'solid' = pure white reading surface (Detail) */
  surface?: 'frosted' | 'solid';
  /** Enables GPU-only translateY keyboard avoidance clamped to safe area (zero double-lift on Android <15 & 15+) */
  keyboardAware?: boolean;
  /** Layer order inside root app frame (Primary sheets: 40, Secondary pickers: 50) */
  zIndex?: number;
  children: React.ReactNode;
}

/**
 * In-Tree Sheet Host (v0.5.1 keyboard-hardened):
 * - Zero useWindowDimensions() re-renders during keyboard transitions
 * - Seamless bottom skirt prevents Home screen content flashing beneath sheet
 * - Non-teleporting exit (preserves keyboardLiftY until unmount)
 * - OS-aware double-lift guard for Android <15 resize & Android 15+ edge-to-edge
 * - Debounced visualViewport tracking + lighter GPU frost on Mobile Web
 */
export function BottomSheet({
  visible,
  onClose,
  maxHeight = '90%',
  height,
  showHandle = true,
  overlayHandle = false,
  surface = 'frosted',
  keyboardAware = false,
  zIndex = 40,
  children,
}: BottomSheetProps) {
  const { theme } = useSoraTheme();
  const c = theme.color;
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();

  const [mounted, setMounted] = useState(visible);
  const [keyboardFrozen, setKeyboardFrozen] = useState(false);
  const backdropOpacity = useRef(new Animated.Value(0)).current;
  const enterY = useRef(new Animated.Value(300)).current;
  const enterOpacity = useRef(new Animated.Value(0)).current;
  const keyboardLiftY = useRef(new Animated.Value(0)).current;
  const combinedTranslateY = useRef(Animated.add(enterY, keyboardLiftY)).current;

  const sheetHeightRef = useRef(300);
  const scrollOffsetYRef = useRef(0);
  const windowHeightRef = useRef(Dimensions.get('window').height);
  const baseWindowHeightRef = useRef(Dimensions.get('window').height);
  const activeKbRawRef = useRef(0);
  const isKeyboardOpenRef = useRef(false);
  const visibleRef = useRef(visible);
  const topInsetRef = useRef(insets.top);
  const reducedRef = useRef(reduced);
  const onCloseRef = useRef(onClose);

  visibleRef.current = visible;
  topInsetRef.current = insets.top;
  reducedRef.current = reduced;
  onCloseRef.current = onClose;

  // Track window height via ref only — NEVER trigger React re-renders on keyboard resize frames.
  // Never allow a keyboard-driven shrink (Android <15 resize arriving before keyboardDidShow)
  // to overwrite baseWindowHeightRef downward.
  useEffect(() => {
    const sub = Dimensions.addEventListener(
      'change',
      ({ window }: { window: { height: number } }) => {
        const prevH = windowHeightRef.current;
        windowHeightRef.current = window.height;
        const kbVisible =
          typeof Keyboard.isVisible === 'function'
            ? Keyboard.isVisible()
            : isKeyboardOpenRef.current || activeKbRawRef.current > 0;
        if (window.height > baseWindowHeightRef.current) {
          // Orientation / split-screen expansion or full restore
          baseWindowHeightRef.current = window.height;
        } else if (!kbVisible && Math.abs(window.height - prevH) < 100) {
          // Small chrome adjustment (e.g. nav bar toggle), not a keyboard shrink
          baseWindowHeightRef.current = window.height;
        }
      }
    );
    return () => sub.remove();
  }, []);

  const computeClampedTarget = useCallback((rawKbHeight: number): number => {
    const currentWinH = windowHeightRef.current;
    const effectiveKb =
      Platform.OS === 'android'
        ? Math.max(
            0,
            rawKbHeight - Math.max(0, baseWindowHeightRef.current - currentWinH)
          )
        : Math.max(0, rawKbHeight);
    const currentH = sheetHeightRef.current || 300;
    const maxLift = Math.max(0, currentWinH - topInsetRef.current - 12 - currentH);
    return effectiveKb > 0 ? -Math.min(effectiveKb, maxLift) : 0;
  }, []);

  const applyLift = useCallback(
    (
      rawKbHeight: number,
      durationMs: number,
      easingFn: (t: number) => number,
      immediate = false
    ) => {
      activeKbRawRef.current = rawKbHeight;
      const nowOpen = rawKbHeight > 0;
      if (isKeyboardOpenRef.current !== nowOpen) {
        setKeyboardFrozen(nowOpen);
      }
      isKeyboardOpenRef.current = nowOpen;
      const target = computeClampedTarget(rawKbHeight);
      keyboardLiftY.stopAnimation();
      if (immediate || reducedRef.current || durationMs <= 0) {
        keyboardLiftY.setValue(target);
        return;
      }
      Animated.timing(keyboardLiftY, {
        toValue: target,
        duration: durationMs,
        easing: easingFn,
        useNativeDriver: USE_NATIVE_DRIVER,
      }).start();
    },
    [computeClampedTarget, keyboardLiftY]
  );

  useEffect(() => {
    if (visible) {
      setMounted(true);
      backdropOpacity.stopAnimation();
      enterY.stopAnimation();
      enterOpacity.stopAnimation();
      keyboardLiftY.stopAnimation();
      activeKbRawRef.current = 0;
      isKeyboardOpenRef.current = false;
      scrollOffsetYRef.current = 0;
      setKeyboardFrozen(false);
      const kbAlreadyOpen =
        typeof Keyboard.isVisible === 'function' ? Keyboard.isVisible() : false;
      if (!kbAlreadyOpen && windowHeightRef.current >= baseWindowHeightRef.current - 80) {
        baseWindowHeightRef.current = windowHeightRef.current;
      }
      keyboardLiftY.setValue(0);

      if (reduced) {
        enterY.setValue(0);
        enterOpacity.setValue(1);
        Animated.timing(backdropOpacity, {
          toValue: 1,
          ...motion.timingReduced,
        }).start();
      } else {
        const travel = Math.min(sheetHeightRef.current || 300, 300);
        enterY.setValue(travel);
        enterOpacity.setValue(0.2);
        backdropOpacity.setValue(0);
        Animated.parallel([
          Animated.timing(backdropOpacity, {
            toValue: 1,
            ...motion.timingEnter,
          }),
          Animated.timing(enterOpacity, {
            toValue: 1,
            duration: 120,
            easing: motion.timingEnter.easing,
            useNativeDriver: USE_NATIVE_DRIVER,
          }),
          Animated.spring(enterY, {
            toValue: 0,
            ...motion.springSheet,
          }),
        ]).start();
      }
    } else if (mounted) {
      // Preserve keyboardLiftY during exit so the sheet never teleports down 300px in 1 frame
      backdropOpacity.stopAnimation();
      enterY.stopAnimation();
      enterOpacity.stopAnimation();
      keyboardLiftY.stopAnimation();

      const resetAfterExit = (finished: boolean) => {
        if (!finished) return;
        activeKbRawRef.current = 0;
        isKeyboardOpenRef.current = false;
        setKeyboardFrozen(false);
        keyboardLiftY.setValue(0);
        setMounted(false);
      };

      if (reduced) {
        Animated.timing(backdropOpacity, {
          toValue: 0,
          ...motion.timingReduced,
        }).start(({ finished }) => resetAfterExit(finished));
      } else {
        const travel = Math.min(sheetHeightRef.current || 300, 300);
        Animated.parallel([
          Animated.timing(backdropOpacity, {
            toValue: 0,
            ...motion.timingExit,
          }),
          Animated.timing(enterOpacity, {
            toValue: 0,
            ...motion.timingExit,
          }),
          Animated.timing(enterY, {
            toValue: travel,
            ...motion.timingExit,
          }),
        ]).start(({ finished }) => resetAfterExit(finished));
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, reduced]);

  // Platform-accurate non-fighting keyboard synchronization
  useEffect(() => {
    if (!mounted || !keyboardAware) return;

    if (Platform.OS === 'web') {
      const vv = typeof window !== 'undefined' ? window.visualViewport : null;
      if (!vv) return;
      let debounceTimer: ReturnType<typeof setTimeout> | null = null;
      let rafId: number | null = null;

      const scheduleMeasure = () => {
        if (!visibleRef.current) return;
        if (debounceTimer) clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => {
          if (!visibleRef.current) return;
          if (rafId !== null) cancelAnimationFrame(rafId);
          rafId = requestAnimationFrame(() => {
            if (!visibleRef.current) return;
            if (window.scrollY !== 0) {
              window.scrollTo(0, 0);
            }
            const delta = window.innerHeight - vv.height;
            // Only lift on overlay keyboards (e.g. iOS Safari Web); Android Chrome Web resizes innerHeight directly
            if (delta > 120) {
              applyLift(delta, 0, motion.timingEnter.easing, true);
            } else {
              applyLift(0, 0, motion.timingEnter.easing, true);
            }
          });
        }, 40);
      };

      vv.addEventListener('resize', scheduleMeasure);
      vv.addEventListener('scroll', scheduleMeasure);
      return () => {
        if (debounceTimer) clearTimeout(debounceTimer);
        if (rafId !== null) cancelAnimationFrame(rafId);
        vv.removeEventListener('resize', scheduleMeasure);
        vv.removeEventListener('scroll', scheduleMeasure);
      };
    }

    if (Platform.OS === 'ios') {
      const showSub = Keyboard.addListener('keyboardWillShow', (e) => {
        const dur = e.duration && e.duration > 0 ? e.duration : 220;
        applyLift(e.endCoordinates.height, dur, IOS_KEYBOARD_EASING);
      });
      const hideSub = Keyboard.addListener('keyboardWillHide', (e) => {
        const dur = e.duration && e.duration > 0 ? e.duration : 220;
        applyLift(0, dur, IOS_KEYBOARD_EASING);
      });
      return () => {
        showSub.remove();
        hideSub.remove();
      };
    }

    // Android native: keyboardDidShow/Hide + OS resize delta subtraction prevents double-lift
    const showSub = Keyboard.addListener('keyboardDidShow', (e) => {
      applyLift(e.endCoordinates.height, 110, motion.timingEnter.easing);
    });
    const hideSub = Keyboard.addListener('keyboardDidHide', () => {
      applyLift(0, 110, motion.timingEnter.easing);
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [applyLift, keyboardAware, mounted]);

  const panHandlersImpl = useMemo(() => {
    const onMove = (_: unknown, gesture: { dy: number }) => {
      const nextY = gesture.dy > 0 ? gesture.dy : gesture.dy * 0.14;
      enterY.setValue(nextY);
      if (gesture.dy > 0) {
        const fade = Math.max(0.2, 1 - gesture.dy / 320);
        backdropOpacity.setValue(fade);
      }
    };
    const settle = (_: unknown, gesture: { dy: number; vy: number }) => {
      if (gesture.dy > DISMISS_DISTANCE || gesture.vy > DISMISS_VELOCITY) {
        onCloseRef.current();
      } else {
        Animated.parallel([
          Animated.spring(enterY, {
            toValue: 0,
            ...motion.springSheet,
          }),
          Animated.timing(backdropOpacity, {
            toValue: 1,
            ...motion.timingMicro,
          }),
        ]).start();
      }
    };
    const reset = () => {
      Animated.parallel([
        Animated.spring(enterY, {
          toValue: 0,
          ...motion.springSheet,
        }),
        Animated.timing(backdropOpacity, {
          toValue: 1,
          ...motion.timingMicro,
        }),
      ]).start();
    };
    return { onMove, settle, reset };
  }, [backdropOpacity, enterY]);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_, gesture) => Math.abs(gesture.dy) > 4,
        onPanResponderMove: panHandlersImpl.onMove,
        onPanResponderRelease: panHandlersImpl.settle,
        onPanResponderTerminate: panHandlersImpl.reset,
      }),
    [panHandlersImpl]
  );

  // Header zone: taps pass through to child buttons; any downward drag captures unconditionally
  const headerPanResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponder: (_, gesture) =>
          gesture.dy > 6 && gesture.dy > Math.abs(gesture.dx) * 1.4,
        onPanResponderGrant: () => {
          Keyboard.dismiss();
        },
        onPanResponderMove: panHandlersImpl.onMove,
        onPanResponderRelease: panHandlersImpl.settle,
        onPanResponderTerminate: panHandlersImpl.reset,
      }),
    [panHandlersImpl]
  );

  // Full-surface sheet coordinator: captures downward drags on blank space or when inner ScrollView is at top
  const sheetPanResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponder: (_, gesture) =>
          gesture.dy > 10 &&
          gesture.dy > Math.abs(gesture.dx) * 1.5 &&
          scrollOffsetYRef.current <= 1,
        onPanResponderGrant: () => {
          Keyboard.dismiss();
        },
        onPanResponderMove: panHandlersImpl.onMove,
        onPanResponderRelease: panHandlersImpl.settle,
        onPanResponderTerminate: panHandlersImpl.reset,
      }),
    [panHandlersImpl]
  );

  const setScrollOffsetY = useCallback((y: number) => {
    scrollOffsetYRef.current = y;
  }, []);

  const gestureCtxValue = useMemo<BottomSheetGestureCtxValue>(
    () => ({ setScrollOffsetY, headerPanResponder }),
    [headerPanResponder, setScrollOffsetY]
  );

  const handleSheetLayout = useCallback(
    (e: LayoutChangeEvent) => {
      sheetHeightRef.current = e.nativeEvent.layout.height;
      // Re-clamp cleanly when content height changes while keyboard is active (e.g. dial collapses)
      if (keyboardAware && activeKbRawRef.current > 0) {
        applyLift(activeKbRawRef.current, 90, motion.timingMicro.easing);
      }
    },
    [applyLift, keyboardAware]
  );

  if (!mounted) return null;

  const isFrosted = surface === 'frosted';
  const broadBlur = theme.blur.glass.broad;
  const freezeToTierB = keyboardAware && keyboardFrozen;
  const webFrostStyle: ViewStyle | null =
    isFrosted && !freezeToTierB && Platform.OS === 'web'
      ? ({
          backdropFilter: broadBlur.css,
          WebkitBackdropFilter: broadBlur.css,
        } as unknown as ViewStyle)
      : null;

  // Soraori v8.1.0 material.glass.broad: high-opacity porcelain + real blur at rest, Tier B solid during keyboard motion
  const bgColor = isFrosted
    ? freezeToTierB || Platform.OS === 'android'
      ? c.bg.glass.broadSolid
      : c.bg.glass.broadAlpha
    : c.bg.surface.elevated;
  const skirtColor = isFrosted ? c.bg.glass.broadSolid : c.bg.surface.elevated;
  const useNativeBlur = isFrosted && !freezeToTierB && Platform.OS === 'ios';
  const effectiveMaxHeight: DimensionValue =
    keyboardAware && keyboardFrozen ? '94%' : maxHeight;

  return (
    <View
      pointerEvents={mounted ? 'auto' : 'none'}
      style={[styles.root, { zIndex }]}
      accessibilityViewIsModal
    >
      <Animated.View
        style={[
          styles.backdrop,
          { backgroundColor: c.bg.scrim.flat, opacity: backdropOpacity },
        ]}
      >
        <Pressable
          style={[
            StyleSheet.absoluteFill,
            Platform.OS === 'web'
              ? ({ outlineStyle: 'none' } as unknown as ViewStyle)
              : null,
          ]}
          onPress={onClose}
        />
      </Animated.View>

      <Animated.View
        style={[
          styles.sheetCarrier,
          { maxHeight: effectiveMaxHeight },
          height !== undefined ? { height } : null,
          {
            // Slide purely on translateY (no opacity on carrier so Web backdrop-filter actually blurs behind sheet!)
            transform: [{ translateY: reduced ? keyboardLiftY : combinedTranslateY }],
          },
        ]}
      >
        {/* Seamless solid skirt extends beneath the sheet so rising/falling never flashes Home content */}
        <View
          pointerEvents="none"
          style={[styles.bottomSkirt, { backgroundColor: skirtColor }]}
        />

        <View
          onLayout={handleSheetLayout}
          {...sheetPanResponder.panHandlers}
          style={[
            styles.sheet,
            {
              backgroundColor: bgColor,
              borderTopLeftRadius: soraRadius.xl,
              borderTopRightRadius: soraRadius.xl,
            },
            isFrosted
              ? {
                  borderTopWidth: StyleSheet.hairlineWidth,
                  borderTopColor: c.border.edge.specularTopStrong,
                  ...theme.shadow.rise.md,
                }
              : theme.shadow.rise.md,
            webFrostStyle,
            height !== undefined ? styles.sheetFillHeight : null,
          ]}
        >
          {useNativeBlur ? (
            <BlurView
              intensity={broadBlur.intensity}
              tint={broadBlur.tint}
              style={StyleSheet.absoluteFill}
            />
          ) : null}

          {showHandle && !overlayHandle ? (
            <View style={styles.handleZone} {...panResponder.panHandlers}>
              <View
                style={[
                  styles.handleBar,
                  { backgroundColor: c.divider.hairline.strong },
                ]}
              />
            </View>
          ) : null}

          <BottomSheetScrollContext.Provider value={gestureCtxValue}>
            {children}
          </BottomSheetScrollContext.Provider>

          {showHandle && overlayHandle ? (
            <View style={styles.overlayHandleZone} {...panResponder.panHandlers}>
              <View style={styles.overlayHandleBar} />
            </View>
          ) : null}
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
  },
  sheetCarrier: {
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    position: 'relative',
    overflow: 'visible',
  },
  bottomSkirt: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: -SKIRT_HEIGHT,
    height: SKIRT_HEIGHT,
  },
  sheet: {
    width: '100%',
    maxHeight: '100%',
    flexShrink: 1,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    overflow: (Platform.OS === 'web' ? 'clip' : 'hidden') as 'hidden',
    position: 'relative',
  },
  sheetFillHeight: {
    height: '100%',
  },
  frostedTopCatch: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255, 255, 255, 0.78)',
  },
  androidTopMist: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 28,
  },
  handleZone: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 10,
    paddingBottom: 6,
  },
  handleBar: {
    width: 36,
    height: 4,
    borderRadius: 2,
  },
  overlayHandleZone: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 10,
    paddingBottom: 14,
  },
  overlayHandleBar: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.56)',
  },
});
