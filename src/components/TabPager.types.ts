import type React from 'react';
import type { Animated } from 'react-native';

export interface TabPagerHandle {
  setPage: (index: number, animated?: boolean) => void;
}

export interface TabPagerProps {
  initialPage?: number;
  scrollEnabled?: boolean;
  frameWidth: number;
  pagerPosition: Animated.Value;
  pagerOffset: Animated.Value;
  onPageSelected: (index: number) => void;
  pages: [React.ReactNode, React.ReactNode];
}
