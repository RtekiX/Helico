import React, { useImperativeHandle, useMemo, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import PagerView from 'react-native-pager-view';
import type { TabPagerHandle, TabPagerProps } from './TabPager.types';

const AnimatedPagerView = Animated.createAnimatedComponent(PagerView);

export const TabPager = React.forwardRef<TabPagerHandle, TabPagerProps>(
  function TabPager(
    {
      initialPage = 0,
      scrollEnabled = true,
      pagerPosition,
      pagerOffset,
      onPageSelected,
      pages,
    },
    ref
  ) {
    const pagerRef = useRef<PagerView | null>(null);

    useImperativeHandle(
      ref,
      () => ({
        setPage(index: number, animated = true) {
          if (animated) {
            pagerRef.current?.setPage(index);
          } else {
            pagerRef.current?.setPageWithoutAnimation(index);
          }
        },
      }),
      []
    );

    const onPageScroll = useMemo(
      () =>
        Animated.event(
          [
            {
              nativeEvent: {
                position: pagerPosition,
                offset: pagerOffset,
              },
            },
          ],
          { useNativeDriver: true }
        ),
      [pagerOffset, pagerPosition]
    );

    return (
      <AnimatedPagerView
        ref={pagerRef}
        style={styles.pager}
        initialPage={initialPage}
        offscreenPageLimit={1}
        overScrollMode="never"
        scrollEnabled={scrollEnabled}
        onPageScroll={onPageScroll}
        onPageSelected={(e) => onPageSelected(e.nativeEvent.position)}
      >
        <View key="plan" style={styles.page} collapsable={false}>
          {pages[0]}
        </View>
        <View key="memories" style={styles.page} collapsable={false}>
          {pages[1]}
        </View>
      </AnimatedPagerView>
    );
  }
);

const styles = StyleSheet.create({
  pager: {
    flex: 1,
  },
  page: {
    flex: 1,
  },
});
