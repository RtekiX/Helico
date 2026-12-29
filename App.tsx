import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  BackHandler,
  Platform,
  ScrollView,
  StyleSheet,
  View,
  ViewStyle,
  useWindowDimensions,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import {
  Sora_300Light,
  Sora_400Regular,
  Sora_600SemiBold,
} from '@expo-google-fonts/sora';
import {
  Manrope_400Regular,
  Manrope_600SemiBold,
} from '@expo-google-fonts/manrope';
import {
  IBMPlexMono_400Regular,
  IBMPlexMono_600SemiBold,
} from '@expo-google-fonts/ibm-plex-mono';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import {
  CheckInPayload,
  EventInput,
  EventItem,
} from './src/types/event';
import { SoraSkyCanvas, SoraThemeProvider, useSoraTheme } from './src/ui';
import { USE_NATIVE_DRIVER, useReducedMotion } from './src/theme/motion';
import { addDaysToDate } from './src/utils/date';
import * as haptics from './src/utils/haptics';
import { EventsProvider, useEvents } from './src/store/EventsContext';
import { TabBar, TabKey } from './src/components/TabBar';
import { CheckInModal } from './src/components/CheckInModal';
import { UtilitySheet } from './src/components/UtilitySheet';
import { JapanMapModal } from './src/components/JapanMapModal';
import { YearReviewModal } from './src/components/YearReviewModal';
import { BulkImportModal } from './src/components/BulkImportModal';
import { isValidCoord, type MapFilterScope } from './src/data/japanGeo';
import { resolvePlaceOnce } from './src/utils/venueSearch';
import type { ParsedEventResult } from './src/utils/smartPaste';
import type { ReviewScope } from './src/utils/yearReview';
import {
  InAppBrowserTarget,
  buildInAppMapTarget,
  inferLinkTitle,
  sanitizeSafeWebUrl,
} from './src/utils/webLinks';
import { InAppBrowserModal } from './src/components/InAppBrowserModal';
import { Toast, ToastPayload } from './src/components/Toast';
import { PlanScreen } from './src/screens/PlanScreen';
import { MemoriesScreen } from './src/screens/MemoriesScreen';
import { EventDetailModal } from './src/screens/EventDetailModal';
import { ActiveDial, EventEditorModal } from './src/screens/EventEditorModal';

function FlashGuideApp() {
  const { theme, isDark } = useSoraTheme();
  const { width: winW } = useWindowDimensions();
  const reducedMotion = useReducedMotion();
  const {
    events,
    upcomingEvents,
    attendedEvents,
    loading,
    hasSampleData,
    addEvent,
    updateEvent,
    deleteEvent,
    deleteEvents,
    markAttended,
    restoreToUpcoming,
    clearSampleData,
    importEvents,
    replaceAllEvents,
  } = useEvents();

  const appFrameRef = useRef<React.ComponentRef<typeof View> | null>(null);
  const browserCloseRef = useRef<(() => boolean) | null>(null);
  const browserReqIdRef = useRef(0);
  const editorCloseRef = useRef<(() => boolean) | null>(null);
  const detailCloseRef = useRef<(() => boolean) | null>(null);
  const utilityCloseRef = useRef<(() => boolean) | null>(null);

  const [activeTab, setActiveTab] = useState<TabKey>('plan');
  const [measuredFrameW, setMeasuredFrameW] = useState(0);
  const frameWidth =
    measuredFrameW > 0
      ? measuredFrameW
      : Platform.OS === 'web'
        ? Math.min(winW, 480)
        : winW;
  const pagerScrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const scrollX = useRef(new Animated.Value(0)).current;
  const activeTabRef = useRef<TabKey>('plan');
  const frameWidthRef = useRef(frameWidth);
  const reducedMotionRef = useRef(reducedMotion);

  useEffect(() => {
    activeTabRef.current = activeTab;
  }, [activeTab]);
  useEffect(() => {
    frameWidthRef.current = frameWidth;
  }, [frameWidth]);
  useEffect(() => {
    reducedMotionRef.current = reducedMotion;
  }, [reducedMotion]);

  useEffect(() => {
    if (frameWidth > 0 && activeTabRef.current === 'memories') {
      pagerScrollRef.current?.scrollTo({ x: frameWidth, animated: false });
      scrollX.setValue(frameWidth);
    }
  }, [frameWidth, scrollX]);

  const tabProgress = useMemo(
    () =>
      scrollX.interpolate({
        inputRange: [0, Math.max(1, frameWidth)],
        outputRange: [0, 1],
        extrapolate: 'clamp',
      }),
    [frameWidth, scrollX]
  );

  const onPagerScroll = useMemo(
    () =>
      Animated.event(
        [{ nativeEvent: { contentOffset: { x: scrollX } } }],
        { useNativeDriver: USE_NATIVE_DRIVER }
      ),
    [scrollX]
  );

  const syncTabFromOffset = useCallback((offsetX: number) => {
    const w = frameWidthRef.current;
    if (w <= 0) return;
    const nextTab: TabKey = Math.round(offsetX / w) === 1 ? 'memories' : 'plan';
    if (nextTab !== activeTabRef.current) {
      activeTabRef.current = nextTab;
      setActiveTab(nextTab);
    }
  }, []);

  const selectTab = useCallback((next: TabKey) => {
    const targetIdx = next === 'memories' ? 1 : 0;
    const w = frameWidthRef.current;
    activeTabRef.current = next;
    setActiveTab(next);
    if (w > 0) {
      pagerScrollRef.current?.scrollTo({
        x: targetIdx * w,
        animated: !reducedMotionRef.current,
      });
    }
  }, []);

  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [detailFocusSeat, setDetailFocusSeat] = useState(false);

  const [editorOpen, setEditorOpen] = useState(false);
  const [editorOpenPaste, setEditorOpenPaste] = useState(false);
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [editorPrefill, setEditorPrefill] =
    useState<Partial<EventInput> | null>(null);
  const [editorInitialDial, setEditorInitialDial] = useState<ActiveDial>(null);
  const [editorInitialIntent, setEditorInitialIntent] = useState<
    'plan' | 'memory'
  >('plan');
  const [returnToDetailId, setReturnToDetailId] = useState<string | null>(null);

  const [checkInEventId, setCheckInEventId] = useState<string | null>(null);
  const [checkInMode, setCheckInMode] = useState<'checkin' | 'edit'>('checkin');
  const [utilityOpen, setUtilityOpen] = useState(false);
  const [bulkImportOpen, setBulkImportOpen] = useState(false);
  const [bulkInitialItems, setBulkInitialItems] = useState<
    ParsedEventResult[] | null
  >(null);
  const [mapOpen, setMapOpen] = useState(false);
  const [mapInitialFilter, setMapInitialFilter] =
    useState<MapFilterScope>('all');
  const [mapInitialTripId, setMapInitialTripId] = useState<string | null>(null);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [reviewInitialScope, setReviewInitialScope] = useState<
    ReviewScope | undefined
  >(undefined);
  const [mapYearFilter, setMapYearFilter] = useState<number | null>(null);
  const [mapFromReview, setMapFromReview] = useState(false);
  const [browserTarget, setBrowserTarget] = useState<InAppBrowserTarget | null>(
    null
  );

  const [toastPayload, setToastPayload] = useState<ToastPayload | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const dismissToast = useCallback(() => {
    if (toastTimer.current) {
      clearTimeout(toastTimer.current);
      toastTimer.current = null;
    }
    setToastPayload(null);
  }, []);

  const showToast = useCallback(
    (payload: string | ToastPayload, durationMs = 1600) => {
      if (toastTimer.current) {
        clearTimeout(toastTimer.current);
      }
      const normalized: ToastPayload =
        typeof payload === 'string' ? { message: payload } : payload;
      const resolvedDuration =
        typeof payload === 'string'
          ? durationMs
          : normalized.actionLabel || normalized.secondaryLabel
            ? 3600
            : durationMs;
      setToastPayload(normalized);
      toastTimer.current = setTimeout(() => {
        setToastPayload(null);
        toastTimer.current = null;
      }, resolvedDuration);
    },
    []
  );

  // Lock Web root viewport against rubber-band scrolling during mobile input focus
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const html = document.documentElement;
    const body = document.body;
    const prevHtmlOverscroll = html.style.overscrollBehavior;
    const prevBodyOverscroll = body.style.overscrollBehavior;
    const prevHtmlOverflow = html.style.overflow;
    const prevBodyOverflow = body.style.overflow;
    const prevHtmlHeight = html.style.height;
    const prevBodyHeight = body.style.height;

    html.style.overscrollBehavior = 'none';
    body.style.overscrollBehavior = 'none';
    html.style.overflow = 'clip';
    body.style.overflow = 'clip';
    html.style.height = '100%';
    body.style.height = '100%';

    return () => {
      html.style.overscrollBehavior = prevHtmlOverscroll;
      body.style.overscrollBehavior = prevBodyOverscroll;
      html.style.overflow = prevHtmlOverflow;
      body.style.overflow = prevBodyOverflow;
      html.style.height = prevHtmlHeight;
      body.style.height = prevBodyHeight;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimer.current) {
        clearTimeout(toastTimer.current);
        toastTimer.current = null;
      }
    };
  }, []);

  const selectedEvent = useMemo(
    () => events.find((e) => e.id === selectedEventId) ?? null,
    [events, selectedEventId]
  );

  const editingEvent = useMemo(
    () => events.find((e) => e.id === editingEventId) ?? null,
    [events, editingEventId]
  );

  const checkInEvent = useMemo(
    () => events.find((e) => e.id === checkInEventId) ?? null,
    [events, checkInEventId]
  );

  const eventDates = useMemo(
    () => new Set(upcomingEvents.map((e) => e.date)),
    [upcomingEvents]
  );

  const hasUserEvents = useMemo(
    () => events.some((e) => !e.isSample),
    [events]
  );

  const anySheetOpen = Boolean(
    selectedEvent ||
      editorOpen ||
      checkInEvent ||
      utilityOpen ||
      bulkImportOpen ||
      mapOpen ||
      reviewOpen ||
      browserTarget
  );

  const openInAppBrowser = useCallback(
    (target: InAppBrowserTarget) => {
      const safe = sanitizeSafeWebUrl(target.url);
      if (!safe) {
        showToast('无效链接');
        return;
      }
      browserReqIdRef.current += 1;
      setBrowserTarget({
        ...target,
        url: safe,
        title: inferLinkTitle(safe, target.title),
      });
    },
    [showToast]
  );

  const openVenueMapInBrowser = useCallback(
    (venue?: string, city?: string, lat?: number, lon?: number) => {
      const target = buildInAppMapTarget({ venue, city, lat, lon });
      if (!target) {
        showToast('暂无可打开的地点');
        return;
      }
      openInAppBrowser(target);
      const reqId = browserReqIdRef.current;
      // Upgrade legacy records missing lat/lon silently to an exact OSM venue pin
      if (!isValidCoord(lat, lon) && (venue?.trim() || city?.trim())) {
        const expectedTitle = target.title;
        void resolvePlaceOnce(venue || city || '', city).then((hit) => {
          if (!hit || browserReqIdRef.current !== reqId) return;
          const exact = buildInAppMapTarget({
            venue,
            city: city || hit.city,
            lat: hit.lat,
            lon: hit.lon,
          });
          if (!exact) return;
          setBrowserTarget((prev) =>
            prev &&
            browserReqIdRef.current === reqId &&
            prev.kind === 'map' &&
            prev.title === expectedTitle
              ? exact
              : prev
          );
        });
      }
    },
    [openInAppBrowser, showToast]
  );

  // Android hardware back priority stack:
  // InAppBrowser -> StatusPopover -> CheckIn -> Editor (dial / draft guard) -> Detail (inline edit / cover) -> Utility -> JapanMap -> YearReview
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (browserTarget && browserCloseRef.current) {
        return browserCloseRef.current();
      }
      if (checkInEventId) {
        const returnId = returnToDetailId;
        setCheckInEventId(null);
        setCheckInMode('checkin');
        if (returnId) {
          setSelectedEventId(returnId);
          setReturnToDetailId(null);
        }
        return true;
      }
      if (bulkImportOpen) {
        setBulkImportOpen(false);
        setBulkInitialItems(null);
        return true;
      }
      if (editorOpen && editorCloseRef.current) {
        return editorCloseRef.current();
      }
      if (selectedEventId && detailCloseRef.current) {
        return detailCloseRef.current();
      }
      if (mapOpen && mapFromReview) {
        setMapOpen(false);
        setMapFromReview(false);
        return true;
      }
      if (utilityOpen) {
        if (utilityCloseRef.current) {
          return utilityCloseRef.current();
        }
        setUtilityOpen(false);
        return true;
      }
      if (mapOpen) {
        setMapOpen(false);
        return true;
      }
      if (reviewOpen) {
        setReviewOpen(false);
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [
    browserTarget,
    bulkImportOpen,
    checkInEventId,
    editorOpen,
    mapFromReview,
    mapOpen,
    returnToDetailId,
    reviewOpen,
    selectedEventId,
    utilityOpen,
  ]);

  const handleOpenCreate = useCallback(() => {
    setReturnToDetailId(null);
    setEditingEventId(null);
    setEditorPrefill(null);
    setEditorOpenPaste(false);
    setEditorInitialDial(null);
    setEditorInitialIntent(activeTabRef.current === 'memories' ? 'memory' : 'plan');
    setEditorOpen(true);
  }, []);

  const handleOpenQuickPaste = useCallback(() => {
    setReturnToDetailId(null);
    setEditingEventId(null);
    setEditorPrefill(null);
    setEditorInitialDial(null);
    setEditorInitialIntent('plan');
    setEditorOpenPaste(true);
    setEditorOpen(true);
  }, []);

  const handleOpenEdit = (event: EventItem) => {
    setSelectedEventId(null);
    setDetailFocusSeat(false);
    setEditorPrefill(null);
    setEditorOpenPaste(false);
    setEditorInitialDial(null);
    setEditorInitialIntent(event.status === 'attended' ? 'memory' : 'plan');
    setReturnToDetailId(event.id);
    setEditingEventId(event.id);
    setEditorOpen(true);
  };

  const handleDeepEdit = (event: EventItem, dial: ActiveDial) => {
    setSelectedEventId(null);
    setDetailFocusSeat(false);
    setEditorPrefill(null);
    setEditorOpenPaste(false);
    setEditorInitialDial(dial);
    setEditorInitialIntent(event.status === 'attended' ? 'memory' : 'plan');
    setReturnToDetailId(event.id);
    setEditingEventId(event.id);
    setEditorOpen(true);
  };

  const handleDuplicateNextDay = (event: EventItem) => {
    const draft: Partial<EventInput> = {
      title: event.title,
      date: addDaysToDate(event.date, 1),
      city: event.city,
      venue: event.venue,
      category: event.category,
      openTime: event.openTime,
      startTime: event.startTime,
      ticketStatus: event.ticketStatus,
      coverPresetId: event.coverPresetId,
      seatInfo: '',
      note: '',
    };
    setSelectedEventId(null);
    setDetailFocusSeat(false);
    setReturnToDetailId(null);
    setEditingEventId(null);
    setEditorOpenPaste(false);
    setEditorInitialDial('date');
    setEditorInitialIntent('plan');
    setEditorPrefill(draft);
    setEditorOpen(true);
  };

  const handleOpenCheckIn = useCallback((event: EventItem) => {
    setSelectedEventId(null);
    setDetailFocusSeat(false);
    setReturnToDetailId(null);
    setCheckInMode('checkin');
    setCheckInEventId(event.id);
  }, []);

  const handleSelectEvent = useCallback((event: EventItem) => {
    setDetailFocusSeat(false);
    setSelectedEventId(event.id);
  }, []);

  const handleAddFlightPress = useCallback(
    (suggestedDate?: string, suggestedCity?: string) => {
      setEditingEventId(null);
      setEditorOpenPaste(false);
      setEditorInitialDial(null);
      setEditorInitialIntent('plan');
      setEditorPrefill({
        category: 'flight',
        date:
          suggestedDate ||
          addDaysToDate(new Date().toISOString().slice(0, 10), 1),
        city: suggestedCity || '',
        ticketStatus: 'none',
      });
      setEditorOpen(true);
    },
    []
  );

  const handleUpdateCover = useCallback(
    (id: string, photoUri: string) => {
      updateEvent(id, { photoUri: photoUri || undefined });
      showToast(photoUri ? '已更新封面' : '已移除封面');
    },
    [showToast, updateEvent]
  );

  const handleOpenUtility = useCallback(() => {
    setUtilityOpen(true);
  }, []);

  const handleOpenPlanMap = useCallback(() => {
    setMapYearFilter(null);
    setMapFromReview(false);
    setMapInitialTripId(null);
    setMapInitialFilter('upcoming');
    setMapOpen(true);
  }, []);

  const handleOpenMemoriesMap = useCallback(() => {
    setMapYearFilter(null);
    setMapFromReview(false);
    setMapInitialTripId(null);
    setMapInitialFilter('attended');
    setMapOpen(true);
  }, []);

  const handleOpenTripOnMap = useCallback((tripId: string) => {
    setMapYearFilter(null);
    setMapFromReview(false);
    setMapInitialFilter('upcoming');
    setMapInitialTripId(tripId);
    setMapOpen(true);
  }, []);

  const handleGoToMemories = useCallback(() => {
    selectTab('memories');
  }, [selectTab]);

  const handleOpenPlanYearReview = useCallback(() => {
    setReviewInitialScope(2026);
    setReviewOpen(true);
  }, []);

  const handleOpenMemoriesYearReview = useCallback((scope: ReviewScope) => {
    setReviewInitialScope(scope);
    setReviewOpen(true);
  }, []);

  const handleShowToastSimple = useCallback(
    (msg: string) => {
      showToast(msg);
    },
    [showToast]
  );

  const handleOpenEditMemory = (event: EventItem) => {
    setSelectedEventId(null);
    setDetailFocusSeat(false);
    setReturnToDetailId(event.id);
    setCheckInMode('edit');
    setCheckInEventId(event.id);
  };

  const handleSave = (input: EventInput, existingId?: string) => {
    let targetId = existingId;
    if (existingId) {
      updateEvent(existingId, input);
      showToast('已保存修改');
      handleCloseEditor();
    } else {
      const created = addEvent(input);
      targetId = created.id;
      if (created.status === 'attended') {
        selectTab('memories');
        showToast('已收入足迹');
      } else {
        selectTab('plan');
        showToast('已记下活动');
      }
      setReturnToDetailId(null);
      setEditingEventId(null);
      setEditorPrefill(null);
      setEditorOpenPaste(false);
      setEditorInitialDial(null);
      setEditorOpen(false);
    }

    // Fire-and-forget silent geo enrichment if user saved a free-typed venue without tapping a dropdown row
    if (
      targetId &&
      input.category !== 'flight' &&
      !isValidCoord(input.lat, input.lon) &&
      (input.venue?.trim() || input.city.trim())
    ) {
      const idToPatch = targetId;
      void resolvePlaceOnce(input.venue || input.city, input.city).then((hit) => {
        if (!hit) return;
        updateEvent(idToPatch, {
          lat: hit.lat,
          lon: hit.lon,
          ...(input.city.trim() ? {} : { city: hit.city }),
        });
      });
    }
  };

  const handleCloseEditor = () => {
    const returnId = returnToDetailId;
    setEditorOpen(false);
    setEditingEventId(null);
    setEditorPrefill(null);
    setEditorOpenPaste(false);
    setEditorInitialDial(null);
    if (returnId) {
      const stillExists = events.some((e) => e.id === returnId);
      if (stillExists) {
        setSelectedEventId(returnId);
      }
      setReturnToDetailId(null);
    }
  };

  const handleConfirmCheckIn = (
    eventId: string,
    payload: CheckInPayload,
    isEdit: boolean
  ) => {
    if (isEdit) {
      updateEvent(eventId, {
        photoUri: payload.photoUri,
        mood: payload.mood,
        memoryLine: payload.memoryLine,
      });
      const returnId = returnToDetailId;
      setCheckInEventId(null);
      setCheckInMode('checkin');
      if (returnId) {
        setSelectedEventId(returnId);
        setReturnToDetailId(null);
      }
      showToast('已更新足迹');
      return;
    }

    markAttended(eventId, payload);
    setCheckInEventId(null);
    setCheckInMode('checkin');
    setSelectedEventId(null);
    showToast({
      message: '已落印收入足迹',
      secondaryLabel: '撤销',
      onSecondary: () => {
        restoreToUpcoming(eventId);
      },
    });
  };

  const handleRestoreToUpcoming = (event: EventItem) => {
    const prevSnapshot = {
      attendedAt: event.attendedAt,
      photoUri: event.photoUri,
      mood: event.mood,
      memoryLine: event.memoryLine,
    };
    restoreToUpcoming(event.id);
    setSelectedEventId(null);
    showToast({
      message: '已移回计划',
      secondaryLabel: '撤销',
      onSecondary: () => {
        markAttended(event.id, prevSnapshot);
      },
    });
  };

  return (
    <View
      style={[
        styles.outerShell,
        {
          backgroundColor:
            Platform.OS === 'web'
              ? theme.color.bg.layer.recessed
              : theme.color.bg.surface.base,
        },
      ]}
    >
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <View
        ref={appFrameRef}
        collapsable={false}
        style={[
          styles.appFrame,
          { backgroundColor: theme.color.bg.surface.base },
        ]}
      >
        <View
          style={[
            styles.content,
            Platform.OS === 'web'
              ? ({ touchAction: 'pan-y' } as unknown as ViewStyle)
              : null,
          ]}
          onLayout={(e) => {
            const w = Math.round(e.nativeEvent.layout.width);
            if (w > 0 && w !== measuredFrameW) {
              setMeasuredFrameW(w);
            }
          }}
          pointerEvents={anySheetOpen ? 'none' : 'auto'}
          accessibilityElementsHidden={anySheetOpen}
          importantForAccessibility={
            anySheetOpen ? 'no-hide-descendants' : 'auto'
          }
        >
          <SoraSkyCanvas mode="crown">
            <Animated.ScrollView
              ref={pagerScrollRef}
              horizontal
              pagingEnabled
              bounces={false}
              overScrollMode="never"
              showsHorizontalScrollIndicator={false}
              directionalLockEnabled
              nestedScrollEnabled
              decelerationRate="fast"
              scrollEventThrottle={16}
              scrollEnabled={!anySheetOpen}
              keyboardShouldPersistTaps="handled"
              onScroll={onPagerScroll}
              onMomentumScrollEnd={(e) =>
                syncTabFromOffset(e.nativeEvent.contentOffset.x)
              }
              onScrollEndDrag={(e) => {
                if (
                  !e.nativeEvent.velocity ||
                  Math.abs(e.nativeEvent.velocity.x) < 0.05
                ) {
                  syncTabFromOffset(e.nativeEvent.contentOffset.x);
                }
              }}
              style={styles.pagerScroll}
            >
              <View style={[styles.tabPage, { width: frameWidth }]}>
                <PlanScreen
                  embeddedCanvas
                  events={upcomingEvents}
                  attendedEvents={attendedEvents}
                  attendedCount={attendedEvents.length}
                  loading={loading}
                  onSelectEvent={handleSelectEvent}
                  onCheckInEvent={handleOpenCheckIn}
                  onAddPress={handleOpenCreate}
                  onAddFlightPress={handleAddFlightPress}
                  onUpdateCover={handleUpdateCover}
                  onQuickPastePress={handleOpenQuickPaste}
                  onOpenUtility={handleOpenUtility}
                  onOpenMap={handleOpenPlanMap}
                  onOpenTripOnMap={handleOpenTripOnMap}
                  onGoToMemories={handleGoToMemories}
                  onOpenYearReview={handleOpenPlanYearReview}
                  onOpenVenueMap={openVenueMapInBrowser}
                  onShowToast={handleShowToastSimple}
                />
              </View>
              <View style={[styles.tabPage, { width: frameWidth }]}>
                <MemoriesScreen
                  embeddedCanvas
                  events={attendedEvents}
                  loading={loading}
                  onSelectEvent={handleSelectEvent}
                  onOpenMap={handleOpenMemoriesMap}
                  onOpenYearReview={handleOpenMemoriesYearReview}
                  onShowToast={handleShowToastSimple}
                />
              </View>
            </Animated.ScrollView>
          </SoraSkyCanvas>
        </View>

        <View
          pointerEvents={anySheetOpen ? 'none' : 'box-none'}
          style={styles.dockLayer}
        >
          <TabBar
            activeTab={activeTab}
            onSelectTab={selectTab}
            onAddPress={handleOpenCreate}
            blurDisabled={anySheetOpen}
            tabProgress={tabProgress}
          />
        </View>

        <EventDetailModal
          visible={Boolean(selectedEvent)}
          event={selectedEvent}
          initialFocusSeat={detailFocusSeat}
          closeRequestRef={detailCloseRef}
          onClose={() => {
            setSelectedEventId(null);
            setDetailFocusSeat(false);
          }}
          onEdit={handleOpenEdit}
          onDeepEdit={handleDeepEdit}
          onEditMemory={handleOpenEditMemory}
          onDuplicateNextDay={handleDuplicateNextDay}
          onCheckIn={handleOpenCheckIn}
          onRestoreToUpcoming={handleRestoreToUpcoming}
          onUpdateTicketStatus={(id, ticketStatus) => {
            updateEvent(id, { ticketStatus });
            showToast('已更新状态', 1200);
          }}
          onInlineUpdate={(id, patch, toastMsg) => {
            updateEvent(id, patch);
            if (toastMsg) showToast(toastMsg, 1400);
          }}
          onUpdateCover={(id, patch) => updateEvent(id, patch)}
          onOpenVenueMap={openVenueMapInBrowser}
          onOpenUrl={(url, title) =>
            openInAppBrowser({ url, title, kind: 'link' })
          }
          onShowToast={(msg) => showToast(msg)}
        />

        <EventEditorModal
          visible={editorOpen}
          editingEvent={editingEvent}
          prefillDraft={editorPrefill}
          initialOpenPaste={editorOpenPaste}
          initialDial={editorInitialDial}
          initialIntent={editorInitialIntent}
          events={events}
          eventDates={eventDates}
          hasUserEvents={hasUserEvents}
          onShowToast={(msg) => showToast(msg)}
          onRequestBulkImport={(items) => {
            setBulkInitialItems(items);
            setBulkImportOpen(true);
          }}
          closeRequestRef={editorCloseRef}
          onClose={handleCloseEditor}
          onSave={handleSave}
          onDelete={(id) => {
            setReturnToDetailId(null);
            setEditingEventId(null);
            setEditorPrefill(null);
            setEditorOpen(false);
            haptics.impactLight();
            deleteEvent(id);
            showToast('已删除活动');
          }}
        />

        <CheckInModal
          visible={Boolean(checkInEvent)}
          event={checkInEvent}
          mode={checkInMode}
          onClose={() => {
            const returnId = returnToDetailId;
            setCheckInEventId(null);
            setCheckInMode('checkin');
            if (returnId) {
              setSelectedEventId(returnId);
              setReturnToDetailId(null);
            }
          }}
          onConfirm={handleConfirmCheckIn}
        />

        <JapanMapModal
          visible={mapOpen}
          events={events}
          initialFilter={mapInitialFilter}
          initialTripId={mapInitialTripId}
          yearFilter={mapYearFilter}
          zIndex={mapFromReview ? 41 : 38}
          onClearYearFilter={() => setMapYearFilter(null)}
          onOpenYearReview={
            mapFromReview
              ? undefined
              : () => {
                  setMapOpen(false);
                  setMapInitialTripId(null);
                  setReviewInitialScope(mapYearFilter ?? undefined);
                  setReviewOpen(true);
                }
          }
          onClose={() => {
            setMapOpen(false);
            setMapInitialTripId(null);
            setMapFromReview(false);
          }}
          onSelectEvent={(e) => {
            setDetailFocusSeat(false);
            setSelectedEventId(e.id);
          }}
          onOpenVenueMap={openVenueMapInBrowser}
          onShowToast={(msg) => showToast(msg)}
        />

        <YearReviewModal
          visible={reviewOpen}
          attendedEvents={attendedEvents}
          hasUpcomingEvents={upcomingEvents.length > 0}
          initialScope={reviewInitialScope}
          onClose={() => setReviewOpen(false)}
          onSelectEvent={(e) => {
            setDetailFocusSeat(false);
            setSelectedEventId(e.id);
          }}
          onOpenMapForYear={(yr) => {
            setMapYearFilter(yr);
            setMapInitialTripId(null);
            setMapInitialFilter('attended');
            setMapFromReview(true);
            setMapOpen(true);
          }}
          onGoToPlan={() => {
            selectTab('plan');
          }}
          onCreateMemory={() => {
            setReturnToDetailId(null);
            setEditingEventId(null);
            setEditorPrefill(null);
            setEditorOpenPaste(false);
            setEditorInitialDial(null);
            setEditorInitialIntent('memory');
            setEditorOpen(true);
          }}
          onShowToast={(msg) => showToast(msg)}
        />

        <UtilitySheet
          visible={utilityOpen}
          events={events}
          hasSampleData={hasSampleData}
          closeRequestRef={utilityCloseRef}
          onClose={() => setUtilityOpen(false)}
          onOpenBulkImport={() => {
            setBulkInitialItems(null);
            setBulkImportOpen(true);
          }}
          onOpenUrl={(url, title) =>
            openInAppBrowser({ url, title, kind: 'link' })
          }
          onClearSamples={clearSampleData}
          onReplaceAllEvents={replaceAllEvents}
          onShowToast={(msg) => showToast(msg)}
        />

        <InAppBrowserModal
          visible={Boolean(browserTarget)}
          target={browserTarget}
          closeRequestRef={browserCloseRef}
          onClose={() => setBrowserTarget(null)}
          onShowToast={(msg) => showToast(msg)}
        />

        <BulkImportModal
          visible={bulkImportOpen}
          initialItems={bulkInitialItems}
          onClose={() => {
            setBulkImportOpen(false);
            setBulkInitialItems(null);
          }}
          onConfirmImport={(inputs) => {
            const created = importEvents(inputs, 'append');
            const createdIds = new Set(created.map((c) => c.id));
            const allAttended = created.every((c) => c.status === 'attended');
            selectTab(allAttended ? 'memories' : 'plan');
            showToast({
              message: `已导入 ${created.length} 条行程`,
              secondaryLabel: '撤销',
              onSecondary: () => {
                deleteEvents(createdIds);
              },
            });
          }}
        />

        <Toast toast={toastPayload} onDismiss={dismissToast} />
      </View>
    </View>
  );
}

export default function App() {
  const [fontsLoaded] = useFonts({
    Sora_300Light,
    Sora_400Regular,
    Sora_600SemiBold,
    Manrope_400Regular,
    Manrope_600SemiBold,
    IBMPlexMono_400Regular,
    IBMPlexMono_600SemiBold,
  });

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    if (!document.getElementById('soraori-zen-kaku')) {
      const link = document.createElement('link');
      link.id = 'soraori-zen-kaku';
      link.rel = 'stylesheet';
      link.href =
        'https://fonts.googleapis.com/css2?family=Zen+Kaku+Gothic+New:wght@300;400&display=swap';
      document.head.appendChild(link);
    }
  }, []);

  if (!fontsLoaded && Platform.OS !== 'web') {
    return null;
  }

  return (
    <SafeAreaProvider>
      <SoraThemeProvider>
        <EventsProvider>
          <FlashGuideApp />
        </EventsProvider>
      </SoraThemeProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  outerShell: {
    flex: 1,
    alignItems: 'center',
  },
  appFrame: {
    flex: 1,
    width: '100%',
    maxWidth: Platform.OS === 'web' ? 480 : undefined,
    overflow: (Platform.OS === 'web' ? 'clip' : 'hidden') as 'hidden',
    position: 'relative',
  },
  skyWash: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '38%',
  },
  content: {
    flex: 1,
    zIndex: 1,
    overflow: (Platform.OS === 'web' ? 'clip' : 'hidden') as 'hidden',
  },
  pagerScroll: {
    flex: 1,
  },
  tabPage: {
    height: '100%',
  },
  dockLayer: {
    ...StyleSheet.absoluteFill,
    zIndex: 20,
  },
});
