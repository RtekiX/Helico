import React, { useEffect, useImperativeHandle, useRef } from 'react';
import {
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import type { TabPagerHandle, TabPagerProps } from './TabPager.types';

export const TabPager = React.forwardRef<TabPagerHandle, TabPagerProps>(
  function TabPager(
    {
      initialPage = 0,
      scrollEnabled = true,
      frameWidth,
      pagerPosition,
      pagerOffset,
      onPageSelected,
      pages,
    },
    ref
  ) {
    const scrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
    const frameWidthRef = useRef(frameWidth);
    const pageRef = useRef(initialPage);

    useEffect(() => {
      frameWidthRef.current = frameWidth;
      if (frameWidth > 0 && pageRef.current === 1) {
        scrollRef.current?.scrollTo({ x: frameWidth, animated: false });
        pagerPosition.setValue(0);
        pagerOffset.setValue(1);
      }
    }, [frameWidth, pagerOffset, pagerPosition]);

    useImperativeHandle(
      ref,
      () => ({
        setPage(index: number, animated = true) {
          pageRef.current = index;
          const w = frameWidthRef.current;
          if (w > 0) {
            scrollRef.current?.scrollTo({ x: index * w, animated });
          }
          if (!animated) {
            pagerPosition.setValue(0);
            pagerOffset.setValue(index);
          }
        },
      }),
      [pagerOffset, pagerPosition]
    );

    const handleScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const w = frameWidthRef.current;
      if (w <= 0) return;
      const ratio = Math.max(0, Math.min(1, e.nativeEvent.contentOffset.x / w));
      pagerPosition.setValue(0);
      pagerOffset.setValue(ratio);
    };

    const syncPage = (offsetX: number) => {
      const w = frameWidthRef.current;
      if (w <= 0) return;
      const idx = Math.round(offsetX / w) === 1 ? 1 : 0;
      if (idx !== pageRef.current) {
        pageRef.current = idx;
      }
      onPageSelected(idx);
    };

    return (
      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        bounces={false}
        showsHorizontalScrollIndicator={false}
        directionalLockEnabled
        nestedScrollEnabled
        scrollEventThrottle={16}
        scrollEnabled={scrollEnabled}
        keyboardShouldPersistTaps="handled"
        onScroll={handleScroll}
        onMomentumScrollEnd={(e) => syncPage(e.nativeEvent.contentOffset.x)}
        onScrollEndDrag={(e) => {
          if (
            !e.nativeEvent.velocity ||
            Math.abs(e.nativeEvent.velocity.x) < 0.05
          ) {
            syncPage(e.nativeEvent.contentOffset.x);
          }
        }}
        style={styles.pager}
      >
        <View style={[styles.page, { width: frameWidth }]}>{pages[0]}</View>
        <View style={[styles.page, { width: frameWidth }]}>{pages[1]}</View>
      </ScrollView>
    );
  }
);

const styles = StyleSheet.create({
  pager: {
    flex: 1,
  },
  page: {
    height: '100%',
  },
});
