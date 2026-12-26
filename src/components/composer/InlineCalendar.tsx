import React, { useMemo, useRef, useState } from 'react';
import {
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import {
  AppIcon,
  soraAccent,
  soraCanvas,
  soraFonts,
  soraInk,
  soraSemantics,
} from '../../ui';
import {
  buildMonthCalendar,
  datePartsToString,
  parseDateParts,
} from '../../utils/date';
import * as haptics from '../../utils/haptics';

const WEEKDAY_HEADERS = ['一', '二', '三', '四', '五', '六', '日'];
const SWIPE_THRESHOLD = 42;

interface InlineCalendarProps {
  value: string;
  todayStr: string;
  eventDates?: Set<string>;
  onSelect: (dateStr: string) => void;
}

/**
 * Soraori v7 Swipeable Inline Month Calendar:
 * - Zero todo shortcuts (no 今天 / 明天 / 本周六 / 下周六)
 * - Horizontal swipe left/right to page months smoothly
 * - Quick year/month grid jump for concert bookings months/years ahead
 * - Selected day = Iris Weave #5F4E94 circle; Today = micro-gold glint safely below numeral
 */
export const InlineCalendar = React.memo(function InlineCalendar({
  value,
  todayStr,
  eventDates,
  onSelect,
}: InlineCalendarProps) {
  const todayParts = parseDateParts(todayStr)!;
  const selectedParts = parseDateParts(value) ?? todayParts;

  const [viewYear, setViewYear] = useState(selectedParts.year);
  const [viewMonth, setViewMonth] = useState(selectedParts.month);
  const [ymPickerOpen, setYmPickerOpen] = useState(false);
  const [ymYearFilter, setYmYearFilter] = useState<number>(selectedParts.year);

  const cells = useMemo(
    () => buildMonthCalendar(viewYear, viewMonth),
    [viewYear, viewMonth]
  );

  const yearTabs = useMemo(
    () => [
      todayParts.year - 1,
      todayParts.year,
      todayParts.year + 1,
      todayParts.year + 2,
    ],
    [todayParts.year]
  );

  const shiftMonth = (delta: number) => {
    haptics.selection();
    setViewMonth((prevM) => {
      const next = prevM + delta;
      if (next < 1) {
        setViewYear((y) => y - 1);
        return 12;
      }
      if (next > 12) {
        setViewYear((y) => y + 1);
        return 1;
      }
      return next;
    });
  };

  const shiftMonthRef = useRef(shiftMonth);
  shiftMonthRef.current = shiftMonth;

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) =>
          Math.abs(g.dx) > 14 && Math.abs(g.dx) > Math.abs(g.dy) * 1.4,
        onPanResponderRelease: (_, g) => {
          if (g.dx <= -SWIPE_THRESHOLD) {
            shiftMonthRef.current(1);
          } else if (g.dx >= SWIPE_THRESHOLD) {
            shiftMonthRef.current(-1);
          }
        },
      }),
    []
  );

  const handlePickMonth = (y: number, m: number) => {
    haptics.selection();
    setViewYear(y);
    setViewMonth(m);
    setYmPickerOpen(false);
  };

  return (
    <View style={styles.wrap}>
      {/* Month header + swipe indicator dots */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="上个月"
            hitSlop={8}
            onPress={() => shiftMonth(-1)}
            style={styles.navOrb}
          >
            <View style={styles.flipLeft}>
              <AppIcon name="chevron-right" size={13} color={soraInk.cedarSlate} />
            </View>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="快速选择年月"
            onPress={() => {
              haptics.selection();
              setYmYearFilter(viewYear);
              setYmPickerOpen((prev) => !prev);
            }}
            style={styles.titlePill}
          >
            <Text style={styles.monthTitle}>
              {`${viewYear}年 ${viewMonth}月`}
            </Text>
            <AppIcon
              name={ymPickerOpen ? 'chevron-up' : 'chevron-down'}
              size={12}
              color={soraInk.cedarMist}
            />
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="下个月"
            hitSlop={8}
            onPress={() => shiftMonth(1)}
            style={styles.navOrb}
          >
            <AppIcon name="chevron-right" size={13} color={soraInk.cedarSlate} />
          </Pressable>
        </View>

        <View style={styles.pageDots}>
          <View style={styles.dotIdle} />
          <View style={styles.dotActive} />
          <View style={styles.dotIdle} />
        </View>
      </View>

      {ymPickerOpen ? (
        <View style={styles.ymPanel}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.yearRow}
          >
            {yearTabs.map((yr) => {
              const active = ymYearFilter === yr;
              return (
                <Pressable
                  key={yr}
                  onPress={() => {
                    haptics.selection();
                    setYmYearFilter(yr);
                  }}
                  style={[styles.yearPill, active && styles.yearPillActive]}
                >
                  <Text
                    style={[
                      styles.yearPillText,
                      active && styles.yearPillTextActive,
                    ]}
                  >
                    {yr}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <View style={styles.monthGrid}>
            {Array.from({ length: 12 }, (_, idx) => {
              const m = idx + 1;
              const isCurrent = viewYear === ymYearFilter && viewMonth === m;
              return (
                <Pressable
                  key={m}
                  onPress={() => handlePickMonth(ymYearFilter, m)}
                  style={[
                    styles.monthCell,
                    isCurrent && styles.monthCellActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.monthCellText,
                      isCurrent && styles.monthCellTextActive,
                    ]}
                  >
                    {`${m}月`}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : (
        <View {...panResponder.panHandlers}>
          <View style={styles.weekRow}>
            {WEEKDAY_HEADERS.map((w, idx) => (
              <Text
                key={w}
                style={[
                  styles.weekText,
                  idx === 5 && styles.weekSat,
                  idx === 6 && styles.weekSun,
                ]}
              >
                {w}
              </Text>
            ))}
          </View>

          <View style={styles.grid}>
            {cells.map((day, idx) => {
              if (day === null) {
                return <View key={`e-${idx}`} style={styles.cell} />;
              }
              const dateStr = datePartsToString(viewYear, viewMonth, day);
              const isSelected = value === dateStr;
              const isToday = dateStr === todayStr;
              const hasEvent = eventDates?.has(dateStr) ?? false;

              return (
                <Pressable
                  key={dateStr}
                  accessibilityRole="button"
                  accessibilityLabel={dateStr}
                  accessibilityState={{ selected: isSelected }}
                  onPress={() => {
                    haptics.selection();
                    onSelect(dateStr);
                  }}
                  style={styles.cell}
                >
                  <View
                    style={[
                      styles.dayCircle,
                      isSelected && styles.dayCircleSelected,
                      !isSelected && isToday && styles.dayCircleToday,
                    ]}
                  >
                    <Text
                      style={[
                        styles.dayText,
                        isSelected && styles.dayTextSelected,
                        !isSelected && isToday && styles.dayTextToday,
                      ]}
                    >
                      {day}
                    </Text>
                  </View>
                  {isToday && !isSelected ? (
                    <View style={styles.todayDot} />
                  ) : hasEvent && !isSelected ? (
                    <View style={styles.eventDot} />
                  ) : (
                    <View style={styles.dotSpacer} />
                  )}
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.swipeHint}>左右滑动切换月份</Text>
        </View>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: {
    paddingTop: 4,
    paddingBottom: 4,
    gap: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  navOrb: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: soraCanvas.recessedSoft,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web'
      ? ({ outlineStyle: 'none' } as unknown as ViewStyle)
      : null),
  },
  flipLeft: {
    transform: [{ rotate: '180deg' }],
  },
  titlePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
    ...(Platform.OS === 'web'
      ? ({ outlineStyle: 'none' } as unknown as ViewStyle)
      : null),
  },
  monthTitle: {
    fontFamily: soraFonts.displaySemiBold,
    fontSize: 15,
    color: soraInk.cedarInk,
    fontVariant: ['tabular-nums'],
  },
  pageDots: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  dotIdle: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: soraCanvas.silverMetallic,
    opacity: 0.55,
  },
  dotActive: {
    width: 14,
    height: 4,
    borderRadius: 2,
    backgroundColor: soraAccent.irisPrimary,
  },
  weekRow: {
    flexDirection: 'row',
    marginBottom: 4,
  },
  weekText: {
    flex: 1,
    textAlign: 'center',
    fontFamily: soraFonts.uiMedium,
    fontSize: 11,
    color: soraInk.cedarMist,
  },
  weekSat: {
    color: '#5D7FAA',
  },
  weekSun: {
    color: soraAccent.irisPrimary,
    opacity: 0.78,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 4,
  },
  cell: {
    width: '14.2857%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 2,
    ...(Platform.OS === 'web'
      ? ({ outlineStyle: 'none' } as unknown as ViewStyle)
      : null),
  },
  dayCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayCircleSelected: {
    backgroundColor: soraAccent.irisPrimary,
  },
  dayCircleToday: {
    backgroundColor: soraSemantics.amber.bg,
  },
  dayText: {
    fontFamily: soraFonts.monoMedium,
    fontSize: 13,
    color: soraInk.cedarInk,
    fontVariant: ['tabular-nums'],
  },
  dayTextSelected: {
    color: soraInk.stageIvory,
  },
  dayTextToday: {
    color: soraSemantics.amber.ink,
  },
  todayDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: soraSemantics.amber.dot,
    marginTop: 2,
  },
  eventDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: soraAccent.irisPrimary,
    opacity: 0.55,
    marginTop: 2,
  },
  dotSpacer: {
    height: 6,
  },
  swipeHint: {
    marginTop: 4,
    textAlign: 'center',
    fontFamily: soraFonts.uiRegular,
    fontSize: 10.5,
    color: soraInk.cedarMist,
  },
  ymPanel: {
    gap: 10,
    paddingTop: 4,
  },
  yearRow: {
    gap: 8,
  },
  yearPill: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: soraCanvas.recessedSoft,
  },
  yearPillActive: {
    backgroundColor: soraInk.cedarInk,
  },
  yearPillText: {
    fontFamily: soraFonts.monoMedium,
    fontSize: 12.5,
    color: soraInk.cedarSlate,
  },
  yearPillTextActive: {
    color: soraInk.stageIvory,
  },
  monthGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  monthCell: {
    width: '23%',
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: soraCanvas.recessedSoft,
    alignItems: 'center',
  },
  monthCellActive: {
    backgroundColor: soraAccent.irisPrimary,
  },
  monthCellText: {
    fontFamily: soraFonts.uiMedium,
    fontSize: 13,
    color: soraInk.cedarInk,
  },
  monthCellTextActive: {
    color: soraInk.stageIvory,
  },
});
