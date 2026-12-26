import React, { useEffect, useMemo, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EventInput, EventStatus } from '../types/event';
import { CATEGORY_META } from '../data/seed';
import {
  AppButton,
  AppIcon,
  AppIconName,
  GlassChip,
  GlassIconButton,
  mineralCanvas,
  mineralGlaze,
  mineralInk,
  radii,
  shadows,
  spacing,
  webInputReset,
} from '../ui';
import { getJapanTodayString } from '../utils/date';
import { ParsedEventResult, parseBulkJapanEvents } from '../utils/smartPaste';
import { parseDisplayTitle } from '../utils/titleFormat';
import * as haptics from '../utils/haptics';
import { BottomSheet } from './motion/BottomSheet';

type StatusMode = 'auto' | 'attended' | 'upcoming';

interface BulkImportModalProps {
  visible: boolean;
  initialItems?: ParsedEventResult[] | null;
  onClose: () => void;
  onConfirmImport: (inputs: EventInput[]) => void;
}

export function BulkImportModal({
  visible,
  initialItems = null,
  onClose,
  onConfirmImport,
}: BulkImportModalProps) {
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
        city: p.city || '东京',
        venue: p.venue,
        category: p.category || 'live',
        ticketStatus:
          p.category === 'flight' || p.category === 'pilgrimage'
            ? 'none'
            : p.ticketStatus || 'issued',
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
      <View style={styles.topBar}>
        <GlassIconButton
          variant="tonal"
          size={34}
          iconSize={16}
          icon="close"
          iconColor={mineralInk.secondary}
          accessibilityLabel="取消"
          onPress={onClose}
        />
        <Text style={styles.headerTitle}>批量导入</Text>
        <View style={styles.headerRight}>
          {hasParsed ? (
            <Pressable
              hitSlop={8}
              onPress={toggleAll}
              style={styles.selectAllBtn}
            >
              <Text style={styles.selectAllText}>
                {selectedCount === parsedList.length ? '全不选' : '全选'}
              </Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      {!hasParsed ? (
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.inputScroll}
        >
          <View style={styles.pasteBlock}>
            <Text style={styles.pasteHint}>
              支持混贴多段 e+ 票务块、携程航班、日语公演列表或随手一行行程
            </Text>
            <TextInput
              value={rawText}
              onChangeText={setRawText}
              placeholder={'例：\n▼She is Legend\n公演日：2026/01/04(日)\n会場：大阪国際会議場\n\n5.4 奈良観光 东大寺\n\n飞往大阪 | JL894 13:15 - 15:35 2026年5月3日'}
              placeholderTextColor={mineralInk.placeholder}
              multiline
              textAlignVertical="top"
              style={styles.pasteInput}
            />
            <AppButton
              variant="primary"
              size="md"
              fullWidth
              icon="sparkle"
              label="解析清单"
              disabled={!rawText.trim()}
              onPress={handleParse}
            />
          </View>
        </ScrollView>
      ) : (
        <>
          <View style={styles.summaryBar}>
            <Text style={styles.summaryText}>
              {[
                `识别 ${parsedList.length} 条`,
                stats.shows > 0 ? `${stats.shows} 活动` : null,
                stats.flights > 0 ? `${stats.flights} 航班` : null,
                stats.sightseeing > 0 ? `${stats.sightseeing} 观光` : null,
              ]
                .filter(Boolean)
                .join(' · ')}
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.modeChips}
            >
              {(
                [
                  { key: 'auto', label: '自动分流' },
                  { key: 'attended', label: '全入足迹' },
                  { key: 'upcoming', label: '全入计划' },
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

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.listScroll}
          >
            {parsedList.map((item, idx) => {
              const checked = selectedSet.has(idx);
              const catKey = item.category || 'live';
              const catMeta = CATEGORY_META[catKey];
              const parsedTitle = parseDisplayTitle(item.title || '未命名');
              const targetStatus = resolveStatus(item.date);
              return (
                <Pressable
                  key={`${idx}-${item.date}-${item.title}`}
                  onPress={() => toggleIndex(idx)}
                  style={[
                    styles.itemCard,
                    !checked && styles.itemCardDim,
                    noOutlineWeb,
                  ]}
                >
                  <View
                    style={[
                      styles.checkCircle,
                      checked && styles.checkCircleActive,
                    ]}
                  >
                    {checked ? (
                      <AppIcon
                        name="check"
                        size={12}
                        color={mineralInk.onDarkPrimary}
                        active
                      />
                    ) : null}
                  </View>

                  <View style={styles.itemBody}>
                    <View style={styles.itemTop}>
                      <AppIcon
                        name={catKey as AppIconName}
                        size={12.5}
                        color={catMeta.color}
                      />
                      <Text style={styles.itemDate}>
                        {item.date || '日期待定'}
                      </Text>
                      {parsedTitle.badge ? (
                        <View style={styles.badge}>
                          <Text style={styles.badgeText}>
                            {parsedTitle.badge}
                          </Text>
                        </View>
                      ) : null}
                      <View
                        style={[
                          styles.statusTag,
                          targetStatus === 'attended'
                            ? styles.statusTagAttended
                            : styles.statusTagUpcoming,
                        ]}
                      >
                        <Text
                          style={[
                            styles.statusTagText,
                            targetStatus === 'attended'
                              ? styles.statusTagAttendedText
                              : styles.statusTagUpcomingText,
                          ]}
                        >
                          {targetStatus === 'attended' ? '足迹' : '计划'}
                        </Text>
                      </View>
                    </View>

                    <Text style={styles.itemTitle} numberOfLines={2}>
                      {parsedTitle.primary}
                    </Text>
                    <Text style={styles.itemMeta} numberOfLines={1}>
                      {(() => {
                        const timeLabel = item.startTime
                          ? item.endTime
                            ? `${item.startTime}–${item.endTime}`
                            : item.startTime
                          : '';
                        if (catKey === 'flight') {
                          return [
                            item.flightNo || '',
                            item.departure && item.arrival
                              ? `${item.departure} → ${item.arrival}`
                              : item.city || '',
                            timeLabel,
                          ]
                            .filter(Boolean)
                            .join(' · ');
                        }
                        const city = item.city || '东京';
                        const venue =
                          item.venue && item.venue !== city ? item.venue : '';
                        return [city, venue, timeLabel]
                          .filter(Boolean)
                          .join(' · ');
                      })()}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>

          <View
            style={[
              styles.footer,
              { paddingBottom: Math.max(insets.bottom, 12) },
            ]}
          >
            <AppButton
              variant="primary"
              size="lg"
              fullWidth
              icon="check"
              label={`导入选中的 ${selectedCount} 条`}
              disabled={selectedCount === 0}
              onPress={handleCommit}
            />
          </View>
        </>
      )}
    </BottomSheet>
  );
}

const noOutlineWeb =
  Platform.OS === 'web'
    ? ({ outlineStyle: 'none' } as unknown as ViewStyle)
    : undefined;

const styles = StyleSheet.create({
  topBar: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.page,
    paddingTop: 2,
    paddingBottom: 10,
    minHeight: 44,
  },
  headerTitle: {
    position: 'absolute',
    left: 0,
    right: 0,
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '700',
    color: mineralInk.primary,
    pointerEvents: 'none',
  },
  headerRight: {
    minWidth: 44,
    alignItems: 'flex-end',
  },
  selectAllBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: mineralCanvas.recessedOnSheet,
  },
  selectAllText: {
    fontSize: 12,
    fontWeight: '600',
    color: mineralInk.secondary,
  },
  inputScroll: {
    paddingHorizontal: spacing.page,
    paddingBottom: 28,
  },
  pasteBlock: {
    backgroundColor: mineralCanvas.surfacePure,
    borderRadius: 20,
    padding: 15,
    gap: 12,
    ...shadows.surfaceCard,
  },
  pasteHint: {
    fontSize: 12.5,
    lineHeight: 18,
    color: mineralInk.secondary,
  },
  pasteInput: {
    minHeight: 220,
    maxHeight: 340,
    backgroundColor: mineralCanvas.recessedOnWhite,
    borderRadius: 14,
    padding: 12,
    fontSize: 13,
    lineHeight: 19,
    color: mineralInk.primary,
    ...webInputReset,
  },
  summaryBar: {
    paddingHorizontal: spacing.page,
    paddingBottom: 10,
    gap: 8,
  },
  summaryText: {
    fontSize: 13,
    fontWeight: '700',
    color: mineralInk.primary,
    fontVariant: ['tabular-nums'],
  },
  modeChips: {
    gap: 7,
  },
  listScroll: {
    paddingHorizontal: spacing.page,
    paddingBottom: 16,
    gap: 8,
  },
  itemCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: mineralCanvas.surfacePure,
    borderRadius: 16,
    padding: 12,
    ...shadows.surfaceCard,
  },
  itemCardDim: {
    opacity: 0.48,
  },
  checkCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    marginTop: 2,
    backgroundColor: mineralCanvas.recessedOnWhite,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  checkCircleActive: {
    backgroundColor: mineralInk.primary,
  },
  itemBody: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  itemTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  itemDate: {
    fontSize: 11.5,
    fontWeight: '600',
    color: mineralInk.secondary,
    fontVariant: ['tabular-nums'],
  },
  badge: {
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
    backgroundColor: mineralGlaze.indigoBg,
  },
  badgeText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: mineralGlaze.indigoInk,
  },
  statusTag: {
    marginLeft: 'auto',
    paddingHorizontal: 6.5,
    paddingVertical: 1.5,
    borderRadius: radii.pill,
  },
  statusTagAttended: {
    backgroundColor: mineralGlaze.cinnabarWash,
  },
  statusTagUpcoming: {
    backgroundColor: mineralGlaze.indigoBg,
  },
  statusTagText: {
    fontSize: 10,
    fontWeight: '700',
  },
  statusTagAttendedText: {
    color: mineralGlaze.cinnabar,
  },
  statusTagUpcomingText: {
    color: mineralGlaze.indigoInk,
  },
  itemTitle: {
    fontSize: 14,
    lineHeight: 19,
    fontWeight: '700',
    color: mineralInk.primary,
  },
  itemMeta: {
    fontSize: 11.5,
    color: mineralInk.tertiary,
  },
  footer: {
    paddingHorizontal: spacing.page,
    paddingTop: 10,
    backgroundColor: 'rgba(236, 238, 242, 0.80)',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(18, 20, 27, 0.055)',
  },
});
