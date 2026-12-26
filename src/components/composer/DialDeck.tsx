import React, { useState } from 'react';
import {
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  ViewStyle,
} from 'react-native';
import {
  EventCategory,
  MoodTag,
  TicketDeadlineKind,
  TicketStatus,
} from '../../types/event';
import { formatShortDate, getDeadlineKindLabel } from '../../utils/date';
import {
  CATEGORY_META,
  CATEGORY_ORDER,
  CITY_PRESETS,
  MOOD_META,
  MOOD_ORDER,
  TICKET_STATUS_META,
  TICKET_STATUS_ORDER,
} from '../../data/seed';
import {
  AppIcon,
  AppIconName,
  GlassChip,
  mineralCanvas,
  mineralGlaze,
  mineralInk,
  radii,
  shadows,
  typeScale,
  webInputReset,
} from '../../ui';
import * as haptics from '../../utils/haptics';
import { SegmentedControl, SegmentedOption } from '../SegmentedControl';
import { FadeSlideIn } from '../motion/FadeSlideIn';
import { InlineCalendar } from './InlineCalendar';
import { TouchTimePicker } from './TouchTimePicker';

export type ActiveDial =
  | 'date'
  | 'time'
  | 'place'
  | 'ticket'
  | 'memory'
  | 'note'
  | null;

const DIAL_META: Record<
  Exclude<ActiveDial, null>,
  { label: string; short: string; icon: AppIconName }
> = {
  date: { label: '日期', short: '日期', icon: 'calendar' },
  time: { label: '时间', short: '时间', icon: 'clock' },
  place: { label: '地点与品类', short: '地点', icon: 'location' },
  ticket: { label: '票态与座位', short: '票座', icon: 'ticket' },
  memory: { label: '足迹记录', short: '足迹', icon: 'camera' },
  note: { label: '备注', short: '备注', icon: 'note' },
};

const TICKET_SEGMENT_OPTIONS: SegmentedOption<TicketStatus>[] =
  TICKET_STATUS_ORDER.map((key) => ({
    key,
    label: TICKET_STATUS_META[key].label,
    icon:
      key === 'lottery'
        ? 'status-lottery'
        : key === 'won'
          ? 'status-won'
          : key === 'issued'
            ? 'status-issued'
            : 'ticket',
    iconColor:
      key === 'lottery'
        ? mineralGlaze.ochreInk
        : key === 'won'
          ? mineralGlaze.indigoInk
          : key === 'issued'
            ? mineralGlaze.slateInk
            : mineralInk.tertiary,
  }));

interface DialPanelCardProps {
  activeDial: Exclude<ActiveDial, null>;
  onCloseDial: () => void;

  todayStr: string;
  date: string;
  eventDates?: Set<string>;
  onSetDate: (date: string) => void;
  isEditing: boolean;
  isPastDate: boolean;
  logAsAttended: boolean;
  onToggleLogAsAttended: () => void;

  openTime: string;
  startTime: string;
  onSetOpenTime: (v: string) => void;
  onSetStartTime: (v: string) => void;

  category: EventCategory;
  onSetCategory: (cat: EventCategory) => void;
  city: string;
  useCustomCity: boolean;
  onSetCity: (v: string) => void;
  onSetUseCustomCity: (flag: boolean) => void;
  venue: string;
  onSetVenue: (v: string) => void;

  ticketStatus: TicketStatus;
  onSetTicketStatus: (status: TicketStatus) => void;
  ticketDeadline?: string;
  ticketDeadlineKind?: TicketDeadlineKind;
  onSetTicketDeadline: (date?: string, kind?: TicketDeadlineKind) => void;
  seatInfo: string;
  onSetSeatInfo: (v: string) => void;

  note: string;
  onSetNote: (v: string) => void;

  photoUri?: string;
  onPickPhoto: () => void;
  onClearPhoto: () => void;
  mood?: MoodTag;
  onSetMood: (m?: MoodTag) => void;
  memoryLine: string;
  onSetMemoryLine: (v: string) => void;
}

export const DialPanelCard = React.memo(function DialPanelCard({
  activeDial,
  onCloseDial,
  todayStr,
  date,
  eventDates,
  onSetDate,
  isEditing,
  isPastDate,
  logAsAttended,
  onToggleLogAsAttended,
  openTime,
  startTime,
  onSetOpenTime,
  onSetStartTime,
  category,
  onSetCategory,
  city,
  useCustomCity,
  onSetCity,
  onSetUseCustomCity,
  venue,
  onSetVenue,
  ticketStatus,
  onSetTicketStatus,
  ticketDeadline,
  ticketDeadlineKind,
  onSetTicketDeadline,
  seatInfo,
  onSetSeatInfo,
  note,
  onSetNote,
  photoUri,
  onPickPhoto,
  onClearPhoto,
  mood,
  onSetMood,
  memoryLine,
  onSetMemoryLine,
}: DialPanelCardProps) {
  const [deadlinePickerOpen, setDeadlinePickerOpen] = useState(false);
  const canHaveDeadline =
    ticketStatus === 'lottery' || ticketStatus === 'won';
  const activeKind: TicketDeadlineKind = ticketDeadlineKind ?? 'payment';

  return (
    <FadeSlideIn distance={5} key={activeDial}>
      <View style={styles.dialCard}>
        <View style={styles.dialHeader}>
          <View style={styles.dialHeaderLeft}>
            <AppIcon
              name={DIAL_META[activeDial].icon}
              size={14}
              color={mineralInk.secondary}
              active
            />
            <Text style={styles.dialTitle}>{DIAL_META[activeDial].label}</Text>
          </View>
          <Pressable
            onPress={onCloseDial}
            hitSlop={10}
            accessibilityLabel="收起面板"
          >
            <AppIcon name="close" size={14} color={mineralInk.tertiary} />
          </Pressable>
        </View>

        {activeDial === 'date' ? (
          <View style={styles.dialBody}>
            <InlineCalendar
              value={date}
              todayStr={todayStr}
              eventDates={eventDates}
              onSelect={onSetDate}
            />
            {!isEditing && isPastDate ? (
              <Pressable
                onPress={() => {
                  haptics.selection();
                  onToggleLogAsAttended();
                }}
                style={styles.pastToggle}
              >
                <AppIcon
                  name={logAsAttended ? 'check-circle' : 'memories'}
                  size={15}
                  color={
                    logAsAttended ? mineralGlaze.cinnabar : mineralInk.tertiary
                  }
                  active={logAsAttended}
                />
                <Text style={styles.pastToggleText}>直接记为足迹</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        {activeDial === 'time' ? (
          <TouchTimePicker
            openTime={openTime}
            startTime={startTime}
            category={category}
            onChangeOpen={onSetOpenTime}
            onChangeStart={onSetStartTime}
          />
        ) : null}

        {activeDial === 'place' ? (
          <View style={styles.dialBody}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipRow}
            >
              {CATEGORY_ORDER.map((cat) => {
                const meta = CATEGORY_META[cat];
                return (
                  <GlassChip
                    key={cat}
                    size="sm"
                    tone="tonal"
                    icon={cat as AppIconName}
                    label={meta.label}
                    active={category === cat}
                    accentColor={meta.color}
                    accentWash={meta.softBg}
                    onPress={() => onSetCategory(cat)}
                  />
                );
              })}
            </ScrollView>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipRow}
            >
              {CITY_PRESETS.map((preset) => (
                <GlassChip
                  key={preset}
                  size="sm"
                  tone="tonal"
                  label={preset}
                  active={!useCustomCity && city === preset}
                  onPress={() => {
                    onSetUseCustomCity(false);
                    onSetCity(preset);
                  }}
                />
              ))}
              <GlassChip
                size="sm"
                tone="tonal"
                label="其他"
                active={useCustomCity}
                onPress={() => {
                  onSetUseCustomCity(true);
                  if ((CITY_PRESETS as readonly string[]).includes(city)) {
                    onSetCity('');
                  }
                }}
              />
            </ScrollView>

            {useCustomCity ? (
              <TextInput
                value={city}
                onChangeText={onSetCity}
                placeholder="城市名，如：神户、仙台"
                placeholderTextColor={mineralInk.placeholder}
                style={styles.dialInput}
              />
            ) : null}

            <TextInput
              value={venue}
              onChangeText={onSetVenue}
              placeholder="会场（如：日本武道館 / 東京ドーム）"
              placeholderTextColor={mineralInk.placeholder}
              style={styles.dialInput}
            />
          </View>
        ) : null}

        {activeDial === 'ticket' ? (
          <View style={styles.dialBody}>
            <SegmentedControl
              options={TICKET_SEGMENT_OPTIONS}
              value={ticketStatus}
              onChange={onSetTicketStatus}
            />
            <TextInput
              value={seatInfo}
              onChangeText={onSetSeatInfo}
              placeholder="座位 / 整理番号（如：1F 南西 B列 14番）"
              placeholderTextColor={mineralInk.placeholder}
              style={styles.dialInput}
            />
            {canHaveDeadline ? (
              <View style={styles.deadlineSection}>
                <View style={styles.deadlineTriggerRow}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      haptics.selection();
                      setDeadlinePickerOpen((prev) => !prev);
                    }}
                    style={styles.deadlinePill}
                  >
                    <AppIcon
                      name="calendar"
                      size={12.5}
                      color={
                        ticketDeadline
                          ? mineralGlaze.ochreInk
                          : mineralInk.secondary
                      }
                      active={Boolean(ticketDeadline)}
                    />
                    <Text
                      style={[
                        styles.deadlinePillText,
                        Boolean(ticketDeadline) && {
                          color: mineralGlaze.ochreInk,
                          fontWeight: '600',
                        },
                      ]}
                    >
                      {ticketDeadline
                        ? `${getDeadlineKindLabel(activeKind)} · ${formatShortDate(ticketDeadline).monthDay}`
                        : '+ 截止日（入金/放榜）'}
                    </Text>
                  </Pressable>
                  {ticketDeadline ? (
                    <Pressable
                      hitSlop={8}
                      accessibilityLabel="清除截止日"
                      onPress={() => {
                        haptics.selection();
                        setDeadlinePickerOpen(false);
                        onSetTicketDeadline(undefined, undefined);
                      }}
                      style={styles.deadlineClearBtn}
                    >
                      <AppIcon
                        name="close"
                        size={12}
                        color={mineralInk.tertiary}
                      />
                    </Pressable>
                  ) : null}
                </View>

                {deadlinePickerOpen ? (
                  <View style={styles.deadlineDrawer}>
                    <View style={styles.deadlineKinds}>
                      {(
                        [
                          { key: 'payment', label: '入金' },
                          { key: 'result', label: '放榜' },
                          { key: 'issue', label: '发券' },
                        ] as { key: TicketDeadlineKind; label: string }[]
                      ).map((k) => (
                        <GlassChip
                          key={k.key}
                          size="sm"
                          tone="tonal"
                          label={k.label}
                          active={activeKind === k.key}
                          accentColor={mineralGlaze.ochreInk}
                          accentWash={mineralGlaze.ochreBg}
                          onPress={() =>
                            onSetTicketDeadline(
                              ticketDeadline || todayStr,
                              k.key
                            )
                          }
                        />
                      ))}
                    </View>
                    <InlineCalendar
                      value={ticketDeadline || todayStr}
                      todayStr={todayStr}
                      onSelect={(d) => {
                        onSetTicketDeadline(d, activeKind);
                        setDeadlinePickerOpen(false);
                      }}
                    />
                  </View>
                ) : null}
              </View>
            ) : null}
          </View>
        ) : null}

        {activeDial === 'memory' ? (
          <View style={styles.dialBody}>
            {photoUri ? (
              <View style={styles.photoPreviewRow}>
                <Image source={{ uri: photoUri }} style={styles.photoThumb} />
                <View style={styles.photoBtns}>
                  <GlassChip
                    size="sm"
                    tone="tonal"
                    icon="refresh"
                    label="更换照片"
                    onPress={onPickPhoto}
                  />
                  <GlassChip
                    size="sm"
                    tone="tonal"
                    icon="close"
                    label="移除"
                    onPress={onClearPhoto}
                  />
                </View>
              </View>
            ) : (
              <GlassChip
                size="sm"
                tone="tonal"
                icon="camera"
                label="添加现场照 / 票根"
                onPress={onPickPhoto}
              />
            )}

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipRow}
            >
              {MOOD_ORDER.map((key) => (
                <GlassChip
                  key={key}
                  size="sm"
                  tone="tonal"
                  label={`${MOOD_META[key].symbol} ${MOOD_META[key].label}`}
                  active={mood === key}
                  onPress={() => onSetMood(mood === key ? undefined : key)}
                />
              ))}
            </ScrollView>

            <TextInput
              value={memoryLine}
              onChangeText={onSetMemoryLine}
              placeholder="一句话感想…"
              placeholderTextColor={mineralInk.placeholder}
              style={styles.dialInput}
              maxLength={80}
            />
          </View>
        ) : null}

        {activeDial === 'note' ? (
          <View style={styles.dialBody}>
            <TextInput
              value={note}
              onChangeText={onSetNote}
              placeholder="物贩时间、入金期限、交通贴士…"
              placeholderTextColor={mineralInk.placeholder}
              multiline
              textAlignVertical="top"
              style={[styles.dialInput, styles.noteInput]}
            />
          </View>
        ) : null}
      </View>
    </FadeSlideIn>
  );
});

interface DialTabBarProps {
  activeDial: ActiveDial;
  isMemoryMode: boolean;
  filledMap: Record<Exclude<ActiveDial, null>, boolean>;
  onSelectDial: (dial: Exclude<ActiveDial, null>) => void;
}

/**
 * 5 honest labeled orbs pinned above sticky Save CTA:
 * Standard: 日期 / 时间 / 地点 / 票座 / 备注
 * Memory:   日期 / 时间 / 地点 / 足迹 / 备注  (strictly 5 slots, zero bloat)
 */
export const DialTabBar = React.memo(function DialTabBar({
  activeDial,
  isMemoryMode,
  filledMap,
  onSelectDial,
}: DialTabBarProps) {
  const order: Exclude<ActiveDial, null>[] = isMemoryMode
    ? ['date', 'time', 'place', 'memory', 'note']
    : ['date', 'time', 'place', 'ticket', 'note'];

  return (
    <View style={styles.tabBar}>
      {order.map((dialKey) => {
        const meta = DIAL_META[dialKey];
        const active = activeDial === dialKey;
        const filled = filledMap[dialKey];

        return (
          <Pressable
            key={dialKey}
            accessibilityRole="button"
            accessibilityLabel={meta.label}
            accessibilityState={{ selected: active }}
            onPress={() => onSelectDial(dialKey)}
            style={styles.tabItem}
          >
            <View style={styles.orbWrap}>
              <View
                style={[styles.orb, active && styles.orbActive]}
              >
                <AppIcon
                  name={meta.icon}
                  size={17}
                  color={active ? mineralInk.onDarkPrimary : mineralInk.primary}
                  active={active}
                />
              </View>
              {filled && !active ? <View style={styles.filledDot} /> : null}
            </View>
            <Text
              numberOfLines={1}
              style={[styles.tabLabel, active && styles.tabLabelActive]}
            >
              {meta.short}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
});

const styles = StyleSheet.create({
  dialCard: {
    backgroundColor: mineralCanvas.surfacePure,
    borderRadius: 18,
    padding: 13,
    gap: 10,
    ...shadows.surfaceCard,
  },
  dialHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dialHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dialTitle: {
    ...typeScale.telemetry,
    fontSize: 11.5,
    letterSpacing: 0.6,
    color: mineralInk.secondary,
  },
  dialBody: {
    gap: 10,
  },
  chipRow: {
    gap: 7,
  },
  dialInput: {
    minWidth: 0,
    width: '100%',
    backgroundColor: mineralCanvas.recessedOnWhite,
    borderRadius: radii.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    color: mineralInk.primary,
    ...webInputReset,
  },
  noteInput: {
    minHeight: 76,
    maxHeight: 140,
  },
  pastToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingTop: 2,
  },
  pastToggleText: {
    fontSize: 12.5,
    fontWeight: '500',
    color: mineralInk.secondary,
  },
  photoPreviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  photoThumb: {
    width: 68,
    height: 48,
    borderRadius: 10,
    backgroundColor: mineralCanvas.recessedOnWhite,
  },
  photoBtns: {
    flexDirection: 'row',
    gap: 7,
  },
  deadlineSection: {
    gap: 8,
    paddingTop: 2,
  },
  deadlineTriggerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  deadlinePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: mineralCanvas.recessedOnWhite,
  },
  deadlinePillText: {
    fontSize: 12,
    fontWeight: '500',
    color: mineralInk.secondary,
    fontVariant: ['tabular-nums'],
  },
  deadlineClearBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: mineralCanvas.recessedOnWhite,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deadlineDrawer: {
    gap: 8,
    paddingTop: 4,
  },
  deadlineKinds: {
    flexDirection: 'row',
    gap: 6,
  },
  tabBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
    ...(Platform.OS === 'web'
      ? ({ outlineStyle: 'none' } as unknown as ViewStyle)
      : null),
  },
  orbWrap: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  orb: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: mineralCanvas.surfacePure,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.floatingOrb,
  },
  orbActive: {
    backgroundColor: mineralGlaze.obsidianAction,
    ...shadows.obsidianOrb,
  },
  filledDot: {
    position: 'absolute',
    top: 1,
    right: 1,
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: mineralGlaze.indigoInk,
  },
  tabLabel: {
    fontSize: 10.5,
    fontWeight: '500',
    color: mineralInk.tertiary,
    includeFontPadding: false,
  },
  tabLabelActive: {
    color: mineralInk.primary,
    fontWeight: '600',
  },
});
