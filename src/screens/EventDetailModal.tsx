import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  Image,
  Keyboard,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as ImagePicker from 'expo-image-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EventItem, TicketStatus } from '../types/event';
import {
  CATEGORY_META,
  MOOD_META,
  TICKET_STATUS_META,
  TICKET_STATUS_ORDER,
} from '../data/seed';
import {
  COVER_PRESETS,
  resolveEventCoverPresetId,
  resolveEventSurface,
} from '../assets/visuals';
import {
  AppButton,
  AppIcon,
  GlassIconButton,
  MorphIcon,
  mineralCanvas,
  mineralGlaze,
  mineralInk,
  radii,
  spacing,
  typeScale,
  webInputReset,
} from '../ui';
import {
  formatEventTimeDetail,
  formatShortDate,
  getDeadlineKindLabel,
  getDaysUntil,
} from '../utils/date';
import { openVenueInMaps } from '../utils/maps';
import { copyText } from '../utils/clipboard';
import { parseDisplayTitle } from '../utils/titleFormat';
import * as haptics from '../utils/haptics';
import { StampBadge } from '../components/StampBadge';
import {
  SegmentedControl,
  SegmentedOption,
} from '../components/SegmentedControl';
import { BottomSheet } from '../components/motion/BottomSheet';
import { FadeSlideIn } from '../components/motion/FadeSlideIn';
import { SmoothImage } from '../components/motion/SmoothImage';
import type { ActiveDial } from './EventEditorModal';

const TICKET_OPTIONS: SegmentedOption<TicketStatus>[] = TICKET_STATUS_ORDER.map(
  (key) => ({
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
  })
);

interface EventDetailModalProps {
  visible: boolean;
  event: EventItem | null;
  initialFocusSeat?: boolean;
  closeRequestRef?: React.MutableRefObject<(() => boolean) | null>;
  onClose: () => void;
  onEdit: (event: EventItem) => void;
  onDeepEdit: (event: EventItem, dial: ActiveDial) => void;
  onEditMemory: (event: EventItem) => void;
  onDuplicateNextDay: (event: EventItem) => void;
  onCheckIn: (event: EventItem) => void;
  onRestoreToUpcoming: (event: EventItem) => void;
  onUpdateTicketStatus: (eventId: string, status: TicketStatus) => void;
  onInlineUpdate: (
    eventId: string,
    patch: Partial<EventItem>,
    toastMsg?: string
  ) => void;
  onUpdateCover: (
    eventId: string,
    patch: { coverPresetId?: string; photoUri?: string }
  ) => void;
  onShowToast: (msg: string) => void;
}

export function EventDetailModal({
  visible,
  event,
  initialFocusSeat = false,
  closeRequestRef,
  onClose,
  onEdit,
  onDeepEdit,
  onEditMemory,
  onDuplicateNextDay,
  onCheckIn,
  onRestoreToUpcoming,
  onUpdateTicketStatus,
  onInlineUpdate,
  onUpdateCover,
  onShowToast,
}: EventDetailModalProps) {
  const insets = useSafeAreaInsets();
  const [displayEvent, setDisplayEvent] = useState<EventItem | null>(event);
  const [coverPickerOpen, setCoverPickerOpen] = useState(false);
  const [seatCopied, setSeatCopied] = useState(false);
  const [venueCopied, setVenueCopied] = useState(false);
  const [photoFailed, setPhotoFailed] = useState(false);

  const [inlineField, setInlineField] = useState<'seat' | 'note' | null>(null);
  const [inlineDraft, setInlineDraft] = useState('');

  const seatCopyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const venueCopyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (event) {
      setDisplayEvent(event);
    }
  }, [event]);

  useEffect(() => {
    setPhotoFailed(false);
  }, [event?.photoUri, displayEvent?.photoUri]);

  useEffect(() => {
    if (visible && initialFocusSeat && event) {
      setInlineDraft(event.seatInfo ?? '');
      setInlineField('seat');
    } else if (!visible) {
      setCoverPickerOpen(false);
      setSeatCopied(false);
      setVenueCopied(false);
      setInlineField(null);
      setInlineDraft('');
    }
    return () => {
      if (seatCopyTimer.current) {
        clearTimeout(seatCopyTimer.current);
        seatCopyTimer.current = null;
      }
      if (venueCopyTimer.current) {
        clearTimeout(venueCopyTimer.current);
        venueCopyTimer.current = null;
      }
    };
  }, [event, initialFocusSeat, visible]);

  const handleClose = useCallback(() => {
    Keyboard.dismiss();
    setInlineField(null);
    onClose();
  }, [onClose]);

  useEffect(() => {
    if (!closeRequestRef) return;
    if (visible) {
      closeRequestRef.current = () => {
        if (inlineField) {
          Keyboard.dismiss();
          setInlineField(null);
          return true;
        }
        if (coverPickerOpen) {
          setCoverPickerOpen(false);
          return true;
        }
        handleClose();
        return true;
      };
    } else {
      closeRequestRef.current = null;
    }
    return () => {
      if (closeRequestRef) closeRequestRef.current = null;
    };
  }, [closeRequestRef, coverPickerOpen, handleClose, inlineField, visible]);

  const activeEvent = event ?? displayEvent;
  if (!activeEvent) {
    return null;
  }

  const category = CATEGORY_META[activeEvent.category];
  const formatted = formatShortDate(activeEvent.date);
  const countdown = getDaysUntil(activeEvent.date);
  const isAttended = activeEvent.status === 'attended';
  const isFlight = activeEvent.category === 'flight';
  const parsedTitle = parseDisplayTitle(activeEvent.title);
  const mood = activeEvent.mood ? MOOD_META[activeEvent.mood] : null;
  const surface = resolveEventSurface(activeEvent);
  const showUserPhoto = surface.hasUserPhoto && !photoFailed;
  const activePresetId = showUserPhoto
    ? null
    : resolveEventCoverPresetId(activeEvent);

  const timeText = formatEventTimeDetail(
    activeEvent.openTime,
    activeEvent.startTime,
    activeEvent.category
  );

  const locationText = [activeEvent.city, activeEvent.venue]
    .filter(Boolean)
    .join(' · ');

  const canPromptSeat =
    !isAttended &&
    !isFlight &&
    !activeEvent.seatInfo &&
    activeEvent.ticketStatus !== 'none';

  const canShowDeadline =
    !isAttended &&
    !isFlight &&
    (activeEvent.ticketStatus === 'lottery' ||
      activeEvent.ticketStatus === 'won');

  const handleOpenExternalUrl = async () => {
    if (!activeEvent.externalUrl) return;
    haptics.selection();
    try {
      await Linking.openURL(activeEvent.externalUrl);
    } catch {
      const ok = await copyText(activeEvent.externalUrl);
      onShowToast(ok ? '已复制链接' : '无法打开链接');
    }
  };

  const commitInlineEdit = () => {
    const trimmed = inlineDraft.trim();
    if (inlineField === 'seat') {
      onInlineUpdate(
        activeEvent.id,
        { seatInfo: trimmed || undefined },
        trimmed ? '已保存座位' : '已清空座位'
      );
    } else if (inlineField === 'note') {
      onInlineUpdate(
        activeEvent.id,
        { note: trimmed || undefined },
        trimmed ? '已保存备注' : '已清空备注'
      );
    }
    haptics.notifySuccess();
    Keyboard.dismiss();
    setInlineField(null);
  };

  const handleCopyVenue = async () => {
    const copyVal = activeEvent.venue || activeEvent.city;
    if (!copyVal) return;
    await copyText(copyVal);
    haptics.selection();
    setVenueCopied(true);
    if (venueCopyTimer.current) clearTimeout(venueCopyTimer.current);
    venueCopyTimer.current = setTimeout(() => {
      setVenueCopied(false);
      venueCopyTimer.current = null;
    }, 1400);
    onShowToast('已复制会场名');
  };

  const handleCopySeat = async () => {
    const seat = activeEvent.seatInfo;
    if (!seat) return;
    await copyText(seat);
    haptics.selection();
    setSeatCopied(true);
    if (seatCopyTimer.current) clearTimeout(seatCopyTimer.current);
    seatCopyTimer.current = setTimeout(() => {
      setSeatCopied(false);
      seatCopyTimer.current = null;
    }, 1400);
    onShowToast('已复制座位号');
  };

  const handlePickCustomPhoto = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
      });
      if (!result.canceled && result.assets[0]?.uri) {
        haptics.selection();
        onUpdateCover(activeEvent.id, { photoUri: result.assets[0].uri });
        onShowToast('已更新封面');
        setCoverPickerOpen(false);
      }
    } catch {
      if (Platform.OS !== 'web') {
        Alert.alert('无法打开相册', '请确认已授予相册访问权限。');
      }
    }
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={handleClose}
      surface="solid"
      keyboardAware
      maxHeight="92%"
      overlayHandle
      zIndex={45}
    >
      <View style={styles.sheetInner}>
        <View style={styles.photoHeader}>
          <SmoothImage
            source={showUserPhoto ? surface.source : surface.fallbackSource}
            onError={showUserPhoto ? () => setPhotoFailed(true) : undefined}
            style={StyleSheet.absoluteFill}
          />
          <LinearGradient
            colors={[
              'rgba(14, 17, 26, 0.24)',
              'rgba(14, 17, 26, 0)',
              'rgba(14, 17, 26, 0.52)',
              'rgba(14, 17, 26, 0.88)',
            ]}
            locations={[0, 0.42, 0.70, 1]}
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          />

          <View style={styles.photoTopBar}>
            <View style={styles.catPill}>
              <AppIcon
                name={activeEvent.category}
                size={12}
                color={mineralInk.onDarkPrimary}
                active
              />
              <Text style={styles.catPillText}>{category.label}</Text>
            </View>

            <View style={styles.topRightBtns}>
              {isAttended ? (
                <GlassIconButton
                  variant="dark"
                  size={34}
                  iconSize={15}
                  icon="edit"
                  accessibilityLabel="编辑基础信息或删除"
                  onPress={() => onEdit(activeEvent)}
                />
              ) : null}
              <GlassIconButton
                variant="dark"
                size={34}
                iconSize={16}
                icon="photo"
                active={coverPickerOpen}
                accessibilityLabel="更换封面"
                onPress={() => setCoverPickerOpen((prev) => !prev)}
              />
              <GlassIconButton
                variant="dark"
                size={34}
                iconSize={16}
                icon="close"
                accessibilityLabel="关闭"
                onPress={handleClose}
              />
            </View>
          </View>

          <View style={styles.photoBottomRow}>
            <View style={{ flex: 1, gap: 3 }}>
              {parsedTitle.badge ? (
                <View style={styles.heroBadge}>
                  <Text style={styles.heroBadgeText}>{parsedTitle.badge}</Text>
                </View>
              ) : null}
              <Text
                style={[
                  styles.heroTitle,
                  parsedTitle.primary.length > 20 && styles.heroTitleCompact,
                ]}
                numberOfLines={3}
              >
                {parsedTitle.primary}
              </Text>
              {parsedTitle.secondary ? (
                <Text style={styles.heroSubtitle} numberOfLines={2}>
                  {parsedTitle.secondary}
                </Text>
              ) : null}
            </View>
            {isFlight ? null : isAttended ? (
              <StampBadge size="md" onPhoto />
            ) : (
              <Text style={styles.heroCountdown}>
                {countdown.diff === 0 ? '今日' : countdown.label}
              </Text>
            )}
          </View>
        </View>

        {coverPickerOpen ? (
          <FadeSlideIn distance={4} style={styles.coverTray}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.coverTrayScroll}
            >
              {COVER_PRESETS.map((preset) => {
                const active = activePresetId === preset.id;
                return (
                  <Pressable
                    key={preset.id}
                    onPress={() => {
                      haptics.selection();
                      onUpdateCover(activeEvent.id, {
                        coverPresetId: preset.id,
                        photoUri: undefined,
                      });
                      onShowToast(`已切换「${preset.label}」`);
                    }}
                    style={[
                      styles.coverThumbWrap,
                      active && styles.coverThumbActive,
                    ]}
                  >
                    <Image
                      source={preset.source}
                      style={styles.coverThumb}
                      resizeMode="cover"
                    />
                    <View
                      style={[
                        styles.presetLabelScrim,
                        active && styles.presetLabelScrimActive,
                      ]}
                    >
                      <Text style={styles.presetLabelText}>{preset.label}</Text>
                    </View>
                    {active ? (
                      <View style={styles.presetCheckBadge}>
                        <AppIcon
                          name="check"
                          size={10}
                          color={mineralInk.primary}
                          active
                        />
                      </View>
                    ) : null}
                  </Pressable>
                );
              })}

              <Pressable
                onPress={handlePickCustomPhoto}
                style={styles.addPhotoTile}
              >
                <AppIcon name="plus" size={14} color={mineralInk.secondary} />
                <Text style={styles.addPhotoText}>相册</Text>
              </Pressable>

              {activeEvent.photoUri ? (
                <Pressable
                  onPress={() => {
                    haptics.selection();
                    onUpdateCover(activeEvent.id, { photoUri: undefined });
                    onShowToast('已移除照片');
                  }}
                  style={styles.removePhotoTile}
                >
                  <AppIcon
                    name="close"
                    size={13}
                    color={mineralInk.secondary}
                  />
                  <Text style={styles.addPhotoText}>移除</Text>
                </Pressable>
              ) : null}
            </ScrollView>
          </FadeSlideIn>
        ) : null}

        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.scrollContent}
        >
          <View style={styles.detailsBody}>
            {/* Date/Time row: unambiguous 开场/开演 + deep-link to Editor date dial */}
            <Pressable
              onPress={() => onDeepEdit(activeEvent, 'date')}
              style={({ pressed }) => [
                styles.iconRow,
                pressed && styles.rowPressed,
              ]}
              accessibilityLabel="修改日期与时间"
            >
              <AppIcon name="calendar" size={16} color={mineralInk.tertiary} />
              <View style={styles.dateTextCol}>
                <Text style={styles.rowValue}>{formatted.full}</Text>
                {timeText ? (
                  <Text style={styles.timeSubValue}>{timeText}</Text>
                ) : null}
              </View>
              <AppIcon
                name="chevron-right"
                size={13}
                color={mineralInk.placeholder}
              />
            </Pressable>

            {/* Location row: hidden on flights (Flight Route Card below owns route display) */}
            {!isFlight ? (
              <View style={styles.iconRow}>
                <Pressable
                  onPress={handleCopyVenue}
                  style={({ pressed }) => [
                    styles.copyMainHit,
                    pressed && styles.rowPressed,
                  ]}
                  accessibilityLabel="复制会场名"
                >
                  <AppIcon
                    name="location"
                    size={16}
                    color={mineralInk.tertiary}
                  />
                  <Text style={[styles.rowValue, styles.flexText]}>
                    {locationText}
                  </Text>
                  <MorphIcon
                    from="copy"
                    to="check"
                    morphed={venueCopied}
                    size={14}
                    fromColor={mineralInk.placeholder}
                    toColor={mineralGlaze.emeraldDot}
                  />
                </Pressable>
                <GlassIconButton
                  variant="tonal"
                  size={38}
                  iconSize={15}
                  icon="navigate"
                  accessibilityLabel="地图导航"
                  onPress={() => {
                    haptics.impactLight();
                    void openVenueInMaps(activeEvent.venue, activeEvent.city);
                  }}
                />
              </View>
            ) : null}

            {/* Flight Route Summary Card */}
            {isFlight ? (
              <View style={styles.flightInfoCard}>
                <View style={styles.flightInfoTop}>
                  <AppIcon
                    name="flight"
                    size={16}
                    color={mineralGlaze.indigoInk}
                    active
                  />
                  <Text style={styles.flightCodeBig}>
                    {activeEvent.flightNo || '航班'}
                  </Text>
                  <Text style={styles.flightTimeRange}>
                    {activeEvent.startTime && activeEvent.endTime
                      ? `${activeEvent.startTime} – ${activeEvent.endTime}`
                      : activeEvent.startTime || ''}
                  </Text>
                </View>
                <Text style={styles.flightRouteBig}>
                  {activeEvent.departure && activeEvent.arrival
                    ? `${activeEvent.departure}  →  ${activeEvent.arrival}`
                    : activeEvent.venue || activeEvent.city}
                </Text>
              </View>
            ) : null}

            {/* Ticket status selector: hidden on attended memories & flights! */}
            {!isAttended && !isFlight ? (
              <View style={styles.segmentedWrap}>
                <SegmentedControl
                  options={TICKET_OPTIONS}
                  value={activeEvent.ticketStatus}
                  onChange={(status) =>
                    onUpdateTicketStatus(activeEvent.id, status)
                  }
                />
              </View>
            ) : null}

            {/* External link (non-flight e+ portal; flights already expose primary bottom CTA) */}
            {activeEvent.externalUrl && !isFlight ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => void handleOpenExternalUrl()}
                style={({ pressed }) => [
                  styles.externalLinkRow,
                  pressed && styles.rowPressed,
                ]}
              >
                <AppIcon
                  name="external-link"
                  size={15.5}
                  color={mineralGlaze.indigoInk}
                />
                <Text style={styles.externalLinkText} numberOfLines={1}>
                  {isFlight ? '打开航班订单（携程 / 航司）' : '打开外部票务链接'}
                </Text>
                <AppIcon
                  name="chevron-right"
                  size={13}
                  color={mineralInk.tertiary}
                />
              </Pressable>
            ) : null}

            {/* Optional Ticket Deadline row (only while lottery/won) */}
            {canShowDeadline ? (
              activeEvent.ticketDeadline ? (
                <Pressable
                  onPress={() => onDeepEdit(activeEvent, 'ticket')}
                  style={({ pressed }) => [
                    styles.iconRow,
                    pressed && styles.rowPressed,
                  ]}
                  accessibilityLabel="修改票务截止日"
                >
                  <AppIcon
                    name="clock"
                    size={16}
                    color={mineralGlaze.ochreInk}
                    active
                  />
                  <Text style={[styles.deadlineDetailText, styles.flexText]}>
                    {getDeadlineKindLabel(activeEvent.ticketDeadlineKind)}期限 ·{' '}
                    {formatShortDate(activeEvent.ticketDeadline).full}
                  </Text>
                  <AppIcon
                    name="chevron-right"
                    size={13}
                    color={mineralInk.placeholder}
                  />
                </Pressable>
              ) : (
                <Pressable
                  onPress={() => onDeepEdit(activeEvent, 'ticket')}
                  style={({ pressed }) => [
                    styles.ghostAddRow,
                    pressed && styles.rowPressed,
                  ]}
                >
                  <AppIcon
                    name="clock"
                    size={16}
                    color={mineralInk.placeholder}
                  />
                  <Text style={styles.ghostAddText}>
                    + 添加截止日（入金 / 放榜 / 发券）
                  </Text>
                </Pressable>
              )
            ) : null}

            {/* Seat row: inline editor OR separated Copy (left) / Edit (right) */}
            {inlineField === 'seat' ? (
              <View style={styles.inlineEditorRow}>
                <AppIcon name="ticket" size={16} color={mineralInk.tertiary} />
                <TextInput
                  autoFocus
                  value={inlineDraft}
                  onChangeText={setInlineDraft}
                  placeholder="座位 / 整理番号"
                  placeholderTextColor={mineralInk.placeholder}
                  style={styles.inlineInput}
                  returnKeyType="done"
                  onSubmitEditing={commitInlineEdit}
                />
                <Pressable
                  onPress={commitInlineEdit}
                  hitSlop={6}
                  style={styles.inlineSaveBtn}
                  accessibilityLabel="保存座位"
                >
                  <AppIcon
                    name="check"
                    size={14}
                    color={mineralInk.onDarkPrimary}
                    active
                  />
                </Pressable>
                <Pressable
                  onPress={() => {
                    Keyboard.dismiss();
                    setInlineField(null);
                  }}
                  hitSlop={6}
                  style={styles.inlineCancelBtn}
                  accessibilityLabel="取消"
                >
                  <AppIcon
                    name="close"
                    size={13}
                    color={mineralInk.secondary}
                  />
                </Pressable>
              </View>
            ) : activeEvent.seatInfo ? (
              <View style={styles.iconRow}>
                <Pressable
                  onPress={handleCopySeat}
                  style={({ pressed }) => [
                    styles.copyMainHit,
                    pressed && styles.rowPressed,
                  ]}
                  accessibilityLabel="复制座位号"
                >
                  <AppIcon
                    name="ticket"
                    size={16}
                    color={mineralInk.tertiary}
                  />
                  <Text style={[styles.rowValue, styles.flexText]}>
                    {activeEvent.seatInfo}
                  </Text>
                  <MorphIcon
                    from="copy"
                    to="check"
                    morphed={seatCopied}
                    size={14}
                    fromColor={mineralInk.placeholder}
                    toColor={mineralGlaze.emeraldDot}
                  />
                </Pressable>
                <Pressable
                  onPress={() => {
                    haptics.selection();
                    setInlineDraft(activeEvent.seatInfo ?? '');
                    setInlineField('seat');
                  }}
                  hitSlop={6}
                  style={styles.editMicroBtn}
                  accessibilityLabel="编辑座位号"
                >
                  <AppIcon
                    name="edit"
                    size={14}
                    color={mineralInk.secondary}
                  />
                </Pressable>
              </View>
            ) : canPromptSeat ? (
              <Pressable
                onPress={() => {
                  haptics.selection();
                  setInlineDraft('');
                  setInlineField('seat');
                }}
                style={({ pressed }) => [
                  styles.ghostAddRow,
                  pressed && styles.rowPressed,
                ]}
              >
                <AppIcon name="ticket" size={16} color={mineralInk.placeholder} />
                <Text style={styles.ghostAddText}>+ 添加座位 / 整理番号</Text>
              </Pressable>
            ) : null}

            {/* Note row: inline editor OR clean tap-to-edit */}
            {inlineField === 'note' ? (
              <View style={[styles.inlineEditorRow, { alignItems: 'flex-start' }]}>
                <View style={{ marginTop: 10 }}>
                  <AppIcon name="note" size={16} color={mineralInk.tertiary} />
                </View>
                <TextInput
                  autoFocus
                  value={inlineDraft}
                  onChangeText={setInlineDraft}
                  placeholder="物贩时间、入金期限、交通贴士…"
                  placeholderTextColor={mineralInk.placeholder}
                  multiline
                  style={[styles.inlineInput, styles.inlineNoteInput]}
                  returnKeyType="done"
                  blurOnSubmit
                  onSubmitEditing={commitInlineEdit}
                />
                <View style={styles.noteBtnsCol}>
                  <Pressable
                    onPress={commitInlineEdit}
                    hitSlop={6}
                    style={styles.inlineSaveBtn}
                    accessibilityLabel="保存备注"
                  >
                    <AppIcon
                      name="check"
                      size={14}
                      color={mineralInk.onDarkPrimary}
                      active
                    />
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      Keyboard.dismiss();
                      setInlineField(null);
                    }}
                    hitSlop={6}
                    style={styles.inlineCancelBtn}
                    accessibilityLabel="取消"
                  >
                    <AppIcon
                      name="close"
                      size={13}
                      color={mineralInk.secondary}
                    />
                  </Pressable>
                </View>
              </View>
            ) : activeEvent.note ? (
              <Pressable
                onPress={() => {
                  haptics.selection();
                  setInlineDraft(activeEvent.note ?? '');
                  setInlineField('note');
                }}
                style={({ pressed }) => [
                  styles.iconRow,
                  { alignItems: 'flex-start' },
                  pressed && styles.rowPressed,
                ]}
                accessibilityLabel="编辑备注"
              >
                <View style={{ marginTop: 2 }}>
                  <AppIcon name="note" size={16} color={mineralInk.tertiary} />
                </View>
                <Text style={styles.noteText}>{activeEvent.note}</Text>
                <AppIcon
                  name="edit"
                  size={13.5}
                  color={mineralInk.placeholder}
                />
              </Pressable>
            ) : !isAttended ? (
              <Pressable
                onPress={() => {
                  haptics.selection();
                  setInlineDraft('');
                  setInlineField('note');
                }}
                style={({ pressed }) => [
                  styles.ghostAddRow,
                  pressed && styles.rowPressed,
                ]}
              >
                <AppIcon name="note" size={16} color={mineralInk.placeholder} />
                <Text style={styles.ghostAddText}>+ 添加备注</Text>
              </Pressable>
            ) : null}

            {/* Attended memory quote & mood */}
            {isAttended && (activeEvent.mood || activeEvent.memoryLine) ? (
              <Pressable
                onPress={() => onEditMemory(activeEvent)}
                style={styles.memoryBlock}
              >
                {activeEvent.memoryLine ? (
                  <View style={styles.quoteBlock}>
                    <View style={styles.quoteBar} />
                    <Text style={styles.memorySentence}>
                      {activeEvent.memoryLine}
                    </Text>
                  </View>
                ) : null}
                {mood ? (
                  <Text style={styles.moodText}>
                    {mood.symbol} {mood.label}
                  </Text>
                ) : null}
              </Pressable>
            ) : null}
          </View>
        </ScrollView>

        <View
          style={[
            styles.bottomBar,
            { paddingBottom: Math.max(insets.bottom, 16) },
          ]}
        >
          {isFlight ? (
            <>
              <AppButton
                variant="tonal"
                size="lg"
                icon="edit"
                label="编辑"
                onPress={() => onEdit(activeEvent)}
              />
              {activeEvent.externalUrl ? (
                <AppButton
                  variant="primary"
                  size="lg"
                  fullWidth
                  icon="external-link"
                  label="打开订单链接"
                  onPress={() => void handleOpenExternalUrl()}
                />
              ) : (
                <AppButton
                  variant="primary"
                  size="lg"
                  fullWidth
                  icon="copy"
                  label="复制航班号"
                  onPress={() => {
                    const code = activeEvent.flightNo || activeEvent.title;
                    void copyText(code).then((ok) =>
                      onShowToast(ok ? `已复制 ${code}` : '复制失败')
                    );
                  }}
                />
              )}
            </>
          ) : isAttended ? (
            <>
              <AppButton
                variant="tonal"
                size="lg"
                label="移回计划"
                onPress={() => onRestoreToUpcoming(activeEvent)}
              />
              <AppButton
                variant="primary"
                size="lg"
                fullWidth
                icon="edit"
                label="编辑足迹"
                onPress={() => onEditMemory(activeEvent)}
              />
            </>
          ) : (
            <>
              <AppButton
                variant="tonal"
                size="lg"
                icon="edit"
                label="编辑"
                onPress={() => onEdit(activeEvent)}
              />
              <AppButton
                variant="tonal"
                size="lg"
                icon="duplicate"
                label="+ 次日"
                onPress={() => onDuplicateNextDay(activeEvent)}
              />
              <AppButton
                variant="primary"
                size="lg"
                fullWidth
                icon="check-circle"
                label="打卡"
                onPress={() => onCheckIn(activeEvent)}
              />
            </>
          )}
        </View>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  sheetInner: {
    backgroundColor: mineralCanvas.surfacePure,
  },
  photoHeader: {
    height: 204,
    width: '100%',
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: '#181C26',
    justifyContent: 'space-between',
    padding: spacing.page,
    paddingTop: 22,
  },
  photoTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  topRightBtns: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  catPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: mineralGlaze.mediaSmoked,
  },
  catPillText: {
    ...typeScale.telemetry,
    fontSize: 11,
    letterSpacing: 0.4,
    color: mineralInk.onDarkPrimary,
  },
  photoBottomRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 12,
  },
  heroTitle: {
    flex: 1,
    fontSize: 21,
    fontWeight: '700',
    lineHeight: 27,
    letterSpacing: -0.35,
    color: mineralInk.onDarkPrimary,
  },
  heroTitleCompact: {
    fontSize: 18,
    lineHeight: 23,
  },
  heroSubtitle: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.80)',
  },
  heroBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 5,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    marginBottom: 2,
  },
  heroBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 0.4,
  },
  flightInfoCard: {
    backgroundColor: '#EEF0F5',
    borderRadius: 16,
    padding: 14,
    gap: 6,
  },
  flightInfoTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  flightCodeBig: {
    fontSize: 15,
    fontWeight: '700',
    color: mineralGlaze.indigoInk,
    fontVariant: ['tabular-nums'],
  },
  flightTimeRange: {
    fontSize: 13,
    fontWeight: '600',
    color: mineralInk.secondary,
    fontVariant: ['tabular-nums'],
    marginLeft: 'auto',
  },
  flightRouteBig: {
    fontSize: 15,
    fontWeight: '600',
    color: mineralInk.primary,
  },
  externalLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 11,
    paddingHorizontal: 13,
    borderRadius: 12,
    backgroundColor: mineralGlaze.indigoBg,
  },
  externalLinkText: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '600',
    color: mineralGlaze.indigoInk,
  },
  heroCountdown: {
    ...typeScale.telemetry,
    fontSize: 13,
    letterSpacing: 0.4,
    color: mineralInk.onDarkPrimary,
    paddingBottom: 2,
  },
  coverTray: {
    backgroundColor: mineralCanvas.recessedOnWhite,
    paddingVertical: 10,
  },
  coverTrayScroll: {
    paddingHorizontal: spacing.page,
    gap: 8,
    alignItems: 'center',
  },
  coverThumbWrap: {
    width: 62,
    height: 44,
    borderRadius: 10,
    overflow: 'hidden',
    position: 'relative',
  },
  coverThumbActive: {
    transform: [{ scale: 0.96 }],
  },
  coverThumb: {
    width: '100%',
    height: '100%',
  },
  presetLabelScrim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(14, 17, 26, 0.34)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetLabelScrimActive: {
    backgroundColor: 'rgba(14, 17, 26, 0.14)',
  },
  presetLabelText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: mineralInk.onDarkPrimary,
  },
  presetCheckBadge: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 15,
    height: 15,
    borderRadius: 7.5,
    backgroundColor: mineralCanvas.surfacePure,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addPhotoTile: {
    width: 62,
    height: 44,
    borderRadius: 10,
    backgroundColor: mineralCanvas.surfacePure,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 2,
  },
  removePhotoTile: {
    width: 58,
    height: 44,
    borderRadius: 10,
    backgroundColor: mineralCanvas.recessedOnSheet,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 2,
  },
  addPhotoText: {
    fontSize: 11,
    fontWeight: '600',
    color: mineralInk.secondary,
  },
  scrollContent: {
    paddingHorizontal: spacing.page,
    paddingTop: 18,
    paddingBottom: spacing.lg,
  },
  detailsBody: {
    gap: 15,
  },
  iconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  rowPressed: {
    opacity: 0.65,
  },
  dateTextCol: {
    flex: 1,
    gap: 1,
  },
  rowValue: {
    fontSize: 14.5,
    fontWeight: '600',
    color: mineralInk.primary,
    lineHeight: 20,
    fontVariant: ['tabular-nums'],
  },
  timeSubValue: {
    fontSize: 12.5,
    fontWeight: '500',
    color: mineralInk.secondary,
    fontVariant: ['tabular-nums'],
  },
  copyMainHit: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingVertical: 2,
  },
  flexText: {
    flex: 1,
    minWidth: 0,
  },
  editMicroBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: mineralCanvas.recessedOnWhite,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  segmentedWrap: {
    paddingVertical: 2,
  },
  ghostAddRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingVertical: 3,
  },
  ghostAddText: {
    fontSize: 13.5,
    fontWeight: '500',
    color: mineralInk.tertiary,
  },
  deadlineDetailText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: mineralGlaze.ochreInk,
    fontVariant: ['tabular-nums'],
  },
  inlineEditorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  inlineInput: {
    flex: 1,
    minWidth: 0,
    backgroundColor: mineralCanvas.recessedOnWhite,
    borderRadius: radii.sm,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
    color: mineralInk.primary,
    ...webInputReset,
  },
  inlineNoteInput: {
    minHeight: 56,
    maxHeight: 110,
  },
  noteBtnsCol: {
    gap: 6,
  },
  inlineSaveBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: mineralGlaze.obsidianAction,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  inlineCancelBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: mineralCanvas.recessedOnWhite,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  noteText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '400',
    color: mineralInk.secondary,
    lineHeight: 21,
  },
  memoryBlock: {
    backgroundColor: mineralCanvas.recessedOnWhite,
    borderRadius: radii.md,
    padding: 14,
    gap: 8,
  },
  quoteBlock: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 10,
  },
  quoteBar: {
    width: 2,
    borderRadius: 1,
    backgroundColor: mineralInk.hairlineStrong,
  },
  memorySentence: {
    flex: 1,
    fontSize: 14,
    color: mineralInk.primary,
    lineHeight: 20,
  },
  moodText: {
    alignSelf: 'flex-end',
    ...typeScale.telemetry,
    fontSize: 11.5,
    letterSpacing: 0.4,
    color: mineralInk.secondary,
  },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: spacing.page,
    paddingTop: spacing.sm,
    backgroundColor: mineralCanvas.recessedOnWhite,
  },
});
