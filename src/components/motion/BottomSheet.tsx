import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  DimensionValue,
  Keyboard,
  LayoutChangeEvent,
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  View,
  ViewStyle,
  useWindowDimensions,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { mineralCanvas } from '../../ui';
import { USE_NATIVE_DRIVER, motion, useReducedMotion } from '../../theme/motion';

const DISMISS_DISTANCE = 76;
const DISMISS_VELOCITY = 0.6;

interface BottomSheetProps {
  visible: boolean;
  onClose: () => void;
  maxHeight?: DimensionValue;
  height?: DimensionValue;
  showHandle?: boolean;
  overlayHandle?: boolean;
  /** 'frosted' = Mineral frosted glass (Composer, Utility, CheckIn, DatePicker); 'solid' = pure white reading surface (Detail) */
  surface?: 'frosted' | 'solid';
  /** Enables GPU-only translateY keyboard avoidance clamped to safe area (never clips top bar on 360×640) */
  keyboardAware?: boolean;
  /** Layer order inside root app frame (Primary sheets: 40, Secondary pickers: 50) */
  zIndex?: number;
  children: React.ReactNode;
}

/**
 * In-Tree Sheet Host — replaces RN <Modal> entirely to eliminate Android Dialog IME tearing,
 * allow 0ms sheet handoffs, keep Toast above all sheets, and run keyboard avoidance purely on GPU.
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
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const { height: windowHeight } = useWindowDimensions();

  const [mounted, setMounted] = useState(visible);
  const backdropOpacity = useRef(new Animated.Value(0)).current;
  const enterY = useRef(new Animated.Value(300)).current;
  const enterOpacity = useRef(new Animated.Value(0)).current;
  const keyboardLiftY = useRef(new Animated.Value(0)).current;
  const sheetHeightRef = useRef(300);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (visible) {
      setMounted(true);
      backdropOpacity.stopAnimation();
      enterY.stopAnimation();
      enterOpacity.stopAnimation();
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
      backdropOpacity.stopAnimation();
      enterY.stopAnimation();
      enterOpacity.stopAnimation();
      keyboardLiftY.setValue(0);

      if (reduced) {
        Animated.timing(backdropOpacity, {
          toValue: 0,
          ...motion.timingReduced,
        }).start(({ finished }) => {
          if (finished) setMounted(false);
        });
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
        ]).start(({ finished }) => {
          if (finished) setMounted(false);
        });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, reduced]);

  // Pure GPU translateY keyboard avoidance clamped strictly inside safe top area
  useEffect(() => {
    if (!mounted || !keyboardAware) return;

    const liftTo = (rawKbHeight: number, durationMs: number) => {
      const currentH = sheetHeightRef.current || 296;
      const maxLift = Math.max(0, windowHeight - insets.top - 12 - currentH);
      const target = rawKbHeight > 0 ? -Math.min(rawKbHeight, maxLift) : 0;
      Animated.timing(keyboardLiftY, {
        toValue: target,
        duration: durationMs,
        easing: motion.timingEnter.easing,
        useNativeDriver: USE_NATIVE_DRIVER,
      }).start();
    };

    if (Platform.OS === 'web') {
      const vv = typeof window !== 'undefined' ? window.visualViewport : null;
      if (!vv) return;
      const onResize = () => {
        const delta = window.innerHeight - vv.height;
        liftTo(delta > 80 ? delta : 0, 150);
      };
      vv.addEventListener('resize', onResize);
      return () => vv.removeEventListener('resize', onResize);
    }

    const showEvt =
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvt =
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const showSub = Keyboard.addListener(showEvt, (e) => {
      const dur = Platform.OS === 'ios' && e.duration ? e.duration : 150;
      liftTo(e.endCoordinates.height, dur);
    });
    const hideSub = Keyboard.addListener(hideEvt, (e) => {
      const dur = Platform.OS === 'ios' && e.duration ? e.duration : 140;
      liftTo(0, dur);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [insets.top, keyboardAware, keyboardLiftY, mounted, windowHeight]);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_, gesture) => Math.abs(gesture.dy) > 4,
        onPanResponderMove: (_, gesture) => {
          const nextY = gesture.dy > 0 ? gesture.dy : gesture.dy * 0.14;
          enterY.setValue(nextY);
          if (gesture.dy > 0) {
            const fade = Math.max(0.2, 1 - gesture.dy / 320);
            backdropOpacity.setValue(fade);
          }
        },
        onPanResponderRelease: (_, gesture) => {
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
        },
        onPanResponderTerminate: () => {
          Animated.spring(enterY, {
            toValue: 0,
            ...motion.springSheet,
          }).start();
        },
      }),
    [backdropOpacity, enterY]
  );

  const handleSheetLayout = (e: LayoutChangeEvent) => {
    sheetHeightRef.current = e.nativeEvent.layout.height;
  };

  if (!mounted) return null;

  const isFrosted = surface === 'frosted';
  const webFrostStyle: ViewStyle | null =
    isFrosted && Platform.OS === 'web'
      ? ({
          backdropFilter: 'blur(24px) saturate(155%)',
          WebkitBackdropFilter: 'blur(24px) saturate(155%)',
          willChange: 'transform',
        } as unknown as ViewStyle)
      : null;

  const bgColor = isFrosted
    ? Platform.OS === 'ios'
      ? mineralCanvas.sheetFrostedIos
      : Platform.OS === 'android'
        ? mineralCanvas.sheetFrostedAndroid
        : mineralCanvas.sheetFrostedWeb
    : mineralCanvas.surfacePure;

  return (
    <View
      pointerEvents={mounted ? 'auto' : 'none'}
      style={[styles.root, { zIndex }]}
      accessibilityViewIsModal
    >
      <Animated.View
        style={[
          styles.backdrop,
          { opacity: backdropOpacity },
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
        onLayout={handleSheetLayout}
        style={[
          styles.sheet,
          {
            maxHeight,
            backgroundColor: bgColor,
          },
          isFrosted ? styles.frostedTopCatch : null,
          webFrostStyle,
          height !== undefined ? { height } : null,
          {
            transform: reduced
              ? []
              : [
                  { translateY: enterY },
                  { translateY: keyboardLiftY },
                ],
            opacity: reduced ? backdropOpacity : enterOpacity,
          },
        ]}
      >
        {isFrosted && Platform.OS === 'ios' ? (
          <BlurView
            intensity={52}
            tint="systemChromeMaterialLight"
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          />
        ) : null}

        {isFrosted && Platform.OS === 'android' ? (
          <LinearGradient
            colors={['rgba(255, 255, 255, 0.28)', 'rgba(255, 255, 255, 0)']}
            style={styles.androidTopMist}
            pointerEvents="none"
          />
        ) : null}

        {showHandle && !overlayHandle ? (
          <View style={styles.handleZone} {...panResponder.panHandlers}>
            <View style={styles.handleBar} />
          </View>
        ) : null}

        {children}

        {showHandle && overlayHandle ? (
          <View style={styles.overlayHandleZone} {...panResponder.panHandlers}>
            <View style={styles.overlayHandleBar} />
          </View>
        ) : null}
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
    backgroundColor: mineralCanvas.backdrop,
  },
  sheet: {
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    overflow: 'hidden',
    position: 'relative',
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
    backgroundColor: mineralCanvas.handleBar,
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
