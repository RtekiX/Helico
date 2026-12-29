import React, { useCallback, useEffect, useRef, useState, useMemo } from 'react';
import {
  Alert,
  Keyboard,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EventItem,
  TicketStatus } from '../types/event';
import { CATEGORY_META,
  MOOD_META } from '../utils/eventMeta';
import { resolveEventSurface } from '../assets/visuals';
import {
  AppButton,
  AppIcon,
  GlassIconButton,
  MorphIcon,
  SoraBadge,
  SoraCoverFrame,
  SoraStarMark,
  soraFonts,
  webInputReset,
  soraFixedStage,
  soraRadius,
  useSoraTheme,
  SoraTheme,
} from '../ui';
import {
  formatCountdownParts,
  formatDotDateJp,
} from '../utils/date';
import { openVenueInMaps } from '../utils/maps';
import { buildEventXShareText, openXIntentSync } from '../utils/xShare';
import { copyText } from '../utils/clipboard';
import { parseDisplayTitle } from '../utils/titleFormat';
import * as haptics from '../utils/haptics';
import {
  BottomSheet,
  BottomSheetDragHeader,
  BottomSheetScrollView,
} from '../components/motion/BottomSheet';
import type { ActiveDial } from './EventEditorModal';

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
  onOpenVenueMap?: (venue?: string, city?: string, lat?: number, lon?: number) => void;
  onOpenUrl?: (url: string, title?: string) => void;
  onShowToast: (msg: string) => void;
}

/**
 * 「空織 · Soraori」v7 Folio Detail Sheet
 * - Pure #FFFFFF reading paper, 1.8x prose line-height
 * - <SoraCoverFrame> 4-layer veiled hero with direct photo upload
 * - Confirmed-only philosophy: lottery status switcher REMOVED
 */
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
  onInlineUpdate,
  onUpdateCover,
  onOpenVenueMap,
  onOpenUrl,
  onShowToast,
}: EventDetailModalProps) {
  const { theme } = useSoraTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const insets = useSafeAreaInsets();
  const [displayEvent, setDisplayEvent] = useState<EventItem | null>(event);
  const [seatCopied, setSeatCopied] = useState(false);
  const [venueCopied, setVenueCopied] = useState(false);
  const [photoFailed, setPhotoFailed] = useState(false);

  const [inlineField, setInlineField] = useState<'seat' | 'note' | null>(null);
  const [inlineDraft, setInlineDraft] = useState('');

  const seatCopyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const venueCopyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (event) setDisplayEvent(event);
  }, [event]);

  useEffect(() => {
    setPhotoFailed(false);
  }, [event?.photoUri, displayEvent?.photoUri]);

  useEffect(() => {
    if (visible && initialFocusSeat && event) {
      setInlineDraft(event.seatInfo ?? '');
      setInlineField('seat');
    } else if (!visible) {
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
        handleClose();
        return true;
      };
    } else {
      closeRequestRef.current = null;
    }
    return () => {
      if (closeRequestRef) closeRequestRef.current = null;
    };
  }, [closeRequestRef, handleClose, inlineField, visible]);

  const activeEvent = event ?? displayEvent;
  if (!activeEvent) return null;

  const category = CATEGORY_META[activeEvent.category];
  const countdownParts = formatCountdownParts(activeEvent.date);
  const isAttended = activeEvent.status === 'attended';
  const isFlight = activeEvent.category === 'flight';
  const parsedTitle = parseDisplayTitle(activeEvent.title);
  const mood = activeEvent.mood ? MOOD_META[activeEvent.mood] : null;
  const surface = resolveEventSurface(activeEvent);
  const showUserPhoto = surface.hasUserPhoto && !photoFailed;

  const timeText = [activeEvent.openTime, activeEvent.startTime]
    .filter(Boolean)
    .join(' → ');
  const catIconName =
    activeEvent.category === 'flight'
      ? 'flight'
      : activeEvent.category === 'pilgrimage'
        ? 'pilgrimage'
        : 'ticket';
  const locationText = [activeEvent.city, activeEvent.venue]
    .filter(Boolean)
    .join(' · ');

  const handleOpenExternalUrl = async () => {
    if (!activeEvent.externalUrl) return;
    haptics.selection();
    if (onOpenUrl) {
      onOpenUrl(activeEvent.externalUrl, activeEvent.flightNo || activeEvent.title);
      return;
    }
    try {
      await Linking.openURL(activeEvent.externalUrl);
    } catch {
      const ok = await copyText(activeEvent.externalUrl);
      onShowToast(ok ? '已复制链接' : '无法打开链接');
    }
  };

  const handleShareEventToX = async () => {
    if (activeEvent.category === 'flight') return;
    haptics.selection();
    const text = buildEventXShareText(activeEvent);
    const opened = openXIntentSync(text);
    if (!opened) {
      const ok = await copyText(text);
      onShowToast(ok ? '已复制文案，请在 X 粘贴' : '暂时无法打开 X');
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
      surface="frosted"
      keyboardAware
      maxHeight="92%"
      overlayHandle
      zIndex={45}
    >
      <View style={styles.sheetInner}>
        {isFlight && !showUserPhoto ? (
          <BottomSheetDragHeader style={styles.compactFlightHeader}>
            <View style={styles.catOrbLight} accessibilityLabel={category.label}>
              <AppIcon name={catIconName} size={15} color={theme.color.text.primary} />
            </View>
            <Text style={styles.compactFlightTitle} numberOfLines={1}>
              {activeEvent.flightNo || '航班'}
            </Text>
            <View style={styles.topRightBtns}>
              <GlassIconButton
                variant="tonal"
                size={34}
                iconSize={15}
                icon="photo-plus"
                iconColor={theme.color.text.secondary}
                accessibilityLabel="上传或更换封面"
                onPress={handlePickCustomPhoto}
              />
              <GlassIconButton
                variant="tonal"
                size={34}
                iconSize={16}
                icon="close"
                iconColor={theme.color.text.secondary}
                accessibilityLabel="关闭"
                onPress={handleClose}
              />
            </View>
          </BottomSheetDragHeader>
        ) : (
        <SoraCoverFrame
          source={showUserPhoto ? surface.source : surface.fallbackSource}
          variant="hero"
          onError={showUserPhoto ? () => setPhotoFailed(true) : undefined}
          style={styles.heroFrame}
        >
          <View style={styles.photoInner}>
            <BottomSheetDragHeader style={styles.photoTopBar}>
              <View style={styles.catOrb} accessibilityLabel={category.label}>
                <AppIcon name={catIconName} size={14} color={soraFixedStage.inkPrimary} />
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
                  iconSize={15.5}
                  icon="photo-plus"
                  accessibilityLabel="上传或更换封面"
                  onPress={handlePickCustomPhoto}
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
            </BottomSheetDragHeader>

            <View style={styles.photoBottomRow}>
              <View style={{ flex: 1, gap: 4 }}>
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
                <SoraStarMark size={20} color={soraFixedStage.accentLuminous} />
              ) : countdownParts.primary ? (
                <View style={styles.heroScrimChip}>
                  {countdownParts.kind === 'today' ? (
                    <SoraStarMark
                      size={14}
                      color="#F7B98D"
                      centerColor={soraFixedStage.inkPrimary}
                    />
                  ) : null}
                  <Text style={styles.heroScrimChipPrimary}>
                    {countdownParts.primary}
                  </Text>
                  {countdownParts.unit ? (
                    <Text style={styles.heroScrimChipUnit}>
                      {countdownParts.unit}
                    </Text>
                  ) : null}
                </View>
              ) : null}
            </View>
          </View>
        </SoraCoverFrame>
        )}

        <BottomSheetScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.scrollContent}
        >
          <View style={styles.detailsBody}>
            <Pressable
              onPress={() => onDeepEdit(activeEvent, 'date')}
              style={({ pressed }) => [
                styles.iconRow,
                pressed && styles.rowPressed,
              ]}
              accessibilityLabel="修改日期与时间"
            >
              <AppIcon name="calendar" size={16} color={theme.color.text.tertiary} />
              <View style={styles.dateTextCol}>
                <Text style={styles.rowValue}>{formatDotDateJp(activeEvent.date)}</Text>
                {timeText ? (
                  <Text style={styles.timeSubValue}>{timeText}</Text>
                ) : null}
              </View>
              <AppIcon
                name="edit"
                size={13}
                color={theme.color.icon.muted}
              />
            </Pressable>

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
                  <AppIcon name="location" size={16} color={theme.color.text.tertiary} />
                  <View style={styles.locationGutterRow}>
                    {activeEvent.city ? (
                      <Text style={styles.rowValue}>{activeEvent.city}</Text>
                    ) : null}
                    {activeEvent.venue && activeEvent.venue !== activeEvent.city ? (
                      <Text style={[styles.venueDetailSub, styles.flexText]} numberOfLines={2}>
                        {activeEvent.venue}
                      </Text>
                    ) : !activeEvent.city ? (
                      <Text style={[styles.rowValue, styles.flexText]}>
                        {locationText}
                      </Text>
                    ) : null}
                  </View>
                  <MorphIcon
                    from="copy"
                    to="check"
                    morphed={venueCopied}
                    size={14}
                    fromColor={theme.color.text.disabled}
                    toColor={theme.color.semantic.success}
                  />
                </Pressable>
                <GlassIconButton
                  variant="tonal"
                  size={36}
                  iconSize={15}
                  icon="navigate"
                  iconColor={theme.color.semantic.accent}
                  accessibilityLabel="地图导航"
                  onPress={() => {
                    haptics.impactLight();
                    if (onOpenVenueMap) {
                      onOpenVenueMap(
                        activeEvent.venue,
                        activeEvent.city,
                        activeEvent.lat,
                        activeEvent.lon
                      );
                    } else {
                      void openVenueInMaps(
                        activeEvent.venue,
                        activeEvent.city,
                        activeEvent.lat,
                        activeEvent.lon
                      );
                    }
                  }}
                />
              </View>
            ) : null}

            {isFlight ? (
              <View style={styles.flightInfoCard}>
                <View style={styles.flightInfoTop}>
                  <AppIcon
                    name="flight"
                    size={16}
                    color={theme.color.text.secondary}
                  />
                  {activeEvent.startTime && activeEvent.endTime ? (
                    <Text style={styles.flightTimePrimary}>
                      {activeEvent.startTime}
                      <Text style={styles.flightDash}>{' – '}</Text>
                      {activeEvent.endTime}
                    </Text>
                  ) : (
                    <Text style={styles.flightTimePrimary}>
                      {activeEvent.startTime || activeEvent.title}
                    </Text>
                  )}
                  <Text style={styles.flightCodeRail}>
                    {activeEvent.flightNo || ''}
                  </Text>
                </View>
                <Text style={styles.flightRouteBig}>
                  {activeEvent.departure && activeEvent.arrival
                    ? `${activeEvent.departure}  →  ${activeEvent.arrival}`
                    : activeEvent.venue || activeEvent.city}
                </Text>
              </View>
            ) : null}

            {activeEvent.externalUrl && !isFlight ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="打开外部链接"
                onPress={() => void handleOpenExternalUrl()}
                style={({ pressed }) => [
                  styles.externalLinkRow,
                  pressed && styles.rowPressed,
                ]}
              >
                <AppIcon
                  name="globe"
                  size={16}
                  color={theme.color.semantic.accent}
                />
                <Text style={styles.externalLinkText} numberOfLines={1}>
                  {activeEvent.externalUrl.replace(/^https?:\/\/(www\.)?/, '').split('/')[0]}
                </Text>
                <AppIcon
                  name="external-link"
                  size={14}
                  color={theme.color.text.secondary}
                />
              </Pressable>
            ) : null}

            {inlineField === 'seat' ? (
              <View style={styles.inlineEditorRow}>
                <AppIcon name="ticket" size={16} color={theme.color.text.tertiary} />
                <TextInput
                  autoFocus
                  value={inlineDraft}
                  onChangeText={setInlineDraft}
                  placeholder="座位 / 整理番号"
                  placeholderTextColor={theme.color.text.disabled}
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
                    color={soraFixedStage.inkPrimary}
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
                  <AppIcon name="close" size={13} color={theme.color.text.secondary} />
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
                  <AppIcon name="ticket" size={16} color={theme.color.text.tertiary} />
                  <Text style={[styles.rowValue, styles.flexText]}>
                    {activeEvent.seatInfo}
                  </Text>
                  <MorphIcon
                    from="copy"
                    to="check"
                    morphed={seatCopied}
                    size={14}
                    fromColor={theme.color.text.disabled}
                    toColor={theme.color.semantic.success}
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
                  <AppIcon name="edit" size={14} color={theme.color.text.secondary} />
                </Pressable>
              </View>
            ) : !isAttended && !isFlight ? (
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
                <AppIcon name="ticket" size={14} color={theme.color.text.tertiary} />
                <Text style={styles.ghostAddText}>+ 座位</Text>
              </Pressable>
            ) : null}

            {inlineField === 'note' ? (
              <View style={[styles.inlineEditorRow, { alignItems: 'flex-start' }]}>
                <View style={{ marginTop: 10 }}>
                  <AppIcon name="note" size={16} color={theme.color.text.tertiary} />
                </View>
                <TextInput
                  autoFocus
                  value={inlineDraft}
                  onChangeText={setInlineDraft}
                  placeholder="物贩时间、交通贴士、演出回忆…"
                  placeholderTextColor={theme.color.text.disabled}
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
                      color={soraFixedStage.inkPrimary}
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
                    <AppIcon name="close" size={13} color={theme.color.text.secondary} />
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
                <View style={{ marginTop: 4 }}>
                  <AppIcon name="note" size={16} color={theme.color.text.tertiary} />
                </View>
                <Text style={styles.noteText}>{activeEvent.note}</Text>
                <AppIcon name="edit" size={13.5} color={theme.color.text.disabled} />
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
                <AppIcon name="note" size={14} color={theme.color.text.tertiary} />
                <Text style={styles.ghostAddText}>+ 备注</Text>
              </Pressable>
            ) : null}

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
                    <AppIcon name="edit" size={13} color={theme.color.icon.muted} />
                  </View>
                ) : null}
                {mood ? (
                  <View style={{ alignSelf: 'flex-end' }}>
                    <SoraBadge tone="accent" label={`${mood.symbol} ${mood.label}`} />
                  </View>
                ) : null}
              </Pressable>
            ) : null}
          </View>
        </BottomSheetScrollView>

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
                accessibilityLabel="编辑"
                label=""
                onPress={() => onEdit(activeEvent)}
              />
              {activeEvent.externalUrl ? (
                <AppButton
                  variant="primary"
                  size="lg"
                  fullWidth
                  icon="external-link"
                  accessibilityLabel="打开订单链接"
                  label=""
                  onPress={() => void handleOpenExternalUrl()}
                />
              ) : (
                <AppButton
                  variant="primary"
                  size="lg"
                  fullWidth
                  icon="copy"
                  accessibilityLabel="复制航班号"
                  label={activeEvent.flightNo ? `复制 ${activeEvent.flightNo}` : '复制航班'}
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
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="移回计划"
                onPress={() => onRestoreToUpcoming(activeEvent)}
                style={styles.detailIconBtnTonal}
              >
                <AppIcon name="restore" size={16} color={theme.color.text.secondary} />
                <AppIcon name="calendar" size={15} color={theme.color.text.secondary} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="分享到 X"
                onPress={() => void handleShareEventToX()}
                style={styles.detailIconOrb}
              >
                <AppIcon name="x-logo" size={16} color={theme.color.text.primary} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="编辑足迹"
                onPress={() => onEditMemory(activeEvent)}
                style={styles.detailIconBtnPrimary}
              >
                <AppIcon name="edit" size={17} color={soraFixedStage.inkPrimary} />
              </Pressable>
            </>
          ) : (
            <>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="编辑"
                onPress={() => onEdit(activeEvent)}
                style={styles.detailIconOrb}
              >
                <AppIcon name="edit" size={17} color={theme.color.text.secondary} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="复制到次日"
                onPress={() => onDuplicateNextDay(activeEvent)}
                style={styles.detailIconOrb}
              >
                <AppIcon name="duplicate" size={17} color={theme.color.text.secondary} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="分享到 X"
                onPress={() => void handleShareEventToX()}
                style={styles.detailIconOrb}
              >
                <AppIcon name="x-logo" size={16} color={theme.color.text.primary} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="打卡"
                onPress={() => onCheckIn(activeEvent)}
                style={styles.detailIconBtnPrimary}
              >
                <AppIcon name="check" size={18} color={soraFixedStage.inkPrimary} />
                <SoraStarMark size={13} color={soraFixedStage.accentLuminous} />
              </Pressable>
            </>
          )}
        </View>
      </View>
    </BottomSheet>
  );
}

const makeStyles = (theme: SoraTheme) => StyleSheet.create({
  sheetInner: {
    backgroundColor: theme.color.bg.surface.elevated,
  },
  compactFlightHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 6,
    gap: 10,
  },
  catOrbLight: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: theme.color.bg.layer.raisedSolid,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compactFlightTitle: {
    flex: 1,
    fontFamily: soraFonts.monoSemiBold,
    fontSize: 17,
    color: theme.color.text.primary,
    fontVariant: ['tabular-nums'],
  },
  flightDash: {
    fontFamily: soraFonts.uiRegular,
    fontSize: 14,
    color: theme.color.text.tertiary,
  },
  heroFrame: {
    height: 224,
    width: '100%',
    borderRadius: 0,
  },
  photoInner: {
    flex: 1,
    justifyContent: 'space-between',
    padding: 20,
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
  catOrb: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(24, 29, 46, 0.44)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailIconOrb: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: theme.color.bg.layer.raisedSolid,
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailIconBtnTonal: {
    height: 48,
    paddingHorizontal: 18,
    borderRadius: 24,
    backgroundColor: theme.color.bg.layer.raisedSolid,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  detailIconBtnPrimary: {
    flex: 1,
    height: 48,
    borderRadius: 24,
    backgroundColor: theme.color.text.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  catPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: soraRadius.full,
    backgroundColor: 'rgba(20, 27, 45, 0.48)',
  },
  catPillText: {
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 11,
    color: soraFixedStage.inkPrimary,
  },
  coverUploadPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 11,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(20, 27, 45, 0.52)',
  },
  coverUploadText: {
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 12,
    color: soraFixedStage.inkPrimary,
  },
  photoBottomRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 12,
  },
  heroBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: soraRadius.full,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
  },
  heroBadgeText: {
    fontFamily: soraFonts.monoSemiBold,
    fontSize: 11,
    color: soraFixedStage.inkPrimary,
  },
  heroTitle: {
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 20,
    lineHeight: 28,
    letterSpacing: -0.35,
    color: soraFixedStage.inkPrimary,
  },
  heroTitleCompact: {
    fontSize: 17,
    lineHeight: 24,
  },
  heroSubtitle: {
    fontFamily: soraFonts.uiRegular,
    fontSize: 14,
    lineHeight: 19,
    color: soraFixedStage.inkSecondary,
  },
  heroScrimChip: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
    flexShrink: 0,
    backgroundColor: 'rgba(19, 24, 34, 0.68)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.22)',
    borderRadius: soraRadius.full,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  heroScrimChipPrimary: {
    fontFamily: soraFonts.displaySemiBold,
    fontSize: 17,
    lineHeight: 21,
    color: soraFixedStage.inkPrimary,
    fontVariant: ['tabular-nums'],
  },
  heroScrimChipUnit: {
    fontFamily: soraFonts.uiRegular,
    fontSize: 12,
    lineHeight: 16,
    color: soraFixedStage.inkSecondary,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 20,
  },
  detailsBody: {
    gap: 16,
  },
  iconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  rowPressed: {
    opacity: 0.65,
  },
  dateTextCol: {
    flex: 1,
    gap: 2,
  },
  rowValue: {
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 14,
    color: theme.color.text.primary,
    lineHeight: 21,
    fontVariant: ['tabular-nums'],
  },
  timeSubValue: {
    fontFamily: soraFonts.monoRegular,
    fontSize: 12,
    color: theme.color.text.secondary,
    fontVariant: ['tabular-nums'],
  },
  copyMainHit: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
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
    backgroundColor: theme.color.bg.layer.raisedSolid,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  flightInfoCard: {
    backgroundColor: theme.color.bg.layer.raisedSolid,
    borderRadius: 16,
    padding: 14,
    gap: 6,
  },
  flightInfoTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  locationGutterRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minWidth: 0,
  },
  venueDetailSub: {
    fontFamily: soraFonts.uiRegular,
    fontSize: 14,
    color: theme.color.text.secondary,
  },
  flightTimePrimary: {
    fontFamily: soraFonts.monoSemiBold,
    fontSize: 17,
    color: theme.color.text.primary,
    fontVariant: ['tabular-nums'],
  },
  flightCodeRail: {
    fontFamily: soraFonts.monoSemiBold,
    fontSize: 12,
    color: theme.color.text.secondary,
    marginLeft: 'auto',
    fontVariant: ['tabular-nums'],
  },
  flightRouteBig: {
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 14,
    color: theme.color.text.primary,
  },
  externalLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 11,
    paddingHorizontal: 13,
    borderRadius: 12,
    backgroundColor: theme.semanticSoft.accent,
  },
  externalLinkText: {
    flex: 1,
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 14,
    color: theme.color.semantic.accent,
  },
  ghostAddRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 3,
  },
  ghostAddText: {
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 14,
    color: theme.color.text.tertiary,
  },
  inlineEditorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  inlineInput: {
    flex: 1,
    minWidth: 0,
    backgroundColor: theme.color.bg.layer.raisedSolid,
    borderRadius: soraRadius.sm,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontFamily: soraFonts.uiRegular,
    fontSize: 14,
    color: theme.color.text.primary,
    ...webInputReset,
  },
  inlineNoteInput: {
    minHeight: 60,
    maxHeight: 120,
    lineHeight: 22,
  },
  noteBtnsCol: {
    gap: 6,
  },
  inlineSaveBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: theme.color.bg.action.strong,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  inlineCancelBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: theme.color.bg.layer.raisedSolid,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  noteText: {
    flex: 1,
    fontFamily: soraFonts.uiRegular,
    fontSize: 14,
    color: theme.color.text.secondary,
    lineHeight: 26, // 1.8x reading paper rhythm
  },
  memoryBlock: {
    backgroundColor: theme.color.bg.layer.raisedSolid,
    borderRadius: soraRadius.md,
    padding: 16,
    gap: 10,
  },
  quoteBlock: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 10,
  },
  quoteBar: {
    width: 2,
    borderRadius: 1,
    backgroundColor: theme.color.semantic.accent,
  },
  memorySentence: {
    flex: 1,
    fontFamily: soraFonts.uiRegular,
    fontSize: 14,
    color: theme.color.text.primary,
    lineHeight: 26,
  },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 20,
    paddingTop: 12,
    backgroundColor: theme.color.bg.surface.base,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: theme.color.divider.hairline.subtle,
  },
});
