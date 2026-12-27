import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import {
  CheckInPayload,
  EventInput,
  EventItem,
} from '../types/event';
import { createSeedEvents } from '../data/seed';
import { createReal2026Events } from '../data/real2026';
import { TEST_SCENARIOS, TestScenarioId } from '../data/testScenarios';

const STORAGE_EVENTS_KEY = '@flashguide_events_v3';
const STORAGE_SEEDED_KEY = '@flashguide_seeded_v3';
const STORAGE_SEED_VER_KEY = '@flashguide_seed_ver_v6';
const LEGACY_EVENTS_KEY = '@flashguide_events_v2';

function sanitizePersistedEvents(items: EventItem[]): EventItem[] {
  return items.map((item) => {
    const uri = item.photoUri;
    if (!uri) return item;
    if (Platform.OS === 'web' && uri.startsWith('blob:')) {
      return { ...item, photoUri: undefined };
    }
    if (
      item.isSample &&
      !uri.startsWith('http://') &&
      !uri.startsWith('https://') &&
      !uri.startsWith('data:')
    ) {
      return { ...item, photoUri: undefined };
    }
    return item;
  });
}

function generateId(): string {
  return `evt-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function sortUpcoming(a: EventItem, b: EventItem): number {
  const keyA = `${a.date} ${a.startTime || a.openTime || '23:59'}`;
  const keyB = `${b.date} ${b.startTime || b.openTime || '23:59'}`;
  return keyA.localeCompare(keyB);
}

function sortAttended(a: EventItem, b: EventItem): number {
  const keyA = `${a.date} ${a.startTime || a.openTime || '00:00'}`;
  const keyB = `${b.date} ${b.startTime || b.openTime || '00:00'}`;
  return keyB.localeCompare(keyA);
}

interface EventsContextValue {
  events: EventItem[];
  upcomingEvents: EventItem[];
  attendedEvents: EventItem[];
  loading: boolean;
  hasSampleData: boolean;
  addEvent: (input: EventInput) => EventItem;
  updateEvent: (id: string, patch: Partial<EventItem>) => void;
  deleteEvent: (id: string) => void;
  deleteEvents: (ids: Iterable<string>) => void;
  markAttended: (id: string, payload?: CheckInPayload) => void;
  restoreToUpcoming: (id: string) => void;
  clearSampleData: () => void;
  restoreSampleData: () => void;
  loadReal2026Data: () => void;
  loadScenario: (scenarioId: TestScenarioId) => void;
  importEvents: (inputs: EventInput[], mode?: 'append' | 'replace') => EventItem[];
  replaceAllEvents: (next: EventItem[]) => void;
}

const EventsContext = createContext<EventsContextValue | null>(null);

export function EventsProvider({ children }: { children: React.ReactNode }) {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);

  const persist = useCallback(async (next: EventItem[]) => {
    try {
      await AsyncStorage.setItem(STORAGE_EVENTS_KEY, JSON.stringify(next));
    } catch {
      // Best-effort local persistence
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [rawEvents, seededFlag, seedVerFlag] = await Promise.all([
          AsyncStorage.getItem(STORAGE_EVENTS_KEY),
          AsyncStorage.getItem(STORAGE_SEEDED_KEY),
          AsyncStorage.getItem(STORAGE_SEED_VER_KEY),
        ]);

        if (rawEvents) {
          const parsed = JSON.parse(rawEvents) as EventItem[];
          const safeList = Array.isArray(parsed)
            ? sanitizePersistedEvents(parsed)
            : [];
          // Non-destructive upgrade to v6:
          // - Untouched all-sample store -> real 2026-2027 dataset
          // - Existing real2026 store missing real-2027-01 -> append She is Legend Live 2027
          const isUntouchedSampleSet =
            !seedVerFlag &&
            safeList.length > 0 &&
            safeList.every(
              (item) =>
                item.isSample === true &&
                item.createdAt === item.updatedAt &&
                !item.photoUri
            );
          const isReal2026Without2027 =
            !seedVerFlag &&
            safeList.some((item) => item.id.startsWith('real-2026-')) &&
            !safeList.some((item) => item.id === 'real-2027-01');
          if (isUntouchedSampleSet) {
            const realData = createReal2026Events();
            await Promise.all([
              AsyncStorage.setItem(STORAGE_EVENTS_KEY, JSON.stringify(realData)),
              AsyncStorage.setItem(STORAGE_SEED_VER_KEY, '6'),
            ]);
            if (active) setEvents(realData);
          } else if (isReal2026Without2027) {
            const fresh = createReal2026Events();
            const upcoming2027 = fresh.find((i) => i.id === 'real-2027-01');
            const upgraded = upcoming2027 ? [...safeList, upcoming2027] : safeList;
            await Promise.all([
              AsyncStorage.setItem(STORAGE_EVENTS_KEY, JSON.stringify(upgraded)),
              AsyncStorage.setItem(STORAGE_SEED_VER_KEY, '6'),
            ]);
            if (active) setEvents(upgraded);
          } else {
            if (!seedVerFlag) {
              await AsyncStorage.setItem(STORAGE_SEED_VER_KEY, '6');
            }
            if (active) setEvents(safeList);
          }
        } else if (!seededFlag) {
          let userEvents: EventItem[] = [];
          try {
            const legacyRaw = await AsyncStorage.getItem(LEGACY_EVENTS_KEY);
            if (legacyRaw) {
              const legacyParsed = JSON.parse(legacyRaw) as EventItem[];
              if (Array.isArray(legacyParsed)) {
                userEvents = legacyParsed.filter((item) => !item.isSample);
              }
            }
          } catch {
            userEvents = [];
          }
          const seeded =
            userEvents.length > 0 ? userEvents : createReal2026Events();
          await Promise.all([
            AsyncStorage.setItem(STORAGE_EVENTS_KEY, JSON.stringify(seeded)),
            AsyncStorage.setItem(STORAGE_SEEDED_KEY, '1'),
            AsyncStorage.setItem(STORAGE_SEED_VER_KEY, '6'),
          ]);
          if (active) {
            setEvents(seeded);
          }
        }
      } catch {
        if (active) {
          setEvents(createReal2026Events());
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  const updateList = useCallback(
    (updater: (prev: EventItem[]) => EventItem[]) => {
      setEvents((prev) => {
        const next = updater(prev);
        void persist(next);
        return next;
      });
    },
    [persist]
  );

  const addEvent = useCallback(
    (input: EventInput): EventItem => {
      const now = new Date().toISOString();
      const created: EventItem = {
        ...input,
        id: generateId(),
        createdAt: now,
        updatedAt: now,
        isSample: false,
        attendedAt: input.status === 'attended' ? input.attendedAt ?? now : undefined,
      };
      updateList((prev) => [...prev, created]);
      return created;
    },
    [updateList]
  );

  const updateEvent = useCallback(
    (id: string, patch: Partial<EventItem>) => {
      const now = new Date().toISOString();
      updateList((prev) =>
        prev.map((item) =>
          item.id === id
            ? {
                ...item,
                ...patch,
                updatedAt: now,
              }
            : item
        )
      );
    },
    [updateList]
  );

  const deleteEvent = useCallback(
    (id: string) => {
      updateList((prev) => prev.filter((item) => item.id !== id));
    },
    [updateList]
  );

  const deleteEvents = useCallback(
    (ids: Iterable<string>) => {
      const idSet = new Set(ids);
      if (idSet.size === 0) return;
      updateList((prev) => prev.filter((item) => !idSet.has(item.id)));
    },
    [updateList]
  );

  const markAttended = useCallback(
    (id: string, payload?: CheckInPayload) => {
      const now = new Date().toISOString();
      updateList((prev) =>
        prev.map((item) =>
          item.id === id
            ? {
                ...item,
                status: 'attended',
                attendedAt: now,
                photoUri:
                  payload?.photoUri !== undefined
                    ? payload.photoUri
                    : item.photoUri,
                mood: payload?.mood !== undefined ? payload.mood : item.mood,
                memoryLine:
                  payload?.memoryLine !== undefined
                    ? payload.memoryLine
                    : item.memoryLine,
                updatedAt: now,
              }
            : item
        )
      );
    },
    [updateList]
  );

  const restoreToUpcoming = useCallback(
    (id: string) => {
      const now = new Date().toISOString();
      updateList((prev) =>
        prev.map((item) =>
          item.id === id
            ? {
                ...item,
                status: 'upcoming',
                updatedAt: now,
              }
            : item
        )
      );
    },
    [updateList]
  );

  const clearSampleData = useCallback(() => {
    updateList((prev) => prev.filter((item) => !item.isSample));
  }, [updateList]);

  const restoreSampleData = useCallback(() => {
    updateList((prev) => {
      const nonSample = prev.filter((item) => !item.isSample);
      return [...nonSample, ...createSeedEvents()];
    });
  }, [updateList]);

  const loadReal2026Data = useCallback(() => {
    const real = createReal2026Events();
    setEvents(real);
    void persist(real);
  }, [persist]);

  const loadScenario = useCallback(
    (scenarioId: TestScenarioId) => {
      const target =
        TEST_SCENARIOS.find((s) => s.id === scenarioId) ?? TEST_SCENARIOS[0];
      const next = target.create();
      setEvents(next);
      void persist(next);
    },
    [persist]
  );

  const importEvents = useCallback(
    (inputs: EventInput[], mode: 'append' | 'replace' = 'append'): EventItem[] => {
      const now = new Date().toISOString();
      const created: EventItem[] = inputs.map((input, idx) => ({
        ...input,
        id: `evt-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        createdAt: now,
        updatedAt: now,
        isSample: false,
        attendedAt:
          input.status === 'attended' ? input.attendedAt ?? `${input.date}T12:00:00.000Z` : undefined,
      }));
      updateList((prev) => (mode === 'replace' ? created : [...prev, ...created]));
      return created;
    },
    [updateList]
  );

  const replaceAllEvents = useCallback(
    (next: EventItem[]) => {
      setEvents(next);
      void persist(next);
    },
    [persist]
  );

  const upcomingEvents = useMemo(
    () => events.filter((e) => e.status === 'upcoming').sort(sortUpcoming),
    [events]
  );

  const attendedEvents = useMemo(
    () => events.filter((e) => e.status === 'attended').sort(sortAttended),
    [events]
  );

  const hasSampleData = useMemo(
    () => events.some((e) => Boolean(e.isSample)),
    [events]
  );

  const value = useMemo<EventsContextValue>(
    () => ({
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
      loadScenario,
      importEvents,
      replaceAllEvents,
    }),
    [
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
      loadScenario,
      importEvents,
      replaceAllEvents,
    ]
  );

  return (
    <EventsContext.Provider value={value}>{children}</EventsContext.Provider>
  );
}

export function useEvents(): EventsContextValue {
  const ctx = useContext(EventsContext);
  if (!ctx) {
    throw new Error('useEvents must be used within EventsProvider');
  }
  return ctx;
}
