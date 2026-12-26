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
  SoraStarMark,
  mineralInk,
  radii,
  soraAccent,
  soraCanvas,
} from '../ui';
import * as haptics from '../utils/haptics';

export type TabKey = 'plan' | 'memories';

interface TabBarProps {
  activeTab: TabKey;
  onSelectTab: (tab: TabKey) => void;
  onAddPress: () => void;
  blurDisabled?: boolean;
}

const ISLAND_PAD = 5;

export function TabBar({
  activeTab,
  onSelectTab,
  onAddPress,
  blurDisabled = false,
}: TabBarProps) {
  const insets = useSafeAreaInsets();
  const bottomOffset = Math.max(insets.bottom, 12) + 10;

  const [islandWidth, setIslandWidth] = useState(0);
  const selectedIndex = activeTab === 'plan' ? 0 : 1;

  const handleLayout = (e: LayoutChangeEvent) => {
    setIslandWidth(e.nativeEvent.layout.width);
  };

  return (
    <>
      <LinearGradient
        colors={[
          'rgba(244, 247, 251, 0)',
          'rgba(244, 247, 251, 0.78)',
          'rgba(244, 247, 251, 0.96)',
          'rgba(244, 247, 251, 1)',
        ]}
        locations={[0, 0.38, 0.76, 1]}
        pointerEvents="none"
        style={[styles.fogScrim, { height: 128 + insets.bottom }]}
      />

      <View
        pointerEvents="box-none"
        style={[styles.dockWrap, { bottom: bottomOffset }]}
      >
        <GlassSurface
          variant="floating"
          radius={radii.dock}
          blurIntensity={32}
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
            radius={23}
            variant="dock"
          />

          <Pressable
            accessibilityRole="tab"
            accessibilityLabel="计划"
            accessibilityState={{ selected: activeTab === 'plan' }}
            onPress={() => {
              if (activeTab !== 'plan') {
                haptics.selection();
                onSelectTab('plan');
              }
            }}
            style={styles.tabItem}
          >
            <AppIcon
              name="plan"
              size={22}
              color={
                activeTab === 'plan'
                  ? mineralInk.primary
                  : mineralInk.tertiary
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
                haptics.selection();
                onSelectTab('memories');
              }
            }}
            style={styles.tabItem}
          >
            <SoraStarMark
              size={20}
              color={
                activeTab === 'memories'
                  ? soraAccent.irisPrimary
                  : mineralInk.tertiary
              }
              centerColor={
                activeTab === 'memories'
                  ? '#D6A54B'
                  : soraCanvas.silverMetallic
              }
              strokeOnly={activeTab !== 'memories'}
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
