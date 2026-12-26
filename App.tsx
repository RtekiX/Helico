import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, Platform, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import {
  Sora_300Light,
  Sora_600SemiBold,
} from '@expo-google-fonts/sora';
import {
  Manrope_400Regular,
  Manrope_500Medium,
  Manrope_600SemiBold,
} from '@expo-google-fonts/manrope';
import {
  IBMPlexMono_400Regular,
  IBMPlexMono_500Medium,
} from '@expo-google-fonts/ibm-plex-mono';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import {
  CheckInPayload,
  EventInput,
  EventItem,
  TicketStatus,
} from './src/types/event';
import { TICKET_STATUS_META } from './src/data/seed';
import { mineralCanvas } from './src/ui';
import type { StatusDiscRect } from './src/ui/StatusDisc';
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
import { AnchorRect, StatusPopover } from './src/components/StatusPopover';
import { PlanScreen } from './src/screens/PlanScreen';
import { MemoriesScreen } from './src/screens/MemoriesScreen';
import { EventDetailModal } from './src/screens/EventDetailModal';
import { ActiveDial, EventEditorModal } from './src/screens/EventEditorModal';

interface PopoverState {
  eventId: string;
  anchorRect: AnchorRect;
  frameRect: AnchorRect;
}

function FlashGuideApp() {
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
    restoreSampleData,
    loadReal2026Data,
    importEvents,
    replaceAllEvents,
  } = useEvents();

  const appFrameRef = useRef<React.ComponentRef<typeof View> | null>(null);
  const browserCloseRef = useRef<(() => boolean) | null>(null);
  const browserReqIdRef = useRef(0);
  const editorCloseRef = useRef<(() => boolean) | null>(null);
  const detailCloseRef = useRef<(() => boolean) | null>(null);

  const [activeTab, setActiveTab] = useState<TabKey>('plan');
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

  const [statusPopover, setStatusPopover] = useState<PopoverState | null>(null);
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

  const popoverEvent = useMemo(
    () =>
      statusPopover
        ? events.find((e) => e.id === statusPopover.eventId) ?? null
        : null,
    [events, statusPopover]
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
      setStatusPopover(null);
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
      if (statusPopover) {
        setStatusPopover(null);
        return true;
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
    statusPopover,
    utilityOpen,
  ]);

  const handleOpenCreate = () => {
    setStatusPopover(null);
    setReturnToDetailId(null);
    setEditingEventId(null);
    setEditorPrefill(null);
    setEditorOpenPaste(false);
    setEditorInitialDial(null);
    setEditorInitialIntent(activeTab === 'memories' ? 'memory' : 'plan');
    setEditorOpen(true);
  };

  const handleOpenQuickPaste = () => {
    setStatusPopover(null);
    setReturnToDetailId(null);
    setEditingEventId(null);
    setEditorPrefill(null);
    setEditorInitialDial(null);
    setEditorInitialIntent('plan');
    setEditorOpenPaste(true);
    setEditorOpen(true);
  };

  const handleOpenEdit = (event: EventItem) => {
    setStatusPopover(null);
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
    setStatusPopover(null);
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
    setStatusPopover(null);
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

  const handleOpenStatusPopover = useCallback(
    (event: EventItem, rect: StatusDiscRect) => {
      const node = appFrameRef.current;
      if (node && typeof node.measureInWindow === 'function') {
        node.measureInWindow((fx, fy, fw, fh) => {
          setStatusPopover({
            eventId: event.id,
            anchorRect: rect,
            frameRect: { x: fx, y: fy, width: fw, height: fh },
          });
        });
      } else {
        setStatusPopover({
          eventId: event.id,
          anchorRect: rect,
          frameRect: { x: 0, y: 0, width: 390, height: 844 },
        });
      }
    },
    []
  );

  const handleSelectStatusFromPopover = (nextStatus: TicketStatus) => {
    if (!popoverEvent) {
      setStatusPopover(null);
      return;
    }
    const target = popoverEvent;
    const prevStatus = target.ticketStatus;
    setStatusPopover(null);
    if (prevStatus === nextStatus) return;

    updateEvent(target.id, { ticketStatus: nextStatus });
    const label = TICKET_STATUS_META[nextStatus].label;

    if (nextStatus === 'issued' && !target.seatInfo) {
      showToast({
        message: `已切换 · ${label}`,
        actionLabel: '填座位',
        onAction: () => {
          setSelectedEventId(target.id);
          setDetailFocusSeat(true);
        },
        secondaryLabel: '撤销',
        onSecondary: () => {
          haptics.selection();
          updateEvent(target.id, { ticketStatus: prevStatus });
        },
      });
    } else {
      showToast({
        message: `已切换 · ${label}`,
        secondaryLabel: '撤销',
        onSecondary: () => {
          haptics.selection();
          updateEvent(target.id, { ticketStatus: prevStatus });
        },
      });
    }
  };

  const handleOpenCheckIn = (event: EventItem) => {
    setStatusPopover(null);
    setSelectedEventId(null);
    setDetailFocusSeat(false);
    setReturnToDetailId(null);
    setCheckInMode('checkin');
    setCheckInEventId(event.id);
  };

  const handleOpenEditMemory = (event: EventItem) => {
    setStatusPopover(null);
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
        setActiveTab('memories');
        showToast('已收入足迹');
      } else {
        setActiveTab('plan');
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
        haptics.selection();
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
        haptics.selection();
        markAttended(event.id, prevSnapshot);
      },
    });
  };

  return (
    <View style={styles.outerShell}>
      <StatusBar style="dark" />
      <View ref={appFrameRef} collapsable={false} style={styles.appFrame}>
        <View
          style={styles.content}
          pointerEvents={anySheetOpen ? 'none' : 'auto'}
          accessibilityElementsHidden={anySheetOpen}
          importantForAccessibility={
            anySheetOpen ? 'no-hide-descendants' : 'auto'
          }
        >
          <View
            style={[
              styles.tabLayer,
              activeTab === 'plan' ? styles.tabVisible : styles.tabHidden,
            ]}
          >
            <PlanScreen
              events={upcomingEvents}
              attendedEvents={attendedEvents}
              attendedCount={attendedEvents.length}
              loading={loading}
              onSelectEvent={(e) => {
                setStatusPopover(null);
                setDetailFocusSeat(false);
                setSelectedEventId(e.id);
              }}
              onCheckInEvent={handleOpenCheckIn}
              onOpenStatusPopover={handleOpenStatusPopover}
              onDismissStatusPopover={() => setStatusPopover(null)}
              onAddPress={handleOpenCreate}
              onAddFlightPress={(suggestedDate, suggestedCity) => {
                setStatusPopover(null);
                setEditingEventId(null);
                setEditorOpenPaste(false);
                setEditorInitialDial(null);
                setEditorInitialIntent('plan');
                setEditorPrefill({
                  category: 'flight',
                  date: suggestedDate || addDaysToDate(new Date().toISOString().slice(0, 10), 1),
                  city: suggestedCity || '东京',
                  ticketStatus: 'none',
                });
                setEditorOpen(true);
              }}
              onUpdateCover={(id, photoUri) => {
                updateEvent(id, { photoUri });
                showToast('已更新封面');
              }}
              onQuickPastePress={handleOpenQuickPaste}
              onOpenUtility={() => setUtilityOpen(true)}
              onOpenMap={() => {
                setStatusPopover(null);
                setMapYearFilter(null);
                setMapFromReview(false);
                setMapInitialTripId(null);
                setMapInitialFilter('upcoming');
                setMapOpen(true);
              }}
              onOpenTripOnMap={(tripId) => {
                setStatusPopover(null);
                setMapYearFilter(null);
                setMapFromReview(false);
                setMapInitialFilter('upcoming');
                setMapInitialTripId(tripId);
                setMapOpen(true);
              }}
              onGoToMemories={() => setActiveTab('memories')}
              onOpenYearReview={() => {
                setStatusPopover(null);
                setReviewInitialScope(2026);
                setReviewOpen(true);
              }}
              onOpenVenueMap={openVenueMapInBrowser}
              onShowToast={(msg) => showToast(msg)}
            />
          </View>
          <View
            style={[
              styles.tabLayer,
              activeTab === 'memories' ? styles.tabVisible : styles.tabHidden,
            ]}
          >
            <MemoriesScreen
              events={attendedEvents}
              loading={loading}
              onSelectEvent={(e) => {
                setStatusPopover(null);
                setDetailFocusSeat(false);
                setSelectedEventId(e.id);
              }}
              onOpenMap={() => {
                setStatusPopover(null);
                setMapYearFilter(null);
                setMapFromReview(false);
                setMapInitialTripId(null);
                setMapInitialFilter('attended');
                setMapOpen(true);
              }}
              onOpenYearReview={(scope) => {
                setStatusPopover(null);
                setReviewInitialScope(scope);
                setReviewOpen(true);
              }}
              onShowToast={(msg) => showToast(msg)}
            />
          </View>
        </View>

        <View
          pointerEvents={anySheetOpen ? 'none' : 'box-none'}
          style={styles.dockLayer}
        >
          <TabBar
            activeTab={activeTab}
            onSelectTab={(tab) => {
              setStatusPopover(null);
              setActiveTab(tab);
            }}
            onAddPress={handleOpenCreate}
            blurDisabled={anySheetOpen}
          />
        </View>

        {/* Root-mounted StatusPopover (zIndex: 35, above TabBar 20, below Sheets 40) */}
        <StatusPopover
          visible={Boolean(popoverEvent && statusPopover)}
          currentStatus={popoverEvent?.ticketStatus ?? 'lottery'}
          anchorRect={statusPopover?.anchorRect ?? null}
          frameRect={statusPopover?.frameRect ?? null}
          onSelect={handleSelectStatusFromPopover}
          onClose={() => setStatusPopover(null)}
        />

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
            showToast(`已切换 · ${TICKET_STATUS_META[ticketStatus].label}`, 1200);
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
            setActiveTab('plan');
          }}
          onCreateMemory={() => {
            setStatusPopover(null);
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
          onClose={() => setUtilityOpen(false)}
          onOpenBulkImport={() => {
            setBulkInitialItems(null);
            setBulkImportOpen(true);
          }}
          onLoadReal2026={() => {
            loadReal2026Data();
            setActiveTab('memories');
          }}
          onClearSamples={clearSampleData}
          onRestoreSamples={restoreSampleData}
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
            setActiveTab(allAttended ? 'memories' : 'plan');
            showToast({
              message: `已导入 ${created.length} 条行程`,
              secondaryLabel: '撤销',
              onSecondary: () => {
                haptics.selection();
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
    Sora_600SemiBold,
    Manrope_400Regular,
    Manrope_500Medium,
    Manrope_600SemiBold,
    IBMPlexMono_400Regular,
    IBMPlexMono_500Medium,
  });

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    if (!document.getElementById('soraori-zen-kaku')) {
      const link = document.createElement('link');
      link.id = 'soraori-zen-kaku';
      link.rel = 'stylesheet';
      link.href =
        'https://fonts.googleapis.com/css2?family=Zen+Kaku+Gothic+New:wght@300;500&display=swap';
      document.head.appendChild(link);
    }
  }, []);

  if (!fontsLoaded && Platform.OS !== 'web') {
    return null;
  }

  return (
    <SafeAreaProvider>
      <EventsProvider>
        <FlashGuideApp />
      </EventsProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  outerShell: {
    flex: 1,
    backgroundColor:
      Platform.OS === 'web' ? mineralCanvas.webShell : mineralCanvas.canvas,
    alignItems: 'center',
  },
  appFrame: {
    flex: 1,
    width: '100%',
    maxWidth: Platform.OS === 'web' ? 480 : undefined,
    backgroundColor: mineralCanvas.canvas,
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
  },
  tabLayer: {
    flex: 1,
  },
  tabVisible: {
    display: 'flex',
  },
  tabHidden: {
    display: 'none',
  },
  dockLayer: {
    ...StyleSheet.absoluteFill,
    zIndex: 20,
  },
});
