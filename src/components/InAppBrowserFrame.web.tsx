import React, { forwardRef, useEffect, useImperativeHandle, useState } from 'react';
import { Pressable, StyleSheet, Text, View, ViewStyle } from 'react-native';
import {
  AppIcon,
  MorphIcon,
  soraAccent,
  soraCanvas,
  soraFonts,
  soraInk,
  soraSemantics,
  soraShadows,
} from '../ui';
import {
  extractBareHostname,
  inferLinkTitle,
  isWebEmbeddableUrl,
  sanitizeSafeWebUrl,
} from '../utils/webLinks';
import type {
  InAppBrowserFrameHandle,
  InAppBrowserFrameProps,
} from './InAppBrowserFrame.types';

export const InAppBrowserFrame = forwardRef<
  InAppBrowserFrameHandle,
  InAppBrowserFrameProps
>(function InAppBrowserFrame(
  { target, onProgress, onLoadEnd, onOpenExternal, onCopyUrl, copied },
  ref
) {
  const [reloadKey, setReloadKey] = useState(0);
  const safeUrl = sanitizeSafeWebUrl(target.url);
  const canEmbed = Boolean(target.embedUrl && isWebEmbeddableUrl(target.embedUrl));

  useImperativeHandle(ref, () => ({
    goBack: () => {},
    goForward: () => {},
    reload: () => {
      if (canEmbed) {
        onProgress(0.3);
        setReloadKey((k) => k + 1);
      } else {
        onProgress(1);
        onLoadEnd();
      }
    },
  }));

  useEffect(() => {
    if (!canEmbed) {
      onProgress(1);
      onLoadEnd();
      return;
    }
    onProgress(0.35);
    const fallbackTimer = setTimeout(() => {
      onProgress(1);
      onLoadEnd();
    }, 6000);
    return () => clearTimeout(fallbackTimer);
  }, [canEmbed, onLoadEnd, onProgress, reloadKey, target.embedUrl]);

  if (!safeUrl) {
    return <View style={styles.bridgeBg} />;
  }

  if (canEmbed && target.embedUrl) {
    return (
      <View style={styles.iframeWrap}>
        <iframe
          key={`${target.embedUrl}-${reloadKey}`}
          src={target.embedUrl}
          title={target.title || extractBareHostname(target.embedUrl)}
          sandbox="allow-scripts allow-same-origin allow-popups allow-forms"
          referrerPolicy="no-referrer"
          onLoad={() => {
            onProgress(1);
            onLoadEnd();
          }}
          style={{
            width: '100%',
            height: '100%',
            border: 0,
            backgroundColor: '#EDF3FA',
          }}
        />
      </View>
    );
  }

  const host = extractBareHostname(safeUrl);
  const label = inferLinkTitle(safeUrl, target.title);

  // Serene Soraori external bridge canvas (zero technical X-Frame-Options jargon!)
  return (
    <View style={styles.bridgeBg}>
      <View style={styles.bridgeCard}>
        <View style={styles.bridgeIconOrb}>
          <AppIcon
            name={target.kind === 'map' ? 'map' : 'globe'}
            size={22}
            color={soraAccent.irisPrimary}
          />
        </View>
        <Text style={styles.bridgeTitle} numberOfLines={2}>
          {label}
        </Text>
        <Text style={styles.bridgeHost} numberOfLines={1}>
          {host}
        </Text>

        <View style={styles.bridgeActions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="复制链接"
            onPress={onCopyUrl}
            style={({ pressed }) => [
              styles.bridgeCopyOrb,
              pressed && styles.pressed,
            ]}
          >
            <MorphIcon
              from="copy"
              to="check"
              morphed={copied}
              size={18}
              fromColor={soraInk.cedarSlate}
              toColor={soraSemantics.pine.dot}
            />
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="在新标签页打开"
            onPress={onOpenExternal}
            style={({ pressed }) => [
              styles.bridgeOpenBtn,
              pressed && styles.pressed,
            ]}
          >
            <AppIcon
              name="external-link"
              size={18}
              color={soraInk.stageIvory}
            />
          </Pressable>
        </View>
      </View>
    </View>
  );
});

const noOutline = { outlineStyle: 'none', cursor: 'pointer' } as unknown as ViewStyle;

const styles = StyleSheet.create({
  iframeWrap: {
    flex: 1,
    backgroundColor: '#EDF3FA',
    overflow: 'hidden',
  },
  bridgeBg: {
    flex: 1,
    backgroundColor: soraCanvas.skyCanvas,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    paddingBottom: 64,
  },
  bridgeCard: {
    width: '100%',
    maxWidth: 320,
    borderRadius: 24,
    backgroundColor: soraCanvas.readingPaper,
    paddingVertical: 34,
    paddingHorizontal: 24,
    alignItems: 'center',
    gap: 8,
    ...soraShadows.veilCard,
  },
  bridgeIconOrb: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: soraAccent.irisWash,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  bridgeTitle: {
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 17,
    color: soraInk.cedarInk,
    textAlign: 'center',
  },
  bridgeHost: {
    fontFamily: soraFonts.monoRegular,
    fontSize: 12,
    color: soraInk.cedarMist,
    marginBottom: 14,
  },
  bridgeActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  bridgeCopyOrb: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: soraCanvas.veilRecessed,
    alignItems: 'center',
    justifyContent: 'center',
    ...noOutline,
  },
  bridgeOpenBtn: {
    minWidth: 104,
    height: 46,
    borderRadius: 23,
    backgroundColor: soraAccent.cedarAction,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    ...noOutline,
  },
  pressed: {
    opacity: 0.82,
  },
});
