import React, { forwardRef, useEffect, useImperativeHandle, useState } from 'react';
import { Pressable, StyleSheet, Text, View, ViewStyle } from 'react-native';
import {
  AppIcon,
  MorphIcon,
  SoraCard,
  soraFonts,
  soraRadius,
  useSoraTheme,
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
  const { theme } = useSoraTheme();
  const c = theme.color;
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
    return <View style={[styles.bridgeBg, { backgroundColor: c.bg.surface.base }]} />;
  }

  if (canEmbed && target.embedUrl) {
    return (
      <View style={[styles.iframeWrap, { backgroundColor: c.bg.surface.base }]}>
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
            backgroundColor: c.bg.surface.base,
          }}
        />
      </View>
    );
  }

  const host = extractBareHostname(safeUrl);
  const label = inferLinkTitle(safeUrl, target.title);

  return (
    <View style={[styles.bridgeBg, { backgroundColor: c.bg.surface.base }]}>
      <SoraCard material="elevated" radius={soraRadius.lg} padding={28} style={styles.bridgeCard}>
        <View style={[styles.bridgeIconOrb, { backgroundColor: theme.semanticSoft.accent }]}>
          <AppIcon
            name={target.kind === 'map' ? 'map' : 'globe'}
            size={22}
            color={c.semantic.accent}
          />
        </View>
        <Text style={[styles.bridgeTitle, { color: c.text.primary }]} numberOfLines={2}>
          {label}
        </Text>
        <Text style={[styles.bridgeHost, { color: c.text.secondary }]} numberOfLines={1}>
          {host}
        </Text>

        <View style={styles.bridgeActions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="复制链接"
            onPress={onCopyUrl}
            style={({ pressed }) => [
              styles.bridgeCopyOrb,
              { backgroundColor: c.bg.layer.raisedSolid },
              pressed && styles.pressed,
            ]}
          >
            <MorphIcon
              from="copy"
              to="check"
              morphed={copied}
              size={18}
              fromColor={c.text.secondary}
              toColor={c.semantic.success}
            />
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="在新标签页打开"
            onPress={onOpenExternal}
            style={({ pressed }) => [
              styles.bridgeOpenBtn,
              { backgroundColor: c.bg.action.strong },
              pressed && styles.pressed,
            ]}
          >
            <AppIcon name="external-link" size={18} color={c.text.onPrimary} />
          </Pressable>
        </View>
      </SoraCard>
    </View>
  );
});

const webBtn = { outlineStyle: 'none', cursor: 'pointer' } as unknown as ViewStyle;

const styles = StyleSheet.create({
  iframeWrap: {
    flex: 1,
    overflow: 'hidden',
  },
  bridgeBg: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    paddingBottom: 64,
  },
  bridgeCard: {
    width: '100%',
    maxWidth: 320,
    alignItems: 'center',
    gap: 10,
  },
  bridgeIconOrb: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  bridgeTitle: {
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 17,
    lineHeight: 23,
    textAlign: 'center',
  },
  bridgeHost: {
    fontFamily: soraFonts.monoRegular,
    fontSize: 12,
    marginBottom: 12,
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
    alignItems: 'center',
    justifyContent: 'center',
    ...webBtn,
  },
  bridgeOpenBtn: {
    minWidth: 104,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    ...webBtn,
  },
  pressed: {
    opacity: 0.82,
  },
});
