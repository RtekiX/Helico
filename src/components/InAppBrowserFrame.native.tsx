import React, { forwardRef, useImperativeHandle, useRef } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { WebView as RNWebView } from 'react-native-webview';
import { sanitizeSafeWebUrl } from '../utils/webLinks';
import type {
  InAppBrowserFrameHandle,
  InAppBrowserFrameProps,
} from './InAppBrowserFrame.types';

interface NativeWebViewHandle {
  goBack: () => void;
  goForward: () => void;
  reload: () => void;
}

const NativeWebView = RNWebView as unknown as React.ComponentType<{
  ref?: React.Ref<NativeWebViewHandle>;
  source: { uri: string };
  style?: object;
  startInLoadingState?: boolean;
  javaScriptEnabled?: boolean;
  domStorageEnabled?: boolean;
  onLoadProgress?: (e: { nativeEvent: { progress: number } }) => void;
  onLoadEnd?: () => void;
  onNavigationStateChange?: (nav: {
    canGoBack: boolean;
    canGoForward: boolean;
    url: string;
    title: string;
  }) => void;
  onShouldStartLoadWithRequest?: (req: { url: string }) => boolean;
}>;

const ALLOWED_EXTERNAL_MAP_SCHEMES = /^(?:geo:|comgooglemaps:|maps:)/i;

export const InAppBrowserFrame = forwardRef<
  InAppBrowserFrameHandle,
  InAppBrowserFrameProps
>(function InAppBrowserFrame(
  { target, onProgress, onNavChange, onLoadEnd },
  ref
) {
  const webViewRef = useRef<NativeWebViewHandle | null>(null);

  useImperativeHandle(ref, () => ({
    goBack: () => webViewRef.current?.goBack(),
    goForward: () => webViewRef.current?.goForward(),
    reload: () => webViewRef.current?.reload(),
  }));

  const safeUri = sanitizeSafeWebUrl(target.url);
  if (!safeUri) {
    return <View style={styles.empty} />;
  }

  return (
    <View style={styles.container}>
      <NativeWebView
        ref={webViewRef}
        source={{ uri: safeUri }}
        style={styles.webview}
        startInLoadingState={false}
        javaScriptEnabled
        domStorageEnabled
        onLoadProgress={(e) => onProgress(e.nativeEvent.progress)}
        onLoadEnd={onLoadEnd}
        onNavigationStateChange={(nav) => {
          onNavChange({
            canGoBack: nav.canGoBack,
            canGoForward: nav.canGoForward,
            url: nav.url,
            title: nav.title,
          });
        }}
        onShouldStartLoadWithRequest={(req) => {
          if (sanitizeSafeWebUrl(req.url)) return true;
          if (ALLOWED_EXTERNAL_MAP_SCHEMES.test(req.url)) {
            void Linking.openURL(req.url).catch(() => {});
          }
          return false;
        }}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  webview: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  empty: {
    flex: 1,
    backgroundColor: '#F4F7FB',
  },
});
