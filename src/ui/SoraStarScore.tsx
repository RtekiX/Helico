import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { soraFixedStage, soraFonts } from '../theme/v8/tokens';
import { useSoraTheme } from '../theme/v8/ThemeContext';

interface SoraStarScoreProps {
  monthlyCounts: number[];
  runMonths?: number[];
  peakMonths?: number[];
  peakBadge?: string;
  dark?: boolean;
  compact?: boolean;
}

/**
 * 12-month geometric constellation rhythm strip.
 * Uses label.sm (11pt) pure-digit axis labels and APCA-safe tertiary ink.
 */
export function SoraStarScore({
  monthlyCounts,
  runMonths = [],
  peakMonths = [],
  peakBadge,
  dark = false,
  compact = false,
}: SoraStarScoreProps) {
  const { theme } = useSoraTheme();
  const c = theme.color;

  const runSet = new Set(runMonths);
  const peakSet = new Set(peakMonths);
  const maxDots = Math.min(5, Math.max(3, ...monthlyCounts, 1));
  const dotSize = compact ? 5 : 6;
  const stepGap = compact ? 4 : 5;
  const trackHeight = maxDots * dotSize + (maxDots - 1) * stepGap + 18;

  const accent = dark ? soraFixedStage.accentLuminous : c.semantic.accent;
  const peakColor = accent;
  const activeDot = dark ? soraFixedStage.inkSecondary : c.text.secondary;
  const restDot = dark
    ? 'rgba(218, 235, 255, 0.16)'
    : c.divider.hairline.strong;
  const axisMuted = dark ? soraFixedStage.inkTertiary : c.text.tertiary;
  const axisActive = dark ? soraFixedStage.inkPrimary : c.text.primary;
  const baselineColor = dark
    ? soraFixedStage.hairline
    : c.divider.hairline.subtle;
  const threadColor = dark
    ? 'rgba(214, 198, 254, 0.48)'
    : 'rgba(91, 66, 155, 0.42)';

  return (
    <View style={styles.wrap}>
      <View style={[styles.grid, { height: trackHeight }]}>
        {Array.from({ length: 12 }, (_, idx) => {
          const monthNum = idx + 1;
          const count = monthlyCounts[idx] ?? 0;
          const isRun = runSet.has(monthNum);
          const isPeak = peakSet.has(monthNum) && count >= 2;
          const dotColor = isPeak || isRun ? accent : activeDot;
          const renderedDots = Math.min(count, maxDots);

          return (
            <View key={monthNum} style={styles.col}>
              {count === 0 ? (
                <View style={[styles.restTick, { backgroundColor: restDot }]} />
              ) : (
                <View style={styles.stackWrap}>
                  {isPeak && peakBadge ? (
                    <Text
                      style={[
                        styles.peakBadge,
                        { color: dark ? soraFixedStage.inkTertiary : c.text.tertiary },
                      ]}
                    >
                      {peakBadge}
                    </Text>
                  ) : null}
                  {isRun && renderedDots >= 2 ? (
                    <View
                      style={[
                        styles.thread,
                        {
                          backgroundColor: threadColor,
                          height: (renderedDots - 1) * (dotSize + stepGap),
                        },
                      ]}
                    />
                  ) : null}
                  {Array.from({ length: renderedDots }, (__, dIdx) => {
                    const isTopPeak = isPeak && dIdx === 0;
                    return (
                      <View
                        key={dIdx}
                        style={[
                          styles.dot,
                          isRun || isTopPeak
                            ? {
                                width: dotSize,
                                height: dotSize,
                                borderRadius: 1.5,
                                transform: [{ rotate: '45deg' }],
                                backgroundColor: isTopPeak ? peakColor : dotColor,
                              }
                            : {
                                width: dotSize,
                                height: dotSize,
                                borderRadius: dotSize / 2,
                                backgroundColor: dotColor,
                              },
                          dIdx > 0 && { marginTop: stepGap },
                        ]}
                      />
                    );
                  })}
                </View>
              )}
            </View>
          );
        })}
      </View>

      <View style={[styles.baseline, { backgroundColor: baselineColor }]} />

      <View style={styles.axisRow}>
        {Array.from({ length: 12 }, (_, idx) => {
          const monthNum = idx + 1;
          const count = monthlyCounts[idx] ?? 0;
          const isAccent = (peakSet.has(monthNum) && count >= 2) || runSet.has(monthNum);
          return (
            <Text
              key={monthNum}
              style={[
                styles.axisLabel,
                {
                  color: isAccent ? accent : count > 0 ? axisActive : axisMuted,
                  fontFamily: isAccent ? soraFonts.monoSemiBold : soraFonts.monoRegular,
                },
              ]}
            >
              {String(monthNum).padStart(2, '0')}
            </Text>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
  },
  grid: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingBottom: 6,
  },
  col: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  stackWrap: {
    alignItems: 'center',
    justifyContent: 'flex-end',
    position: 'relative',
  },
  peakBadge: {
    position: 'absolute',
    top: -16,
    left: -12,
    right: -12,
    textAlign: 'center',
    fontFamily: soraFonts.monoSemiBold,
    fontSize: 11,
    fontVariant: ['tabular-nums'],
  },
  thread: {
    position: 'absolute',
    width: 1.4,
    bottom: 2.5,
  },
  dot: {
    zIndex: 1,
  },
  restTick: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
    marginBottom: 1.5,
  },
  baseline: {
    width: '100%',
    height: StyleSheet.hairlineWidth,
  },
  axisRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  axisLabel: {
    flex: 1,
    textAlign: 'center',
    fontSize: 11,
    fontVariant: ['tabular-nums'],
  },
});
