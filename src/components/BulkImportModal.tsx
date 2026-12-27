import React, { useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EventInput, EventStatus } from '../types/event';
import {
  AppButton,
  AppIcon,
  AppIconName,
  GlassChip,
  GlassIconButton,
  SoraStarMark,
  noOutline,
  soraFonts,
  soraRadius,
  useSoraTheme,
  webInputReset,
} from '../ui';
import {
  formatWeekdayJp,
  getJapanTodayString,
  getWeekdayKind,
  parseDateParts,
} from '../utils/date';
import { ParsedEventResult, parseBulkJapanEvents } from '../utils/smartPaste';
import { parseDisplayTitle } from '../utils/titleFormat';
import * as haptics from '../utils/haptics';
import {
  BottomSheet,
  BottomSheetDragHeader,
  BottomSheetScrollView,
} from './motion/BottomSheet';

type StatusMode = 'auto' | 'attended' | 'upcoming';

interface BulkImportModalProps {
  visible: boolean;
  initialItems?: ParsedEventResult[] | null;
  onClose: () => void;
  onConfirmImport: (inputs: EventInput[]) => void;
}

/**
 * BulkImportModal — Soraori v8.1.0 rewrite
 * - Frosted material.glass.broad sheet + opaqueReset inner cards (shadow.none)
 * - Concise 1-line placeholder (removed 7-line essay example)
 * - Zero hardcoded city fallbacks
 * - Japanese seven-luminaries weekdays + star/dot status marks (zero colored status pills)
 */
export function BulkImportModal({
  visible,
  initialItems = null,
  onClose,
  onConfirmImport,
}: BulkImportModalProps) {
  const { theme } = useSoraTheme();
  const c = theme.color;
  const cal = theme.extensions.calendar;
  const insets = useSafeAreaInsets();
  const todayStr = getJapanTodayString();

  const [rawText, setRawText] = useState('');
  const [parsedList, setParsedList] = useState<ParsedEventResult[]>([]);
  const [selectedSet, setSelectedSet] = useState<Set<number>>(new Set());
  const [statusMode, setStatusMode] = useState<StatusMode>('auto');

  useEffect(() => {
    if (!visible) {
      setRawText('');
      setParsedList([]);
      setSelectedSet(new Set());
      setStatusMode('auto');
      return;
    }
    if (initialItems && initialItems.length > 0) {
      setParsedList(initialItems);
      setSelectedSet(new Set(initialItems.map((_, idx) => idx)));
    }
  }, [initialItems, visible]);

  const handleParse = () => {
    haptics.selection();
    const results = parseBulkJapanEvents(rawText);
    setParsedList(results);
    setSelectedSet(new Set(results.map((_, idx) => idx)));
  };

  const toggleIndex = (idx: number) => {
    haptics.selection();
    setSelectedSet((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const toggleAll = () => {
    haptics.selection();
    if (selectedSet.size === parsedList.length) {
      setSelectedSet(new Set());
    } else {
      setSelectedSet(new Set(parsedList.map((_, idx) => idx)));
    }
  };

  const stats = useMemo(() => {
    let flights = 0;
    let sightseeing = 0;
    let shows = 0;
    for (const p of parsedList) {
      if (p.category === 'flight') flights += 1;
      else if (p.category === 'pilgrimage') sightseeing += 1;
      else shows += 1;
    }
    return { flights, sightseeing, shows };
  }, [parsedList]);

  const resolveStatus = (date?: string): EventStatus => {
    if (statusMode === 'attended') return 'attended';
    if (statusMode === 'upcoming') return 'upcoming';
    if (date && date <= todayStr) return 'attended';
    return 'upcoming';
  };

  const handleCommit = () => {
    const inputs: EventInput[] = [];
    parsedList.forEach((p, idx) => {
      if (!selectedSet.has(idx)) return;
      const date = p.date || todayStr;
      const status = resolveStatus(date);
      inputs.push({
        title: p.title || p.venue || '未命名活动',
        date,
        openTime: p.openTime,
        startTime: p.startTime,
        endTime: p.endTime,
        flightNo: p.flightNo,
        departure: p.departure,
        arrival: p.arrival,
        externalUrl: p.externalUrl,
        city: p.city || '',
        venue: p.venue,
        category: p.category || 'live',
        ticketStatus: 'none',
        ticketDeadline: p.ticketDeadline,
        ticketDeadlineKind: p.ticketDeadlineKind,
        seatInfo: p.seatInfo,
        note: p.remainingNote,
        status,
        attendedAt: status === 'attended' ? `${date}T12:00:00.000Z` : undefined,
      });
    });

    if (inputs.length === 0) return;
    haptics.notifySuccess();
    onConfirmImport(inputs);
    onClose();
  };

  const hasParsed = parsedList.length > 0;
  const selectedCount = selectedSet.size;

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      surface="frosted"
      keyboardAware
      maxHeight="92%"
      zIndex={50}
    >
      <BottomSheetDragHeader style={styles.topBar}>
        <GlassIconButton
          variant="tonal"
          size={34}
          iconSize={16}
          icon="close"
          iconColor={c.text.secondary}
          accessibilityLabel="取消"
          onPress={onClose}
        />
        <Text style={[styles.headerTitle, { color: c.text.primary }]}>
          批量导入
        </Text>
        <View style={styles.headerRight}>
          {hasParsed ? (
            <Pressable
              hitSlop={8}
              onPress={toggleAll}
              style={[styles.selectAllBtn, { backgroundColor: c.bg.layer.raisedSolid }]}
            >
              <Text style={[styles.selectAllText, { color: c.text.secondary }]}>
                {selectedCount === parsedList.length ? '全不选' : '全选'}
              </Text>
            </Pressable>
          ) : null}
        </View>
      </BottomSheetDragHeader>

      {!hasParsed ? (
        <BottomSheetScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.inputScroll,
            { paddingBottom: Math.max(insets.bottom, 20) + 12 },
          ]}
        >
          <View style={styles.pasteBlock}>
            <TextInput
              value={rawText}
              onChangeText={setRawText}
              placeholder="粘贴演出通知、航班或行程文本"
              placeholderTextColor={c.text.disabled}
              multiline
              textAlignVertical="top"
              style={[
                styles.pasteInput,
                {
                  backgroundColor: c.bg.surface.elevated,
                  color: c.text.primary,
                },
                webInputReset,
              ]}
            />
            <AppButton
              variant="primary"
              size="md"
              fullWidth
              icon="sparkle"
              label="解析"
              disabled={!rawText.trim()}
              onPress={handleParse}
            />
          </View>
        </BottomSheetScrollView>
      ) : (
        <>
          <View style={styles.summaryBar}>
            <View style={styles.summaryRow}>
              <Text style={[styles.summaryNum, { color: c.text.primary }]}>
                {parsedList.length}
              </Text>
              {stats.shows > 0 ? (
                <Text style={[styles.summaryMeta, { color: c.text.secondary }]}>
                  {`${stats.shows} 活动`}
                </Text>
              ) : null}
              {stats.flights > 0 ? (
                <Text style={[styles.summaryMeta, { color: c.text.secondary }]}>
                  {`${stats.flights} 航班`}
                </Text>
              ) : null}
              {stats.sightseeing > 0 ? (
                <Text style={[styles.summaryMeta, { color: c.text.secondary }]}>
                  {`${stats.sightseeing} 观光`}
                </Text>
              ) : null}
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.modeChips}
            >
              {(
                [
                  { key: 'auto', label: '自动' },
                  { key: 'attended', label: '足迹' },
                  { key: 'upcoming', label: '计划' },
                ] as { key: StatusMode; label: string }[]
              ).map((m) => (
                <GlassChip
                  key={m.key}
                  size="sm"
                  tone="tonal"
                  label={m.label}
                  active={statusMode === m.key}
                  onPress={() => setStatusMode(m.key)}
                />
              ))}
            </ScrollView>
          </View>

          <BottomSheetScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.listScroll}
          >
            {parsedList.map((item, idx) => {
              const checked = selectedSet.has(idx);
              const catKey = item.category || 'live';
              const parsedTitle = parseDisplayTitle(item.title || '未命名');
              const targetStatus = resolveStatus(item.date);
              const p = item.date ? parseDateParts(item.date) : null;
              const dateLabel = p
                ? `${p.year}.${String(p.month).padStart(2, '0')}.${String(p.day).padStart(2, '0')}`
                : '待定';
              const wkJp = item.date ? formatWeekdayJp(item.date) : '';
              const wkKind = item.date ? getWeekdayKind(item.date) : 'weekday';
              const timeLabel = item.startTime
                ? item.endTime
                  ? `${item.startTime}–${item.endTime}`
                  : item.startTime
                : '';

              return (
                <Pressable
                  key={`${idx}-${item.date}-${item.title}`}
                  onPress={() => toggleIndex(idx)}
                  style={[
                    styles.itemCard,
                    { backgroundColor: c.bg.surface.elevated },
                    !checked && styles.itemCardDim,
                  ]}
                >
                  <View
                    style={[
                      styles.checkCircle,
                      {
                        backgroundColor: checked
                          ? c.bg.action.strong
                          : c.bg.layer.raisedSolid,
                      },
                    ]}
                  >
                    {checked ? (
                      <AppIcon name="check" size={12} color={c.text.onPrimary} active />
                    ) : null}
                  </View>

                  <View style={styles.itemBody}>
                    <View style={styles.itemTop}>
                      <AppIcon
                        name={catKey as AppIconName}
                        size={14}
                        color={c.text.secondary}
                      />
                      <Text style={[styles.itemDate, { color: c.text.secondary }]}>
                        {dateLabel}
                      </Text>
                      {wkJp ? (
                        <Text
                          style={[
                            styles.itemWeekday,
                            {
                              color:
                                wkKind === 'sat'
                                  ? cal.sat
                                  : wkKind === 'sun'
                                    ? cal.sun
                                    : c.text.tertiary,
                            },
                          ]}
                        >
                          {wkJp}
                        </Text>
                      ) : null}
                      {parsedTitle.badge ? (
                        <View
                          style={[
                            styles.badge,
                            { backgroundColor: theme.semanticSoft.accent },
                          ]}
                        >
                          <Text style={[styles.badgeText, { color: c.semantic.accent }]}>
                            {parsedTitle.badge}
                          </Text>
                        </View>
                      ) : null}
                      <View style={styles.statusIconWrap}>
                        {targetStatus === 'attended' ? (
                          <SoraStarMark size={12} color={c.semantic.accent} />
                        ) : (
                          <View
                            style={[
                              styles.upcomingDot,
                              { borderColor: c.semantic.success },
                            ]}
                          />
                        )}
                      </View>
                    </View>

                    <Text
                      style={[styles.itemTitle, { color: c.text.primary }]}
                      numberOfLines={2}
                    >
                      {parsedTitle.primary}
                    </Text>

                    <View style={styles.metaRow}>
                      {catKey === 'flight' ? (
                        <>
                          {timeLabel ? (
                            <Text style={[styles.itemMetaMono, { color: c.text.primary }]}>
                              {timeLabel}
                            </Text>
                          ) : null}
                          <Text
                            style={[styles.itemMeta, styles.flexShrink1, { color: c.text.secondary }]}
                            numberOfLines={1}
                          >
                            {item.departure && item.arrival
                              ? `${item.departure} → ${item.arrival}`
                              : item.city || ''}
                          </Text>
                          {item.flightNo ? (
                            <Text style={[styles.itemMetaMono, { color: c.text.tertiary }]}>
                              {item.flightNo}
                            </Text>
                          ) : null}
                        </>
                      ) : (
                        <>
                          {item.city ? (
                            <Text style={[styles.itemMeta, { color: c.text.secondary }]}>
                              {item.city}
                            </Text>
                          ) : null}
                          {item.venue && item.venue !== item.city ? (
                            <Text
                              style={[styles.itemMeta, styles.flexShrink1, { color: c.text.tertiary }]}
                              numberOfLines={1}
                            >
                              {item.venue}
                            </Text>
                          ) : null}
                          {timeLabel ? (
                            <Text style={[styles.itemMetaMono, { color: c.text.tertiary }]}>
                              {timeLabel}
                            </Text>
                          ) : null}
                        </>
                      )}
                    </View>
                  </View>
                </Pressable>
              );
            })}
          </BottomSheetScrollView>

          <View
            style={[
              styles.footer,
              {
                paddingBottom: Math.max(insets.bottom, 14),
                borderTopColor: c.divider.hairline.subtle,
              },
            ]}
          >
            <AppButton
              variant="primary"
              size="lg"
              fullWidth
              icon="check"
              label={`导入 ${selectedCount} 条`}
              disabled={selectedCount === 0}
              onPress={handleCommit}
            />
          </View>
        </>
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  flexShrink1: { flexShrink: 1 },
  topBar: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 4,
    paddingBottom: 12,
    minHeight: 44,
  },
  headerTitle: {
    position: 'absolute',
    left: 0,
    right: 0,
    textAlign: 'center',
    fontFamily: soraFonts.uiSemiBold,
    fontWeight: '600',
    fontSize: 17,
    pointerEvents: 'none',
  },
  headerRight: {
    minWidth: 44,
    alignItems: 'flex-end',
  },
  selectAllBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: soraRadius.full,
    ...noOutline,
  },
  selectAllText: {
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 12,
  },
  inputScroll: {
    paddingHorizontal: 20,
  },
  pasteBlock: {
    gap: 12,
  },
  pasteInput: {
    minHeight: 210,
    maxHeight: 330,
    borderRadius: soraRadius.md,
    padding: 14,
    fontFamily: soraFonts.uiRegular,
    fontSize: 14,
    lineHeight: 20,
  },
  summaryBar: {
    paddingHorizontal: 20,
    paddingBottom: 10,
    gap: 10,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 12,
  },
  summaryNum: {
    fontFamily: soraFonts.monoSemiBold,
    fontSize: 17,
    fontVariant: ['tabular-nums'],
  },
  summaryMeta: {
    fontFamily: soraFonts.uiRegular,
    fontSize: 12,
  },
  modeChips: {
    gap: 10,
  },
  listScroll: {
    paddingHorizontal: 20,
    paddingBottom: 16,
    gap: 10,
  },
  itemCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    borderRadius: soraRadius.md,
    padding: 12,
    ...noOutline,
  },
  itemCardDim: {
    opacity: 0.45,
  },
  checkCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    marginTop: 2,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  itemBody: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  itemTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  itemDate: {
    fontFamily: soraFonts.monoSemiBold,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  itemWeekday: {
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 11,
  },
  badge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  badgeText: {
    fontFamily: soraFonts.monoSemiBold,
    fontSize: 11,
  },
  statusIconWrap: {
    marginLeft: 'auto',
    alignItems: 'center',
    justifyContent: 'center',
  },
  upcomingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 1.5,
  },
  itemTitle: {
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 14,
    lineHeight: 20,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  itemMeta: {
    fontFamily: soraFonts.uiRegular,
    fontSize: 12,
  },
  itemMetaMono: {
    fontFamily: soraFonts.monoSemiBold,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
