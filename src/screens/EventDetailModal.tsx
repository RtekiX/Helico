import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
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
import * as ImagePicker from 'expo-image-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EventItem, TicketStatus } from '../types/event';
import { CATEGORY_META, MOOD_META } from '../data/seed';
import { resolveEventSurface } from '../assets/visuals';
import {
  AppButton,
  AppIcon,
  GlassIconButton,
  MorphIcon,
  SoraBadge,
  SoraCoverFrame,
  SoraStarMark,
  soraAccent,
  soraCanvas,
  soraFonts,
  soraInk,
  soraSemantics,
  radii,
  spacing,
  webInputReset,
} from '../ui';
import {
  formatDotDateJp,
  getDaysUntil,
} from '../utils/date';
import { openVenueInMaps } from '../utils/maps';
import { buildEventXShareText, openXIntentSync } from '../utils/xShare';
import { copyText } from '../utils/clipboard';
import { parseDisplayTitle } from '../utils/titleFormat';
import * as haptics from '../utils/haptics';
import { BottomSheet } from '../components/motion/BottomSheet';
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
  const countdown = getDaysUntil(activeEvent.date);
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
      surface="solid"
      keyboardAware
      maxHeight="92%"
      overlayHandle
      zIndex={45}
    >
      <View style={styles.sheetInner}>
        <SoraCoverFrame
          source={showUserPhoto ? surface.source : surface.fallbackSource}
          variant="hero"
          onError={showUserPhoto ? () => setPhotoFailed(true) : undefined}
          style={styles.heroFrame}
        >
          <View style={styles.photoInner}>
            <View style={styles.photoTopBar}>
              <View style={styles.catOrb} accessibilityLabel={category.label}>
                <AppIcon name={catIconName} size={14} color={soraInk.stageIvory} />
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
            </View>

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
                <SoraStarMark size={20} color={soraAccent.irisLuminous} />
              ) : (
                <Text style={styles.heroCountdown}>
                  {countdown.diff === 0 ? 'D-0' : `D-${Math.max(0, countdown.diff)}`}
                </Text>
              )}
            </View>
          </View>
        </SoraCoverFrame>

        <ScrollView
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
              <AppIcon name="calendar" size={16} color={soraInk.cedarMist} />
              <View style={styles.dateTextCol}>
                <Text style={styles.rowValue}>{formatDotDateJp(activeEvent.date)}</Text>
                {timeText ? (
                  <Text style={styles.timeSubValue}>{timeText}</Text>
                ) : null}
              </View>
              <AppIcon
                name="chevron-right"
                size={13}
                color={soraInk.placeholder}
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
                  <AppIcon name="location" size={16} color={soraInk.cedarMist} />
                  <Text style={[styles.rowValue, styles.flexText]}>
                    {locationText}
                  </Text>
                  <MorphIcon
                    from="copy"
                    to="check"
                    morphed={venueCopied}
                    size={14}
                    fromColor={soraInk.placeholder}
                    toColor={soraSemantics.pine.dot}
                  />
                </Pressable>
                <GlassIconButton
                  variant="tonal"
                  size={36}
                  iconSize={15}
                  icon="navigate"
                  iconColor={soraAccent.irisPrimary}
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
                    color={soraAccent.irisPrimary}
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
                  color={soraAccent.irisPrimary}
                />
                <Text style={styles.externalLinkText} numberOfLines={1}>
                  打开外部票务链接
                </Text>
                <AppIcon
                  name="chevron-right"
                  size={13}
                  color={soraInk.cedarMist}
                />
              </Pressable>
            ) : null}

            {inlineField === 'seat' ? (
              <View style={styles.inlineEditorRow}>
                <AppIcon name="ticket" size={16} color={soraInk.cedarMist} />
                <TextInput
                  autoFocus
                  value={inlineDraft}
                  onChangeText={setInlineDraft}
                  placeholder="座位 / 整理番号"
                  placeholderTextColor={soraInk.placeholder}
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
                    color={soraInk.stageIvory}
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
                  <AppIcon name="close" size={13} color={soraInk.cedarSlate} />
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
                  <AppIcon name="ticket" size={16} color={soraInk.cedarMist} />
                  <Text style={[styles.rowValue, styles.flexText]}>
                    {activeEvent.seatInfo}
                  </Text>
                  <MorphIcon
                    from="copy"
                    to="check"
                    morphed={seatCopied}
                    size={14}
                    fromColor={soraInk.placeholder}
                    toColor={soraSemantics.pine.dot}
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
                  <AppIcon name="edit" size={14} color={soraInk.cedarSlate} />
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
                <AppIcon name="ticket" size={16} color={soraInk.placeholder} />
                <AppIcon name="plus" size={12.5} color={soraInk.placeholder} />
              </Pressable>
            ) : null}

            {inlineField === 'note' ? (
              <View style={[styles.inlineEditorRow, { alignItems: 'flex-start' }]}>
                <View style={{ marginTop: 10 }}>
                  <AppIcon name="note" size={16} color={soraInk.cedarMist} />
                </View>
                <TextInput
                  autoFocus
                  value={inlineDraft}
                  onChangeText={setInlineDraft}
                  placeholder="物贩时间、交通贴士、演出回忆…"
                  placeholderTextColor={soraInk.placeholder}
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
                      color={soraInk.stageIvory}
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
                    <AppIcon name="close" size={13} color={soraInk.cedarSlate} />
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
                  <AppIcon name="note" size={16} color={soraInk.cedarMist} />
                </View>
                <Text style={styles.noteText}>{activeEvent.note}</Text>
                <AppIcon name="edit" size={13.5} color={soraInk.placeholder} />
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
                <AppIcon name="note" size={16} color={soraInk.placeholder} />
                <AppIcon name="plus" size={12.5} color={soraInk.placeholder} />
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
                  </View>
                ) : null}
                {mood ? (
                  <View style={{ alignSelf: 'flex-end' }}>
                    <SoraBadge tone="iris" label={`${mood.symbol} ${mood.label}`} />
                  </View>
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
                  label=""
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
                <AppIcon name="restore" size={16} color={soraInk.cedarSlate} />
                <AppIcon name="calendar" size={15} color={soraInk.cedarSlate} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="分享到 X"
                onPress={() => void handleShareEventToX()}
                style={styles.detailIconOrb}
              >
                <AppIcon name="x-logo" size={16} color={soraInk.cedarInk} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="编辑足迹"
                onPress={() => onEditMemory(activeEvent)}
                style={styles.detailIconBtnPrimary}
              >
                <AppIcon name="edit" size={17} color={soraInk.stageIvory} />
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
                <AppIcon name="edit" size={17} color={soraInk.cedarSlate} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="复制到次日"
                onPress={() => onDuplicateNextDay(activeEvent)}
                style={styles.detailIconOrb}
              >
                <AppIcon name="duplicate" size={17} color={soraInk.cedarSlate} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="分享到 X"
                onPress={() => void handleShareEventToX()}
                style={styles.detailIconOrb}
              >
                <AppIcon name="x-logo" size={16} color={soraInk.cedarInk} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="打卡"
                onPress={() => onCheckIn(activeEvent)}
                style={styles.detailIconBtnPrimary}
              >
                <AppIcon name="check" size={18} color={soraInk.stageIvory} />
                <SoraStarMark size={13} color={soraAccent.irisLuminous} />
              </Pressable>
            </>
          )}
        </View>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  sheetInner: {
    backgroundColor: soraCanvas.readingPaper,
  },
  heroFrame: {
    height: 224,
    width: '100%',
    borderRadius: 0,
  },
  photoInner: {
    flex: 1,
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
    backgroundColor: soraCanvas.veilRecessed,
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailIconBtnTonal: {
    height: 48,
    paddingHorizontal: 18,
    borderRadius: 24,
    backgroundColor: soraCanvas.veilRecessed,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  detailIconBtnPrimary: {
    flex: 1,
    height: 48,
    borderRadius: 24,
    backgroundColor: soraInk.cedarInk,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  catPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(20, 27, 45, 0.48)',
  },
  catPillText: {
    fontFamily: soraFonts.uiMedium,
    fontSize: 11,
    color: soraInk.stageIvory,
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
    fontFamily: soraFonts.uiMedium,
    fontSize: 11.5,
    color: soraInk.stageIvory,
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
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
  },
  heroBadgeText: {
    fontFamily: soraFonts.monoMedium,
    fontSize: 10,
    color: soraInk.stageIvory,
  },
  heroTitle: {
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 21,
    lineHeight: 28,
    letterSpacing: -0.35,
    color: soraInk.stageIvory,
  },
  heroTitleCompact: {
    fontSize: 18,
    lineHeight: 24,
  },
  heroSubtitle: {
    fontFamily: soraFonts.uiRegular,
    fontSize: 13,
    lineHeight: 19,
    color: soraInk.stageSecondary,
  },
  heroCountdown: {
    fontFamily: soraFonts.displaySemiBold,
    fontSize: 14,
    color: soraInk.stageIvory,
    paddingBottom: 2,
  },
  scrollContent: {
    paddingHorizontal: spacing.page,
    paddingTop: 20,
    paddingBottom: spacing.lg,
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
    fontSize: 14.5,
    color: soraInk.cedarInk,
    lineHeight: 21,
    fontVariant: ['tabular-nums'],
  },
  timeSubValue: {
    fontFamily: soraFonts.monoRegular,
    fontSize: 12.5,
    color: soraInk.cedarSlate,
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
    backgroundColor: soraCanvas.recessedSoft,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  flightInfoCard: {
    backgroundColor: soraCanvas.recessedSoft,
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
    fontFamily: soraFonts.monoMedium,
    fontSize: 15,
    color: soraAccent.irisPrimary,
  },
  flightTimeRange: {
    fontFamily: soraFonts.monoRegular,
    fontSize: 13,
    color: soraInk.cedarSlate,
    marginLeft: 'auto',
  },
  flightRouteBig: {
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 15,
    color: soraInk.cedarInk,
  },
  externalLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 11,
    paddingHorizontal: 13,
    borderRadius: 12,
    backgroundColor: soraAccent.irisWash,
  },
  externalLinkText: {
    flex: 1,
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 13.5,
    color: soraAccent.irisPrimary,
  },
  ghostAddRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 3,
  },
  ghostAddText: {
    fontFamily: soraFonts.uiMedium,
    fontSize: 13.5,
    color: soraInk.cedarMist,
  },
  inlineEditorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  inlineInput: {
    flex: 1,
    minWidth: 0,
    backgroundColor: soraCanvas.recessedSoft,
    borderRadius: radii.sm,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontFamily: soraFonts.uiRegular,
    fontSize: 14,
    color: soraInk.cedarInk,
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
    backgroundColor: soraAccent.cedarAction,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  inlineCancelBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: soraCanvas.recessedSoft,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  noteText: {
    flex: 1,
    fontFamily: soraFonts.uiRegular,
    fontSize: 14.5,
    color: soraInk.cedarSlate,
    lineHeight: 26, // 1.8x reading paper rhythm
  },
  memoryBlock: {
    backgroundColor: soraCanvas.recessedSoft,
    borderRadius: radii.md,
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
    backgroundColor: soraAccent.irisPrimary,
  },
  memorySentence: {
    flex: 1,
    fontFamily: soraFonts.uiRegular,
    fontSize: 14.5,
    color: soraInk.cedarInk,
    lineHeight: 26,
  },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: spacing.page,
    paddingTop: spacing.sm,
    backgroundColor: soraCanvas.skyCanvas,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: soraCanvas.silverHairline,
  },
});
