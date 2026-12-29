import React, { useCallback, useEffect, useRef, useState, useMemo } from 'react';
import {
  Animated,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  ViewStyle,
  } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AppIcon,
  GlassIconButton,
  soraFonts,
  useSoraTheme,
  SoraTheme,
} from '../ui';
import { copyText } from '../utils/clipboard';
import {
  InAppBrowserTarget,
  extractBareHostname,
  inferLinkTitle,
  isWebEmbeddableUrl,
  sanitizeSafeWebUrl,
} from '../utils/webLinks';
import * as haptics from '../utils/haptics';
import { InAppBrowserFrame } from './InAppBrowserFrame';
import { FullScreenModalHost } from './motion/FullScreenModalHost';
import type {
  InAppBrowserFrameHandle,
  InAppBrowserNavState,
} from './InAppBrowserFrame.types';

interface InAppBrowserModalProps {
  visible: boolean;
  target: InAppBrowserTarget | null;
  closeRequestRef?: React.MutableRefObject<(() => boolean) | null>;
  onClose: () => void;
  onShowToast?: (msg: string) => void;
}

/**
 * 「空織 · Soraori」 In-App External Link Browser (zIndex=55)
 * - Pure 52pt #FFFFFF top bar (zero legacy Android URL box!)
 * - Tap centered domain to copy link (instant pine ✓ feedback)
 * - 2px iris progress rail along bottom of top bar
 * - On-demand [‹] [›] bar appears ONLY when native WebView has multi-page history
 * - Safe protocol allowlist (https/http only)
 */
export function InAppBrowserModal({
  visible,
  target,
  closeRequestRef,
  onClose,
  onShowToast,
}: InAppBrowserModalProps) {
  const { theme } = useSoraTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const insets = useSafeAreaInsets();
  const frameRef = useRef<InAppBrowserFrameHandle | null>(null);
  const canGoBackRef = useRef(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTargetRef = useRef<InAppBrowserTarget | null>(target);
  if (target) lastTargetRef.current = target;
  const activeTarget = target ?? lastTargetRef.current;

  const [progress, setProgress] = useState(0);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [navState, setNavState] = useState<InAppBrowserNavState>({
    canGoBack: false,
    canGoForward: false,
  });

  const barOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (visible && target) {
      setProgress(0.15);
      setLoading(true);
      setCopied(false);
      setNavState({ canGoBack: false, canGoForward: false });
      canGoBackRef.current = false;
    }
  }, [target, visible]);

  useEffect(() => {
    Animated.timing(barOpacity, {
      toValue: loading ? 1 : 0,
      duration: loading ? 120 : 260,
      useNativeDriver: false,
    }).start();
  }, [barOpacity, loading]);

  const handleCloseRequest = useCallback((): boolean => {
    if (Platform.OS !== 'web' && canGoBackRef.current) {
      frameRef.current?.goBack();
      return true;
    }
    onClose();
    return true;
  }, [onClose]);

  useEffect(() => {
    if (!closeRequestRef) return;
    if (visible) {
      closeRequestRef.current = handleCloseRequest;
    } else if (closeRequestRef.current === handleCloseRequest) {
      closeRequestRef.current = null;
    }
  }, [closeRequestRef, handleCloseRequest, visible]);

  const safeUrl = sanitizeSafeWebUrl(navState.url || activeTarget?.url);
  const isWebBridgeMode =
    Platform.OS === 'web' &&
    !(activeTarget?.embedUrl && isWebEmbeddableUrl(activeTarget.embedUrl));
  const activeHostUrl =
    Platform.OS === 'web' && !isWebBridgeMode && activeTarget?.embedUrl
      ? sanitizeSafeWebUrl(activeTarget.embedUrl) || safeUrl
      : safeUrl;
  const displayHost = activeHostUrl ? extractBareHostname(activeHostUrl) : '';
  const displayTitle =
    activeTarget?.title || (safeUrl ? inferLinkTitle(safeUrl) : '');

  const handleCopyUrl = useCallback(async () => {
    if (!safeUrl) return;
    const ok = await copyText(safeUrl);
    if (!ok) return;
    haptics.selection();
    setCopied(true);
    onShowToast?.('已复制链接');
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => {
      setCopied(false);
      copyTimerRef.current = null;
    }, 1500);
  }, [onShowToast, safeUrl]);

  const handleOpenExternal = useCallback(async () => {
    if (!safeUrl) return;
    haptics.selection();
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.open(safeUrl, '_blank', 'noopener,noreferrer');
      return;
    }
    try {
      await WebBrowser.openBrowserAsync(safeUrl);
    } catch {
      try {
        await Linking.openURL(safeUrl);
      } catch {
        onShowToast?.('暂时无法打开外部浏览器');
      }
    }
  }, [onShowToast, safeUrl]);

  const handleProgress = useCallback((p: number) => {
    setProgress(Math.max(0.08, Math.min(1, p)));
    if (p < 0.99) setLoading(true);
  }, []);

  const handleLoadEnd = useCallback(() => {
    setProgress(1);
    setLoading(false);
  }, []);

  const handleNavChange = useCallback((state: InAppBrowserNavState) => {
    canGoBackRef.current = state.canGoBack;
    setNavState(state);
  }, []);

  return (
    <FullScreenModalHost
      visible={Boolean(visible && target)}
      variant="cover"
      zIndex={55}
      backgroundColor={theme.color.bg.surface.elevated}
      paddingTop={Math.max(insets.top, 0)}
    >
      {/* Pure 52pt Top Bar: [×]   Title / bare-domain (tap to copy)   [↻] [↗] */}
      <View style={styles.topBar}>
        <View
          style={[
            styles.sideSlot,
            !isWebBridgeMode && styles.sideSlotWide,
          ]}
        >
          <GlassIconButton
            variant="tonal"
            size={34}
            iconSize={15}
            icon="close"
            iconColor={theme.color.text.primary}
            accessibilityLabel="关闭浏览"
            onPress={() => {
              haptics.selection();
              onClose();
            }}
          />
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="点击复制链接"
          onPress={() => void handleCopyUrl()}
          style={({ pressed }) => [
            styles.titleBtn,
            pressed && styles.titlePressed,
          ]}
        >
          <Text numberOfLines={1} style={styles.titleText}>
            {displayTitle}
          </Text>
          <View style={styles.hostRow}>
            {copied ? (
              <AppIcon
                name="check"
                size={10.5}
                color={theme.color.semantic.success}
              />
            ) : (
              <View style={styles.copyCue}>
                <AppIcon
                  name="copy"
                  size={10}
                  color={theme.color.text.tertiary}
                />
              </View>
            )}
            <Text
              numberOfLines={1}
              style={[
                styles.hostText,
                copied && { color: theme.color.semantic.success },
              ]}
            >
              {displayHost}
            </Text>
          </View>
        </Pressable>

        <View
          style={[
            styles.rightBtns,
            !isWebBridgeMode && styles.sideSlotWide,
          ]}
        >
          {!isWebBridgeMode ? (
            <GlassIconButton
              variant="tonal"
              size={34}
              iconSize={14.5}
              icon="refresh"
              iconColor={theme.color.text.secondary}
              accessibilityLabel="刷新"
              onPress={() => {
                haptics.selection();
                setLoading(true);
                setProgress(0.25);
                frameRef.current?.reload();
              }}
            />
          ) : null}
          <GlassIconButton
            variant="tonal"
            size={34}
            iconSize={14.5}
            icon="external-link"
            iconColor={theme.color.text.primary}
            accessibilityLabel="在外部打开"
            onPress={() => void handleOpenExternal()}
          />
        </View>

        <Animated.View
          pointerEvents="none"
          style={[
            styles.progressTrack,
            { opacity: barOpacity },
          ]}
        >
          <View
            style={[
              styles.progressFill,
              { width: `${Math.round(progress * 100)}%` },
            ]}
          />
        </Animated.View>
      </View>

      {/* Platform-Split Body (native WebView / web sandboxed map iframe or serene bridge card) */}
      <View style={styles.body}>
        {activeTarget ? (
          <InAppBrowserFrame
            ref={frameRef}
            target={activeTarget}
            onProgress={handleProgress}
            onNavChange={handleNavChange}
            onLoadEnd={handleLoadEnd}
            onOpenExternal={() => void handleOpenExternal()}
            onCopyUrl={() => void handleCopyUrl()}
            copied={copied}
          />
        ) : null}
      </View>

      {/* On-demand minimal history bar ONLY when native WebView can navigate back */}
      {Platform.OS !== 'web' && (navState.canGoBack || navState.canGoForward) ? (
        <View
          style={[
            styles.navBar,
            { paddingBottom: Math.max(insets.bottom, 10) },
          ]}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="后退"
            disabled={!navState.canGoBack}
            onPress={() => {
              haptics.selection();
              frameRef.current?.goBack();
            }}
            style={[styles.navOrb, !navState.canGoBack && styles.navDisabled]}
          >
            <View style={{ transform: [{ rotate: '180deg' }] }}>
              <AppIcon
                name="chevron-right"
                size={15}
                color={theme.color.text.primary}
              />
            </View>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="前进"
            disabled={!navState.canGoForward}
            onPress={() => {
              haptics.selection();
              frameRef.current?.goForward();
            }}
            style={[styles.navOrb, !navState.canGoForward && styles.navDisabled]}
          >
            <AppIcon
              name="chevron-right"
              size={15}
              color={theme.color.text.primary}
            />
          </Pressable>
        </View>
      ) : null}
    </FullScreenModalHost>
  );
}

const noOutline =
  Platform.OS === 'web'
    ? ({ outlineStyle: 'none', cursor: 'pointer' } as unknown as ViewStyle)
    : undefined;

const makeStyles = (theme: SoraTheme) => StyleSheet.create({
  l3Overlay: {
    ...StyleSheet.absoluteFill,
  },
  topBar: {
    height: 56,
    backgroundColor: theme.color.bg.surface.elevated,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    gap: 10,
    position: 'relative',
    zIndex: 2,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: theme.color.divider.hairline.subtle,
  },
  titleBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 0,
    paddingHorizontal: 4,
    ...noOutline,
  },
  titlePressed: {
    opacity: 0.65,
  },
  titleText: {
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 14,
    color: theme.color.text.primary,
    maxWidth: '100%',
  },
  hostRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 1,
  },
  copyCue: {
    opacity: 0.7,
  },
  hostText: {
    fontFamily: soraFonts.monoRegular,
    fontSize: 12,
    color: theme.color.text.secondary,
  },
  sideSlot: {
    width: 34,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  sideSlotWide: {
    width: 74,
  },
  rightBtns: {
    width: 34,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 6,
  },
  progressTrack: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 2,
    backgroundColor: 'transparent',
  },
  progressFill: {
    height: 2,
    backgroundColor: theme.color.semantic.accent,
  },
  body: {
    flex: 1,
    backgroundColor: theme.color.bg.surface.base,
    overflow: 'hidden',
  },
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 28,
    paddingTop: 8,
    backgroundColor: theme.color.bg.surface.elevated,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: theme.color.divider.hairline.subtle,
  },
  navOrb: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: theme.color.bg.layer.raisedSolid,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navDisabled: {
    opacity: 0.32,
  },
});
