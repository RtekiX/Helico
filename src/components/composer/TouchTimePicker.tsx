import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AppIcon, noOutline, soraFonts, soraRadius, useSoraTheme } from '../../ui';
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

export const TouchTimePicker = React.memo(function TouchTimePicker({
  openTime,
  startTime,
  category = 'live',
  onChangeOpen,
  onChangeStart,
}: TouchTimePickerProps) {
  const { theme } = useSoraTheme();
  const c = theme.color;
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
      <View style={styles.slotRow}>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            haptics.selection();
            setRole('open');
          }}
          style={[
            styles.slot,
            {
              backgroundColor:
                role === 'open' ? c.bg.action.strong : c.bg.layer.raisedSolid,
            },
          ]}
        >
          <View style={styles.slotTextCol}>
            <Text
              style={[
                styles.slotLabel,
                { color: role === 'open' ? c.text.onPrimary : c.text.tertiary },
              ]}
            >
              {openLabel}
            </Text>
            <Text
              style={[
                styles.slotValue,
                {
                  color:
                    role === 'open'
                      ? c.text.onPrimary
                      : openTime
                        ? c.text.primary
                        : c.text.disabled,
                },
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
                size={12}
                color={role === 'open' ? c.text.onPrimary : c.icon.muted}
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
          style={[
            styles.slot,
            {
              backgroundColor:
                role === 'start' ? c.bg.action.strong : c.bg.layer.raisedSolid,
            },
          ]}
        >
          <View style={styles.slotTextCol}>
            <Text
              style={[
                styles.slotLabel,
                { color: role === 'start' ? c.text.onPrimary : c.text.tertiary },
              ]}
            >
              {startLabel}
            </Text>
            <Text
              style={[
                styles.slotValue,
                {
                  color:
                    role === 'start'
                      ? c.text.onPrimary
                      : startTime
                        ? c.text.primary
                        : c.text.disabled,
                },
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
                size={12}
                color={role === 'start' ? c.text.onPrimary : c.icon.muted}
              />
            </Pressable>
          ) : null}
        </Pressable>
      </View>

      {showOpenPairing ? (
        <View style={styles.pairRow}>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              haptics.selection();
              onChangeOpen(openMinus60);
            }}
            style={[styles.pairChip, { backgroundColor: theme.semanticSoft.accent }]}
          >
            <Text style={[styles.pairChipText, { color: c.semantic.accent }]}>
              {`${openLabel} -1h  ${openMinus60}`}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              haptics.selection();
              onChangeOpen(openMinus30);
            }}
            style={[styles.pairChip, { backgroundColor: theme.semanticSoft.accent }]}
          >
            <Text style={[styles.pairChipText, { color: c.semantic.accent }]}>
              {`${openLabel} -30m  ${openMinus30}`}
            </Text>
          </Pressable>
        </View>
      ) : isInverted ? (
        <View style={[styles.warnRow, { backgroundColor: theme.semanticSoft.danger }]}>
          <Text style={[styles.warnText, { color: c.semantic.danger }]}>
            {`${openLabel}晚于${startLabel}`}
          </Text>
          <Pressable
            onPress={() => {
              haptics.selection();
              onChangeOpen(startTime);
              onChangeStart(openTime);
            }}
            style={[styles.swapChip, { backgroundColor: c.bg.surface.elevated }]}
          >
            <Text style={[styles.swapText, { color: c.semantic.danger }]}>互换</Text>
          </Pressable>
        </View>
      ) : null}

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
                  style={[
                    styles.hourCell,
                    {
                      backgroundColor: active
                        ? c.bg.action.strong
                        : c.bg.layer.raisedSolid,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.hourText,
                      { color: active ? c.text.onPrimary : c.text.primary },
                    ]}
                  >
                    {pad2(h)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>

      <View style={styles.minuteRow}>
        {MINUTES.map((m) => {
          const active = activeParsed?.m === m;
          return (
            <Pressable
              key={m}
              accessibilityRole="button"
              onPress={() => handleSelectMinute(m)}
              style={[
                styles.minChip,
                {
                  backgroundColor: active
                    ? c.bg.action.strong
                    : c.bg.layer.raisedSolid,
                },
              ]}
            >
              <Text
                style={[
                  styles.minText,
                  { color: active ? c.text.onPrimary : c.text.primary },
                ]}
              >
                {`:${pad2(m)}`}
              </Text>
            </Pressable>
          );
        })}

        <View style={styles.stepGroup}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="减少5分钟"
            onPress={() => handleStep(-5)}
            style={[styles.stepBtn, { backgroundColor: c.bg.layer.raisedSolid }]}
          >
            <Text style={[styles.stepText, { color: c.text.secondary }]}>-5</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="增加5分钟"
            onPress={() => handleStep(5)}
            style={[styles.stepBtn, { backgroundColor: c.bg.layer.raisedSolid }]}
          >
            <Text style={[styles.stepText, { color: c.text.secondary }]}>+5</Text>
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
    gap: 10,
  },
  slot: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: soraRadius.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    ...noOutline,
  },
  slotTextCol: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  slotLabel: {
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 12,
    lineHeight: 16,
  },
  slotValue: {
    fontFamily: soraFonts.monoSemiBold,
    fontSize: 17,
    lineHeight: 21,
    fontVariant: ['tabular-nums'],
  },
  clearBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  pairRow: {
    flexDirection: 'row',
    gap: 10,
  },
  pairChip: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: soraRadius.full,
    ...noOutline,
  },
  pairChipText: {
    fontFamily: soraFonts.monoSemiBold,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  warnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: soraRadius.sm,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  warnText: {
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 12,
  },
  swapChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: soraRadius.full,
  },
  swapText: {
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 12,
  },
  hourGrid: {
    gap: 6,
  },
  hourRow: {
    flexDirection: 'row',
    gap: 6,
  },
  hourCell: {
    flex: 1,
    minWidth: 0,
    height: 36,
    borderRadius: soraRadius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    ...noOutline,
  },
  hourText: {
    fontFamily: soraFonts.monoSemiBold,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  minuteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  minChip: {
    flex: 1,
    minWidth: 0,
    height: 36,
    borderRadius: soraRadius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    ...noOutline,
  },
  minText: {
    fontFamily: soraFonts.monoSemiBold,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  stepGroup: {
    flexDirection: 'row',
    gap: 6,
    flexShrink: 0,
  },
  stepBtn: {
    width: 36,
    height: 36,
    borderRadius: soraRadius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    ...noOutline,
  },
  stepText: {
    fontFamily: soraFonts.monoSemiBold,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
});
