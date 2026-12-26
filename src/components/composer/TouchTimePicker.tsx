import React, { useState } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import {
  AppIcon,
  mineralCanvas,
  mineralGlaze,
  mineralInk,
  radii,
} from '../../ui';
import { EventCategory } from '../../types/event';
import { getTimeRoleLabels } from '../../utils/date';
import * as haptics from '../../utils/haptics';

type TimeRole = 'open' | 'start';

const HOUR_ROWS = [
  [8, 9, 10, 11, 12, 13, 14],
  [15, 16, 17, 18, 19, 20, 21],
];
const MINUTES = [0, 15, 30, 45];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function parseHHmm(val: string): { h: number; m: number } | null {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(val.trim());
  if (!m) return null;
  return { h: Number(m[1]), m: Number(m[2]) };
}

function shiftMinutes(val: string, delta: number): string {
  const p = parseHHmm(val) ?? { h: 18, m: 0 };
  const total = Math.max(0, Math.min(23 * 60 + 59, p.h * 60 + p.m + delta));
  return `${pad2(Math.floor(total / 60))}:${pad2(total % 60)}`;
}

interface TouchTimePickerProps {
  openTime: string;
  startTime: string;
  category?: EventCategory;
  onChangeOpen: (v: string) => void;
  onChangeStart: (v: string) => void;
}

/**
 * Zero-typing Japan Live/Expo touch time picker:
 * - Default active slot = 'start' (开演) so users naturally tap start then 1-tap "-1h / -30m" open pairing.
 * - Permanently labeled 开场 / 开演 slots with individual clear buttons.
 * - 08..21 (2×7) hour grid covers early Comiket/merch & evening concerts.
 * - Zero TextInput / zero keyboard popup / zero 390px overflow.
 */
export const TouchTimePicker = React.memo(function TouchTimePicker({
  openTime,
  startTime,
  category = 'live',
  onChangeOpen,
  onChangeStart,
}: TouchTimePickerProps) {
  const [role, setRole] = useState<TimeRole>('start');
  const { openLabel, startLabel } = getTimeRoleLabels(category);

  const activeVal = role === 'open' ? openTime : startTime;
  const activeParsed = parseHHmm(activeVal);
  const setActiveVal = role === 'open' ? onChangeOpen : onChangeStart;

  const handleSelectHour = (h: number) => {
    haptics.selection();
    const m = activeParsed ? activeParsed.m : 0;
    setActiveVal(`${pad2(h)}:${pad2(m)}`);
  };

  const handleSelectMinute = (m: number) => {
    haptics.selection();
    const h = activeParsed ? activeParsed.h : role === 'open' ? 17 : 18;
    setActiveVal(`${pad2(h)}:${pad2(m)}`);
  };

  const handleStep = (delta: number) => {
    haptics.selection();
    setActiveVal(shiftMinutes(activeVal || (role === 'open' ? '17:00' : '18:00'), delta));
  };

  const showOpenPairing = Boolean(startTime && !openTime);
  const openMinus60 = showOpenPairing ? shiftMinutes(startTime, -60) : '';
  const openMinus30 = showOpenPairing ? shiftMinutes(startTime, -30) : '';

  const isInverted = Boolean(openTime && startTime && openTime > startTime);

  return (
    <View style={styles.wrap}>
      {/* Dual permanently labeled slots (minWidth: 0 prevents Web flex overflow) */}
      <View style={styles.slotRow}>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            haptics.selection();
            setRole('open');
          }}
          style={[styles.slot, role === 'open' && styles.slotActive]}
        >
          <View style={styles.slotTextCol}>
            <Text
              style={[
                styles.slotLabel,
                role === 'open' && styles.slotLabelActive,
              ]}
            >
              {openLabel}
            </Text>
            <Text
              style={[
                styles.slotValue,
                !openTime && styles.slotPlaceholder,
                role === 'open' && styles.slotValueActive,
              ]}
            >
              {openTime || '--:--'}
            </Text>
          </View>
          {openTime ? (
            <Pressable
              hitSlop={8}
              accessibilityLabel={`清除${openLabel}时间`}
              onPress={(e) => {
                e.stopPropagation();
                haptics.selection();
                onChangeOpen('');
              }}
              style={styles.clearBtn}
            >
              <AppIcon
                name="close"
                size={11}
                color={
                  role === 'open'
                    ? 'rgba(255,255,255,0.8)'
                    : mineralInk.tertiary
                }
              />
            </Pressable>
          ) : null}
        </Pressable>

        <Pressable
          accessibilityRole="button"
          onPress={() => {
            haptics.selection();
            setRole('start');
          }}
          style={[styles.slot, role === 'start' && styles.slotActive]}
        >
          <View style={styles.slotTextCol}>
            <Text
              style={[
                styles.slotLabel,
                role === 'start' && styles.slotLabelActive,
              ]}
            >
              {startLabel}
            </Text>
            <Text
              style={[
                styles.slotValue,
                !startTime && styles.slotPlaceholder,
                role === 'start' && styles.slotValueActive,
              ]}
            >
              {startTime || '--:--'}
            </Text>
          </View>
          {startTime ? (
            <Pressable
              hitSlop={8}
              accessibilityLabel={`清除${startLabel}时间`}
              onPress={(e) => {
                e.stopPropagation();
                haptics.selection();
                onChangeStart('');
              }}
              style={styles.clearBtn}
            >
              <AppIcon
                name="close"
                size={11}
                color={
                  role === 'start'
                    ? 'rgba(255,255,255,0.8)'
                    : mineralInk.tertiary
                }
              />
            </Pressable>
          ) : null}
        </Pressable>
      </View>

      {/* Japan Live smart open-time pairing */}
      {showOpenPairing ? (
        <View style={styles.pairRow}>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              haptics.selection();
              onChangeOpen(openMinus60);
            }}
            style={styles.pairChip}
          >
            <Text style={styles.pairChipText}>
              {openLabel} -1h ({openMinus60})
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              haptics.selection();
              onChangeOpen(openMinus30);
            }}
            style={styles.pairChip}
          >
            <Text style={styles.pairChipText}>
              {openLabel} -30m ({openMinus30})
            </Text>
          </Pressable>
        </View>
      ) : isInverted ? (
        <View style={styles.warnRow}>
          <Text style={styles.warnText}>{openLabel}晚于{startLabel}</Text>
          <Pressable
            onPress={() => {
              haptics.selection();
              onChangeOpen(startTime);
              onChangeStart(openTime);
            }}
            style={styles.swapChip}
          >
            <Text style={styles.swapText}>互换</Text>
          </Pressable>
        </View>
      ) : null}

      {/* 08–21 Hour Grid (strict symmetrical 2×7 rows on every width) */}
      <View style={styles.hourGrid}>
        {HOUR_ROWS.map((row, rowIdx) => (
          <View key={rowIdx} style={styles.hourRow}>
            {row.map((h) => {
              const active = activeParsed?.h === h;
              return (
                <Pressable
                  key={h}
                  accessibilityRole="button"
                  onPress={() => handleSelectHour(h)}
                  style={[styles.hourCell, active && styles.hourCellActive]}
                >
                  <Text
                    style={[styles.hourText, active && styles.hourTextActive]}
                  >
                    {pad2(h)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>

      {/* Minutes + ±5m fine stepper */}
      <View style={styles.minuteRow}>
        {MINUTES.map((m) => {
          const active = activeParsed?.m === m;
          return (
            <Pressable
              key={m}
              accessibilityRole="button"
              onPress={() => handleSelectMinute(m)}
              style={[styles.minChip, active && styles.minChipActive]}
            >
              <Text style={[styles.minText, active && styles.minTextActive]}>
                :{pad2(m)}
              </Text>
            </Pressable>
          );
        })}

        <View style={styles.stepGroup}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="减少5分钟"
            onPress={() => handleStep(-5)}
            style={styles.stepBtn}
          >
            <Text style={styles.stepText}>-5</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="增加5分钟"
            onPress={() => handleStep(5)}
            style={styles.stepBtn}
          >
            <Text style={styles.stepText}>+5</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: {
    gap: 10,
  },
  slotRow: {
    flexDirection: 'row',
    gap: 8,
  },
  slot: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: mineralCanvas.recessedOnWhite,
    borderRadius: radii.sm,
    paddingHorizontal: 12,
    paddingVertical: 8,
    ...(Platform.OS === 'web'
      ? ({ outlineStyle: 'none' } as unknown as ViewStyle)
      : null),
  },
  slotActive: {
    backgroundColor: mineralGlaze.obsidianAction,
  },
  slotTextCol: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  slotLabel: {
    fontSize: 10.5,
    fontWeight: '600',
    color: mineralInk.tertiary,
  },
  slotLabelActive: {
    color: 'rgba(255, 255, 255, 0.72)',
  },
  slotValue: {
    fontSize: 15,
    fontWeight: '700',
    color: mineralInk.primary,
    fontVariant: ['tabular-nums'],
  },
  slotPlaceholder: {
    color: mineralInk.placeholder,
    fontWeight: '500',
  },
  slotValueActive: {
    color: mineralInk.onDarkPrimary,
  },
  clearBtn: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  pairRow: {
    flexDirection: 'row',
    gap: 8,
  },
  pairChip: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    paddingVertical: 6.5,
    paddingHorizontal: 8,
    borderRadius: radii.pill,
    backgroundColor: mineralGlaze.indigoBg,
    ...(Platform.OS === 'web'
      ? ({ outlineStyle: 'none' } as unknown as ViewStyle)
      : null),
  },
  pairChipText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: mineralGlaze.indigoInk,
    fontVariant: ['tabular-nums'],
  },
  warnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: mineralGlaze.cinnabarWash,
    borderRadius: radii.sm,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  warnText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: mineralGlaze.cinnabar,
  },
  swapChip: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: radii.pill,
    backgroundColor: mineralCanvas.surfacePure,
  },
  swapText: {
    fontSize: 11,
    fontWeight: '600',
    color: mineralGlaze.cinnabar,
  },
  hourGrid: {
    gap: 5,
  },
  hourRow: {
    flexDirection: 'row',
    gap: 5,
  },
  hourCell: {
    flex: 1,
    minWidth: 0,
    height: 34,
    borderRadius: 10,
    backgroundColor: mineralCanvas.recessedOnWhite,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web'
      ? ({ outlineStyle: 'none' } as unknown as ViewStyle)
      : null),
  },
  hourCellActive: {
    backgroundColor: mineralGlaze.obsidianAction,
  },
  hourText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: mineralInk.primary,
    fontVariant: ['tabular-nums'],
  },
  hourTextActive: {
    color: mineralInk.onDarkPrimary,
  },
  minuteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  minChip: {
    flex: 1,
    minWidth: 0,
    height: 34,
    borderRadius: 10,
    backgroundColor: mineralCanvas.recessedOnWhite,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web'
      ? ({ outlineStyle: 'none' } as unknown as ViewStyle)
      : null),
  },
  minChipActive: {
    backgroundColor: mineralGlaze.obsidianAction,
  },
  minText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: mineralInk.primary,
    fontVariant: ['tabular-nums'],
  },
  minTextActive: {
    color: mineralInk.onDarkPrimary,
  },
  stepGroup: {
    flexDirection: 'row',
    gap: 4,
    flexShrink: 0,
  },
  stepBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: mineralCanvas.recessedOnSheet,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web'
      ? ({ outlineStyle: 'none' } as unknown as ViewStyle)
      : null),
  },
  stepText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: mineralInk.secondary,
    fontVariant: ['tabular-nums'],
  },
});
