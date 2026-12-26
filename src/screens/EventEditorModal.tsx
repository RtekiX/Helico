import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  Image,
  Keyboard,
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
import {
  EventCategory,
  EventInput,
  EventItem,
  MoodTag,
  TicketDeadlineKind,
  TicketStatus,
} from '../types/event';
import { CITY_PRESETS } from '../data/seed';
import {
  COVER_PRESETS,
  resolveEventCoverPresetId,
  resolveEventSurface,
} from '../assets/visuals';
import {
  AppButton,
  AppIcon,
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
import { USE_NATIVE_DRIVER, useReducedMotion } from '../theme/motion';
import {
  addDaysToDate,
  formatHeroEyebrowTime,
  formatShortDate,
  getJapanTodayString,
  isValidTimeString,
  normalizeTimeInput,
} from '../utils/date';
import { confirmAction } from '../utils/confirm';
import { readClipboardText } from '../utils/clipboard';
import {
  SMART_PASTE_SAMPLE_TEXT,
  parseJapanEventText,
} from '../utils/smartPaste';
import * as haptics from '../utils/haptics';
import { BottomSheet } from '../components/motion/BottomSheet';
import { FadeSlideIn } from '../components/motion/FadeSlideIn';
import { TicketPreviewCard } from '../components/composer/TicketPreviewCard';
import {
  ActiveDial,
  DialPanelCard,
  DialTabBar,
} from '../components/composer/DialDeck';

type LockKey = 'date' | 'time' | 'city' | 'venue' | 'category' | 'seat';

interface ParseSnapshot {
  rawInput: string;
  title: string;
  date: string;
  city: string;
  useCustomCity: boolean;
  venue: string;
  category: EventCategory;
  openTime: string;
  startTime: string;
  ticketDeadline?: string;
  ticketDeadlineKind?: TicketDeadlineKind;
  seatInfo: string;
  note: string;
}

interface DraftState {
  rawInput: string;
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
  /** Registered by App.tsx Android BackHandler so active dial closes first & draft guard runs */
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
  hasUserEvents = true,
  onShowToast,
  closeRequestRef,
  onClose,
  onSave,
  onDelete,
}: EventEditorModalProps) {
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const todayStr = getJapanTodayString();
  const inputRef = useRef<React.ComponentRef<typeof TextInput> | null>(null);

  const [rawInput, setRawInput] = useState('');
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

  const [activeDial, setActiveDial] = useState<ActiveDial>(null);
  const [coverTrayOpen, setCoverTrayOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [parseSnapshot, setParseSnapshot] = useState<ParseSnapshot | null>(
    null
  );
  const [draftRestored, setDraftRestored] = useState(false);
  const [rejectedTokens, setRejectedTokens] = useState<Set<string>>(new Set());

  const manualLocksRef = useRef<Set<LockKey>>(new Set());
  const skipNextParseRef = useRef(false);
  const isDirtyRef = useRef(false);
  const flashOpacity = useRef(new Animated.Value(0)).current;

  const isCreateLiveMode = !editingEvent && !prefillDraft;
  const isMemoryMode = editingEvent
    ? editingEvent.status === 'attended'
    : logAsAttended;

  const markDirty = useCallback(() => {
    isDirtyRef.current = true;
  }, []);

  const triggerTicketFlash = useCallback(() => {
    if (reduced) return;
    flashOpacity.stopAnimation();
    flashOpacity.setValue(0.22);
    Animated.timing(flashOpacity, {
      toValue: 0,
      duration: 240,
      useNativeDriver: USE_NATIVE_DRIVER,
    }).start();
  }, [flashOpacity, reduced]);

  const resetCreateFields = useCallback((intent: 'plan' | 'memory') => {
    const t = getJapanTodayString();
    setRawInput('');
    setTitle('');
    setDate(intent === 'memory' ? t : addDaysToDate(t, 1));
    setCity('东京');
    setUseCustomCity(false);
    setVenue('');
    setCategory('live');
    setCoverPresetId(undefined);
    setOpenTime('');
    setStartTime('');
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
    setRejectedTokens(new Set());
    manualLocksRef.current = new Set();
    isDirtyRef.current = false;
  }, []);

  useEffect(() => {
    if (!visible) return;
    setErrorMsg('');
    setCoverTrayOpen(false);
    setParseSnapshot(null);
    setRejectedTokens(new Set());
    manualLocksRef.current = new Set();
    skipNextParseRef.current = true;
    isDirtyRef.current = false;
    flashOpacity.setValue(0);

    if (editingEvent) {
      const isPreset = (CITY_PRESETS as readonly string[]).includes(
        editingEvent.city
      );
      setRawInput(editingEvent.title);
      setTitle(editingEvent.title);
      setDate(editingEvent.date);
      setCity(editingEvent.city);
      setUseCustomCity(!isPreset && Boolean(editingEvent.city));
      setVenue(editingEvent.venue ?? '');
      setCategory(editingEvent.category);
      setCoverPresetId(editingEvent.coverPresetId);
      setOpenTime(editingEvent.openTime ?? '');
      setStartTime(editingEvent.startTime ?? '');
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
      setActiveDial(initialDial ?? null);
    } else if (prefillDraft) {
      const draftCity = prefillDraft.city ?? '东京';
      const isPreset = (CITY_PRESETS as readonly string[]).includes(draftCity);
      setRawInput(prefillDraft.title ?? '');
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
      setActiveDial(initialDial ?? null);
    } else if (stashedCreateDraft && !initialOpenPaste) {
      const d = stashedCreateDraft;
      setRawInput(d.rawInput);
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
      isDirtyRef.current = true;
      setActiveDial(initialDial ?? null);
    } else {
      resetCreateFields(initialIntent);
      setActiveDial(initialDial ?? null);
      if (initialOpenPaste) {
        setTimeout(() => {
          inputRef.current?.focus();
        }, 200);
      }
    }
  }, [
    editingEvent,
    flashOpacity,
    initialDial,
    initialIntent,
    initialOpenPaste,
    prefillDraft,
    resetCreateFields,
    visible,
  ]);

  // Apply parsed fields without hijacking single-line cursor
  const applyParsedResult = useCallback(
    (inputText: string, saveSnapshot: boolean) => {
      const trimmed = inputText.trim();
      if (!trimmed) {
        setTitle('');
        return null;
      }

      const parsed = parseJapanEventText(trimmed);
      const isMultiLine = trimmed.includes('\n');
      const hasMeta = Boolean(
        parsed.date ||
          parsed.openTime ||
          parsed.startTime ||
          parsed.city ||
          parsed.venue ||
          parsed.seatInfo ||
          parsed.remainingNote
      );

      if (saveSnapshot && isMultiLine && hasMeta) {
        setParseSnapshot({
          rawInput: trimmed,
          title,
          date,
          city,
          useCustomCity,
          venue,
          category,
          openTime,
          startTime,
          ticketDeadline,
          ticketDeadlineKind,
          seatInfo,
          note,
        });
      }

      const locks = manualLocksRef.current;
      let didChange = false;

      if (parsed.date && !locks.has('date')) {
        if (parsed.date !== date) didChange = true;
        setDate(parsed.date);
        if (parsed.date > todayStr) {
          setLogAsAttended(false);
        }
      }
      if (parsed.openTime && !locks.has('time')) {
        if (parsed.openTime !== openTime) didChange = true;
        setOpenTime(parsed.openTime);
      }
      if (parsed.startTime && !locks.has('time')) {
        if (parsed.startTime !== startTime) didChange = true;
        setStartTime(parsed.startTime);
      }
      if (parsed.city && !locks.has('city')) {
        if (parsed.city !== city) didChange = true;
        const isPreset = (CITY_PRESETS as readonly string[]).includes(
          parsed.city
        );
        setCity(parsed.city);
        setUseCustomCity(!isPreset);
      }
      if (parsed.venue && !locks.has('venue')) {
        if (parsed.venue !== venue) didChange = true;
        setVenue(parsed.venue);
      }
      if (parsed.category && !locks.has('category')) {
        if (parsed.category !== category) didChange = true;
        setCategory(parsed.category);
      }
      if (parsed.seatInfo && !locks.has('seat')) {
        if (parsed.seatInfo !== seatInfo) didChange = true;
        setSeatInfo(parsed.seatInfo);
      }
      if (parsed.ticketDeadline && !ticketDeadline) {
        setTicketDeadline(parsed.ticketDeadline);
        setTicketDeadlineKind(parsed.ticketDeadlineKind ?? 'payment');
        didChange = true;
      }
      if (isMultiLine && parsed.remainingNote) {
        setNote((prev) =>
          prev.includes(parsed.remainingNote!)
            ? prev
            : prev.trim()
              ? `${prev.trim()}\n${parsed.remainingNote}`
              : parsed.remainingNote!
        );
        didChange = true;
      }

      const nextTitle = parsed.title || (isMultiLine ? '' : trimmed);
      setTitle(nextTitle);

      if (isMultiLine && parsed.title && hasMeta) {
        skipNextParseRef.current = true;
        setRawInput(parsed.title);
        haptics.notifySuccess();
        triggerTicketFlash();
        if (parsed.remainingNote) {
          onShowToast?.('已提取信息，其余已存入备注');
        }
      } else if (didChange && hasMeta) {
        triggerTicketFlash();
      }

      return { ...parsed, cleanedTitle: nextTitle };
    },
    [
      category,
      city,
      date,
      note,
      onShowToast,
      openTime,
      seatInfo,
      startTime,
      ticketDeadline,
      ticketDeadlineKind,
      title,
      todayStr,
      triggerTicketFlash,
      useCustomCity,
      venue,
    ]
  );

  // Live debounced parsing for the single Magic Input Bar (create mode only)
  useEffect(() => {
    if (!visible || !isCreateLiveMode) return;
    if (skipNextParseRef.current) {
      skipNextParseRef.current = false;
      return;
    }

    const trimmed = rawInput.trim();
    if (!trimmed) {
      setTitle('');
      return;
    }

    const timer = setTimeout(() => {
      applyParsedResult(trimmed, true);
    }, 150);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rawInput, isCreateLiveMode, visible]);

  const handleRawInputChange = (val: string) => {
    markDirty();
    setDraftRestored(false);
    // Intercept single Return key press so single-line typing doesn't trigger multi-line wipe
    if (isCreateLiveMode && val.endsWith('\n') && val.slice(0, -1) === rawInput) {
      Keyboard.dismiss();
      return;
    }
    setRawInput(val);
    if (!isCreateLiveMode) {
      setTitle(val);
    }
    if (errorMsg) setErrorMsg('');
  };

  const handlePasteClipboard = async () => {
    haptics.selection();
    const text = await readClipboardText();
    if (!text) {
      onShowToast?.('剪贴板为空，可直接粘贴或输入');
      return;
    }
    markDirty();
    skipNextParseRef.current = false;
    setRawInput(text);
  };

  const handleTrySample = () => {
    haptics.selection();
    markDirty();
    skipNextParseRef.current = false;
    setRawInput(SMART_PASTE_SAMPLE_TEXT);
  };

  const handleUndoParse = () => {
    if (!parseSnapshot) return;
    haptics.selection();
    skipNextParseRef.current = true;
    setRawInput(parseSnapshot.title || '');
    setTitle(parseSnapshot.title);
    setDate(parseSnapshot.date);
    setCity(parseSnapshot.city);
    setUseCustomCity(parseSnapshot.useCustomCity);
    setVenue(parseSnapshot.venue);
    setCategory(parseSnapshot.category);
    setOpenTime(parseSnapshot.openTime);
    setStartTime(parseSnapshot.startTime);
    setTicketDeadline(parseSnapshot.ticketDeadline);
    setTicketDeadlineKind(parseSnapshot.ticketDeadlineKind);
    setSeatInfo(parseSnapshot.seatInfo);
    setNote(parseSnapshot.note);
    setParseSnapshot(null);
  };

  const handleClearDraft = () => {
    haptics.selection();
    stashedCreateDraft = null;
    resetCreateFields(initialIntent);
  };

  const requestClose = useCallback(
    (fromBackButton = false): boolean => {
      if (!visible) return false;
      if (fromBackButton && activeDial) {
        setActiveDial(null);
        return true;
      }
      if (fromBackButton && coverTrayOpen) {
        setCoverTrayOpen(false);
        return true;
      }

      const hasContent = Boolean(
        rawInput.trim() || venue.trim() || seatInfo.trim() || note.trim() || memoryLine.trim()
      );

      if (isCreateLiveMode) {
        if (isDirtyRef.current && hasContent) {
          stashedCreateDraft = {
            rawInput,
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
      activeDial,
      category,
      city,
      coverPresetId,
      coverTrayOpen,
      date,
      isCreateLiveMode,
      logAsAttended,
      memoryLine,
      mood,
      note,
      onClose,
      onShowToast,
      openTime,
      photoUri,
      rawInput,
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

  const handleSelectDial = useCallback((dialKey: Exclude<ActiveDial, null>) => {
    Keyboard.dismiss();
    setCoverTrayOpen(false);
    setActiveDial((prev) => (prev === dialKey ? null : dialKey));
  }, []);

  const handleCloseDial = useCallback(() => {
    setActiveDial(null);
  }, []);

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

  const handleSetDateLocked = useCallback(
    (nextDate: string) => {
      markDirty();
      manualLocksRef.current.add('date');
      setDate(nextDate);
      if (!editingEvent && nextDate > todayStr) {
        setLogAsAttended(false);
      }
    },
    [editingEvent, markDirty, todayStr]
  );

  const handleSetOpenTimeLocked = useCallback(
    (v: string) => {
      markDirty();
      manualLocksRef.current.add('time');
      setOpenTime(v);
    },
    [markDirty]
  );

  const handleSetStartTimeLocked = useCallback(
    (v: string) => {
      markDirty();
      manualLocksRef.current.add('time');
      setStartTime(v);
    },
    [markDirty]
  );

  const handleSetCategoryLocked = useCallback(
    (cat: EventCategory) => {
      markDirty();
      manualLocksRef.current.add('category');
      setCategory(cat);
    },
    [markDirty]
  );

  const handleSetCityLocked = useCallback(
    (v: string) => {
      markDirty();
      manualLocksRef.current.add('city');
      setCity(v);
    },
    [markDirty]
  );

  const handleSetUseCustomCityLocked = useCallback(
    (flag: boolean) => {
      markDirty();
      manualLocksRef.current.add('city');
      setUseCustomCity(flag);
    },
    [markDirty]
  );

  const handleSetVenueLocked = useCallback(
    (v: string) => {
      markDirty();
      manualLocksRef.current.add('venue');
      setVenue(v);
    },
    [markDirty]
  );

  const handleSetSeatInfoLocked = useCallback(
    (v: string) => {
      markDirty();
      manualLocksRef.current.add('seat');
      setSeatInfo(v);
    },
    [markDirty]
  );

  const handleSetTicketStatus = useCallback(
    (status: TicketStatus) => {
      markDirty();
      setTicketStatus(status);
      // Keep ticketDeadline in local state until Save so accidental taps are reversible
    },
    [markDirty]
  );

  const handleSetTicketDeadline = useCallback(
    (nextDate?: string, nextKind?: TicketDeadlineKind) => {
      markDirty();
      setTicketDeadline(nextDate);
      setTicketDeadlineKind(nextKind);
    },
    [markDirty]
  );

  const handleSetNote = useCallback(
    (v: string) => {
      markDirty();
      setNote(v);
    },
    [markDirty]
  );

  const handleSetMood = useCallback(
    (m?: MoodTag) => {
      markDirty();
      setMood(m);
    },
    [markDirty]
  );

  const handleSetMemoryLine = useCallback(
    (v: string) => {
      markDirty();
      setMemoryLine(v);
    },
    [markDirty]
  );

  const handleClearPhoto = useCallback(() => {
    markDirty();
    setPhotoUri(undefined);
  }, [markDirty]);

  const handleTapCategory = useCallback(() => {
    handleSelectDial('place');
  }, [handleSelectDial]);

  const handleTapTicket = useCallback(() => {
    handleSelectDial('ticket');
  }, [handleSelectDial]);

  const handleToggleCoverTray = useCallback(() => {
    Keyboard.dismiss();
    setCoverTrayOpen((prev) => !prev);
  }, []);

  const handleTapDate = useCallback(() => {
    handleSelectDial('date');
  }, [handleSelectDial]);

  const handleTapTitle = useCallback(() => {
    setActiveDial(null);
    inputRef.current?.focus();
  }, []);

  const handleTapPlace = useCallback(() => {
    handleSelectDial('place');
  }, [handleSelectDial]);

  const handleToggleLogAsAttended = useCallback(() => {
    markDirty();
    setLogAsAttended((prev) => !prev);
  }, [markDirty]);

  const handleRejectToken = (key: string) => {
    haptics.selection();
    markDirty();
    setRejectedTokens((prev) => new Set(prev).add(key));
    if (key === 'date') {
      manualLocksRef.current.add('date');
      setDate(addDaysToDate(todayStr, 1));
    } else if (key === 'time') {
      manualLocksRef.current.add('time');
      setOpenTime('');
      setStartTime('');
    } else if (key === 'venue') {
      manualLocksRef.current.add('venue');
      setVenue('');
    } else if (key === 'city') {
      manualLocksRef.current.add('city');
      setCity('东京');
      setUseCustomCity(false);
    } else if (key === 'seat') {
      manualLocksRef.current.add('seat');
      setSeatInfo('');
    }
  };

  const handleSave = () => {
    let finalTitle = (title || rawInput).trim();
    let finalDate = date;
    let finalOpen = normalizeTimeInput(openTime);
    let finalStart = normalizeTimeInput(startTime);
    let finalCity = city.trim() || '东京';
    let finalVenue = venue.trim() || undefined;
    let finalCat = category;
    let finalSeat = seatInfo.trim() || undefined;
    let finalNote = note.trim() || undefined;
    let finalDeadline =
      ticketStatus === 'lottery' || ticketStatus === 'won'
        ? ticketDeadline
        : undefined;
    let finalDeadlineKind = finalDeadline ? ticketDeadlineKind : undefined;

    // Synchronous fallback parse on instant Save (if debounce hasn't fired yet)
    if (isCreateLiveMode && rawInput.trim()) {
      const parsed = parseJapanEventText(rawInput);
      const locks = manualLocksRef.current;
      if (parsed.title) finalTitle = parsed.title;
      if (parsed.date && !locks.has('date')) finalDate = parsed.date;
      if (parsed.openTime && !locks.has('time')) finalOpen = parsed.openTime;
      if (parsed.startTime && !locks.has('time')) finalStart = parsed.startTime;
      if (parsed.city && !locks.has('city')) finalCity = parsed.city;
      if (parsed.venue && !locks.has('venue')) finalVenue = parsed.venue;
      if (parsed.category && !locks.has('category')) finalCat = parsed.category;
      if (parsed.seatInfo && !locks.has('seat')) finalSeat = parsed.seatInfo;
      if (parsed.ticketDeadline && !finalDeadline) {
        finalDeadline = parsed.ticketDeadline;
        finalDeadlineKind = parsed.ticketDeadlineKind ?? 'payment';
      }
      if (rawInput.includes('\n') && parsed.remainingNote && !finalNote) {
        finalNote = parsed.remainingNote;
      }
    }

    if (!finalTitle) {
      setErrorMsg('输入一句话或活动名称即可保存');
      return;
    }

    if (!isValidTimeString(finalOpen) || !isValidTimeString(finalStart)) {
      Keyboard.dismiss();
      setActiveDial('time');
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
      date: finalDate,
      openTime: finalOpen || undefined,
      startTime: finalStart || undefined,
      city: finalCity,
      venue: finalVenue,
      category: finalCat,
      coverPresetId,
      ticketStatus,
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

  const surface = useMemo(
    () => resolveEventSurface({ photoUri, coverPresetId, category }),
    [category, coverPresetId, photoUri]
  );
  const activePresetId = resolveEventCoverPresetId({ coverPresetId, category });
  const formattedDate = formatShortDate(date);
  const eyebrowTime = formatHeroEyebrowTime(openTime, startTime, category);
  const dateEyebrow = [
    `${formattedDate.monthDay} ${formattedDate.weekday}`.trim(),
    eyebrowTime,
  ]
    .filter(Boolean)
    .join(' · ');

  const previewMeta = [venue.trim() || city.trim() || '东京', !isMemoryMode ? seatInfo.trim() : '']
    .filter(Boolean)
    .join(' · ');

  const isPastDate = date <= todayStr;
  const headerTitle = editingEvent
    ? '编辑票根'
    : prefillDraft
      ? '次日连场'
      : logAsAttended
        ? '补记足迹'
        : '新票根';

  const detectedTokens = useMemo(() => {
    if (!isCreateLiveMode || !rawInput.trim()) return [];
    const tokens: {
      key: string;
      label: string;
      dial: Exclude<ActiveDial, null>;
    }[] = [];
    const defaultDate = logAsAttended ? todayStr : addDaysToDate(todayStr, 1);
    if (date !== defaultDate && !rejectedTokens.has('date')) {
      tokens.push({ key: 'date', label: formattedDate.monthDay, dial: 'date' });
    }
    if ((startTime || openTime) && !rejectedTokens.has('time')) {
      tokens.push({
        key: 'time',
        label: startTime || openTime,
        dial: 'time',
      });
    }
    if (venue.trim() && !rejectedTokens.has('venue')) {
      tokens.push({ key: 'venue', label: venue.trim(), dial: 'place' });
    } else if (
      city.trim() &&
      city.trim() !== '东京' &&
      !rejectedTokens.has('city')
    ) {
      tokens.push({ key: 'city', label: city.trim(), dial: 'place' });
    }
    if (seatInfo.trim() && !rejectedTokens.has('seat')) {
      tokens.push({ key: 'seat', label: seatInfo.trim(), dial: 'ticket' });
    }
    return tokens;
  }, [
    city,
    date,
    formattedDate.monthDay,
    isCreateLiveMode,
    logAsAttended,
    openTime,
    rawInput,
    rejectedTokens,
    seatInfo,
    startTime,
    todayStr,
    venue,
  ]);

  const filledMap: Record<Exclude<ActiveDial, null>, boolean> = useMemo(
    () => ({
      date: Boolean(date),
      time: Boolean(openTime || startTime),
      place: Boolean(venue.trim() || (city.trim() && city.trim() !== '东京')),
      ticket: Boolean(
        seatInfo.trim() || ticketDeadline || ticketStatus !== 'lottery'
      ),
      memory: Boolean(photoUri || mood || memoryLine.trim()),
      note: Boolean(note.trim()),
    }),
    [city, date, memoryLine, mood, note, openTime, photoUri, seatInfo, startTime, ticketDeadline, ticketStatus, venue]
  );

  const canSave = Boolean((title || rawInput).trim());

  return (
    <BottomSheet
      visible={visible}
      onClose={() => requestClose(false)}
      surface="frosted"
      keyboardAware
      maxHeight="92%"
      zIndex={48}
    >
      {/* Top Bar: Cancel | Title (+ mode pill when from Memories) | Isolated Trash (edit only) */}
      <View style={styles.topBar}>
        <GlassIconButton
          variant="tonal"
          size={34}
          iconSize={16}
          icon="close"
          iconColor={mineralInk.secondary}
          accessibilityLabel="取消"
          onPress={() => requestClose(false)}
        />

        <View style={styles.headerCenter}>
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
                  if (activeDial === 'memory' && !next) setActiveDial('ticket');
                  if (activeDial === 'ticket' && next) setActiveDial('memory');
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
          ) : (
            <View style={styles.headerPlaceholder} />
          )}
        </View>
      </View>

      {/* Scrollable Body (keeps Preview + MagicBar + Active Dial smooth on 360×640) */}
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        bounces={Boolean(activeDial)}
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

        <TicketPreviewCard
          source={surface.source}
          category={category}
          ticketStatus={ticketStatus}
          isMemoryMode={isMemoryMode}
          coverTrayOpen={coverTrayOpen}
          title={title || rawInput}
          dateEyebrow={dateEyebrow}
          metaLine={previewMeta}
          flashOpacity={flashOpacity}
          onTapCategory={handleTapCategory}
          onTapTicket={handleTapTicket}
          onToggleCoverTray={handleToggleCoverTray}
          onTapDate={handleTapDate}
          onTapTitle={handleTapTitle}
          onTapPlace={handleTapPlace}
        />

        {coverTrayOpen ? (
          <FadeSlideIn distance={4} style={styles.coverTray}>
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
          </FadeSlideIn>
        ) : null}

        {/* Magic Input Bar (does NOT auto-focus on plain '+' tap!) */}
        <View style={styles.magicBar}>
          <TextInput
            ref={inputRef}
            value={rawInput}
            onChangeText={handleRawInputChange}
            onFocus={() => {
              setActiveDial(null);
              setCoverTrayOpen(false);
            }}
            placeholder={
              isCreateLiveMode
                ? '如 5/17 武道馆 17:30'
                : '活动名称'
            }
            placeholderTextColor={mineralInk.placeholder}
            multiline={isCreateLiveMode}
            style={[
              styles.magicInput,
              isCreateLiveMode && styles.magicInputMulti,
            ]}
            returnKeyType="done"
          />

          {isCreateLiveMode && parseSnapshot ? (
            <LuminousPressable
              scaleTo={0.93}
              onPress={handleUndoParse}
              accessibilityLabel="撤销解析"
              contentStyle={styles.magicInlineBtn}
            >
              <AppIcon
                name="refresh"
                size={12.5}
                color={mineralInk.secondary}
              />
              <Text style={styles.magicInlineText}>撤销</Text>
            </LuminousPressable>
          ) : isCreateLiveMode && !rawInput.trim() ? (
            <View style={styles.magicActions}>
              {!hasUserEvents ? (
                <LuminousPressable
                  scaleTo={0.93}
                  onPress={handleTrySample}
                  accessibilityLabel="试试示例推文"
                  contentStyle={styles.magicInlineBtn}
                >
                  <Text style={styles.magicInlineText}>示例</Text>
                </LuminousPressable>
              ) : null}
              <LuminousPressable
                scaleTo={0.93}
                onPress={handlePasteClipboard}
                accessibilityLabel="粘贴剪贴板"
                contentStyle={styles.magicPasteBtn}
              >
                <AppIcon
                  name="paste"
                  size={12.5}
                  color={mineralInk.primary}
                  active
                />
                <Text style={styles.magicPasteText}>粘贴</Text>
              </LuminousPressable>
            </View>
          ) : null}
        </View>

        {detectedTokens.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.tokenStrip}
          >
            {detectedTokens.map((tok) => (
              <View key={tok.key} style={styles.tokenChip}>
                <Pressable
                  onPress={() => handleSelectDial(tok.dial)}
                  hitSlop={4}
                >
                  <Text style={styles.tokenText}>{tok.label}</Text>
                </Pressable>
                <Pressable
                  onPress={() => handleRejectToken(tok.key)}
                  hitSlop={6}
                  accessibilityLabel={`移除识别项 ${tok.label}`}
                >
                  <AppIcon
                    name="close"
                    size={10}
                    color={mineralInk.tertiary}
                  />
                </Pressable>
              </View>
            ))}
          </ScrollView>
        ) : null}

        {activeDial ? (
          <DialPanelCard
            activeDial={activeDial}
            onCloseDial={handleCloseDial}
            todayStr={todayStr}
            date={date}
            eventDates={eventDates}
            onSetDate={handleSetDateLocked}
            isEditing={Boolean(editingEvent)}
            isPastDate={isPastDate}
            logAsAttended={logAsAttended}
            onToggleLogAsAttended={handleToggleLogAsAttended}
            openTime={openTime}
            startTime={startTime}
            onSetOpenTime={handleSetOpenTimeLocked}
            onSetStartTime={handleSetStartTimeLocked}
            category={category}
            onSetCategory={handleSetCategoryLocked}
            city={city}
            useCustomCity={useCustomCity}
            onSetCity={handleSetCityLocked}
            onSetUseCustomCity={handleSetUseCustomCityLocked}
            venue={venue}
            onSetVenue={handleSetVenueLocked}
            ticketStatus={ticketStatus}
            onSetTicketStatus={handleSetTicketStatus}
            ticketDeadline={ticketDeadline}
            ticketDeadlineKind={ticketDeadlineKind}
            onSetTicketDeadline={handleSetTicketDeadline}
            seatInfo={seatInfo}
            onSetSeatInfo={handleSetSeatInfoLocked}
            note={note}
            onSetNote={handleSetNote}
            photoUri={photoUri}
            onPickPhoto={handlePickPhoto}
            onClearPhoto={handleClearPhoto}
            mood={mood}
            onSetMood={handleSetMood}
            memoryLine={memoryLine}
            onSetMemoryLine={handleSetMemoryLine}
          />
        ) : null}
      </ScrollView>

      {/* Sticky Thumb Footer: 5 Labeled Dials + Primary Save CTA (300pt+ away from Trash!) */}
      <View
        style={[
          styles.stickyFooter,
          { paddingBottom: Math.max(insets.bottom, 12) },
        ]}
      >
        <DialTabBar
          activeDial={activeDial}
          isMemoryMode={isMemoryMode}
          filledMap={filledMap}
          onSelectDial={handleSelectDial}
        />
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

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.page,
    paddingTop: 2,
    paddingBottom: 8,
  },
  headerCenter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerLabel: {
    ...typeScale.telemetry,
    fontSize: 12.5,
    letterSpacing: 0.6,
    color: mineralInk.secondary,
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
    width: 34,
    alignItems: 'flex-end',
  },
  headerPlaceholder: {
    width: 34,
    height: 34,
  },
  scrollContent: {
    paddingHorizontal: spacing.page,
    paddingTop: 2,
    paddingBottom: 10,
    gap: 10,
  },
  draftBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: mineralGlaze.indigoBg,
    borderRadius: radii.sm,
    paddingHorizontal: 12,
    paddingVertical: 6.5,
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
  coverTray: {
    flexDirection: 'row',
    gap: 8,
  },
  swatch: {
    flex: 1,
    height: 40,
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
  magicBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 46,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: radii.md,
    backgroundColor: mineralCanvas.surfacePure,
    ...shadows.floatingOrb,
  },
  magicInput: {
    flex: 1,
    minWidth: 0,
    fontSize: 14,
    lineHeight: 19,
    color: mineralInk.primary,
    paddingVertical: 2,
    ...webInputReset,
  },
  magicInputMulti: {
    maxHeight: 68,
  },
  magicActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
  },
  magicInlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: mineralCanvas.recessedOnSheet,
    overflow: 'hidden',
  },
  magicInlineText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: mineralInk.secondary,
  },
  magicPasteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: mineralGlaze.indigoBg,
    overflow: 'hidden',
  },
  magicPasteText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: mineralGlaze.indigoInk,
  },
  tokenStrip: {
    gap: 6,
  },
  tokenChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: mineralCanvas.recessedOnSheet,
    paddingHorizontal: 10,
    paddingVertical: 4.5,
    borderRadius: radii.pill,
  },
  tokenText: {
    fontSize: 11.5,
    fontWeight: '500',
    color: mineralInk.secondary,
    fontVariant: ['tabular-nums'],
  },
  stickyFooter: {
    paddingHorizontal: spacing.page,
    paddingTop: 10,
    gap: 10,
    backgroundColor: 'rgba(236, 238, 242, 0.78)',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(18, 20, 27, 0.055)',
  },
});
