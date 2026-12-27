import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Keyboard,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  ViewStyle,
  } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EventCategory,
  EventInput,
  EventItem } from '../types/event';
import {
  AppIcon,
  GlassIconButton,
  SoraCoverFrame,
  soraFonts,
  webInputReset,
  soraFixedStage,
  soraRadius,
  useSoraTheme,
  SoraTheme,
} from '../ui';
import {
  addDaysToDate,
  formatDotDateJp,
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
import { isValidCoord } from '../data/japanGeo';
import { USE_NATIVE_DRIVER } from '../theme/motion';
import {
  VenueSuggestion,
  inferCityFromVenueText,
  searchUserVenueHistory,
  searchVenuesLive,
} from '../utils/venueSearch';
import * as haptics from '../utils/haptics';
import {
  BottomSheet,
  BottomSheetDragHeader,
  BottomSheetScrollView,
} from '../components/motion/BottomSheet';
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

const COMPOSER_MODES: {
  key: 'live' | 'flight' | 'pilgrimage';
  icon: 'ticket' | 'flight' | 'pilgrimage';
  a11y: string;
}[] = [
  { key: 'live', icon: 'ticket', a11y: '活动现场' },
  { key: 'flight', icon: 'flight', a11y: '航班' },
  { key: 'pilgrimage', icon: 'pilgrimage', a11y: '漫游观光' },
];

interface DraftState {
  title: string;
  date: string;
  city: string;
  venue: string;
  lat?: number;
  lon?: number;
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
  events?: EventItem[];
  eventDates?: Set<string>;
  hasUserEvents?: boolean;
  onShowToast?: (msg: string) => void;
  onRequestBulkImport?: (items: ParsedEventResult[]) => void;
  closeRequestRef?: React.MutableRefObject<(() => boolean) | null>;
  onClose: () => void;
  onSave: (input: EventInput, existingId?: string) => void;
  onDelete: (eventId: string) => void;
}

export function EventEditorModal({
  visible,
  editingEvent,
  prefillDraft = null,
  initialOpenPaste = false,
  initialDial = null,
  initialIntent = 'plan',
  events = [],
  eventDates,
  onShowToast,
  onRequestBulkImport,
  closeRequestRef,
  onClose,
  onSave,
  onDelete,
}: EventEditorModalProps) {
  const { theme } = useSoraTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const insets = useSafeAreaInsets();
  const todayStr = getJapanTodayString();

  const [title, setTitle] = useState('');
  const [date, setDate] = useState(() => addDaysToDate(todayStr, 1));
  const [city, setCity] = useState(() => editingEvent?.city ?? '');
  const [cityEditOpen, setCityEditOpen] = useState(false);
  const [venue, setVenue] = useState('');
  const [lat, setLat] = useState<number | undefined>(undefined);
  const [lon, setLon] = useState<number | undefined>(undefined);
  const [venueFocused, setVenueFocused] = useState(false);
  const [liveResults, setLiveResults] = useState<VenueSuggestion[]>([]);
  const [searchingShimmer, setSearchingShimmer] = useState(false);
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

  const titleInputRef = useRef<React.ComponentRef<typeof TextInput> | null>(null);
  const pasteInputRef = useRef<React.ComponentRef<typeof TextInput> | null>(null);
  const cityInputRef = useRef<React.ComponentRef<typeof TextInput> | null>(null);
  const cityManualRef = useRef(false);
  const blurTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const requestIdRef = useRef(0);
  const skipNextQueryRef = useRef<string | null>(null);
  const shimmerAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!searchingShimmer) {
      shimmerAnim.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(shimmerAnim, {
          toValue: 1,
          duration: 850,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(shimmerAnim, {
          toValue: 0,
          duration: 850,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [searchingShimmer, shimmerAnim]);

  useEffect(() => {
    return () => {
      if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
      requestIdRef.current += 1;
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
    setCityEditOpen(false);
    cityManualRef.current = false;
    skipNextQueryRef.current = null;
    requestIdRef.current += 1;
    setLiveResults([]);
    setSearchingShimmer(false);
    setPasteText('');
    setPasteOpen(Boolean(initialOpenPaste));

    if (editingEvent) {
      setTitle(editingEvent.title);
      setDate(editingEvent.date);
      setCity(
        editingEvent.city ||
          inferCityFromVenueText(editingEvent.venue || '', events) ||
          ''
      );
      setVenue(editingEvent.venue || '');
      setLat(isValidCoord(editingEvent.lat, editingEvent.lon) ? editingEvent.lat : undefined);
      setLon(isValidCoord(editingEvent.lat, editingEvent.lon) ? editingEvent.lon : undefined);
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
      setCity(
        prefillDraft.city ||
          inferCityFromVenueText(prefillDraft.venue || '', events) ||
          ''
      );
      setVenue(prefillDraft.venue || '');
      setLat(isValidCoord(prefillDraft.lat, prefillDraft.lon) ? prefillDraft.lat : undefined);
      setLon(isValidCoord(prefillDraft.lat, prefillDraft.lon) ? prefillDraft.lon : undefined);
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
      setLat(d.lat);
      setLon(d.lon);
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
      setCity('');
      setVenue('');
      setLat(undefined);
      setLon(undefined);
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
  }, [editingEvent, events, initialDial, initialOpenPaste, prefillDraft, todayStr, visible]);

  // L1: 0ms offline user venue history (zero hardcoded venue table!)
  const historyMatches = useMemo(
    () => (isFlight ? [] : searchUserVenueHistory(venue, events, 4)),
    [events, isFlight, venue]
  );

  // L2/L3: Free Open-Source OpenStreetMap (Photon -> Nominatim fallback) with 180ms-delayed hairline shimmer
  useEffect(() => {
    const q = venue.trim();
    if (!visible || !venueFocused || isFlight || q.length < 2) {
      requestIdRef.current += 1;
      setLiveResults([]);
      setSearchingShimmer(false);
      return;
    }
    if (skipNextQueryRef.current && skipNextQueryRef.current === q) {
      setLiveResults([]);
      setSearchingShimmer(false);
      return;
    }

    const reqId = requestIdRef.current + 1;
    requestIdRef.current = reqId;
    const ctrl = new AbortController();
    let shimmerTimer: ReturnType<typeof setTimeout> | null = null;

    const debounceTimer = setTimeout(() => {
      shimmerTimer = setTimeout(() => {
        if (requestIdRef.current === reqId) setSearchingShimmer(true);
      }, 180);

      void searchVenuesLive(q, {
        cityHint: cityManualRef.current ? city : undefined,
        limit: 4,
        signal: ctrl.signal,
      })
        .then((items) => {
          if (requestIdRef.current !== reqId || ctrl.signal.aborted) return;
          const seen = new Set(historyMatches.map((h) => h.venue.toLowerCase()));
          setLiveResults(
            items.filter((it) => !seen.has(it.venue.toLowerCase())).slice(0, 4)
          );
        })
        .finally(() => {
          if (shimmerTimer) clearTimeout(shimmerTimer);
          if (requestIdRef.current === reqId) setSearchingShimmer(false);
        });
    }, 360);

    return () => {
      clearTimeout(debounceTimer);
      if (shimmerTimer) clearTimeout(shimmerTimer);
      ctrl.abort();
      setSearchingShimmer(false);
    };
  }, [city, historyMatches, isFlight, venue, venueFocused, visible]);

  const venueDropdownGroups = useMemo(() => {
    if (!venueFocused || isFlight) return { history: [], live: [] };
    const q = venue.trim();
    const maxHistory = q.length === 0 ? 3 : liveResults.length > 0 ? 2 : 4;
    const hist = historyMatches.slice(0, maxHistory);
    const live = liveResults.slice(0, Math.max(0, 4 - hist.length));
    return { history: hist, live };
  }, [historyMatches, isFlight, liveResults, venue, venueFocused]);

  const hasDropdownItems =
    venueDropdownGroups.history.length > 0 || venueDropdownGroups.live.length > 0;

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
        lat,
        lon,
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
    lat,
    lon,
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
      if (parsed.venue || parsed.city) {
        setLat(undefined);
        setLon(undefined);
        skipNextQueryRef.current = null;
      }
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
    if (blurTimerRef.current) {
      clearTimeout(blurTimerRef.current);
      blurTimerRef.current = null;
    }
    skipNextQueryRef.current = item.venue.trim();
    requestIdRef.current += 1;
    setDirty(true);
    setVenue(item.venue);
    setCity(item.city);
    setLat(isValidCoord(item.lat, item.lon) ? item.lat : undefined);
    setLon(isValidCoord(item.lat, item.lon) ? item.lon : undefined);
    cityManualRef.current = false;
    setCityEditOpen(false);
    setVenueFocused(false);
    setLiveResults([]);
    setSearchingShimmer(false);
    Keyboard.dismiss();
  };

  const handleSave = () => {
    const cleanTitle = title.trim();
    if (!cleanTitle && !isFlight) {
      setErrorMsg('请输入活动名称');
      titleInputRef.current?.focus();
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

    const resolvedCity =
      city.trim() ||
      (!isFlight
        ? inferCityFromVenueText(venue, events) ||
          inferCityFromVenueText(finalTitle, events) ||
          ''
        : '');

    const hasValid = !isFlight && isValidCoord(lat, lon);

    const payload: EventInput = {
      title: finalTitle,
      date,
      city: resolvedCity,
      venue: isFlight
        ? departure.trim() && arrival.trim()
          ? `${departure.trim()} → ${arrival.trim()}`
          : venue.trim()
        : venue.trim(),
      lat: hasValid ? lat : undefined,
      lon: hasValid ? lon : undefined,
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
      {/* Pure Zero-Chrome Composer Header: [×]   [🎟 | ✈ | 🧭]   [📋] */}
      <BottomSheetDragHeader style={styles.header}>
        <GlassIconButton
          variant="tonal"
          size={34}
          iconSize={15}
          icon="close"
          iconColor={theme.color.text.secondary}
          accessibilityLabel="取消"
          onPress={handleCloseAttempt}
        />

        <View style={styles.modeSeg}>
          {COMPOSER_MODES.map((m) => {
            const active =
              m.key === 'flight'
                ? category === 'flight'
                : m.key === 'pilgrimage'
                  ? category === 'pilgrimage'
                  : category !== 'flight' && category !== 'pilgrimage';
            return (
              <Pressable
                key={m.key}
                accessibilityRole="button"
                accessibilityLabel={m.a11y}
                accessibilityState={{ selected: active }}
                onPress={() => {
                  haptics.selection();
                  setDirty(true);
                  if (m.key === 'live') {
                    setCategory((prev) =>
                      prev === 'flight' || prev === 'pilgrimage' ? 'live' : prev
                    );
                  } else {
                    setCategory(m.key);
                  }
                }}
                style={[styles.modeSegBtn, active && styles.modeSegBtnActive]}
              >
                <AppIcon
                  name={m.icon}
                  size={15.5}
                  color={active ? soraFixedStage.inkPrimary : theme.color.text.secondary}
                  active={active}
                />
              </Pressable>
            );
          })}
        </View>

        <GlassIconButton
          variant="tonal"
          size={34}
          iconSize={15}
          icon="paste"
          iconColor={theme.color.semantic.accent}
          accessibilityLabel="粘贴识别"
          onPress={() => void handleHeaderPaste()}
        />
      </BottomSheetDragHeader>

      <BottomSheetScrollView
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
              placeholder="粘贴票务或航班文本"
              placeholderTextColor={theme.color.text.disabled}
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
              accessibilityLabel="添加封面"
              onPress={() => void handlePickPhoto()}
              style={({ pressed }) => [
                styles.dropzone,
                pressed && styles.dropzonePressed,
              ]}
            >
              <AppIcon
                name="photo-plus"
                size={21}
                color={theme.color.semantic.accent}
              />
            </Pressable>
          )
        ) : null}

        {/* Borderless Title Input (quiet native label + inline error directly beneath) */}
        <View style={styles.titleSection}>
          <View
            style={[
              styles.titleBlock,
              errorMsg === '请输入活动名称' && styles.titleBlockError,
            ]}
          >
            <AppIcon
              name="edit"
              size={15}
              color={
                errorMsg === '请输入活动名称'
                  ? theme.extensions.calendar.sun
                  : theme.color.text.tertiary
              }
            />
            <TextInput
              ref={titleInputRef}
              value={title}
              accessibilityLabel={isFlight ? '航班名称' : '活动名称'}
              onChangeText={(val) => {
                setDirty(true);
                if (errorMsg) setErrorMsg('');
                if (isCreateMode && val.includes('\n') && val.trim().length > 18) {
                  if (applyParsedText(val)) return;
                }
                setTitle(val);
              }}
              placeholder={isFlight ? '航班名称' : '活动名称'}
              placeholderTextColor={theme.color.text.disabled}
              style={[styles.titleInput, { flex: 1 }, webInputReset]}
            />
          </View>
          {errorMsg === '请输入活动名称' ? (
            <Text style={styles.inlineErrorText}>{errorMsg}</Text>
          ) : null}
        </View>

        {/* Date Row + Swipeable Seven-Luminaries Calendar */}
        <View style={styles.rowGroup}>
          <View style={styles.hairlineRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="选择日期"
              onPress={() => {
                haptics.selection();
                setActiveSection((prev) => (prev === 'date' ? null : 'date'));
              }}
              style={styles.dateRowMain}
            >
              <View style={styles.rowLabelGroup}>
                <AppIcon name="calendar" size={15} color={theme.color.text.tertiary} />
                <Text style={styles.rowMonoVal}>{formatDotDateJp(date)}</Text>
                <AppIcon
                  name={activeSection === 'date' ? 'chevron-up' : 'chevron-down'}
                  size={13}
                  color={theme.color.icon.muted}
                />
              </View>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="选择时间"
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
              <AppIcon
                name="clock"
                size={12.5}
                color={
                  startTime || openTime
                    ? theme.color.semantic.accent
                    : theme.color.text.secondary
                }
              />
              <Text
                style={[
                  styles.timeChipText,
                  (startTime || openTime) && styles.timeChipTextFilled,
                ]}
              >
                {startTime || openTime ? timeSummary : '+'}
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
                      placeholderTextColor={theme.color.text.disabled}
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
                      placeholderTextColor={theme.color.text.disabled}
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
                  <AppIcon name="flight" size={11} color={theme.color.text.tertiary} />
                  <Text style={styles.miniFieldLabel}>出发</Text>
                </View>
                <TextInput
                  value={flightNo}
                  onChangeText={(v) => {
                    setDirty(true);
                    setFlightNo(v);
                  }}
                  placeholder="航班号"
                  autoCapitalize="characters"
                  autoCorrect={false}
                  spellCheck={false}
                  placeholderTextColor={theme.color.text.disabled}
                  style={[styles.miniInput, webInputReset]}
                />
              </View>
              <View style={styles.halfField}>
                <Text style={styles.miniFieldLabel}>城市</Text>
                <TextInput
                  value={city}
                  onChangeText={(v) => {
                    setDirty(true);
                    setCity(v);
                  }}
                  placeholder="城市"
                  placeholderTextColor={theme.color.text.disabled}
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
                  placeholderTextColor={theme.color.text.disabled}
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
                  placeholderTextColor={theme.color.text.disabled}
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
                color={theme.color.semantic.accent}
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
                  skipNextQueryRef.current = null;
                  // Clear stale ghost coords immediately when user edits venue text
                  setLat(undefined);
                  setLon(undefined);
                  if (!cityManualRef.current) {
                    const inferred = inferCityFromVenueText(val, events);
                    if (inferred) {
                      setCity(inferred);
                    } else if (!val.trim()) {
                      setCity('');
                    }
                  }
                }}
                autoCorrect={false}
                spellCheck={false}
                placeholder="搜索场馆或地点"
                placeholderTextColor={theme.color.text.disabled}
                style={[styles.venueInput, webInputReset]}
              />
              {venue.length > 0 ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="清空地点"
                  hitSlop={6}
                  onPress={() => {
                    haptics.selection();
                    setDirty(true);
                    setVenue('');
                    setLat(undefined);
                    setLon(undefined);
                    setLiveResults([]);
                    skipNextQueryRef.current = null;
                    if (!cityManualRef.current) setCity('');
                  }}
                  style={styles.venueClearBtn}
                >
                  <AppIcon name="close" size={12.5} color={theme.color.text.tertiary} />
                </Pressable>
              ) : null}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={city ? `修改城市 ${city}` : '填写城市'}
                hitSlop={6}
                onPress={() => {
                  haptics.selection();
                  if (blurTimerRef.current) {
                    clearTimeout(blurTimerRef.current);
                    blurTimerRef.current = null;
                  }
                  setVenueFocused(false);
                  setCityEditOpen((prev) => {
                    const next = !prev;
                    if (next) {
                      setTimeout(() => cityInputRef.current?.focus(), 60);
                    }
                    return next;
                  });
                }}
                style={({ pressed }) => [
                  styles.cityPillBtn,
                  city ? styles.cityPillBtnFilled : styles.cityPillBtnEmpty,
                  pressed && styles.pressedSoft,
                ]}
              >
                {city ? (
                  <Text
                    style={[styles.cityTag, styles.cityTagFilled]}
                    numberOfLines={1}
                  >
                    {city}
                  </Text>
                ) : (
                  <AppIcon
                    name="map"
                    size={12.5}
                    color={theme.color.text.tertiary}
                  />
                )}
                <AppIcon
                  name={cityEditOpen ? 'chevron-up' : 'chevron-down'}
                  size={11}
                  color={city ? theme.color.semantic.accent : theme.color.text.tertiary}
                />
              </Pressable>

              {searchingShimmer ? (
                <Animated.View
                  pointerEvents="none"
                  style={[
                    styles.shimmerRail,
                    {
                      opacity: shimmerAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0.22, 0.85],
                      }),
                    },
                  ]}
                />
              ) : null}
            </View>

            {cityEditOpen ? (
              <FadeSlideIn distance={4} style={styles.cityOverrideBar}>
                <AppIcon name="map" size={14} color={theme.color.text.tertiary} />
                <TextInput
                  ref={cityInputRef}
                  value={city}
                  accessibilityLabel="城市"
                  onChangeText={(val) => {
                    setDirty(true);
                    setCity(val);
                    // Clear stale coords when manually changing city
                    setLat(undefined);
                    setLon(undefined);
                    cityManualRef.current = Boolean(val.trim());
                  }}
                  placeholder="城市"
                  placeholderTextColor={theme.color.text.disabled}
                  returnKeyType="done"
                  onSubmitEditing={() => setCityEditOpen(false)}
                  style={[styles.cityOverrideInput, webInputReset]}
                />
                {city ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="清空城市"
                    hitSlop={6}
                    onPress={() => {
                      haptics.selection();
                      setCity('');
                      setLat(undefined);
                      setLon(undefined);
                      cityManualRef.current = false;
                    }}
                    style={styles.cityClearBtn}
                  >
                    <AppIcon name="close" size={12} color={theme.color.text.tertiary} />
                  </Pressable>
                ) : null}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="确认城市"
                  hitSlop={6}
                  onPress={() => {
                    haptics.selection();
                    setCityEditOpen(false);
                    Keyboard.dismiss();
                  }}
                  style={styles.cityOverrideDoneBtn}
                >
                  <AppIcon name="check" size={14} color={soraFixedStage.inkPrimary} />
                </Pressable>
              </FadeSlideIn>
            ) : null}

            {hasDropdownItems ? (
              <View style={styles.dropdown}>
                {venueDropdownGroups.history.map((item, idx) => (
                  <Pressable
                    key={item.id}
                    onPress={() => handleSelectVenue(item)}
                    style={({ pressed }) => [
                      styles.dropdownRow,
                      (idx < venueDropdownGroups.history.length - 1 ||
                        venueDropdownGroups.live.length > 0) &&
                        styles.dropdownBorder,
                      pressed && styles.pressedSoft,
                    ]}
                  >
                    <AppIcon
                      name="clock"
                      size={13}
                      color={theme.color.semantic.accent}
                    />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.dropdownTitle} numberOfLines={1}>
                        {item.venue}
                      </Text>
                      {item.city ? (
                        <Text style={styles.dropdownSub} numberOfLines={1}>
                          {item.city}
                        </Text>
                      ) : null}
                    </View>
                    {item.usageCount && item.usageCount >= 2 ? (
                      <Text style={styles.dropdownCount}>{`×${item.usageCount}`}</Text>
                    ) : null}
                  </Pressable>
                ))}

                {venueDropdownGroups.live.map((item, idx) => (
                  <Pressable
                    key={item.id}
                    onPress={() => handleSelectVenue(item)}
                    style={({ pressed }) => [
                      styles.dropdownRow,
                      (idx < venueDropdownGroups.live.length - 1 ||
                        (venue.trim().length >= 2 &&
                          !venueDropdownGroups.history.some(
                            (h) => h.venue.toLowerCase() === venue.trim().toLowerCase()
                          ) &&
                          !venueDropdownGroups.live.some(
                            (l) => l.venue.toLowerCase() === venue.trim().toLowerCase()
                          ))) &&
                        styles.dropdownBorder,
                      pressed && styles.pressedSoft,
                    ]}
                  >
                    <AppIcon
                      name="location"
                      size={13}
                      color={theme.color.icon.muted}
                    />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.dropdownTitle} numberOfLines={1}>
                        {item.venue}
                      </Text>
                      {item.city || item.area ? (
                        <View style={styles.dropdownMetaRow}>
                          {item.city ? (
                            <Text style={styles.dropdownSub} numberOfLines={1}>
                              {item.city}
                            </Text>
                          ) : null}
                          {item.area ? (
                            <Text style={[styles.dropdownSub, { flexShrink: 1 }]} numberOfLines={1}>
                              {item.area}
                            </Text>
                          ) : null}
                        </View>
                      ) : null}
                    </View>
                  </Pressable>
                ))}

                {venue.trim().length >= 2 &&
                venueDropdownGroups.live.length > 0 &&
                !venueDropdownGroups.history.some(
                  (h) => h.venue.toLowerCase() === venue.trim().toLowerCase()
                ) &&
                !venueDropdownGroups.live.some(
                  (l) => l.venue.toLowerCase() === venue.trim().toLowerCase()
                ) ? (
                  <Pressable
                    key="keep-exact-typed"
                    onPress={() =>
                      handleSelectVenue({
                        id: 'exact-typed',
                        venue: venue.trim(),
                        city:
                          city.trim() ||
                          venueDropdownGroups.live[0].city ||
                          '',
                        lat: venueDropdownGroups.live[0].lat,
                        lon: venueDropdownGroups.live[0].lon,
                        source: 'photon',
                      })
                    }
                    style={({ pressed }) => [
                      styles.dropdownRow,
                      pressed && styles.pressedSoft,
                    ]}
                  >
                    <AppIcon
                      name="check"
                      size={13}
                      color={theme.color.semantic.success}
                    />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.dropdownTitle} numberOfLines={1}>
                        {venue.trim()}
                      </Text>
                      {city.trim() || venueDropdownGroups.live[0].city ? (
                        <Text style={styles.dropdownSub} numberOfLines={1}>
                          {city.trim() || venueDropdownGroups.live[0].city}
                        </Text>
                      ) : null}
                    </View>
                  </Pressable>
                ) : null}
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
              <AppIcon name="note" size={15} color={theme.color.text.tertiary} />
              <Text style={styles.rowLabel}>备注</Text>
            </View>
            {seatInfo || externalUrl || note ? (
              <Text style={styles.noteSummary} numberOfLines={1}>
                {[seatInfo, externalUrl ? '↗' : null, note ? '···' : null]
                  .filter(Boolean)
                  .join('  ')}
              </Text>
            ) : null}
            <AppIcon
              name={activeSection === 'note' ? 'chevron-up' : 'chevron-down'}
              size={14}
              color={theme.color.icon.muted}
            />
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
                    placeholderTextColor={theme.color.text.disabled}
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
                  placeholderTextColor={theme.color.text.disabled}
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
                  placeholderTextColor={theme.color.text.disabled}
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

        {errorMsg && errorMsg !== '请输入活动名称' ? (
          <Text style={styles.errorText}>{errorMsg}</Text>
        ) : null}
      </BottomSheetScrollView>

      {/* Sticky Primary CTA (generous safe area) */}
      <View
        style={[
          styles.footerBar,
          { paddingBottom: Math.max(insets.bottom, 16) + 4 },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="保存行程"
          onPress={handleSave}
          style={({ pressed }) => [
            styles.saveBtn,
            pressed && styles.saveBtnPressed,
          ]}
        >
          <AppIcon name="check" size={20} color={soraFixedStage.inkPrimary} />
        </Pressable>
      </View>
    </BottomSheet>
  );
}

const noOutline =
  Platform.OS === 'web'
    ? ({ outlineStyle: 'none' } as unknown as ViewStyle)
    : undefined;

const makeStyles = (theme: SoraTheme) => StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 4,
    paddingBottom: 12,
  },
  headerTitle: {
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 17,
    color: theme.color.text.primary,
    position: 'absolute',
    left: 0,
    right: 0,
    textAlign: 'center',
    pointerEvents: 'none',
  },
  modeSeg: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.color.bg.layer.raisedSolid,
    borderRadius: soraRadius.full,
    padding: 3,
    gap: 2,
  },
  modeSegBtn: {
    width: 42,
    height: 30,
    borderRadius: soraRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
    ...noOutline,
  },
  modeSegBtnActive: {
    backgroundColor: theme.color.text.primary,
  },
  pressed: {
    opacity: 0.78,
  },
  pressedSoft: {
    backgroundColor: theme.color.bg.layer.raisedSolid,
  },
  scrollContent: {
    paddingHorizontal: 20,
    gap: 11,
  },
  pasteCard: {
    borderRadius: 16,
    backgroundColor: theme.color.bg.surface.elevated,
    padding: 12,
    gap: 10,
  },
  pasteInput: {
    minHeight: 82,
    fontFamily: soraFonts.uiRegular,
    fontSize: 14,
    lineHeight: 20,
    color: theme.color.text.primary,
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
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 12,
    color: theme.color.text.tertiary,
  },
  pasteConfirmBtn: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: theme.color.semantic.accent,
  },
  pasteConfirmText: {
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 12,
    color: soraFixedStage.inkPrimary,
  },
  dropzone: {
    height: 62,
    borderRadius: 16,
    backgroundColor: theme.color.bg.layer.raisedSolid,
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
    backgroundColor: theme.color.bg.layer.raisedSolid,
  },
  dropzoneTitle: {
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 14,
    color: theme.color.text.primary,
  },
  dropzoneHint: {
    fontFamily: soraFonts.uiRegular,
    fontSize: 12,
    color: theme.color.text.tertiary,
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
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 12,
    color: soraFixedStage.inkPrimary,
  },
  titleSection: {
    gap: 4,
  },
  titleBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  titleBlockError: {
    borderBottomWidth: 1.2,
    borderBottomColor: theme.extensions.calendar.sun,
    paddingBottom: 2,
  },
  inlineErrorText: {
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 12,
    color: theme.extensions.calendar.sun,
    paddingLeft: 25,
  },
  venueClearBtn: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    ...noOutline,
  },
  titleInput: {
    fontFamily: soraFonts.displaySemiBold,
    fontSize: 20,
    lineHeight: 28,
    color: theme.color.text.primary,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: theme.color.divider.hairline.subtle,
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
    borderRadius: soraRadius.full,
    backgroundColor: theme.color.bg.layer.raisedSolid,
    ...noOutline,
  },
  catPillActive: {
    backgroundColor: theme.color.text.primary,
  },
  catText: {
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 12,
    color: theme.color.text.secondary,
  },
  catTextActive: {
    color: soraFixedStage.inkPrimary,
  },
  rowGroup: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: theme.color.divider.hairline.subtle,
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
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 14,
    color: theme.color.text.secondary,
  },
  rowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rowMonoVal: {
    fontFamily: soraFonts.monoSemiBold,
    fontSize: 14,
    color: theme.color.text.primary,
    fontVariant: ['tabular-nums'],
  },
  timeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: theme.color.bg.layer.raisedSolid,
  },
  timeChipFilled: {
    backgroundColor: theme.semanticSoft.accent,
  },
  timeChipText: {
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 12,
    color: theme.color.text.secondary,
  },
  timeChipTextFilled: {
    fontFamily: soraFonts.monoSemiBold,
    color: theme.color.semantic.accent,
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
    backgroundColor: theme.color.bg.layer.raisedSolid,
    position: 'relative',
    overflow: 'hidden',
  },
  shimmerRail: {
    position: 'absolute',
    left: 14,
    right: 14,
    bottom: 0,
    height: 1.5,
    borderRadius: 1,
    backgroundColor: theme.color.semantic.accent,
  },
  venueInput: {
    flex: 1,
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 14,
    color: theme.color.text.primary,
    minWidth: 0,
  },
  coordMicro: {
    fontFamily: soraFonts.monoRegular,
    fontSize: 12,
    color: theme.color.semantic.accent,
  },
  cityPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    maxWidth: 96,
    ...noOutline,
  },
  cityPillBtnFilled: {
    backgroundColor: 'rgba(95,78,148,0.08)',
  },
  cityPillBtnEmpty: {
    backgroundColor: 'rgba(116,142,178,0.10)',
  },
  cityTag: {
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 12,
    flexShrink: 1,
  },
  cityTagFilled: {
    color: theme.color.semantic.accent,
  },
  cityTagEmpty: {
    color: theme.color.text.tertiary,
  },
  cityOverrideBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 12,
    backgroundColor: theme.color.bg.layer.raisedSolid,
    paddingLeft: 14,
    paddingRight: 6,
    paddingVertical: 6,
  },
  cityOverrideInput: {
    flex: 1,
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 14,
    color: theme.color.text.primary,
    paddingVertical: 4,
  },
  cityClearBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    ...noOutline,
  },
  cityOverrideDoneBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: theme.color.text.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...noOutline,
  },
  dropdown: {
    borderRadius: 14,
    backgroundColor: theme.color.bg.surface.elevated,
    paddingHorizontal: 14,
  },
  dropdownMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 4,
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
    borderBottomColor: theme.color.divider.hairline.subtle,
  },
  dropdownTitle: {
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 14,
    color: theme.color.text.primary,
  },
  dropdownSub: {
    fontFamily: soraFonts.uiRegular,
    fontSize: 12,
    color: theme.color.text.tertiary,
    marginTop: 2,
  },
  dropdownCount: {
    fontFamily: soraFonts.monoSemiBold,
    fontSize: 12,
    color: theme.color.text.tertiary,
    fontVariant: ['tabular-nums'],
  },
  dropdownCoord: {
    fontFamily: soraFonts.monoRegular,
    fontSize: 12,
    color: theme.color.semantic.accent,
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
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 12,
    color: theme.color.text.tertiary,
  },
  miniInput: {
    height: 44,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: theme.color.bg.layer.raisedSolid,
    fontFamily: soraFonts.uiRegular,
    fontSize: 14,
    color: theme.color.text.primary,
  },
  noteSummary: {
    fontFamily: soraFonts.uiRegular,
    fontSize: 12,
    color: theme.color.text.tertiary,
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
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 14,
    color: theme.color.semantic.danger,
  },
  errorText: {
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 12,
    color: theme.color.semantic.danger,
    textAlign: 'center',
  },
  footerBar: {
    paddingHorizontal: 20,
    paddingTop: 10,
  },
  saveBtn: {
    height: 50,
    borderRadius: soraRadius.full,
    backgroundColor: theme.color.text.primary,
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
    justifyContent: 'center',
    ...noOutline,
  },
  saveBtnPressed: {
    backgroundColor: theme.color.bg.action.subtlePressed,
  },
  saveBtnText: {
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 14,
    color: soraFixedStage.inkPrimary,
  },
});
