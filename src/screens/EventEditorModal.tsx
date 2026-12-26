import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Keyboard,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  ViewStyle,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EventCategory, EventInput, EventItem } from '../types/event';
import {
  AppIcon,
  GlassIconButton,
  SoraCoverFrame,
  soraAccent,
  soraCanvas,
  soraFonts,
  soraInk,
  soraRadii,
  soraSemantics,
  webInputReset,
} from '../ui';
import {
  addDaysToDate,
  formatEventTimeDetail,
  getJapanTodayString,
  isValidTimeString,
  normalizeTimeInput,
  parseDateParts,
} from '../utils/date';
import { confirmAction } from '../utils/confirm';
import { readClipboardText } from '../utils/clipboard';
import {
  ParsedEventResult,
  parseBulkJapanEvents,
  parseJapanEventText,
} from '../utils/smartPaste';
import {
  VenueSuggestion,
  searchCuratedVenues,
  searchPhotonVenues,
} from '../utils/venueSearch';
import * as haptics from '../utils/haptics';
import { BottomSheet } from '../components/motion/BottomSheet';
import { FadeSlideIn } from '../components/motion/FadeSlideIn';
import { InlineCalendar } from '../components/composer/InlineCalendar';
import { TouchTimePicker } from '../components/composer/TouchTimePicker';

export type ActiveDial =
  | 'date'
  | 'time'
  | 'place'
  | 'ticket'
  | 'memory'
  | 'note'
  | null;

type EditorSection = 'date' | 'time' | 'note' | null;

const COMPOSER_CATEGORIES: { key: EventCategory; label: string }[] = [
  { key: 'live', label: 'Live' },
  { key: 'expo', label: '展会' },
  { key: 'exhibition', label: '展览' },
  { key: 'pilgrimage', label: '巡礼' },
  { key: 'flight', label: '航班' },
];

interface DraftState {
  title: string;
  date: string;
  city: string;
  venue: string;
  category: EventCategory;
  openTime: string;
  startTime: string;
  endTime: string;
  flightNo: string;
  departure: string;
  arrival: string;
  externalUrl: string;
  seatInfo: string;
  note: string;
  photoUri?: string;
}

let stashedCreateDraft: DraftState | null = null;

interface EventEditorModalProps {
  visible: boolean;
  editingEvent: EventItem | null;
  prefillDraft?: Partial<EventInput> | null;
  initialOpenPaste?: boolean;
  initialDial?: ActiveDial;
  initialIntent?: 'plan' | 'memory';
  eventDates?: Set<string>;
  hasUserEvents?: boolean;
  onShowToast?: (msg: string) => void;
  onRequestBulkImport?: (items: ParsedEventResult[]) => void;
  closeRequestRef?: React.MutableRefObject<(() => boolean) | null>;
  onClose: () => void;
  onSave: (input: EventInput, existingId?: string) => void;
  onDelete: (eventId: string) => void;
}

function formatDotDate(dateStr: string): string {
  const p = parseDateParts(dateStr);
  if (!p) return dateStr;
  const d = new Date(Date.UTC(p.year, p.month - 1, p.day));
  const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  const mm = String(p.month).padStart(2, '0');
  const dd = String(p.day).padStart(2, '0');
  return `${p.year}.${mm}.${dd} ${weekdays[d.getUTCDay()]}`;
}

export function EventEditorModal({
  visible,
  editingEvent,
  prefillDraft = null,
  initialOpenPaste = false,
  initialDial = null,
  initialIntent = 'plan',
  eventDates,
  onShowToast,
  onRequestBulkImport,
  closeRequestRef,
  onClose,
  onSave,
  onDelete,
}: EventEditorModalProps) {
  const insets = useSafeAreaInsets();
  const todayStr = getJapanTodayString();

  const [title, setTitle] = useState('');
  const [date, setDate] = useState(() => addDaysToDate(todayStr, 1));
  const [city, setCity] = useState('东京');
  const [venue, setVenue] = useState('');
  const [venueFocused, setVenueFocused] = useState(false);
  const [photonResults, setPhotonResults] = useState<VenueSuggestion[]>([]);
  const [category, setCategory] = useState<EventCategory>('live');
  const [openTime, setOpenTime] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [flightNo, setFlightNo] = useState('');
  const [departure, setDeparture] = useState('');
  const [arrival, setArrival] = useState('');
  const [externalUrl, setExternalUrl] = useState('');
  const [seatInfo, setSeatInfo] = useState('');
  const [note, setNote] = useState('');
  const [photoUri, setPhotoUri] = useState<string | undefined>(undefined);
  const [activeSection, setActiveSection] = useState<EditorSection>(null);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [dirty, setDirty] = useState(false);

  const pasteInputRef = useRef<React.ComponentRef<typeof TextInput> | null>(null);
  const blurTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
    };
  }, []);
  const wasVisibleRef = useRef(false);

  const isCreateMode = !editingEvent && !prefillDraft;
  const isFlight = category === 'flight';

  useEffect(() => {
    const justOpened = visible && !wasVisibleRef.current;
    wasVisibleRef.current = visible;
    if (!justOpened) return;

    setErrorMsg('');
    setDirty(false);
    setVenueFocused(false);
    setPhotonResults([]);
    setPasteText('');
    setPasteOpen(Boolean(initialOpenPaste));

    if (editingEvent) {
      setTitle(editingEvent.title);
      setDate(editingEvent.date);
      setCity(editingEvent.city || '东京');
      setVenue(editingEvent.venue || '');
      setCategory(editingEvent.category);
      setOpenTime(editingEvent.openTime || '');
      setStartTime(editingEvent.startTime || '');
      setEndTime(editingEvent.endTime || '');
      setFlightNo(editingEvent.flightNo || '');
      setDeparture(editingEvent.departure || '');
      setArrival(editingEvent.arrival || '');
      setExternalUrl(editingEvent.externalUrl || '');
      setSeatInfo(editingEvent.seatInfo || '');
      setNote(editingEvent.note || '');
      setPhotoUri(editingEvent.photoUri);
      setActiveSection(
        initialDial === 'date'
          ? 'date'
          : initialDial === 'time'
            ? 'time'
            : initialDial === 'note'
              ? 'note'
              : null
      );
    } else if (prefillDraft) {
      setTitle(prefillDraft.title || '');
      setDate(prefillDraft.date || addDaysToDate(todayStr, 1));
      setCity(prefillDraft.city || '东京');
      setVenue(prefillDraft.venue || '');
      setCategory(prefillDraft.category || 'live');
      setOpenTime(prefillDraft.openTime || '');
      setStartTime(prefillDraft.startTime || '');
      setEndTime(prefillDraft.endTime || '');
      setFlightNo(prefillDraft.flightNo || '');
      setDeparture(prefillDraft.departure || '');
      setArrival(prefillDraft.arrival || '');
      setExternalUrl(prefillDraft.externalUrl || '');
      setSeatInfo(prefillDraft.seatInfo || '');
      setNote(prefillDraft.note || '');
      setPhotoUri(prefillDraft.photoUri);
      setActiveSection(initialDial === 'date' ? 'date' : null);
    } else if (stashedCreateDraft) {
      const d = stashedCreateDraft;
      setTitle(d.title);
      setDate(d.date);
      setCity(d.city);
      setVenue(d.venue);
      setCategory(d.category);
      setOpenTime(d.openTime);
      setStartTime(d.startTime);
      setEndTime(d.endTime);
      setFlightNo(d.flightNo);
      setDeparture(d.departure);
      setArrival(d.arrival);
      setExternalUrl(d.externalUrl);
      setSeatInfo(d.seatInfo);
      setNote(d.note);
      setPhotoUri(d.photoUri);
      setActiveSection(null);
    } else {
      setTitle('');
      setDate(addDaysToDate(todayStr, 1));
      setCity('东京');
      setVenue('');
      setCategory('live');
      setOpenTime('');
      setStartTime('');
      setEndTime('');
      setFlightNo('');
      setDeparture('');
      setArrival('');
      setExternalUrl('');
      setSeatInfo('');
      setNote('');
      setPhotoUri(undefined);
      setActiveSection(null);
    }
  }, [editingEvent, initialDial, initialOpenPaste, prefillDraft, todayStr, visible]);

  // Smart venue search: instant offline curated JP/HK/KR index + debounced OpenStreetMap Photon fallback
  const curatedMatches = useMemo(
    () => (venue.trim().length > 0 ? searchCuratedVenues(venue, 4) : []),
    [venue]
  );

  useEffect(() => {
    const q = venue.trim();
    if (!venueFocused || q.length < 3 || curatedMatches.length >= 1 || isFlight) {
      setPhotonResults([]);
      return;
    }
    const ctrl = new AbortController();
    const timer = setTimeout(() => {
      void searchPhotonVenues(q, ctrl.signal).then((items) => {
        if (!ctrl.signal.aborted) {
          const seen = new Set(curatedMatches.map((c) => c.venue.toLowerCase()));
          setPhotonResults(
            items.filter((it) => !seen.has(it.venue.toLowerCase())).slice(0, 3)
          );
        }
      });
    }, 360);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [curatedMatches, isFlight, venue, venueFocused]);

  const venueDropdownItems = useMemo(() => {
    if (!venueFocused || isFlight) return [];
    return [...curatedMatches, ...photonResults].slice(0, 4);
  }, [curatedMatches, isFlight, photonResults, venueFocused]);

  const handleCloseAttempt = useCallback((): boolean => {
    if (pasteOpen) {
      setPasteOpen(false);
      return true;
    }
    if (activeSection !== null) {
      setActiveSection(null);
      return true;
    }
    if (isCreateMode && dirty && (title.trim() || venue.trim())) {
      stashedCreateDraft = {
        title,
        date,
        city,
        venue,
        category,
        openTime,
        startTime,
        endTime,
        flightNo,
        departure,
        arrival,
        externalUrl,
        seatInfo,
        note,
        photoUri,
      };
    } else if (isCreateMode && !dirty) {
      stashedCreateDraft = null;
    }
    Keyboard.dismiss();
    onClose();
    return true;
  }, [
    activeSection,
    arrival,
    category,
    city,
    date,
    departure,
    dirty,
    endTime,
    externalUrl,
    flightNo,
    isCreateMode,
    note,
    onClose,
    openTime,
    pasteOpen,
    photoUri,
    seatInfo,
    startTime,
    title,
    venue,
  ]);

  useEffect(() => {
    if (!closeRequestRef) return;
    if (visible) {
      closeRequestRef.current = handleCloseAttempt;
    } else if (closeRequestRef.current === handleCloseAttempt) {
      closeRequestRef.current = null;
    }
  }, [closeRequestRef, handleCloseAttempt, visible]);

  const applyParsedText = useCallback(
    (raw: string): boolean => {
      const text = raw.trim();
      if (!text) return false;

      if (isCreateMode && onRequestBulkImport) {
        const bulk = parseBulkJapanEvents(text);
        if (bulk.length >= 2) {
          stashedCreateDraft = null;
          setPasteOpen(false);
          setPasteText('');
          onClose();
          onRequestBulkImport(bulk);
          return true;
        }
      }

      const parsed = parseJapanEventText(text, parseDateParts(todayStr)?.year);
      if (
        !parsed.title &&
        !parsed.date &&
        !parsed.venue &&
        !parsed.flightNo
      ) {
        onShowToast?.('未识别到有效行程信息');
        return false;
      }

      setDirty(true);
      setErrorMsg('');
      if (parsed.title) setTitle(parsed.title);
      if (parsed.date) setDate(parsed.date);
      if (parsed.city) setCity(parsed.city);
      if (parsed.venue) setVenue(parsed.venue);
      if (parsed.category) setCategory(parsed.category);
      if (parsed.openTime) setOpenTime(parsed.openTime);
      if (parsed.startTime) setStartTime(parsed.startTime);
      if (parsed.endTime) setEndTime(parsed.endTime);
      if (parsed.flightNo) setFlightNo(parsed.flightNo);
      if (parsed.departure) setDeparture(parsed.departure);
      if (parsed.arrival) setArrival(parsed.arrival);
      if (parsed.externalUrl) setExternalUrl(parsed.externalUrl);
      if (parsed.seatInfo) setSeatInfo(parsed.seatInfo);
      if (parsed.remainingNote) {
        setNote((prev) =>
          prev.includes(parsed.remainingNote!)
            ? prev
            : prev.trim()
              ? `${prev.trim()}\n${parsed.remainingNote}`
              : parsed.remainingNote!
        );
      }

      setPasteOpen(false);
      setPasteText('');
      Keyboard.dismiss();
      haptics.notifySuccess();
      onShowToast?.('已识别填入');
      return true;
    },
    [isCreateMode, onClose, onRequestBulkImport, onShowToast, todayStr]
  );

  const handleHeaderPaste = async () => {
    haptics.selection();
    const clip = await readClipboardText();
    if (clip && clip.trim().length > 6 && applyParsedText(clip)) {
      return;
    }
    setPasteOpen(true);
    setTimeout(() => pasteInputRef.current?.focus(), 140);
  };

  const handlePickPhoto = async () => {
    haptics.selection();
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.85,
      });
      if (!result.canceled && result.assets[0]?.uri) {
        setDirty(true);
        setPhotoUri(result.assets[0].uri);
      }
    } catch {
      onShowToast?.('暂无法读取相册');
    }
  };

  const handleSelectVenue = (item: VenueSuggestion) => {
    haptics.selection();
    setDirty(true);
    setVenue(item.venue);
    setCity(item.city);
    setVenueFocused(false);
    setPhotonResults([]);
    Keyboard.dismiss();
  };

  const handleSave = () => {
    const cleanTitle = title.trim();
    if (!cleanTitle && !isFlight) {
      setErrorMsg('请输入活动名称');
      return;
    }
    const finalTitle =
      cleanTitle ||
      (isFlight && flightNo.trim()
        ? `${flightNo.trim().toUpperCase()}${departure && arrival ? ` ${departure} → ${arrival}` : ''}`
        : '未命名航班');

    const normOpen = openTime.trim() ? normalizeTimeInput(openTime.trim()) : '';
    const normStart = startTime.trim() ? normalizeTimeInput(startTime.trim()) : '';
    if (
      (normOpen && !isValidTimeString(normOpen)) ||
      (normStart && !isValidTimeString(normStart))
    ) {
      setErrorMsg('时间格式应为 HH:mm');
      return;
    }

    const derivedStatus =
      editingEvent?.status ??
      (initialIntent === 'memory'
        ? 'attended'
        : date <= todayStr
          ? 'attended'
          : 'upcoming');

    const payload: EventInput = {
      title: finalTitle,
      date,
      city: city.trim() || '东京',
      venue: isFlight
        ? departure.trim() && arrival.trim()
          ? `${departure.trim()} → ${arrival.trim()}`
          : venue.trim()
        : venue.trim(),
      category,
      openTime: normOpen || undefined,
      startTime: normStart || undefined,
      endTime: endTime.trim() || undefined,
      flightNo: isFlight ? flightNo.trim().toUpperCase() || undefined : undefined,
      departure: isFlight ? departure.trim() || undefined : undefined,
      arrival: isFlight ? arrival.trim() || undefined : undefined,
      externalUrl: externalUrl.trim() || undefined,
      ticketStatus: editingEvent?.ticketStatus ?? 'issued',
      seatInfo: seatInfo.trim() || undefined,
      note: note.trim() || undefined,
      photoUri,
      status: derivedStatus,
      attendedAt:
        editingEvent?.attendedAt ??
        (derivedStatus === 'attended' ? `${date}T12:00:00.000Z` : undefined),
    };

    stashedCreateDraft = null;
    haptics.notifySuccess();
    onSave(payload, editingEvent?.id);
  };

  const handleDelete = () => {
    if (!editingEvent) return;
    confirmAction({
      title: '删除此条行程',
      message: editingEvent.title,
      confirmLabel: '删除',
      destructive: true,
      onConfirm: () => onDelete(editingEvent.id),
    });
  };

  const timeSummary = isFlight
    ? [startTime, endTime].filter(Boolean).join(' – ') || '添加时间'
    : formatEventTimeDetail(openTime || undefined, startTime || undefined, category) || '添加时间';

  return (
    <BottomSheet
      visible={visible}
      onClose={handleCloseAttempt}
      surface="frosted"
      keyboardAware
      maxHeight="92%"
      zIndex={40}
    >
      {/* Pure solid header — zero translucent ghost bleed */}
      <View style={styles.header}>
        <GlassIconButton
          variant="tonal"
          size={34}
          iconSize={15}
          icon="close"
          iconColor={soraInk.cedarSlate}
          accessibilityLabel="取消"
          onPress={handleCloseAttempt}
        />
        <Text style={styles.headerTitle}>
          {editingEvent ? '编辑行程' : '新赴约'}
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => void handleHeaderPaste()}
          style={({ pressed }) => [
            styles.pastePill,
            pressed && styles.pressed,
          ]}
        >
          <AppIcon name="paste" size={12.5} color={soraAccent.irisPrimary} />
          <Text style={styles.pastePillText}>粘贴识别</Text>
        </Pressable>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: 16 },
        ]}
      >
        {pasteOpen ? (
          <FadeSlideIn distance={6} style={styles.pasteCard}>
            <TextInput
              ref={pasteInputRef}
              value={pasteText}
              onChangeText={setPasteText}
              placeholder="粘贴票务邮件、航班短信或活动公告"
              placeholderTextColor={soraInk.placeholder}
              multiline
              textAlignVertical="top"
              style={[styles.pasteInput, webInputReset]}
            />
            <View style={styles.pasteActions}>
              <Pressable
                onPress={() => setPasteOpen(false)}
                style={styles.pasteCancelBtn}
              >
                <Text style={styles.pasteCancelText}>收起</Text>
              </Pressable>
              <Pressable
                onPress={() => applyParsedText(pasteText)}
                style={styles.pasteConfirmBtn}
              >
                <Text style={styles.pasteConfirmText}>识别填入</Text>
              </Pressable>
            </View>
          </FadeSlideIn>
        ) : null}

        {/* Real Photo Cover Dropzone (borderless sky-mist, NO 1px dashed box, NO ugly swatches!) */}
        {!isFlight ? (
          photoUri ? (
            <SoraCoverFrame
              source={{ uri: photoUri }}
              variant="preview"
              style={styles.coverPreview}
            >
              <View style={styles.coverActions}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => void handlePickPhoto()}
                  style={styles.coverChipLight}
                >
                  <Text style={styles.coverChipText}>更换</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    haptics.selection();
                    setDirty(true);
                    setPhotoUri(undefined);
                  }}
                  style={styles.coverChipDark}
                >
                  <Text style={styles.coverChipText}>移除</Text>
                </Pressable>
              </View>
            </SoraCoverFrame>
          ) : (
            <Pressable
              accessibilityRole="button"
              onPress={() => void handlePickPhoto()}
              style={({ pressed }) => [
                styles.dropzone,
                pressed && styles.dropzonePressed,
              ]}
            >
              <AppIcon
                name="photo"
                size={18}
                color={soraAccent.irisPrimary}
              />
              <View style={styles.dropzoneTextCol}>
                <Text style={styles.dropzoneTitle}>添加封面</Text>
                <Text style={styles.dropzoneHint}>选填 · 留空自动生成星纱封面</Text>
              </View>
            </Pressable>
          )
        ) : null}

        {/* Borderless Title Input + 5 Clean Non-Clipped Categories */}
        <View style={styles.titleBlock}>
          <TextInput
            value={title}
            onChangeText={(val) => {
              setDirty(true);
              if (errorMsg) setErrorMsg('');
              if (isCreateMode && val.includes('\n') && val.trim().length > 18) {
                if (applyParsedText(val)) return;
              }
              setTitle(val);
            }}
            placeholder={isFlight ? '航班名称' : '活动名称'}
            placeholderTextColor={soraInk.placeholder}
            style={[styles.titleInput, webInputReset]}
          />

          <View style={styles.catRow}>
            {COMPOSER_CATEGORIES.map((c) => {
              const active = category === c.key;
              return (
                <Pressable
                  key={c.key}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() => {
                    haptics.selection();
                    setDirty(true);
                    setCategory(c.key);
                  }}
                  style={[styles.catPill, active && styles.catPillActive]}
                >
                  <AppIcon
                    name={c.key}
                    size={12.5}
                    color={active ? soraInk.stageIvory : soraInk.cedarSlate}
                    active={active}
                  />
                  <Text
                    style={[
                      styles.catText,
                      active && styles.catTextActive,
                    ]}
                  >
                    {c.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Date Row + Swipeable Month Calendar (sibling Pressables — zero nested <button>!) */}
        <View style={styles.rowGroup}>
          <View style={styles.hairlineRow}>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                haptics.selection();
                setActiveSection((prev) => (prev === 'date' ? null : 'date'));
              }}
              style={styles.dateRowMain}
            >
              <View style={styles.rowLabelGroup}>
                <AppIcon name="calendar" size={14} color={soraInk.cedarMist} />
                <Text style={styles.rowLabel}>日期</Text>
              </View>
              <Text style={styles.rowMonoVal}>{formatDotDate(date)}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              hitSlop={6}
              onPress={() => {
                haptics.selection();
                setActiveSection((prev) => (prev === 'time' ? null : 'time'));
              }}
              style={[
                styles.timeChip,
                (startTime || openTime) && styles.timeChipFilled,
              ]}
            >
              <Text
                style={[
                  styles.timeChipText,
                  (startTime || openTime) && styles.timeChipTextFilled,
                ]}
              >
                {startTime || openTime ? timeSummary : '+ 时间'}
              </Text>
            </Pressable>
          </View>

          {activeSection === 'date' ? (
            <FadeSlideIn distance={4} style={styles.accordionBody}>
              <InlineCalendar
                value={date}
                todayStr={todayStr}
                eventDates={eventDates}
                onSelect={(d) => {
                  setDirty(true);
                  setDate(d);
                  setActiveSection(null);
                }}
              />
            </FadeSlideIn>
          ) : null}

          {activeSection === 'time' ? (
            <FadeSlideIn distance={4} style={styles.accordionBody}>
              {isFlight ? (
                <View style={styles.flightTimeRow}>
                  <View style={styles.halfField}>
                    <Text style={styles.miniFieldLabel}>起飞</Text>
                    <TextInput
                      value={startTime}
                      onChangeText={(v) => {
                        setDirty(true);
                        setStartTime(v);
                      }}
                      placeholder="00:00"
                      placeholderTextColor={soraInk.placeholder}
                      style={[styles.miniInput, webInputReset]}
                    />
                  </View>
                  <View style={styles.halfField}>
                    <Text style={styles.miniFieldLabel}>抵达</Text>
                    <TextInput
                      value={endTime}
                      onChangeText={(v) => {
                        setDirty(true);
                        setEndTime(v);
                      }}
                      placeholder="00:00"
                      placeholderTextColor={soraInk.placeholder}
                      style={[styles.miniInput, webInputReset]}
                    />
                  </View>
                </View>
              ) : (
                <TouchTimePicker
                  openTime={openTime}
                  startTime={startTime}
                  onChangeOpen={(v) => {
                    setDirty(true);
                    setOpenTime(v);
                  }}
                  onChangeStart={(v) => {
                    setDirty(true);
                    setStartTime(v);
                  }}
                />
              )}
            </FadeSlideIn>
          ) : null}
        </View>

        {/* Flight Route Fields OR Unified Smart Venue Search (NO 8 city pills!) */}
        {isFlight ? (
          <View style={styles.flightBox}>
            <View style={styles.flightTimeRow}>
              <View style={styles.halfField}>
                <View style={styles.miniFieldLabelRow}>
                  <AppIcon name="flight" size={11} color={soraInk.cedarMist} />
                  <Text style={styles.miniFieldLabel}>航班号</Text>
                </View>
                <TextInput
                  value={flightNo}
                  onChangeText={(v) => {
                    setDirty(true);
                    setFlightNo(v);
                  }}
                  placeholder="选填"
                  autoCapitalize="characters"
                  autoCorrect={false}
                  spellCheck={false}
                  placeholderTextColor={soraInk.placeholder}
                  style={[styles.miniInput, webInputReset]}
                />
              </View>
              <View style={styles.halfField}>
                <Text style={styles.miniFieldLabel}>抵达城市</Text>
                <TextInput
                  value={city}
                  onChangeText={(v) => {
                    setDirty(true);
                    setCity(v);
                  }}
                  placeholder="城市"
                  placeholderTextColor={soraInk.placeholder}
                  style={[styles.miniInput, webInputReset]}
                />
              </View>
            </View>
            <View style={styles.flightTimeRow}>
              <View style={styles.halfField}>
                <Text style={styles.miniFieldLabel}>出发航站楼</Text>
                <TextInput
                  value={departure}
                  onChangeText={(v) => {
                    setDirty(true);
                    setDeparture(v);
                  }}
                  placeholder="机场 / 航站楼"
                  placeholderTextColor={soraInk.placeholder}
                  style={[styles.miniInput, webInputReset]}
                />
              </View>
              <View style={styles.halfField}>
                <Text style={styles.miniFieldLabel}>抵达航站楼</Text>
                <TextInput
                  value={arrival}
                  onChangeText={(v) => {
                    setDirty(true);
                    setArrival(v);
                  }}
                  placeholder="机场 / 航站楼"
                  placeholderTextColor={soraInk.placeholder}
                  style={[styles.miniInput, webInputReset]}
                />
              </View>
            </View>
          </View>
        ) : (
          <View style={styles.venueBlock}>
            <View style={styles.venueSearchBar}>
              <AppIcon
                name="location"
                size={15}
                color={soraAccent.irisPrimary}
              />
              <TextInput
                value={venue}
                onFocus={() => {
                  if (blurTimerRef.current) {
                    clearTimeout(blurTimerRef.current);
                    blurTimerRef.current = null;
                  }
                  setVenueFocused(true);
                }}
                onBlur={() => {
                  if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
                  blurTimerRef.current = setTimeout(() => {
                    setVenueFocused(false);
                    blurTimerRef.current = null;
                  }, 180);
                }}
                onChangeText={(val) => {
                  setDirty(true);
                  setVenue(val);
                }}
                autoCorrect={false}
                spellCheck={false}
                placeholder="搜索场馆或地点"
                placeholderTextColor={soraInk.placeholder}
                style={[styles.venueInput, webInputReset]}
              />
              {city ? (
                <Text style={styles.cityTag}>{city}</Text>
              ) : null}
            </View>

            {venueDropdownItems.length > 0 ? (
              <View style={styles.dropdown}>
                {venueDropdownItems.map((item, idx) => (
                  <Pressable
                    key={`${item.venue}-${idx}`}
                    onPress={() => handleSelectVenue(item)}
                    style={({ pressed }) => [
                      styles.dropdownRow,
                      idx < venueDropdownItems.length - 1 &&
                        styles.dropdownBorder,
                      pressed && styles.pressedSoft,
                    ]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={styles.dropdownTitle} numberOfLines={1}>
                        {item.venue}
                      </Text>
                      <Text style={styles.dropdownSub} numberOfLines={1}>
                        {[item.city, item.area].filter(Boolean).join(' · ')}
                      </Text>
                    </View>
                    <AppIcon
                      name="chevron-right"
                      size={13}
                      color={soraInk.cedarMist}
                    />
                  </Pressable>
                ))}
              </View>
            ) : null}
          </View>
        )}

        {/* Collapsed Optional Note (Seat / External URL / Memo) */}
        <View style={styles.rowGroup}>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              haptics.selection();
              setActiveSection((prev) => (prev === 'note' ? null : 'note'));
            }}
            style={styles.hairlineRow}
          >
            <View style={styles.rowLabelGroup}>
              <AppIcon name="note" size={14} color={soraInk.cedarMist} />
              <Text style={styles.rowLabel}>备忘</Text>
            </View>
            <Text style={styles.noteSummary} numberOfLines={1}>
              {seatInfo || externalUrl || note
                ? [seatInfo, externalUrl ? '含链接' : null, note ? '已填备注' : null]
                    .filter(Boolean)
                    .join(' · ')
                : '选填 ›'}
            </Text>
          </Pressable>

          {activeSection === 'note' ? (
            <FadeSlideIn distance={4} style={styles.accordionBody}>
              <View style={styles.noteFields}>
                {!isFlight ? (
                  <TextInput
                    value={seatInfo}
                    onChangeText={(v) => {
                      setDirty(true);
                      setSeatInfo(v);
                    }}
                    placeholder="座位 / 整理番号"
                    placeholderTextColor={soraInk.placeholder}
                    style={[styles.miniInput, webInputReset]}
                  />
                ) : null}
                <TextInput
                  value={externalUrl}
                  onChangeText={(v) => {
                    setDirty(true);
                    setExternalUrl(v);
                  }}
                  placeholder="订单或票务链接"
                  placeholderTextColor={soraInk.placeholder}
                  autoCapitalize="none"
                  keyboardType="url"
                  style={[styles.miniInput, webInputReset]}
                />
                <TextInput
                  value={note}
                  onChangeText={(v) => {
                    setDirty(true);
                    setNote(v);
                  }}
                  placeholder="备注"
                  placeholderTextColor={soraInk.placeholder}
                  multiline
                  textAlignVertical="top"
                  style={[styles.miniInput, styles.noteArea, webInputReset]}
                />
              </View>
            </FadeSlideIn>
          ) : null}
        </View>

        {editingEvent ? (
          <Pressable
            accessibilityRole="button"
            onPress={handleDelete}
            style={styles.deleteBtn}
          >
            <Text style={styles.deleteText}>删除此条行程</Text>
          </Pressable>
        ) : null}

        {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}
      </ScrollView>

      {/* Sticky Primary CTA (generous safe area) */}
      <View
        style={[
          styles.footerBar,
          { paddingBottom: Math.max(insets.bottom, 16) + 4 },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          onPress={handleSave}
          style={({ pressed }) => [
            styles.saveBtn,
            pressed && styles.saveBtnPressed,
          ]}
        >
          <AppIcon name="check" size={16} color={soraInk.stageIvory} />
          <Text style={styles.saveBtnText}>保存行程</Text>
        </Pressable>
      </View>
    </BottomSheet>
  );
}

const noOutline =
  Platform.OS === 'web'
    ? ({ outlineStyle: 'none' } as unknown as ViewStyle)
    : undefined;

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingTop: 2,
    paddingBottom: 12,
    backgroundColor: soraCanvas.sheetSolid,
  },
  headerTitle: {
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 16.5,
    color: soraInk.cedarInk,
    position: 'absolute',
    left: 0,
    right: 0,
    textAlign: 'center',
    pointerEvents: 'none',
  },
  pastePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: soraRadii.pill,
    backgroundColor: soraAccent.irisWash,
    ...noOutline,
  },
  pastePillText: {
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 12,
    color: soraAccent.irisPrimary,
  },
  pressed: {
    opacity: 0.78,
  },
  pressedSoft: {
    backgroundColor: soraCanvas.recessedSoft,
  },
  scrollContent: {
    paddingHorizontal: 20,
    gap: 11,
  },
  pasteCard: {
    borderRadius: 16,
    backgroundColor: soraCanvas.readingPaper,
    padding: 12,
    gap: 10,
  },
  pasteInput: {
    minHeight: 82,
    fontFamily: soraFonts.uiRegular,
    fontSize: 13.5,
    lineHeight: 20,
    color: soraInk.cedarInk,
  },
  pasteActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
  pasteCancelBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  pasteCancelText: {
    fontFamily: soraFonts.uiMedium,
    fontSize: 12.5,
    color: soraInk.cedarMist,
  },
  pasteConfirmBtn: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: soraAccent.irisPrimary,
  },
  pasteConfirmText: {
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 12.5,
    color: soraInk.stageIvory,
  },
  dropzone: {
    height: 62,
    borderRadius: 16,
    backgroundColor: soraCanvas.recessedSoft,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    gap: 10,
    ...noOutline,
  },
  dropzoneTextCol: {
    gap: 1,
  },
  dropzonePressed: {
    backgroundColor: soraCanvas.veilRecessed,
  },
  dropzoneTitle: {
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 13.5,
    color: soraInk.cedarInk,
  },
  dropzoneHint: {
    fontFamily: soraFonts.uiRegular,
    fontSize: 11.5,
    color: soraInk.cedarMist,
  },
  coverPreview: {
    height: 148,
    width: '100%',
  },
  coverActions: {
    position: 'absolute',
    right: 12,
    bottom: 12,
    flexDirection: 'row',
    gap: 8,
  },
  coverChipLight: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.24)',
  },
  coverChipDark: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(24, 29, 46, 0.56)',
  },
  coverChipText: {
    fontFamily: soraFonts.uiMedium,
    fontSize: 12,
    color: soraInk.stageIvory,
  },
  titleBlock: {
    gap: 12,
  },
  titleInput: {
    fontFamily: soraFonts.displaySemiBold,
    fontSize: 20,
    lineHeight: 28,
    color: soraInk.cedarInk,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: soraCanvas.silverHairline,
  },
  catRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'nowrap',
  },
  catPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4.5,
    paddingHorizontal: 10.5,
    paddingVertical: 6.5,
    borderRadius: soraRadii.pill,
    backgroundColor: soraCanvas.veilRecessed,
    ...noOutline,
  },
  catPillActive: {
    backgroundColor: soraInk.cedarInk,
  },
  catText: {
    fontFamily: soraFonts.uiMedium,
    fontSize: 12.5,
    color: soraInk.cedarSlate,
  },
  catTextActive: {
    color: soraInk.stageIvory,
  },
  rowGroup: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: soraCanvas.silverHairline,
    paddingBottom: 6,
  },
  hairlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 11,
    gap: 12,
    ...noOutline,
  },
  dateRowMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingRight: 4,
    ...noOutline,
  },
  rowLabelGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  rowLabel: {
    fontFamily: soraFonts.uiMedium,
    fontSize: 14,
    color: soraInk.cedarSlate,
  },
  rowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rowMonoVal: {
    fontFamily: soraFonts.monoMedium,
    fontSize: 13.5,
    color: soraInk.cedarInk,
    fontVariant: ['tabular-nums'],
  },
  timeChip: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: soraCanvas.recessedSoft,
  },
  timeChipFilled: {
    backgroundColor: soraAccent.irisWash,
  },
  timeChipText: {
    fontFamily: soraFonts.uiMedium,
    fontSize: 11.5,
    color: soraInk.cedarSlate,
  },
  timeChipTextFilled: {
    fontFamily: soraFonts.monoMedium,
    color: soraAccent.irisPrimary,
  },
  accordionBody: {
    paddingTop: 4,
    paddingBottom: 8,
  },
  venueBlock: {
    gap: 8,
  },
  venueSearchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 13,
    height: 46,
    borderRadius: 12,
    backgroundColor: soraCanvas.recessedSoft,
  },
  venueInput: {
    flex: 1,
    fontFamily: soraFonts.uiMedium,
    fontSize: 14,
    color: soraInk.cedarInk,
    minWidth: 0,
  },
  coordMicro: {
    fontFamily: soraFonts.monoRegular,
    fontSize: 10.5,
    color: soraAccent.irisPrimary,
  },
  cityTag: {
    fontFamily: soraFonts.uiMedium,
    fontSize: 12,
    color: soraInk.cedarMist,
  },
  dropdown: {
    borderRadius: 14,
    backgroundColor: soraCanvas.readingPaper,
    paddingHorizontal: 14,
  },
  dropdownRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 11,
    ...noOutline,
  },
  dropdownBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: soraCanvas.silverHairline,
  },
  dropdownTitle: {
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 13.5,
    color: soraInk.cedarInk,
  },
  dropdownSub: {
    fontFamily: soraFonts.uiRegular,
    fontSize: 11.5,
    color: soraInk.cedarMist,
    marginTop: 2,
  },
  dropdownCoord: {
    fontFamily: soraFonts.monoRegular,
    fontSize: 10.5,
    color: soraAccent.irisPrimary,
  },
  flightBox: {
    gap: 10,
  },
  flightTimeRow: {
    flexDirection: 'row',
    gap: 10,
  },
  halfField: {
    flex: 1,
    gap: 4,
  },
  miniFieldLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingLeft: 2,
  },
  miniFieldLabel: {
    fontFamily: soraFonts.uiMedium,
    fontSize: 11.5,
    color: soraInk.cedarMist,
  },
  miniInput: {
    height: 44,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: soraCanvas.recessedSoft,
    fontFamily: soraFonts.uiRegular,
    fontSize: 14,
    color: soraInk.cedarInk,
  },
  noteSummary: {
    fontFamily: soraFonts.uiRegular,
    fontSize: 12.5,
    color: soraInk.cedarMist,
    flexShrink: 1,
  },
  noteFields: {
    gap: 8,
  },
  noteArea: {
    minHeight: 72,
    height: undefined,
    paddingVertical: 10,
  },
  deleteBtn: {
    alignSelf: 'center',
    paddingVertical: 10,
    paddingHorizontal: 18,
    marginTop: 4,
  },
  deleteText: {
    fontFamily: soraFonts.uiMedium,
    fontSize: 13,
    color: soraSemantics.crimson.ink,
  },
  errorText: {
    fontFamily: soraFonts.uiMedium,
    fontSize: 12.5,
    color: soraSemantics.crimson.ink,
    textAlign: 'center',
  },
  footerBar: {
    paddingHorizontal: 20,
    paddingTop: 10,
    backgroundColor: soraCanvas.sheetSolid,
  },
  saveBtn: {
    height: 50,
    borderRadius: soraRadii.pill,
    backgroundColor: soraInk.cedarInk,
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
    justifyContent: 'center',
    ...noOutline,
  },
  saveBtnPressed: {
    backgroundColor: soraAccent.cedarActionPressed,
  },
  saveBtnText: {
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 15,
    color: soraInk.stageIvory,
  },
});
