import React, { useState } from 'react';
import {
  LayoutChangeEvent,
  Platform,
  Pressable,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AppIcon,
  GlassIconButton,
  GlassSurface,
  SlidingLens,
  soraRadius,
  useSoraTheme,
} from '../ui';
import type { AnimatedProgressValue } from '../ui/SlidingLens';

export type TabKey = 'plan' | 'memories';

interface TabBarProps {
  activeTab: TabKey;
  onSelectTab: (tab: TabKey) => void;
  onAddPress: () => void;
  blurDisabled?: boolean;
  tabProgress?: AnimatedProgressValue;
}

const ISLAND_PAD = 5;

function toRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function TabBar({
  activeTab,
  onSelectTab,
  onAddPress,
  blurDisabled = false,
  tabProgress,
}: TabBarProps) {
  const { theme } = useSoraTheme();
  const c = theme.color;
  const insets = useSafeAreaInsets();
  const bottomOffset = Math.max(insets.bottom, 12) + 10;

  const [islandWidth, setIslandWidth] = useState(0);
  const selectedIndex = activeTab === 'plan' ? 0 : 1;

  const handleLayout = (e: LayoutChangeEvent) => {
    setIslandWidth(e.nativeEvent.layout.width);
  };

  const baseHex = c.bg.surface.base;

  return (
    <>
      <LinearGradient
        colors={[
          toRgba(baseHex, 0),
          toRgba(baseHex, 0.78),
          toRgba(baseHex, 0.96),
          toRgba(baseHex, 1),
        ]}
        locations={[0, 0.38, 0.76, 1]}
        pointerEvents="none"
        style={[styles.fogScrim, { height: 120 + insets.bottom }]}
      />

      <View
        pointerEvents="box-none"
        style={[styles.dockWrap, { bottom: bottomOffset }]}
      >
        <GlassSurface
          variant="floating"
          radius={soraRadius.full}
          disableBlur={blurDisabled}
          onLayout={handleLayout}
          style={styles.island}
          contentStyle={styles.islandContent}
        >
          <SlidingLens
            count={2}
            selectedIndex={selectedIndex}
            trackWidth={islandWidth}
            padding={ISLAND_PAD}
            radius={soraRadius.full}
            variant="dock"
            progress={tabProgress}
          />

          <Pressable
            accessibilityRole="tab"
            accessibilityLabel="计划"
            accessibilityState={{ selected: activeTab === 'plan' }}
            onPress={() => {
              if (activeTab !== 'plan') {
                onSelectTab('plan');
              }
            }}
            style={styles.tabItem}
          >
            <AppIcon
              name="plan"
              size={22}
              color={
                activeTab === 'plan' ? c.text.primary : c.icon.muted
              }
              active={activeTab === 'plan'}
              animatePop
            />
          </Pressable>

          <Pressable
            accessibilityRole="tab"
            accessibilityLabel="足迹"
            accessibilityState={{ selected: activeTab === 'memories' }}
            onPress={() => {
              if (activeTab !== 'memories') {
                onSelectTab('memories');
              }
            }}
            style={styles.tabItem}
          >
            <AppIcon
              name="memories"
              size={22}
              color={
                activeTab === 'memories' ? c.semantic.accent : c.icon.muted
              }
              duotoneColor={c.semantic.accent}
              active={activeTab === 'memories'}
              animatePop
            />
          </Pressable>
        </GlassSurface>

        <GlassIconButton
          variant="obsidian"
          icon="plus"
          size={56}
          iconSize={23}
          onPress={onAddPress}
          accessibilityLabel="新增活动"
        />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  fogScrim: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
  dockWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  island: {
    width: 144,
    height: 56,
  },
  islandContent: {
    flex: 1,
    padding: ISLAND_PAD,
    flexDirection: 'row',
    alignItems: 'center',
    position: 'relative',
  },
  tabItem: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
    ...(Platform.OS === 'web'
      ? ({ outlineStyle: 'none' } as unknown as ViewStyle)
      : null),
  },
});
