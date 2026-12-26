import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Image,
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
import {
  EventCategory,
  EventInput,
  EventItem,
  MoodTag,
  TicketDeadlineKind,
  TicketStatus,
} from '../types/event';
import {
  CATEGORY_META,
  CATEGORY_ORDER,
  CITY_PRESETS,
  MOOD_META,
  MOOD_ORDER,
  TICKET_STATUS_META,
  TICKET_STATUS_ORDER,
} from '../data/seed';
import {
  COVER_PRESETS,
  resolveEventCoverPresetId,
} from '../assets/visuals';
import {
  AppButton,
  AppIcon,
  AppIconName,
  GlassChip,
  GlassIconButton,
  LuminousPressable,
  mineralCanvas,
  mineralGlaze,
  mineralInk,
  radii,
  shadows,
  spacing,
  typeScale,
  webInputReset,
} from '../ui';
import {
  addDaysToDate,
  formatEventTimeDetail,
  formatShortDate,
  getDeadlineKindLabel,
  getJapanTodayString,
  isValidTimeString,
  normalizeTimeInput,
  parseDateParts,
} from '../utils/date';
import { confirmAction } from '../utils/confirm';
import { readClipboardText } from '../utils/clipboard';
import {
  ParsedEventResult,
  SMART_PASTE_SAMPLE_TEXT,
  parseBulkJapanEvents,
  parseJapanEventText,
} from '../utils/smartPaste';
import * as haptics from '../utils/haptics';
import { SegmentedControl, SegmentedOption } from '../components/SegmentedControl';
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

type EditorSection = 'date' | 'time' | 'place' | 'deadline' | 'more' | null;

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

const DEADLINE_KINDS: { key: TicketDeadlineKind; label: string }[] = [
  { key: 'payment', label: '入金' },
  { key: 'result', label: '放榜' },
  { key: 'issue', label: '发券' },
];

interface ParseSnapshot {
  title: string;
  date: string;
  city: string;
  useCustomCity: boolean;
  venue: string;
  category: EventCategory;
  openTime: string;
  startTime: string;
  ticketStatus: TicketStatus;
  ticketDeadline?: string;
  ticketDeadlineKind?: TicketDeadlineKind;
  seatInfo: string;
  note: string;
}

interface DraftState {
  title: string;
  date: string;
  city: string;
  useCustomCity: boolean;
  venue: string;
  category: EventCategory;
  coverPresetId?: string;
  openTime: string;
  startTime: string;
  ticketStatus: TicketStatus;
  ticketDeadline?: string;
  ticketDeadlineKind?: TicketDeadlineKind;
  seatInfo: string;
  note: string;
  logAsAttended: boolean;
  photoUri?: string;
  mood?: MoodTag;
  memoryLine: string;
}

// Module-level session draft (survives accidental Android swipe-back / backdrop taps)
let stashedCreateDraft: DraftState | null = null;

function mapDialToSection(dial: ActiveDial): EditorSection {
  if (dial === 'date') return 'date';
  if (dial === 'time') return 'time';
  if (dial === 'place') return 'place';
  if (dial === 'ticket') return 'deadline';
  if (dial === 'note') return 'more';
  return null;
}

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
  /** Registered by App.tsx Android BackHandler so active accordion/paste drawer closes first & draft guard runs */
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
  const currentYear = parseDateParts(todayStr)?.year ?? 2026;
  const titleInputRef = useRef<React.ComponentRef<typeof TextInput> | null>(null);
  const pasteInputRef = useRef<React.ComponentRef<typeof TextInput> | null>(null);

  const [title, setTitle] = useState('');
  const [date, setDate] = useState(() => addDaysToDate(todayStr, 1));
  const [city, setCity] = useState('东京');
  const [useCustomCity, setUseCustomCity] = useState(false);
  const [venue, setVenue] = useState('');
  const [category, setCategory] = useState<EventCategory>('live');
  const [coverPresetId, setCoverPresetId] = useState<string | undefined>(
    undefined
  );
  const [openTime, setOpenTime] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [flightNo, setFlightNo] = useState('');
  const [departure, setDeparture] = useState('');
  const [arrival, setArrival] = useState('');
  const [externalUrl, setExternalUrl] = useState('');
  const [ticketStatus, setTicketStatus] = useState<TicketStatus>('lottery');
  const [ticketDeadline, setTicketDeadline] = useState<string | undefined>(
    undefined
  );
  const [ticketDeadlineKind, setTicketDeadlineKind] = useState<
    TicketDeadlineKind | undefined
  >(undefined);
  const [seatInfo, setSeatInfo] = useState('');
  const [note, setNote] = useState('');
  const [logAsAttended, setLogAsAttended] = useState(false);

  const [photoUri, setPhotoUri] = useState<string | undefined>(undefined);
  const [mood, setMood] = useState<MoodTag | undefined>(undefined);
  const [memoryLine, setMemoryLine] = useState('');

  const [activeSection, setActiveSection] = useState<EditorSection>(null);
  const [pasteDrawerOpen, setPasteDrawerOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [parseSnapshot, setParseSnapshot] = useState<ParseSnapshot | null>(
    null
  );
  const [draftRestored, setDraftRestored] = useState(false);

  const cityManualRef = useRef(false);
  const isDirtyRef = useRef(false);

  const isCreateLiveMode = !editingEvent && !prefillDraft;
  const isMemoryMode = editingEvent
    ? editingEvent.status === 'attended'
    : logAsAttended;

  const markDirty = useCallback(() => {
    isDirtyRef.current = true;
  }, []);

  const resetCreateFields = useCallback((intent: 'plan' | 'memory') => {
    const t = getJapanTodayString();
    setTitle('');
    setDate(intent === 'memory' ? t : addDaysToDate(t, 1));
    setCity('东京');
    setUseCustomCity(false);
    setVenue('');
    setCategory('live');
    setCoverPresetId(undefined);
    setOpenTime('');
    setStartTime('');
    setEndTime('');
    setFlightNo('');
    setDeparture('');
    setArrival('');
    setExternalUrl('');
    setTicketStatus('lottery');
    setTicketDeadline(undefined);
    setTicketDeadlineKind(undefined);
    setSeatInfo('');
    setNote('');
    setLogAsAttended(intent === 'memory');
    setPhotoUri(undefined);
    setMood(undefined);
    setMemoryLine('');
    setDraftRestored(false);
    setParseSnapshot(null);
    setPasteText('');
    cityManualRef.current = false;
    isDirtyRef.current = false;
  }, []);

  useEffect(() => {
    if (!visible) return;
    setErrorMsg('');
    setParseSnapshot(null);
    setPasteText('');
    cityManualRef.current = false;
    isDirtyRef.current = false;

    if (editingEvent) {
      const isPreset = (CITY_PRESETS as readonly string[]).includes(
        editingEvent.city
      );
      setTitle(editingEvent.title);
      setDate(editingEvent.date);
      setCity(editingEvent.city);
      setUseCustomCity(!isPreset && Boolean(editingEvent.city));
      setVenue(editingEvent.venue ?? '');
      setCategory(editingEvent.category);
      setCoverPresetId(editingEvent.coverPresetId);
      setOpenTime(editingEvent.openTime ?? '');
      setStartTime(editingEvent.startTime ?? '');
      setEndTime(editingEvent.endTime ?? '');
      setFlightNo(editingEvent.flightNo ?? '');
      setDeparture(editingEvent.departure ?? '');
      setArrival(editingEvent.arrival ?? '');
      setExternalUrl(editingEvent.externalUrl ?? '');
      setTicketStatus(editingEvent.ticketStatus);
      setTicketDeadline(editingEvent.ticketDeadline);
      setTicketDeadlineKind(editingEvent.ticketDeadlineKind);
      setSeatInfo(editingEvent.seatInfo ?? '');
      setNote(editingEvent.note ?? '');
      setLogAsAttended(editingEvent.status === 'attended');
      setPhotoUri(editingEvent.photoUri);
      setMood(editingEvent.mood);
      setMemoryLine(editingEvent.memoryLine ?? '');
      setDraftRestored(false);
      setPasteDrawerOpen(false);
      setActiveSection(mapDialToSection(initialDial));
      cityManualRef.current = true;
    } else if (prefillDraft) {
      const draftCity = prefillDraft.city ?? '东京';
      const isPreset = (CITY_PRESETS as readonly string[]).includes(draftCity);
      setTitle(prefillDraft.title ?? '');
      setDate(prefillDraft.date ?? addDaysToDate(getJapanTodayString(), 1));
      setCity(draftCity);
      setUseCustomCity(!isPreset && Boolean(draftCity));
      setVenue(prefillDraft.venue ?? '');
      setCategory(prefillDraft.category ?? 'live');
      setCoverPresetId(prefillDraft.coverPresetId);
      setOpenTime(prefillDraft.openTime ?? '');
      setStartTime(prefillDraft.startTime ?? '');
      setTicketStatus(prefillDraft.ticketStatus ?? 'lottery');
      setTicketDeadline(prefillDraft.ticketDeadline);
      setTicketDeadlineKind(prefillDraft.ticketDeadlineKind);
      setSeatInfo(prefillDraft.seatInfo ?? '');
      setNote(prefillDraft.note ?? '');
      setLogAsAttended(false);
      setPhotoUri(undefined);
      setMood(undefined);
      setMemoryLine('');
      setDraftRestored(false);
      setPasteDrawerOpen(false);
      setActiveSection(mapDialToSection(initialDial));
      cityManualRef.current = Boolean(prefillDraft.city);
    } else if (stashedCreateDraft && !initialOpenPaste) {
      const d = stashedCreateDraft;
      setTitle(d.title);
      setDate(d.date);
      setCity(d.city);
      setUseCustomCity(d.useCustomCity);
      setVenue(d.venue);
      setCategory(d.category);
      setCoverPresetId(d.coverPresetId);
      setOpenTime(d.openTime);
      setStartTime(d.startTime);
      setTicketStatus(d.ticketStatus);
      setTicketDeadline(d.ticketDeadline);
      setTicketDeadlineKind(d.ticketDeadlineKind);
      setSeatInfo(d.seatInfo);
      setNote(d.note);
      setLogAsAttended(d.logAsAttended);
      setPhotoUri(d.photoUri);
      setMood(d.mood);
      setMemoryLine(d.memoryLine);
      setDraftRestored(true);
      setPasteDrawerOpen(false);
      isDirtyRef.current = true;
      setActiveSection(mapDialToSection(initialDial));
    } else {
      resetCreateFields(initialIntent);
      setActiveSection(mapDialToSection(initialDial));
      setPasteDrawerOpen(Boolean(initialOpenPaste));
      if (initialOpenPaste) {
        setTimeout(() => {
          pasteInputRef.current?.focus();
        }, 200);
      }
    }
  }, [
    editingEvent,
    initialDial,
    initialIntent,
    initialOpenPaste,
    prefillDraft,
    resetCreateFields,
    visible,
  ]);

  // Explicit, decoupled Smart Paste parser (never fights normal Title typing)
  const applySmartPasteText = useCallback(
    (rawText: string) => {
      const trimmed = rawText.trim();
      if (!trimmed) return false;

      // Multi-event bulk paste handoff when not editing an existing item
      if (isCreateLiveMode && onRequestBulkImport) {
        const bulk = parseBulkJapanEvents(trimmed);
        if (bulk.length >= 2) {
          setPasteDrawerOpen(false);
          setPasteText('');
          Keyboard.dismiss();
          onClose();
          onRequestBulkImport(bulk);
          return true;
        }
      }

      const parsed = parseJapanEventText(trimmed);
      setParseSnapshot({
        title,
        date,
        city,
        useCustomCity,
        venue,
        category,
        openTime,
        startTime,
        ticketStatus,
        ticketDeadline,
        ticketDeadlineKind,
        seatInfo,
        note,
      });

      markDirty();
      setDraftRestored(false);
      if (errorMsg) setErrorMsg('');

      if (parsed.title) {
        setTitle(parsed.title);
      } else if (!title.trim()) {
        setTitle(trimmed.split('\n')[0].trim());
      }
      if (parsed.date) {
        setDate(parsed.date);
        if (!editingEvent && parsed.date > todayStr) {
          setLogAsAttended(false);
        }
      }
      if (parsed.openTime) setOpenTime(parsed.openTime);
      if (parsed.startTime) setStartTime(parsed.startTime);
      if (parsed.endTime) setEndTime(parsed.endTime);
      if (parsed.flightNo) setFlightNo(parsed.flightNo);
      if (parsed.departure) setDeparture(parsed.departure);
      if (parsed.arrival) setArrival(parsed.arrival);
      if (parsed.externalUrl) setExternalUrl(parsed.externalUrl);
      if (parsed.city) {
        const isPreset = (CITY_PRESETS as readonly string[]).includes(
          parsed.city
        );
        setCity(parsed.city);
        setUseCustomCity(!isPreset);
        cityManualRef.current = true;
      }
      if (parsed.venue) setVenue(parsed.venue);
      if (parsed.category) setCategory(parsed.category);
      if (parsed.ticketStatus) {
        setTicketStatus(parsed.ticketStatus);
      }
      if (parsed.seatInfo) {
        setSeatInfo(parsed.seatInfo);
        if (!parsed.ticketStatus && ticketStatus === 'lottery') {
          setTicketStatus('issued');
        }
      }
      if (parsed.ticketDeadline) {
        setTicketDeadline(parsed.ticketDeadline);
        setTicketDeadlineKind(parsed.ticketDeadlineKind ?? 'payment');
      }
      if (parsed.remainingNote) {
        setNote((prev) =>
          prev.includes(parsed.remainingNote!)
            ? prev
            : prev.trim()
              ? `${prev.trim()}\n${parsed.remainingNote}`
              : parsed.remainingNote!
        );
        setActiveSection('more');
      } else {
        setActiveSection(null);
      }

      setPasteDrawerOpen(false);
      setPasteText('');
      Keyboard.dismiss();
      haptics.notifySuccess();
      onShowToast?.(
        parsed.remainingNote
          ? '已识别填入，其余已存入备注'
          : '已识别并填入，可随时撤销'
      );
      return true;
    },
    [
      category,
      city,
      date,
      editingEvent,
      errorMsg,
      isCreateLiveMode,
      markDirty,
      note,
      onClose,
      onRequestBulkImport,
      onShowToast,
      openTime,
      seatInfo,
      startTime,
      ticketDeadline,
      ticketDeadlineKind,
      ticketStatus,
      title,
      todayStr,
      useCustomCity,
      venue,
    ]
  );

  const handleTitleChange = (val: string) => {
    markDirty();
    setDraftRestored(false);
    if (errorMsg) setErrorMsg('');

    // If user directly pastes a multi-line tweet/email into Title box, smart-parse it cleanly
    if (isCreateLiveMode && val.includes('\n')) {
      const nonEmptyLines = val
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);
      if (nonEmptyLines.length >= 2) {
        applySmartPasteText(val);
        return;
      }
      setTitle(val.replace(/\n+/g, ''));
      Keyboard.dismiss();
      return;
    }
    setTitle(val);
  };

  const handleVenueChange = (val: string) => {
    markDirty();
    setVenue(val);
    // Gentle city assist when typing a recognizable Japanese venue
    if (!cityManualRef.current && val.trim().length >= 2) {
      const inferred = parseJapanEventText(val);
      if (inferred.city) {
        const isPreset = (CITY_PRESETS as readonly string[]).includes(
          inferred.city
        );
        setCity(inferred.city);
        setUseCustomCity(!isPreset);
      }
    }
  };

  const handleTopPastePress = async () => {
    haptics.selection();
    if (pasteDrawerOpen) {
      setPasteDrawerOpen(false);
      return;
    }
    const text = await readClipboardText();
    if (text && text.trim()) {
      applySmartPasteText(text);
      return;
    }
    Keyboard.dismiss();
    setActiveSection(null);
    setPasteDrawerOpen(true);
    setTimeout(() => {
      pasteInputRef.current?.focus();
    }, 120);
  };

  const handleFillSampleIntoPaste = () => {
    haptics.selection();
    setPasteText(SMART_PASTE_SAMPLE_TEXT);
  };

  const handleApplyPasteDrawer = () => {
    if (!pasteText.trim()) return;
    applySmartPasteText(pasteText);
  };

  const handleUndoParse = () => {
    if (!parseSnapshot) return;
    haptics.selection();
    setTitle(parseSnapshot.title);
    setDate(parseSnapshot.date);
    setCity(parseSnapshot.city);
    setUseCustomCity(parseSnapshot.useCustomCity);
    setVenue(parseSnapshot.venue);
    setCategory(parseSnapshot.category);
    setOpenTime(parseSnapshot.openTime);
    setStartTime(parseSnapshot.startTime);
    setTicketStatus(parseSnapshot.ticketStatus);
    setTicketDeadline(parseSnapshot.ticketDeadline);
    setTicketDeadlineKind(parseSnapshot.ticketDeadlineKind);
    setSeatInfo(parseSnapshot.seatInfo);
    setNote(parseSnapshot.note);
    setParseSnapshot(null);
    onShowToast?.('已撤销上次识别');
  };

  const handleClearDraft = () => {
    haptics.selection();
    stashedCreateDraft = null;
    resetCreateFields(initialIntent);
  };

  const toggleSection = useCallback((section: Exclude<EditorSection, null>) => {
    haptics.selection();
    if (section === 'date' || section === 'time' || section === 'deadline') {
      Keyboard.dismiss();
    }
    setPasteDrawerOpen(false);
    setActiveSection((prev) => (prev === section ? null : section));
  }, []);

  const requestClose = useCallback(
    (fromBackButton = false): boolean => {
      if (!visible) return false;
      if (fromBackButton && pasteDrawerOpen) {
        setPasteDrawerOpen(false);
        return true;
      }
      if (fromBackButton && activeSection) {
        setActiveSection(null);
        return true;
      }

      const hasContent = Boolean(
        title.trim() ||
          venue.trim() ||
          seatInfo.trim() ||
          note.trim() ||
          memoryLine.trim()
      );

      if (isCreateLiveMode) {
        if (isDirtyRef.current && hasContent) {
          stashedCreateDraft = {
            title,
            date,
            city,
            useCustomCity,
            venue,
            category,
            coverPresetId,
            openTime,
            startTime,
            ticketStatus,
            ticketDeadline,
            ticketDeadlineKind,
            seatInfo,
            note,
            logAsAttended,
            photoUri,
            mood,
            memoryLine,
          };
          onShowToast?.('已暂存草稿');
        }
        Keyboard.dismiss();
        onClose();
        return true;
      }

      if (isDirtyRef.current) {
        confirmAction({
          title: '放弃未保存的修改？',
          message: '当前改动尚未保存。',
          confirmLabel: '放弃',
          destructive: true,
          onConfirm: () => {
            Keyboard.dismiss();
            onClose();
          },
        });
        return true;
      }

      Keyboard.dismiss();
      onClose();
      return true;
    },
    [
      activeSection,
      category,
      city,
      coverPresetId,
      date,
      isCreateLiveMode,
      logAsAttended,
      memoryLine,
      mood,
      note,
      onClose,
      onShowToast,
      openTime,
      pasteDrawerOpen,
      photoUri,
      seatInfo,
      startTime,
      ticketDeadline,
      ticketDeadlineKind,
      ticketStatus,
      title,
      useCustomCity,
      venue,
      visible,
    ]
  );

  // Register BackHandler bridge
  useEffect(() => {
    if (!closeRequestRef) return;
    if (visible) {
      closeRequestRef.current = () => requestClose(true);
    } else {
      closeRequestRef.current = null;
    }
    return () => {
      if (closeRequestRef) closeRequestRef.current = null;
    };
  }, [closeRequestRef, requestClose, visible]);

  const handlePickPhoto = useCallback(async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [16, 10],
        quality: 0.8,
      });
      if (!result.canceled && result.assets[0]?.uri) {
        markDirty();
        setPhotoUri(result.assets[0].uri);
      }
    } catch {
      if (Platform.OS !== 'web') {
        Alert.alert('无法打开相册', '请确认已授予相册访问权限。');
      }
    }
  }, [markDirty]);

  const handleSave = () => {
    const finalTitle = title.trim();
    const finalOpen = normalizeTimeInput(openTime);
    const finalStart = normalizeTimeInput(startTime);
    const finalCity = city.trim() || '东京';
    const finalVenue = venue.trim() || undefined;
    const finalSeat = seatInfo.trim() || undefined;
    const finalNote = note.trim() || undefined;
    const finalDeadline =
      ticketStatus === 'lottery' || ticketStatus === 'won'
        ? ticketDeadline
        : undefined;
    const finalDeadlineKind = finalDeadline ? ticketDeadlineKind : undefined;

    if (!finalTitle) {
      setErrorMsg('请输入活动名称');
      titleInputRef.current?.focus();
      return;
    }

    if (!isValidTimeString(finalOpen) || !isValidTimeString(finalStart)) {
      Keyboard.dismiss();
      setActiveSection('time');
      setErrorMsg('时间格式请使用 HH:mm（例如 18:00）');
      return;
    }

    const status = editingEvent
      ? editingEvent.status
      : logAsAttended
        ? 'attended'
        : 'upcoming';

    const payload: EventInput = {
      title: finalTitle,
      date,
      openTime: finalOpen || undefined,
      startTime: finalStart || undefined,
      endTime: category === 'flight' ? endTime.trim() || undefined : undefined,
      flightNo: category === 'flight' ? flightNo.trim() || undefined : undefined,
      departure: category === 'flight' ? departure.trim() || undefined : undefined,
      arrival: category === 'flight' ? arrival.trim() || undefined : undefined,
      externalUrl: externalUrl.trim() || undefined,
      city: finalCity,
      venue: finalVenue,
      category,
      coverPresetId,
      ticketStatus: category === 'flight' ? 'none' : ticketStatus,
      ticketDeadline: finalDeadline,
      ticketDeadlineKind: finalDeadlineKind,
      seatInfo: finalSeat,
      note: finalNote,
      status,
      attendedAt:
        status === 'attended'
          ? editingEvent?.attendedAt ?? new Date().toISOString()
          : undefined,
      photoUri: status === 'attended' ? photoUri : editingEvent?.photoUri,
      mood: status === 'attended' ? mood : editingEvent?.mood,
      memoryLine:
        status === 'attended'
          ? memoryLine.trim() || undefined
          : editingEvent?.memoryLine,
    };

    if (isCreateLiveMode) {
      stashedCreateDraft = null;
    }
    isDirtyRef.current = false;
    haptics.notifySuccess();
    Keyboard.dismiss();
    onSave(payload, editingEvent?.id);
    onClose();
  };

  const handleDelete = () => {
    if (!editingEvent) return;
    confirmAction({
      title: '删除这条活动？',
      message: `「${editingEvent.title}」将从本地记录中移除。`,
      confirmLabel: '删除',
      destructive: true,
      onConfirm: () => {
        isDirtyRef.current = false;
        onDelete(editingEvent.id);
        onClose();
      },
    });
  };

  const dateParts = parseDateParts(date);
  const formattedDate = formatShortDate(date);
  const dateDisplay = `${
    dateParts && dateParts.year !== currentYear ? `${dateParts.year}/` : ''
  }${formattedDate.monthDay} ${formattedDate.weekday}`.trim();

  const timeDetail = formatEventTimeDetail(openTime, startTime, category);
  const placeDisplay = [city.trim() || '东京', venue.trim()]
    .filter(Boolean)
    .join(' · ');

  const isPastDate = date <= todayStr;
  const activeDeadlineKind: TicketDeadlineKind =
    ticketDeadlineKind ?? 'payment';
  const showDeadlineRow =
    ticketStatus === 'lottery' || ticketStatus === 'won';
  const showSeatRow =
    ticketStatus === 'won' ||
    ticketStatus === 'issued' ||
    Boolean(seatInfo.trim());

  const activePresetId = resolveEventCoverPresetId({ coverPresetId, category });
  const activePresetObj = useMemo(
    () =>
      COVER_PRESETS.find((p) => p.id === activePresetId) ?? COVER_PRESETS[0],
    [activePresetId]
  );

  const headerTitle = editingEvent
    ? '编辑行程'
    : prefillDraft
      ? '次日连场'
      : logAsAttended
        ? '补记足迹'
        : '新行程';

  const canSave = Boolean(title.trim());

  return (
    <BottomSheet
      visible={visible}
      onClose={() => requestClose(false)}
      surface="frosted"
      keyboardAware
      maxHeight="92%"
      zIndex={48}
    >
      {/* Clean 3-Slot Header: Close | Title (+ intent toggle) | Smart Paste / Undo OR Trash */}
      <View style={styles.topBar}>
        <View style={styles.headerLeft}>
          <GlassIconButton
            variant="tonal"
            size={34}
            iconSize={16}
            icon="close"
            iconColor={mineralInk.secondary}
            accessibilityLabel="取消"
            onPress={() => requestClose(false)}
          />
        </View>

        <View pointerEvents="box-none" style={styles.headerCenter}>
          <Text style={styles.headerLabel}>{headerTitle}</Text>
          {isCreateLiveMode && initialIntent === 'memory' ? (
            <Pressable
              hitSlop={6}
              onPress={() => {
                haptics.selection();
                setLogAsAttended((prev) => {
                  const next = !prev;
                  if (!next && date <= todayStr) {
                    setDate(addDaysToDate(todayStr, 1));
                  }
                  return next;
                });
              }}
              style={styles.intentToggle}
            >
              <Text style={styles.intentToggleText}>
                {logAsAttended ? '切为计划' : '切为足迹'}
              </Text>
            </Pressable>
          ) : null}
        </View>

        <View style={styles.headerRight}>
          {editingEvent ? (
            <GlassIconButton
              variant="tonal"
              size={34}
              iconSize={16}
              icon="trash"
              iconColor={mineralGlaze.cinnabar}
              accessibilityLabel="删除活动"
              onPress={handleDelete}
            />
          ) : parseSnapshot ? (
            <LuminousPressable
              scaleTo={0.93}
              onPress={handleUndoParse}
              accessibilityLabel="撤销识别"
              contentStyle={styles.headerUndoPill}
            >
              <AppIcon
                name="refresh"
                size={12.5}
                color={mineralInk.secondary}
              />
              <Text style={styles.headerUndoText}>撤销</Text>
            </LuminousPressable>
          ) : (
            <LuminousPressable
              scaleTo={0.93}
              onPress={handleTopPastePress}
              accessibilityLabel="粘贴行程文案"
              contentStyle={styles.headerPastePill}
            >
              <AppIcon
                name="sparkle"
                size={12.5}
                color={mineralGlaze.indigoInk}
                active
              />
              <Text style={styles.headerPasteText}>粘贴</Text>
            </LuminousPressable>
          )}
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.scrollContent}
      >
        {draftRestored ? (
          <View style={styles.draftBanner}>
            <Text style={styles.draftText}>已恢复上次草稿</Text>
            <Pressable onPress={handleClearDraft} hitSlop={8}>
              <Text style={styles.draftClear}>清空</Text>
            </Pressable>
          </View>
        ) : null}

        {errorMsg ? (
          <View style={styles.errorBanner}>
            <Text style={styles.errorText}>{errorMsg}</Text>
          </View>
        ) : null}

        {/* Decoupled Inline Smart Paste Drawer */}
        {pasteDrawerOpen ? (
          <FadeSlideIn distance={5} style={styles.pasteCard}>
            <View style={styles.pasteHeader}>
              <View style={styles.pasteTitleRow}>
                <AppIcon
                  name="sparkle"
                  size={13.5}
                  color={mineralGlaze.indigoInk}
                  active
                />
                <Text style={styles.pasteTitle}>粘贴识别</Text>
              </View>
              <Pressable
                hitSlop={8}
                accessibilityLabel="关闭粘贴框"
                onPress={() => setPasteDrawerOpen(false)}
              >
                <AppIcon name="close" size={14} color={mineralInk.tertiary} />
              </Pressable>
            </View>
            <TextInput
              ref={pasteInputRef}
              value={pasteText}
              onChangeText={setPasteText}
              placeholder="粘贴日本活动官宣、e+ 邮件或推文…"
              placeholderTextColor={mineralInk.placeholder}
              multiline
              textAlignVertical="top"
              style={styles.pasteInput}
            />
            <View style={styles.pasteFooter}>
              <Pressable
                hitSlop={6}
                onPress={handleFillSampleIntoPaste}
                style={styles.pasteSampleBtn}
              >
                <Text style={styles.pasteSampleText}>填入示例</Text>
              </Pressable>
              <AppButton
                variant="primary"
                size="sm"
                icon="sparkle"
                label="识别填入"
                disabled={!pasteText.trim()}
                onPress={handleApplyPasteDrawer}
              />
            </View>
          </FadeSlideIn>
        ) : null}

        {/* Block 1: Title & Category (Pure Ceramic Surface) */}
        <View style={styles.block}>
          <View style={styles.blockTitlePad}>
            <TextInput
              ref={titleInputRef}
              value={title}
              onChangeText={handleTitleChange}
              onFocus={() => {
                if (
                  activeSection === 'date' ||
                  activeSection === 'time' ||
                  activeSection === 'deadline'
                ) {
                  setActiveSection(null);
                }
              }}
              placeholder="活动名称"
              placeholderTextColor={mineralInk.placeholder}
              multiline={isCreateLiveMode}
              returnKeyType="done"
              onSubmitEditing={() => Keyboard.dismiss()}
              style={styles.titleInput}
            />

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.categoryRow}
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
                    onPress={() => {
                      markDirty();
                      setCategory(cat);
                    }}
                  />
                );
              })}
            </ScrollView>
          </View>
        </View>

        {/* Block 2: Schedule & Place — In-Place Accordion Rows */}
        <View style={styles.block}>
          {/* Row 2A: Date */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`日期 ${dateDisplay}`}
            onPress={() => toggleSection('date')}
            style={({ pressed }) => [
              styles.row,
              pressed && styles.rowPressed,
              noOutlineWeb,
            ]}
          >
            <View style={styles.rowLeft}>
              <View style={styles.iconWell}>
                <AppIcon
                  name="calendar"
                  size={15}
                  color={mineralGlaze.indigoInk}
                  active={activeSection === 'date'}
                />
              </View>
              <Text style={styles.rowLabel}>日期</Text>
            </View>
            <View
              style={[
                styles.valuePill,
                activeSection === 'date' && styles.valuePillActive,
              ]}
            >
              <Text
                style={[
                  styles.valuePillText,
                  activeSection === 'date' && styles.valuePillTextActive,
                ]}
              >
                {dateDisplay}
              </Text>
            </View>
          </Pressable>

          {activeSection === 'date' ? (
            <FadeSlideIn distance={4} style={styles.inlineExpand}>
              <InlineCalendar
                value={date}
                todayStr={todayStr}
                eventDates={eventDates}
                onSelect={(nextDate) => {
                  markDirty();
                  setDate(nextDate);
                  if (!editingEvent && nextDate > todayStr) {
                    setLogAsAttended(false);
                  }
                  setActiveSection(null);
                }}
              />
              {!editingEvent && isPastDate ? (
                <Pressable
                  onPress={() => {
                    haptics.selection();
                    markDirty();
                    setLogAsAttended((prev) => !prev);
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
            </FadeSlideIn>
          ) : null}

          <View style={styles.insetHairline} />

          {/* Row 2B: Time */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`时间 ${timeDetail || '添加时间'}`}
            onPress={() => toggleSection('time')}
            style={({ pressed }) => [
              styles.row,
              pressed && styles.rowPressed,
              noOutlineWeb,
            ]}
          >
            <View style={styles.rowLeft}>
              <View style={styles.iconWell}>
                <AppIcon
                  name="clock"
                  size={15}
                  color={
                    activeSection === 'time'
                      ? mineralGlaze.indigoInk
                      : mineralInk.secondary
                  }
                  active={activeSection === 'time'}
                />
              </View>
              <Text style={styles.rowLabel}>时间</Text>
            </View>
            <View
              style={[
                styles.valuePill,
                activeSection === 'time' && styles.valuePillActive,
              ]}
            >
              <Text
                numberOfLines={1}
                style={[
                  styles.valuePillText,
                  !timeDetail && styles.valuePillPlaceholder,
                  activeSection === 'time' && styles.valuePillTextActive,
                ]}
              >
                {timeDetail || '添加时间'}
              </Text>
            </View>
          </Pressable>

          {activeSection === 'time' ? (
            <FadeSlideIn distance={4} style={styles.inlineExpand}>
              <TouchTimePicker
                openTime={openTime}
                startTime={startTime}
                category={category}
                onChangeOpen={(v) => {
                  markDirty();
                  setOpenTime(v);
                }}
                onChangeStart={(v) => {
                  markDirty();
                  setStartTime(v);
                }}
              />
            </FadeSlideIn>
          ) : null}

          <View style={styles.insetHairline} />

          {/* Row 2C: Place */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`地点 ${placeDisplay}`}
            onPress={() => toggleSection('place')}
            style={({ pressed }) => [
              styles.row,
              pressed && styles.rowPressed,
              noOutlineWeb,
            ]}
          >
            <View style={styles.rowLeft}>
              <View style={styles.iconWell}>
                <AppIcon
                  name="location"
                  size={15}
                  color={mineralGlaze.ochreInk}
                  active={activeSection === 'place'}
                />
              </View>
              <Text style={styles.rowLabel}>地点</Text>
            </View>
            <View style={styles.placeValueWrap}>
              <Text numberOfLines={1} style={styles.placeValueText}>
                {placeDisplay}
              </Text>
              <AppIcon
                name={activeSection === 'place' ? 'chevron-up' : 'chevron-down'}
                size={13}
                color={mineralInk.tertiary}
              />
            </View>
          </Pressable>

          {activeSection === 'place' ? (
            <FadeSlideIn distance={4} style={styles.inlineExpand}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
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
                      markDirty();
                      cityManualRef.current = true;
                      setUseCustomCity(false);
                      setCity(preset);
                    }}
                  />
                ))}
                <GlassChip
                  size="sm"
                  tone="tonal"
                  label="其他"
                  active={useCustomCity}
                  onPress={() => {
                    markDirty();
                    cityManualRef.current = true;
                    setUseCustomCity(true);
                    if ((CITY_PRESETS as readonly string[]).includes(city)) {
                      setCity('');
                    }
                  }}
                />
              </ScrollView>

              {useCustomCity ? (
                <TextInput
                  value={city}
                  onChangeText={(v) => {
                    markDirty();
                    cityManualRef.current = true;
                    setCity(v);
                  }}
                  placeholder="城市名，如：神户、仙台"
                  placeholderTextColor={mineralInk.placeholder}
                  style={styles.recessedInput}
                />
              ) : null}

              <TextInput
                value={venue}
                onChangeText={handleVenueChange}
                placeholder="会场（如：日本武道館 / 京セラドーム）"
                placeholderTextColor={mineralInk.placeholder}
                style={styles.recessedInput}
              />
            </FadeSlideIn>
          ) : null}
        </View>

        {/* Block 3: Flight Fields OR Ticket Status (Plan Mode) OR Memory Record */}
        <View style={[styles.block, styles.blockPad]}>
          {category === 'flight' ? (
            <>
              <TextInput
                value={flightNo}
                onChangeText={(v) => {
                  markDirty();
                  setFlightNo(v.toUpperCase());
                }}
                placeholder="航班号（如：JL894 / MU539）"
                placeholderTextColor={mineralInk.placeholder}
                style={styles.recessedInput}
              />
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TextInput
                  value={departure}
                  onChangeText={(v) => {
                    markDirty();
                    setDeparture(v);
                  }}
                  placeholder="出发地（浦东 T1）"
                  placeholderTextColor={mineralInk.placeholder}
                  style={[styles.recessedInput, { flex: 1 }]}
                />
                <TextInput
                  value={arrival}
                  onChangeText={(v) => {
                    markDirty();
                    setArrival(v);
                  }}
                  placeholder="目的地（羽田 T3）"
                  placeholderTextColor={mineralInk.placeholder}
                  style={[styles.recessedInput, { flex: 1 }]}
                />
              </View>
              <TextInput
                value={externalUrl}
                onChangeText={(v) => {
                  markDirty();
                  setExternalUrl(v);
                }}
                placeholder="携程 / 航司订单链接（选填）"
                placeholderTextColor={mineralInk.placeholder}
                autoCapitalize="none"
                style={styles.recessedInput}
              />
            </>
          ) : !isMemoryMode ? (
            <>
              <SegmentedControl
                options={TICKET_SEGMENT_OPTIONS}
                value={ticketStatus}
                onChange={(nextStatus) => {
                  markDirty();
                  setTicketStatus(nextStatus);
                  if (
                    nextStatus !== 'lottery' &&
                    nextStatus !== 'won' &&
                    activeSection === 'deadline'
                  ) {
                    setActiveSection(null);
                  }
                }}
              />

              {showDeadlineRow ? (
                <View style={styles.deadlineWrap}>
                  <View style={styles.deadlineTriggerRow}>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => toggleSection('deadline')}
                      style={[
                        styles.deadlineRow,
                        activeSection === 'deadline' && styles.deadlineRowActive,
                      ]}
                    >
                      <AppIcon
                        name="calendar"
                        size={13.5}
                        color={
                          ticketDeadline
                            ? mineralGlaze.ochreInk
                            : mineralInk.secondary
                        }
                        active={Boolean(ticketDeadline)}
                      />
                      <Text
                        style={[
                          styles.deadlineText,
                          Boolean(ticketDeadline) && {
                            color: mineralGlaze.ochreInk,
                            fontWeight: '600',
                          },
                        ]}
                      >
                        {ticketDeadline
                          ? `${getDeadlineKindLabel(activeDeadlineKind)} · ${formatShortDate(ticketDeadline).monthDay}`
                          : '添加放榜 / 入金截止日'}
                      </Text>
                    </Pressable>

                    {ticketDeadline ? (
                      <Pressable
                        hitSlop={8}
                        accessibilityLabel="清除截止日"
                        onPress={() => {
                          haptics.selection();
                          markDirty();
                          if (activeSection === 'deadline') {
                            setActiveSection(null);
                          }
                          setTicketDeadline(undefined);
                          setTicketDeadlineKind(undefined);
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

                  {activeSection === 'deadline' ? (
                    <FadeSlideIn distance={4} style={styles.deadlineDrawer}>
                      <View style={styles.deadlineKinds}>
                        {DEADLINE_KINDS.map((k) => (
                          <GlassChip
                            key={k.key}
                            size="sm"
                            tone="tonal"
                            label={k.label}
                            active={activeDeadlineKind === k.key}
                            accentColor={mineralGlaze.ochreInk}
                            accentWash={mineralGlaze.ochreBg}
                            onPress={() => {
                              markDirty();
                              setTicketDeadline(ticketDeadline || todayStr);
                              setTicketDeadlineKind(k.key);
                            }}
                          />
                        ))}
                      </View>
                      <InlineCalendar
                        value={ticketDeadline || todayStr}
                        todayStr={todayStr}
                        onSelect={(d) => {
                          markDirty();
                          setTicketDeadline(d);
                          if (!ticketDeadlineKind) {
                            setTicketDeadlineKind(
                              ticketStatus === 'lottery' ? 'result' : 'payment'
                            );
                          }
                          setActiveSection(null);
                        }}
                      />
                    </FadeSlideIn>
                  ) : null}
                </View>
              ) : null}

              {showSeatRow ? (
                <TextInput
                  value={seatInfo}
                  onChangeText={(v) => {
                    markDirty();
                    setSeatInfo(v);
                  }}
                  onFocus={() => {
                    if (
                      activeSection === 'date' ||
                      activeSection === 'time' ||
                      activeSection === 'deadline'
                    ) {
                      setActiveSection(null);
                    }
                  }}
                  placeholder="座位 / 整理番号（如：1F 南西 B列 14番）"
                  placeholderTextColor={mineralInk.placeholder}
                  style={styles.recessedInput}
                />
              ) : null}
            </>
          ) : (
            <>
              {photoUri ? (
                <View style={styles.photoPreviewRow}>
                  <Image source={{ uri: photoUri }} style={styles.photoThumb} />
                  <View style={styles.photoBtns}>
                    <GlassChip
                      size="sm"
                      tone="tonal"
                      icon="refresh"
                      label="更换照片"
                      onPress={handlePickPhoto}
                    />
                    <GlassChip
                      size="sm"
                      tone="tonal"
                      icon="close"
                      label="移除"
                      onPress={() => {
                        markDirty();
                        setPhotoUri(undefined);
                      }}
                    />
                  </View>
                </View>
              ) : (
                <GlassChip
                  size="sm"
                  tone="tonal"
                  icon="camera"
                  label="添加现场照 / 票根"
                  onPress={handlePickPhoto}
                />
              )}

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.chipRow}
              >
                {MOOD_ORDER.map((key) => (
                  <GlassChip
                    key={key}
                    size="sm"
                    tone="tonal"
                    label={`${MOOD_META[key].symbol} ${MOOD_META[key].label}`}
                    active={mood === key}
                    onPress={() => {
                      markDirty();
                      setMood(mood === key ? undefined : key);
                    }}
                  />
                ))}
              </ScrollView>

              <TextInput
                value={memoryLine}
                onChangeText={(v) => {
                  markDirty();
                  setMemoryLine(v);
                }}
                placeholder="一句话感想…"
                placeholderTextColor={mineralInk.placeholder}
                style={styles.recessedInput}
                maxLength={80}
              />
            </>
          )}
        </View>

        {/* Block 4: Quiet Collapsible Note & Cover */}
        <View style={styles.block}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="备注与封面"
            onPress={() => toggleSection('more')}
            style={({ pressed }) => [
              styles.row,
              styles.rowCompact,
              pressed && styles.rowPressed,
              noOutlineWeb,
            ]}
          >
            <View style={styles.rowLeft}>
              <View style={styles.iconWell}>
                <AppIcon
                  name="note"
                  size={14.5}
                  color={mineralInk.secondary}
                  active={activeSection === 'more'}
                />
              </View>
              <Text style={styles.rowLabel}>备注与封面</Text>
            </View>
            <View style={styles.moreRight}>
              {note.trim() ? (
                <Text numberOfLines={1} style={styles.morePreview}>
                  {note.trim()}
                </Text>
              ) : (
                <Text style={styles.morePlaceholder}>选填</Text>
              )}
              <Image
                source={activePresetObj.source}
                style={styles.coverMiniSwatch}
                resizeMode="cover"
              />
              <AppIcon
                name={activeSection === 'more' ? 'chevron-up' : 'chevron-down'}
                size={13}
                color={mineralInk.tertiary}
              />
            </View>
          </Pressable>

          {activeSection === 'more' ? (
            <FadeSlideIn distance={4} style={styles.inlineExpand}>
              <TextInput
                value={note}
                onChangeText={(v) => {
                  markDirty();
                  setNote(v);
                }}
                placeholder="物贩时间、交通贴士、换乘备注…"
                placeholderTextColor={mineralInk.placeholder}
                multiline
                textAlignVertical="top"
                style={[styles.recessedInput, styles.noteInput]}
              />

              <View style={styles.coverTray}>
                {COVER_PRESETS.map((preset) => {
                  const active = !photoUri && activePresetId === preset.id;
                  return (
                    <Pressable
                      key={preset.id}
                      onPress={() => {
                        haptics.selection();
                        markDirty();
                        setCoverPresetId(preset.id);
                        setPhotoUri(undefined);
                      }}
                      style={[styles.swatch, active && styles.swatchActive]}
                    >
                      <Image
                        source={preset.source}
                        style={StyleSheet.absoluteFill}
                        resizeMode="cover"
                      />
                      <View
                        style={[
                          styles.swatchScrim,
                          active && styles.swatchScrimActive,
                        ]}
                      >
                        <Text style={styles.swatchLabel}>{preset.label}</Text>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </FadeSlideIn>
          ) : null}
        </View>
      </ScrollView>

      {/* Sticky Thumb Footer: Single Clean Obsidian Save CTA */}
      <View
        style={[
          styles.stickyFooter,
          { paddingBottom: Math.max(insets.bottom, 12) },
        ]}
      >
        <AppButton
          variant="primary"
          size="lg"
          icon="check"
          label={isMemoryMode && !editingEvent ? '存入足迹' : '保存'}
          disabled={!canSave}
          onPress={handleSave}
        />
      </View>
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
  headerLeft: {
    zIndex: 2,
  },
  headerCenter: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 2,
    bottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    zIndex: 1,
  },
  headerLabel: {
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.2,
    color: mineralInk.primary,
  },
  intentToggle: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.pill,
    backgroundColor: mineralCanvas.recessedOnSheet,
  },
  intentToggleText: {
    fontSize: 11,
    fontWeight: '600',
    color: mineralGlaze.indigoInk,
  },
  headerRight: {
    minWidth: 34,
    alignItems: 'flex-end',
    zIndex: 2,
  },
  headerPastePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 32,
    paddingHorizontal: 11,
    borderRadius: radii.pill,
    backgroundColor: mineralGlaze.indigoBg,
    overflow: 'hidden',
  },
  headerPasteText: {
    fontSize: 12,
    fontWeight: '600',
    color: mineralGlaze.indigoInk,
  },
  headerUndoPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 32,
    paddingHorizontal: 11,
    borderRadius: radii.pill,
    backgroundColor: mineralCanvas.recessedOnSheet,
    overflow: 'hidden',
  },
  headerUndoText: {
    fontSize: 12,
    fontWeight: '600',
    color: mineralInk.secondary,
  },
  scrollContent: {
    paddingHorizontal: spacing.page,
    paddingTop: 2,
    paddingBottom: 16,
    gap: 11,
  },
  draftBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: mineralGlaze.indigoBg,
    borderRadius: radii.sm,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  draftText: {
    fontSize: 12,
    fontWeight: '500',
    color: mineralGlaze.indigoInk,
  },
  draftClear: {
    fontSize: 12,
    fontWeight: '600',
    color: mineralGlaze.indigoInk,
  },
  errorBanner: {
    backgroundColor: mineralGlaze.cinnabarWash,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: radii.sm,
  },
  errorText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: mineralGlaze.cinnabar,
  },
  pasteCard: {
    backgroundColor: mineralCanvas.surfacePure,
    borderRadius: 18,
    padding: 14,
    gap: 10,
    ...shadows.surfaceCard,
  },
  pasteHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pasteTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  pasteTitle: {
    ...typeScale.telemetry,
    fontSize: 12,
    fontWeight: '600',
    color: mineralGlaze.indigoInk,
  },
  pasteInput: {
    minHeight: 74,
    maxHeight: 120,
    backgroundColor: mineralCanvas.recessedOnWhite,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    lineHeight: 19,
    color: mineralInk.primary,
    ...webInputReset,
  },
  pasteFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pasteSampleBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: mineralCanvas.recessedOnWhite,
  },
  pasteSampleText: {
    fontSize: 12,
    fontWeight: '600',
    color: mineralInk.secondary,
  },
  block: {
    backgroundColor: mineralCanvas.surfacePure,
    borderRadius: 20,
    overflow: 'hidden',
    ...shadows.surfaceCard,
  },
  blockTitlePad: {
    paddingHorizontal: 15,
    paddingTop: 14,
    paddingBottom: 13,
    gap: 11,
  },
  blockPad: {
    padding: 14,
    gap: 10,
  },
  titleInput: {
    fontSize: 19,
    lineHeight: 26,
    fontWeight: '700',
    letterSpacing: -0.3,
    color: mineralInk.primary,
    paddingVertical: 2,
    minHeight: 28,
    maxHeight: 56,
    ...(Platform.OS === 'web'
      ? ({ fieldSizing: 'content' } as unknown as ViewStyle)
      : null),
    ...webInputReset,
  },
  categoryRow: {
    gap: 7,
  },
  row: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 15,
    gap: 12,
  },
  rowCompact: {
    minHeight: 48,
  },
  rowPressed: {
    backgroundColor: 'rgba(18, 20, 27, 0.025)',
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexShrink: 0,
  },
  iconWell: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: mineralCanvas.recessedOnWhite,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: mineralInk.secondary,
  },
  valuePill: {
    maxWidth: '68%',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: mineralCanvas.recessedOnWhite,
  },
  valuePillActive: {
    backgroundColor: mineralGlaze.indigoBg,
  },
  valuePillText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: mineralInk.primary,
    fontVariant: ['tabular-nums'],
  },
  valuePillPlaceholder: {
    fontWeight: '500',
    color: mineralInk.placeholder,
  },
  valuePillTextActive: {
    color: mineralGlaze.indigoInk,
  },
  placeValueWrap: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 5,
  },
  placeValueText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: mineralInk.primary,
    textAlign: 'right',
    flexShrink: 1,
  },
  insetHairline: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(18, 20, 27, 0.055)',
    marginLeft: 53,
    marginRight: 15,
  },
  inlineExpand: {
    paddingHorizontal: 14,
    paddingBottom: 14,
    paddingTop: 2,
    gap: 10,
  },
  chipRow: {
    gap: 7,
  },
  recessedInput: {
    minWidth: 0,
    width: '100%',
    backgroundColor: mineralCanvas.recessedOnWhite,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    color: mineralInk.primary,
    ...webInputReset,
  },
  noteInput: {
    minHeight: 72,
    maxHeight: 130,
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
  deadlineWrap: {
    gap: 8,
  },
  deadlineTriggerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  deadlineRow: {
    flex: 1,
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: mineralCanvas.recessedOnWhite,
  },
  deadlineRowActive: {
    backgroundColor: mineralGlaze.indigoBg,
  },
  deadlineText: {
    fontSize: 13,
    fontWeight: '500',
    color: mineralInk.secondary,
    fontVariant: ['tabular-nums'],
  },
  deadlineClearBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: mineralCanvas.recessedOnWhite,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deadlineDrawer: {
    gap: 8,
    paddingTop: 2,
  },
  deadlineKinds: {
    flexDirection: 'row',
    gap: 6,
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
  moreRight: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 7,
  },
  morePreview: {
    fontSize: 12.5,
    color: mineralInk.secondary,
    flexShrink: 1,
    textAlign: 'right',
  },
  morePlaceholder: {
    fontSize: 12.5,
    color: mineralInk.placeholder,
  },
  coverMiniSwatch: {
    width: 20,
    height: 20,
    borderRadius: 6,
    backgroundColor: mineralCanvas.recessedOnWhite,
  },
  coverTray: {
    flexDirection: 'row',
    gap: 8,
  },
  swatch: {
    flex: 1,
    height: 38,
    borderRadius: radii.sm,
    overflow: 'hidden',
    position: 'relative',
  },
  swatchActive: {
    transform: [{ scale: 0.96 }],
  },
  swatchScrim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(14, 17, 26, 0.34)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatchScrimActive: {
    backgroundColor: 'rgba(14, 17, 26, 0.12)',
  },
  swatchLabel: {
    fontSize: 11.5,
    fontWeight: '600',
    color: mineralInk.onDarkPrimary,
  },
  stickyFooter: {
    paddingHorizontal: spacing.page,
    paddingTop: 10,
    backgroundColor: 'rgba(236, 238, 242, 0.78)',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(18, 20, 27, 0.055)',
  },
});
