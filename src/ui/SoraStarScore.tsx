import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  soraAccent,
  soraCanvas,
  soraFonts,
  soraInk,
  soraSemantics,
} from '../theme/soraori';

interface SoraStarScoreProps {
  /** 12-length array of show counts for months 01..12 */
  monthlyCounts: number[];
  /** 1-indexed months that contain a consecutive run (<= 3 days) */
  runMonths?: number[];
  /** 1-indexed peak month(s) */
  peakMonths?: number[];
  /** Optional whisper badge rendered beside the tallest peak star (e.g. `×3`) */
  peakBadge?: string;
  dark?: boolean;
  compact?: boolean;
}

/**
 * 「星譜 · Star-Score」
 * Universal 12-month geometric constellation rhythm strip.
 * Zero prose, instant cross-lingual legibility across Yearbook & Poster.
 */
export function SoraStarScore({
  monthlyCounts,
  runMonths = [],
  peakMonths = [],
  peakBadge,
  dark = false,
  compact = false,
}: SoraStarScoreProps) {
  const runSet = new Set(runMonths);
  const peakSet = new Set(peakMonths);
  const maxDots = Math.min(5, Math.max(3, ...monthlyCounts, 1));
  const dotSize = compact ? 5 : 6;
  const stepGap = compact ? 4 : 5;
  const trackHeight = maxDots * dotSize + (maxDots - 1) * stepGap + 14;

  const accent = dark ? soraAccent.irisLuminous : soraAccent.irisPrimary;
  const activeDot = dark ? 'rgba(232, 241, 252, 0.86)' : soraInk.cedarSlate;
  const restDot = dark ? 'rgba(206, 222, 245, 0.14)' : soraCanvas.silverHairline;
  const axisMuted = dark ? 'rgba(196, 214, 236, 0.48)' : soraInk.cedarMist;
  const axisActive = dark ? soraInk.stageSecondary : soraInk.cedarInk;
  const baselineColor = dark
    ? 'rgba(206, 222, 245, 0.14)'
    : soraCanvas.silverHairline;
  const threadColor = dark
    ? 'rgba(158, 143, 255, 0.54)'
    : 'rgba(95, 78, 148, 0.42)';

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
                <View
                  style={[
                    styles.restTick,
                    { backgroundColor: restDot },
                  ]}
                />
              ) : (
                <View style={styles.stackWrap}>
                  {isPeak && peakBadge ? (
                    <Text
                      style={[
                        styles.peakBadge,
                        { color: soraInk.cedarMist },
                        dark && { color: soraInk.stageTertiary },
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
                                backgroundColor: isTopPeak
                                  ? soraSemantics.amber.dot
                                  : dotColor,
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
                compact ? styles.axisLabelCompact : styles.axisLabel,
                {
                  color: isAccent
                    ? accent
                    : count > 0
                      ? axisActive
                      : axisMuted,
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
    top: -13,
    left: -10,
    right: -10,
    textAlign: 'center',
    fontFamily: soraFonts.monoMedium,
    fontSize: 9.5,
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
    marginTop: 5,
  },
  axisLabel: {
    flex: 1,
    textAlign: 'center',
    fontFamily: soraFonts.monoMedium,
    fontSize: 10,
    fontVariant: ['tabular-nums'],
  },
  axisLabelCompact: {
    flex: 1,
    textAlign: 'center',
    fontFamily: soraFonts.monoRegular,
    fontSize: 9,
    fontVariant: ['tabular-nums'],
  },
});
