import React, { useMemo, useState } from 'react';
import {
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
  GlassChip,
  mineralCanvas,
  mineralGlaze,
  mineralInk,
  radii,
} from '../../ui';
import {
  addDaysToDate,
  buildMonthCalendar,
  datePartsToString,
  parseDateParts,
} from '../../utils/date';
import * as haptics from '../../utils/haptics';

const WEEKDAY_HEADERS = ['一', '二', '三', '四', '五', '六', '日'];

function getNextWeekday(todayStr: string, targetDow: number, nextWeek: boolean): string {
  const p = parseDateParts(todayStr)!;
  const d = new Date(Date.UTC(p.year, p.month - 1, p.day));
  const cur = d.getUTCDay();
  if (nextWeek) {
    const mondayOffset = (cur + 6) % 7;
    const targetFromMonday = targetDow === 0 ? 6 : targetDow - 1;
    return addDaysToDate(todayStr, 7 - mondayOffset + targetFromMonday);
  }
  const delta = (targetDow - cur + 7) % 7;
  return addDaysToDate(todayStr, delta === 0 ? 7 : delta);
}

interface InlineCalendarProps {
  value: string;
  todayStr: string;
  eventDates?: Set<string>;
  onSelect: (dateStr: string) => void;
}

/**
 * Single-layer inline calendar for Composer (zero stacked modal sheets!).
 * Tapping "{year}年 {month}月 ▾" toggles a future-12-months 4×3 grid so picking
 * next year's concert month takes exactly 1 tap, plus year pills for backfilling.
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
  const [ymYearFilter, setYmYearFilter] = useState<'next12' | number>('next12');

  const cells = useMemo(
    () => buildMonthCalendar(viewYear, viewMonth),
    [viewYear, viewMonth]
  );

  const quickOptions = useMemo(
    () => [
      { label: '今天', val: todayStr },
      { label: '明天', val: addDaysToDate(todayStr, 1) },
      { label: '本周六', val: getNextWeekday(todayStr, 6, false) },
      { label: '下周六', val: getNextWeekday(todayStr, 6, true) },
    ],
    [todayStr]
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

  const monthGridItems = useMemo(() => {
    if (ymYearFilter === 'next12') {
      return Array.from({ length: 12 }, (_, idx) => {
        const totalMonths = todayParts.month - 1 + idx;
        const y = todayParts.year + Math.floor(totalMonths / 12);
        const m = (totalMonths % 12) + 1;
        return {
          year: y,
          month: m,
          isCrossYear: y !== todayParts.year,
        };
      });
    }
    return Array.from({ length: 12 }, (_, idx) => ({
      year: ymYearFilter,
      month: idx + 1,
      isCrossYear: false,
    }));
  }, [todayParts.month, todayParts.year, ymYearFilter]);

  const shiftMonth = (delta: number) => {
    haptics.selection();
    let nextMonth = viewMonth + delta;
    let nextYear = viewYear;
    if (nextMonth < 1) {
      nextMonth = 12;
      nextYear -= 1;
    } else if (nextMonth > 12) {
      nextMonth = 1;
      nextYear += 1;
    }
    setViewYear(nextYear);
    setViewMonth(nextMonth);
  };

  const handleQuickSelect = (dateStr: string) => {
    const p = parseDateParts(dateStr);
    if (p) {
      setViewYear(p.year);
      setViewMonth(p.month);
    }
    setYmPickerOpen(false);
    onSelect(dateStr);
  };

  const handlePickMonth = (y: number, m: number) => {
    haptics.selection();
    setViewYear(y);
    setViewMonth(m);
    setYmPickerOpen(false);
  };

  return (
    <View style={styles.wrap}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.quickRow}
      >
        {quickOptions.map((opt) => (
          <GlassChip
            key={opt.label}
            size="sm"
            tone="tonal"
            label={opt.label}
            active={value === opt.val}
            onPress={() => handleQuickSelect(opt.val)}
          />
        ))}
      </ScrollView>

      {/* Month header: <  2026年 12月 ▾  > */}
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="上个月"
          hitSlop={8}
          onPress={() => shiftMonth(-1)}
          style={styles.navOrb}
        >
          <View style={styles.flipLeft}>
            <AppIcon name="chevron-right" size={14} color={mineralInk.primary} />
          </View>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="快速选择年月"
          hitSlop={8}
          onPress={() => {
            haptics.selection();
            setYmPickerOpen((prev) => !prev);
          }}
          style={({ pressed }) => [
            styles.monthTrigger,
            ymPickerOpen && styles.monthTriggerActive,
            pressed && styles.pressed,
          ]}
        >
          <Text style={styles.monthTitle}>
            {viewYear}年 {viewMonth}月
          </Text>
          <AppIcon
            name={ymPickerOpen ? 'chevron-up' : 'chevron-down'}
            size={12}
            color={mineralInk.secondary}
          />
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="下个月"
          hitSlop={8}
          onPress={() => shiftMonth(1)}
          style={styles.navOrb}
        >
          <AppIcon name="chevron-right" size={14} color={mineralInk.primary} />
        </Pressable>
      </View>

      {ymPickerOpen ? (
        <View style={styles.ymPanel}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.yearTabs}
          >
            <GlassChip
              size="sm"
              tone="tonal"
              label="近12月"
              active={ymYearFilter === 'next12'}
              onPress={() => setYmYearFilter('next12')}
            />
            {yearTabs.map((yr) => (
              <GlassChip
                key={yr}
                size="sm"
                tone="tonal"
                label={`${yr}`}
                active={ymYearFilter === yr}
                onPress={() => setYmYearFilter(yr)}
              />
            ))}
          </ScrollView>

          <View style={styles.monthGrid}>
            {monthGridItems.map((item) => {
              const active =
                item.year === viewYear && item.month === viewMonth;
              return (
                <Pressable
                  key={`${item.year}-${item.month}`}
                  accessibilityRole="button"
                  onPress={() => handlePickMonth(item.year, item.month)}
                  style={[
                    styles.monthCell,
                    active && styles.monthCellActive,
                  ]}
                >
                  {item.isCrossYear ? (
                    <Text
                      style={[
                        styles.crossYearTag,
                        active && styles.crossYearTagActive,
                      ]}
                    >
                      {String(item.year).slice(-2)}
                    </Text>
                  ) : null}
                  <Text
                    style={[
                      styles.monthCellText,
                      active && styles.monthCellTextActive,
                    ]}
                  >
                    {item.month}月
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : (
        <>
          <View style={styles.weekRow}>
            {WEEKDAY_HEADERS.map((w, i) => (
              <Text
                key={w}
                style={[
                  styles.weekCell,
                  i === 5 && styles.satText,
                  i === 6 && styles.sunText,
                ]}
              >
                {w}
              </Text>
            ))}
          </View>

          <View style={styles.grid}>
            {cells.map((day, idx) => {
              if (!day) {
                return <View key={`e-${idx}`} style={styles.dayCell} />;
              }
              const dateStr = datePartsToString(viewYear, viewMonth, day);
              const isSelected = dateStr === value;
              const isToday = dateStr === todayStr;
              const hasEvent = Boolean(eventDates?.has(dateStr));
              const col = idx % 7;

              return (
                <Pressable
                  key={dateStr}
                  accessibilityRole="button"
                  onPress={() => {
                    haptics.selection();
                    onSelect(dateStr);
                  }}
                  style={styles.dayCell}
                >
                  <View
                    style={[
                      styles.dayCircle,
                      isSelected && styles.daySelected,
                    ]}
                  >
                    <Text
                      style={[
                        styles.dayText,
                        col === 5 && !isSelected && styles.satText,
                        col === 6 && !isSelected && styles.sunText,
                        isToday && !isSelected && styles.dayTodayText,
                        isSelected && styles.daySelectedText,
                      ]}
                    >
                      {day}
                    </Text>
                    {hasEvent ? (
                      <View
                        style={[
                          styles.eventDot,
                          isSelected && styles.eventDotSelected,
                        ]}
                      />
                    ) : isToday && !isSelected ? (
                      <View style={styles.todayDot} />
                    ) : null}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: {
    gap: 8,
  },
  quickRow: {
    gap: 6,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 1,
  },
  navOrb: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: mineralCanvas.recessedOnWhite,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web'
      ? ({ outlineStyle: 'none' } as unknown as ViewStyle)
      : null),
  },
  flipLeft: {
    transform: [{ rotate: '180deg' }],
  },
  monthTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: 'transparent',
    ...(Platform.OS === 'web'
      ? ({ outlineStyle: 'none' } as unknown as ViewStyle)
      : null),
  },
  monthTriggerActive: {
    backgroundColor: mineralCanvas.recessedOnWhite,
  },
  pressed: {
    opacity: 0.72,
  },
  monthTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: mineralInk.primary,
    fontVariant: ['tabular-nums'],
  },
  ymPanel: {
    gap: 10,
    paddingVertical: 2,
  },
  yearTabs: {
    gap: 6,
  },
  monthGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  monthCell: {
    width: '23%',
    flexGrow: 1,
    height: 44,
    borderRadius: radii.sm,
    backgroundColor: mineralCanvas.recessedOnWhite,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    ...(Platform.OS === 'web'
      ? ({ outlineStyle: 'none' } as unknown as ViewStyle)
      : null),
  },
  monthCellActive: {
    backgroundColor: mineralGlaze.obsidianAction,
  },
  crossYearTag: {
    position: 'absolute',
    top: 4,
    left: 6,
    fontSize: 9,
    fontWeight: '600',
    color: mineralGlaze.indigoInk,
    fontVariant: ['tabular-nums'],
  },
  crossYearTagActive: {
    color: 'rgba(255, 255, 255, 0.78)',
  },
  monthCellText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: mineralInk.primary,
    fontVariant: ['tabular-nums'],
  },
  monthCellTextActive: {
    color: mineralInk.onDarkPrimary,
  },
  weekRow: {
    flexDirection: 'row',
    marginTop: 2,
  },
  weekCell: {
    flex: 1,
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '600',
    color: mineralInk.tertiary,
  },
  satText: {
    color: mineralGlaze.indigoInk,
  },
  sunText: {
    color: mineralGlaze.cinnabar,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCell: {
    width: '14.2857%',
    height: 31,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web'
      ? ({ outlineStyle: 'none' } as unknown as ViewStyle)
      : null),
  },
  dayCircle: {
    width: 29,
    height: 29,
    borderRadius: 14.5,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  daySelected: {
    backgroundColor: mineralGlaze.obsidianAction,
  },
  dayText: {
    fontSize: 13,
    fontWeight: '500',
    color: mineralInk.primary,
    fontVariant: ['tabular-nums'],
    includeFontPadding: false,
  },
  dayTodayText: {
    fontWeight: '700',
    color: mineralGlaze.indigoInk,
  },
  daySelectedText: {
    fontWeight: '700',
    color: mineralInk.onDarkPrimary,
  },
  eventDot: {
    position: 'absolute',
    bottom: 2.5,
    width: 3.5,
    height: 3.5,
    borderRadius: 2,
    backgroundColor: mineralGlaze.ochreInk,
  },
  eventDotSelected: {
    backgroundColor: '#FFFFFF',
  },
  todayDot: {
    position: 'absolute',
    bottom: 2.5,
    width: 3.5,
    height: 3.5,
    borderRadius: 2,
    backgroundColor: mineralGlaze.indigoInk,
  },
});
