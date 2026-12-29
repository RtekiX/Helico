import React, { useMemo, useRef, useState } from 'react';
import {
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  AppIcon,
  noOutline,
  soraFonts,
  soraRadius,
  useSoraTheme,
} from '../../ui';
import {
  buildMonthCalendar,
  datePartsToString,
  parseDateParts,
} from '../../utils/date';
import * as haptics from '../../utils/haptics';

const WEEKDAY_HEADERS = ['月', '火', '水', '木', '金', '土', '日'];
const SWIPE_THRESHOLD = 42;

interface InlineCalendarProps {
  value: string;
  todayStr: string;
  eventDates?: Set<string>;
  onSelect: (dateStr: string) => void;
}

export const InlineCalendar = React.memo(function InlineCalendar({
  value,
  todayStr,
  eventDates,
  onSelect,
}: InlineCalendarProps) {
  const { theme } = useSoraTheme();
  const c = theme.color;
  const cal = theme.extensions.calendar;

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
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="上个月"
            hitSlop={8}
            onPress={() => shiftMonth(-1)}
            style={[styles.navOrb, { backgroundColor: c.bg.layer.raisedSolid }]}
          >
            <View style={styles.flipLeft}>
              <AppIcon name="chevron-right" size={14} color={c.text.secondary} />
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
            <Text style={[styles.monthTitle, { color: c.text.primary }]}>
              {`${viewYear}.${String(viewMonth).padStart(2, '0')}`}
            </Text>
            <AppIcon
              name={ymPickerOpen ? 'chevron-up' : 'chevron-down'}
              size={14}
              color={c.icon.muted}
            />
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="下个月"
            hitSlop={8}
            onPress={() => shiftMonth(1)}
            style={[styles.navOrb, { backgroundColor: c.bg.layer.raisedSolid }]}
          >
            <AppIcon name="chevron-right" size={14} color={c.text.secondary} />
          </Pressable>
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
                  style={[
                    styles.yearPill,
                    {
                      backgroundColor: active
                        ? c.bg.action.strong
                        : c.bg.layer.raisedSolid,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.yearPillText,
                      { color: active ? c.text.onPrimary : c.text.secondary },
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
                    {
                      backgroundColor: isCurrent
                        ? c.semantic.accent
                        : c.bg.layer.raisedSolid,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.monthCellText,
                      {
                        color: isCurrent
                          ? theme.isDark
                            ? c.bg.surface.base
                            : c.text.onPrimary
                          : c.text.primary,
                      },
                    ]}
                  >
                    {String(m).padStart(2, '0')}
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
                  {
                    color:
                      idx === 5 ? cal.sat : idx === 6 ? cal.sun : c.text.tertiary,
                  },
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
                      isSelected && { backgroundColor: c.semantic.accent },
                      !isSelected &&
                        isToday && { backgroundColor: theme.semanticSoft.warning },
                    ]}
                  >
                    <Text
                      style={[
                        styles.dayText,
                        {
                          color: isSelected
                            ? theme.isDark
                              ? c.bg.surface.base
                              : c.text.onPrimary
                            : isToday
                              ? c.semantic.warning
                              : c.text.primary,
                          fontFamily:
                            isSelected || isToday
                              ? soraFonts.monoSemiBold
                              : soraFonts.monoRegular,
                        },
                      ]}
                    >
                      {day}
                    </Text>
                  </View>
                  {isToday && !isSelected ? (
                    <View
                      style={[styles.dot, { backgroundColor: c.semantic.warning }]}
                    />
                  ) : hasEvent && !isSelected ? (
                    <View
                      style={[
                        styles.dot,
                        { backgroundColor: c.semantic.accent, opacity: 0.55 },
                      ]}
                    />
                  ) : (
                    <View style={styles.dotSpacer} />
                  )}
                </Pressable>
              );
            })}
          </View>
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
    gap: 10,
  },
  navOrb: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    ...noOutline,
  },
  flipLeft: {
    transform: [{ rotate: '180deg' }],
  },
  titlePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: soraRadius.sm,
    ...noOutline,
  },
  monthTitle: {
    fontFamily: soraFonts.displaySemiBold,
    fontSize: 17,
    fontVariant: ['tabular-nums'],
  },
  weekRow: {
    flexDirection: 'row',
    marginBottom: 4,
  },
  weekText: {
    flex: 1,
    textAlign: 'center',
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 11,
    lineHeight: 13.5,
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
    ...noOutline,
  },
  dayCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayText: {
    fontSize: 14,
    fontVariant: ['tabular-nums'],
  },
  dot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    marginTop: 2,
  },
  dotSpacer: {
    height: 6,
  },
  ymPanel: {
    gap: 10,
    paddingTop: 4,
  },
  yearRow: {
    gap: 10,
  },
  yearPill: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: soraRadius.full,
  },
  yearPillText: {
    fontFamily: soraFonts.monoSemiBold,
    fontSize: 12,
  },
  monthGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  monthCell: {
    width: '22%',
    paddingVertical: 10,
    borderRadius: soraRadius.sm,
    alignItems: 'center',
  },
  monthCellText: {
    fontFamily: soraFonts.monoSemiBold,
    fontSize: 14,
  },
});
