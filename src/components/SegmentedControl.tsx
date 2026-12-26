import React, { useState } from 'react';
import {
  LayoutChangeEvent,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import {
  AppIcon,
  AppIconName,
  GlassSurface,
  SlidingLens,
  mineralInk,
  radii,
} from '../ui';
import * as haptics from '../utils/haptics';

export interface SegmentedOption<T extends string> {
  key: T;
  label: string;
  icon?: AppIconName;
  iconColor?: string;
  dotColor?: string;
}

interface SegmentedControlProps<T extends string> {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
}

const TRACK_PADDING = 3.5;

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
}: SegmentedControlProps<T>) {
  const [trackWidth, setTrackWidth] = useState(0);
  const selectedIndex = Math.max(
    0,
    options.findIndex((opt) => opt.key === value)
  );

  const handleLayout = (e: LayoutChangeEvent) => {
    setTrackWidth(e.nativeEvent.layout.width);
  };

  return (
    <GlassSurface
      variant="recessed"
      radius={radii.md}
      onLayout={handleLayout}
      contentStyle={styles.trackContent}
    >
      <SlidingLens
        count={options.length}
        selectedIndex={selectedIndex}
        trackWidth={trackWidth}
        padding={TRACK_PADDING}
        radius={11.5}
        variant="segment"
      />

      {options.map((opt) => {
        const active = opt.key === value;
        const resolvedIconColor = active
          ? opt.iconColor ?? mineralInk.primary
          : mineralInk.tertiary;
        return (
          <Pressable
            key={opt.key}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            onPress={() => {
              if (!active) {
                haptics.selection();
                onChange(opt.key);
              }
            }}
            style={styles.segment}
          >
            {opt.icon ? (
              <AppIcon
                name={opt.icon}
                size={13.5}
                color={resolvedIconColor}
                active={active}
              />
            ) : opt.dotColor ? (
              <View
                style={[
                  styles.dot,
                  {
                    backgroundColor: opt.dotColor,
                    opacity: active ? 1 : 0.48,
                  },
                ]}
              />
            ) : null}
            <Text
              numberOfLines={1}
              style={[styles.label, active && styles.labelActive]}
            >
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </GlassSurface>
  );
}

const styles = StyleSheet.create({
  trackContent: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: TRACK_PADDING,
    position: 'relative',
    minHeight: 42,
  },
  segment: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4.5,
    paddingVertical: 8,
    zIndex: 1,
    ...(Platform.OS === 'web'
      ? ({ outlineStyle: 'none' } as unknown as ViewStyle)
      : null),
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  label: {
    fontSize: 12,
    fontWeight: '500',
    color: mineralInk.secondary,
  },
  labelActive: {
    fontWeight: '600',
    color: mineralInk.primary,
  },
});
