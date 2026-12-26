import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, {
  Circle,
  Defs,
  G,
  LinearGradient as SvgLinearGradient,
  Path,
  Rect,
  Stop,
  Text as SvgText,
} from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EventItem } from '../types/event';
import { CATEGORY_META } from '../data/seed';
import {
  CityPinAggregate,
  EAST_ASIA_PATHS,
  IslandKey,
  JAPAN_ISLAND_PATHS,
  MAP_VIEW_BOXES,
  MapFilterScope,
  MapRegionKey,
  MapTripLensItem,
  computeDynamicMapViewBox,
  aggregateMapData,
} from '../data/japanGeo';
import {
  AppIcon,
  GlassIconButton,
  SoraStarMark,
  soraAccent,
  soraCanvas,
  soraFonts,
  soraInk,
  soraSemantics,
  radii,
  shadows,
  spacing,
} from '../ui';
import {
  formatWeekdayJp,
  getWeekdayKind,
  parseDateParts,
} from '../utils/date';
import { openVenueInMaps } from '../utils/maps';
import { parseDisplayTitle } from '../utils/titleFormat';
import * as haptics from '../utils/haptics';
import { BottomSheet } from './motion/BottomSheet';

const SCOPE_OPTIONS: {
  key: MapFilterScope;
  icon: 'all' | 'memories' | 'plan';
  a11y: string;
}[] = [
  { key: 'all', icon: 'all', a11y: '全部' },
  { key: 'attended', icon: 'memories', a11y: '已打卡足迹' },
  { key: 'upcoming', icon: 'plan', a11y: '待赴约计划' },
];

interface JapanMapModalProps {
  visible: boolean;
  events: EventItem[];
  initialFilter?: MapFilterScope;
  initialTripId?: string | null;
  yearFilter?: number | null;
  zIndex?: number;
  onClearYearFilter?: () => void;
  onOpenYearReview?: () => void;
  onClose: () => void;
  onSelectEvent: (event: EventItem) => void;
  onOpenVenueMap?: (venue?: string, city?: string, lat?: number, lon?: number) => void;
  onShowToast?: (msg: string) => void;
}

export function JapanMapModal({
  visible,
  events,
  initialFilter = 'all',
  initialTripId = null,
  yearFilter = null,
  zIndex = 38,
  onClearYearFilter,
  onOpenYearReview,
  onClose,
  onSelectEvent,
  onOpenVenueMap,
  onShowToast,
}: JapanMapModalProps) {
  const insets = useSafeAreaInsets();
  const [filter, setFilter] = useState<MapFilterScope>(initialFilter);
  const [region, setRegion] = useState<MapRegionKey>('all');
  const [selectedCityKey, setSelectedCityKey] = useState<string | null>(null);
  const [selectedTripId, setSelectedTripId] = useState<string | null>(null);
  const [svgBox, setSvgBox] = useState({ width: 0, height: 0 });
  const pillScrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(
    null
  );
  const pillOffsetMapRef = useRef<Record<string, number>>({});
  const wasVisibleRef = useRef(false);

  useEffect(() => {
    if (visible && !wasVisibleRef.current) {
      setFilter(initialFilter);
      setSelectedCityKey(null);
      if (initialTripId) {
        const fresh = aggregateMapData(events, initialFilter, yearFilter);
        const matchedTrip = fresh.tripLensItems.find(
          (t) => t.id === initialTripId
        );
        setSelectedTripId(matchedTrip ? matchedTrip.id : null);
        setRegion(matchedTrip?.recommendedRegion ?? 'all');
      } else {
        setSelectedTripId(null);
        setRegion('all');
      }
    }
    wasVisibleRef.current = visible;
  }, [events, initialFilter, initialTripId, visible, yearFilter]);

  const mapData = useMemo(
    () => aggregateMapData(events, filter, yearFilter),
    [events, filter, yearFilter]
  );

  useEffect(() => {
    if (
      selectedTripId &&
      !mapData.tripLensItems.some((t) => t.id === selectedTripId)
    ) {
      setSelectedTripId(null);
    }
  }, [mapData.tripLensItems, selectedTripId]);

  const selectedTrip = useMemo<MapTripLensItem | null>(
    () =>
      selectedTripId
        ? mapData.tripLensItems.find((t) => t.id === selectedTripId) ?? null
        : null,
    [mapData.tripLensItems, selectedTripId]
  );

  const activePins = useMemo(() => {
    if (region === 'all') return mapData.pins;
    return mapData.pins.filter((p) => p.geo?.region === region);
  }, [mapData.pins, region]);

  const activeRegionTotal = useMemo(
    () => activePins.reduce((s, p) => s + p.totalCount, 0),
    [activePins]
  );

  useEffect(() => {
    if (
      !selectedTrip &&
      selectedCityKey &&
      !activePins.some((p) => p.key === selectedCityKey)
    ) {
      setSelectedCityKey(null);
    }
  }, [activePins, selectedCityKey, selectedTrip]);

  const selectedPin = useMemo<CityPinAggregate | null>(
    () =>
      selectedTrip
        ? null
        : selectedCityKey
          ? activePins.find((p) => p.key === selectedCityKey) ?? null
          : null,
    [activePins, selectedCityKey, selectedTrip]
  );

  const displayedEvents = useMemo(() => {
    if (selectedTrip) return selectedTrip.events;
    if (selectedPin) return selectedPin.events;
    const all = activePins.flatMap((p) => p.events);
    return all.sort((a, b) => {
      if (a.status !== b.status) return a.status === 'upcoming' ? -1 : 1;
      return a.status === 'upcoming'
        ? a.date.localeCompare(b.date)
        : b.date.localeCompare(a.date);
    });
  }, [activePins, selectedPin, selectedTrip]);

  const spansMultipleYears = useMemo(() => {
    const yrs = new Set(
      displayedEvents
        .map((e) => parseDateParts(e.date)?.year)
        .filter((y): y is number => typeof y === 'number')
    );
    return yrs.size > 1;
  }, [displayedEvents]);

  const tripDayBaseMs = useMemo(() => {
    if (!selectedTrip || selectedTrip.events.length === 0) return 0;
    const p = parseDateParts(selectedTrip.events[0].date);
    return p ? Date.UTC(p.year, p.month - 1, p.day) : 0;
  }, [selectedTrip]);

  const getTripDayTag = (dateStr: string): string | null => {
    if (!selectedTrip || !tripDayBaseMs) return null;
    const p = parseDateParts(dateStr);
    if (!p) return null;
    const offset = Math.max(
      0,
      Math.round(
        (Date.UTC(p.year, p.month - 1, p.day) - tripDayBaseMs) / 86_400_000
      )
    );
    return `D${offset + 1}`;
  };

  const allGeoPins = useMemo(
    () => [...mapData.mappedPins, ...mapData.overseasPins],
    [mapData.mappedPins, mapData.overseasPins]
  );

  const dynamicAllViewBox = useMemo(
    () => computeDynamicMapViewBox(allGeoPins),
    [allGeoPins]
  );

  const viewConfig = useMemo(
    () =>
      region === 'all'
        ? { ...MAP_VIEW_BOXES.all, viewBox: dynamicAllViewBox }
        : MAP_VIEW_BOXES[region],
    [dynamicAllViewBox, region]
  );
  const invZoom =
    region === 'all'
      ? Math.max(
          1,
          Number(dynamicAllViewBox.split(' ')[2]) / 340
        )
      : 1 / viewConfig.zoom;

  const projectToSvgBox = (svgX: number, svgY: number) => {
    if (svgBox.width <= 0 || svgBox.height <= 0) return null;
    const [vx, vy, vw, vh] = viewConfig.viewBox.split(' ').map(Number);
    const scale = Math.min(svgBox.width / vw, svgBox.height / vh);
    const offsetX = (svgBox.width - vw * scale) / 2;
    const offsetY = (svgBox.height - vh * scale) / 2;
    return {
      left: offsetX + (svgX - vx) * scale,
      top: offsetY + (svgY - vy) * scale,
    };
  };

  const scopeIndex = Math.max(
    0,
    SCOPE_OPTIONS.findIndex((o) => o.key === filter)
  );

  const clusterRegions = useMemo(
    () => new Set(mapData.clusters.map((c) => c.region)),
    [mapData.clusters]
  );

  const visiblePins = useMemo(() => {
    return allGeoPins.filter((pin) => {
      if (!pin.geo) return false;
      if (selectedTrip) {
        if (region === 'all') return true;
        return pin.geo.region === region;
      }
      if (region === 'all') {
        if (pin.geo.region === 'kanto' && clusterRegions.has('kanto')) {
          return false;
        }
        if (pin.geo.region === 'kansai' && clusterRegions.has('kansai')) {
          return false;
        }
        return true;
      }
      return pin.geo.region === region;
    });
  }, [allGeoPins, clusterRegions, region, selectedTrip]);

  const handleSelectTrip = (trip: MapTripLensItem) => {
    haptics.selection();
    if (selectedTripId === trip.id) {
      setSelectedTripId(null);
      setRegion('all');
      return;
    }
    setSelectedCityKey(null);
    setSelectedTripId(trip.id);
    setRegion(trip.recommendedRegion);
  };

  const handleSelectCity = (key: string | null, fromMap = false) => {
    haptics.selection();
    setSelectedTripId(null);
    setSelectedCityKey((prev) => (prev === key && !fromMap ? null : key));
    if (key) {
      const pin = mapData.pins.find((p) => p.key === key);
      if (fromMap && pin) {
        const targetX = pillOffsetMapRef.current[key];
        if (typeof targetX === 'number') {
          pillScrollRef.current?.scrollTo({
            x: Math.max(0, targetX - 96),
            animated: true,
          });
        }
      } else if (!fromMap && pin?.geo) {
        if (pin.geo.scope === 'overseas') {
          setRegion('all');
        } else if (
          region === 'all' &&
          ((pin.geo.region === 'kanto' && clusterRegions.has('kanto')) ||
            (pin.geo.region === 'kansai' && clusterRegions.has('kansai')))
        ) {
          setRegion(pin.geo.region);
        } else if (region !== 'all' && pin.geo.region !== region) {
          setRegion(
            pin.geo.region === 'kanto' || pin.geo.region === 'kansai'
              ? pin.geo.region
              : 'all'
          );
        }
      }
    }
  };

  const getIslandFill = (key: IslandKey): string => {
    if (selectedTrip) return '#F5F8FC';
    const st = mapData.islandStatus[key];
    if (st === 'attended_dense') return '#ECEAF6';
    if (st === 'attended') return '#F2F0FA';
    if (st === 'upcoming') return '#EAF3EE';
    return '#FFFFFF';
  };

  const activeArcSet = useMemo(
    () => (selectedTrip ? new Set(selectedTrip.arcIds) : null),
    [selectedTrip]
  );

  const visibleArcs = useMemo(() => {
    if (selectedTrip && activeArcSet) {
      return mapData.allTripArcs.filter((a) => activeArcSet.has(a.id));
    }
    return mapData.tripArcs;
  }, [activeArcSet, mapData.allTripArcs, mapData.tripArcs, selectedTrip]);

  const handleNavigate = async (event: EventItem) => {
    haptics.selection();
    if (onOpenVenueMap) {
      onOpenVenueMap(event.venue, event.city, event.lat, event.lon);
      return;
    }
    const ok = await openVenueInMaps(event.venue, event.city, event.lat, event.lon);
    if (!ok) {
      onShowToast?.('暂时无法打开地图应用');
    }
  };

  const selectedLabelPlacement = useMemo(() => {
    if (!selectedPin?.geo || selectedPin.geo.scope !== 'japan' || region !== 'all') {
      return null;
    }
    const { x, y } = selectedPin.geo;
    const pillW = 72;
    const clampedX = Math.max(pillW / 2 + 8, Math.min(340 - pillW / 2 - 8, x));
    const clampedY = y < 44 ? y + 18 : y - 16;
    return { x: clampedX, y: clampedY, w: pillW };
  }, [region, selectedPin]);

  const pinColorForKind = (kind: CityPinAggregate['kind']) =>
    kind === 'upcoming' ? soraSemantics.pine.dot : soraAccent.irisPrimary;

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      surface="solid"
      maxHeight="92%"
      zIndex={zIndex}
    >
      <View style={styles.container}>
        {/* Zero-Chrome Map Header: [📍 6]   [⊞ | 🔖 | 📅]   [×] */}
        <View style={styles.header}>
          <View style={styles.headerLeftGroup}>
            <View style={styles.headerPinStat}>
              <AppIcon name="location" size={14} color={soraAccent.irisPrimary} />
              <Text style={styles.headerPinNum}>{mapData.litCities}</Text>
            </View>
            {yearFilter && onClearYearFilter ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="清除年份筛选"
                onPress={() => {
                  haptics.selection();
                  onClearYearFilter();
                }}
                style={styles.headerPill}
              >
                <Text style={styles.headerPillText}>{`${yearFilter} ×`}</Text>
              </Pressable>
            ) : null}
          </View>

          <View style={styles.scopeIconTrack}>
            <View
              pointerEvents="none"
              style={{
                position: 'absolute',
                left: 3,
                right: 3,
                top: 3,
                bottom: 3,
              }}
            >
              <View
                style={[
                  {
                    position: 'absolute',
                    top: 0,
                    bottom: 0,
                    width: `${100 / SCOPE_OPTIONS.length}%`,
                    left: `${(scopeIndex * 100) / SCOPE_OPTIONS.length}%`,
                    borderRadius: radii.pill,
                    backgroundColor: soraCanvas.readingPaper,
                    ...shadows.segmentedThumb,
                  },
                  Platform.OS === 'web'
                    ? ({
                        transition:
                          'left 180ms cubic-bezier(0.22, 1, 0.36, 1)',
                      } as unknown as ViewStyle)
                    : null,
                ]}
              />
            </View>
            {SCOPE_OPTIONS.map((opt) => {
              const active = filter === opt.key;
              return (
                <Pressable
                  key={opt.key}
                  accessibilityRole="button"
                  accessibilityLabel={opt.a11y}
                  accessibilityState={{ selected: active }}
                  onPress={() => {
                    haptics.selection();
                    setFilter(opt.key);
                  }}
                  style={styles.scopeIconBtn}
                >
                  <AppIcon
                    name={opt.icon}
                    size={15}
                    color={
                      active ? soraInk.cedarInk : soraInk.cedarMist
                    }
                    active={active}
                  />
                </Pressable>
              );
            })}
          </View>

          <GlassIconButton
            variant="tonal"
            size={34}
            iconSize={16}
            icon="close"
            iconColor={soraInk.cedarSlate}
            accessibilityLabel="关闭地图"
            onPress={onClose}
          />
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.scrollBody,
            { paddingBottom: Math.max(insets.bottom, 20) + 12 },
          ]}
        >
          <LinearGradient
            colors={['#E7F0FA', '#EFF4FB']}
            start={{ x: 0.1, y: 0 }}
            end={{ x: 0.9, y: 1 }}
            style={styles.mapCard}
          >
            {region !== 'all' ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="返回全览"
                onPress={() => {
                  haptics.selection();
                  setRegion('all');
                }}
                style={styles.mapZoomResetOrb}
              >
                <AppIcon name="expand" size={14} color={soraInk.cedarInk} />
              </Pressable>
            ) : null}

            <View
              style={styles.svgWrap}
              onLayout={(e) => {
                const { width, height } = e.nativeEvent.layout;
                setSvgBox({ width, height });
              }}
            >
              <Svg
                width="100%"
                height="100%"
                viewBox={viewConfig.viewBox}
                preserveAspectRatio="xMidYMid meet"
                pointerEvents="none"
              >
                {region === 'all' && mapData.overseasPins.length > 0 ? (
                  <Defs>
                    <SvgLinearGradient
                      id="mapChinaFade"
                      gradientUnits="userSpaceOnUse"
                      x1="-310"
                      y1="60"
                      x2="-40"
                      y2="340"
                    >
                      <Stop offset="0%" stopColor="#FFFFFF" stopOpacity={0} />
                      <Stop
                        offset="35%"
                        stopColor="#FFFFFF"
                        stopOpacity={0.18}
                      />
                      <Stop
                        offset="75%"
                        stopColor="#FFFFFF"
                        stopOpacity={0.56}
                      />
                      <Stop
                        offset="100%"
                        stopColor="#FFFFFF"
                        stopOpacity={0.56}
                      />
                    </SvgLinearGradient>
                  </Defs>
                ) : null}

                {region === 'all' && mapData.overseasPins.length > 0 ? (
                  <G>
                    <Path
                      d={EAST_ASIA_PATHS.chinaCoast}
                      fill="url(#mapChinaFade)"
                      stroke="none"
                    />
                    <Path
                      d={EAST_ASIA_PATHS.chinaCoastLine}
                      fill="none"
                      stroke="rgba(79,96,107,0.18)"
                      strokeWidth={0.9 * invZoom}
                      strokeLinecap="round"
                    />
                    <Path
                      d={EAST_ASIA_PATHS.korea}
                      fill="rgba(255,255,255,0.72)"
                      stroke="rgba(79,96,107,0.16)"
                      strokeWidth={0.85 * invZoom}
                    />
                    <Path
                      d={EAST_ASIA_PATHS.taiwan}
                      fill="rgba(255,255,255,0.68)"
                      stroke="rgba(79,96,107,0.14)"
                      strokeWidth={0.8 * invZoom}
                    />
                  </G>
                ) : null}

                <G transform={`translate(0, ${2.2 * invZoom})`}>
                  <Path
                    d={JAPAN_ISLAND_PATHS.hokkaido}
                    fill="rgba(29,41,47,0.06)"
                  />
                  <Path
                    d={JAPAN_ISLAND_PATHS.honshu}
                    fill="rgba(29,41,47,0.06)"
                  />
                  <Path
                    d={JAPAN_ISLAND_PATHS.shikoku}
                    fill="rgba(29,41,47,0.06)"
                  />
                  <Path
                    d={JAPAN_ISLAND_PATHS.kyushu}
                    fill="rgba(29,41,47,0.06)"
                  />
                </G>

                <Path
                  d={JAPAN_ISLAND_PATHS.hokkaido}
                  fill={getIslandFill('hokkaido')}
                  stroke="rgba(79,96,107,0.18)"
                  strokeWidth={0.85 * invZoom}
                />
                <Path
                  d={JAPAN_ISLAND_PATHS.honshu}
                  fill={getIslandFill('honshu')}
                  stroke="rgba(79,96,107,0.18)"
                  strokeWidth={0.85 * invZoom}
                />
                <Path
                  d={JAPAN_ISLAND_PATHS.shikoku}
                  fill={getIslandFill('shikoku')}
                  stroke="rgba(79,96,107,0.18)"
                  strokeWidth={0.85 * invZoom}
                />
                <Path
                  d={JAPAN_ISLAND_PATHS.kyushu}
                  fill={getIslandFill('kyushu')}
                  stroke="rgba(79,96,107,0.18)"
                  strokeWidth={0.85 * invZoom}
                />

                {visibleArcs.map((arc) => (
                  <G key={arc.id}>
                    {selectedTrip ? (
                      <Path
                        d={arc.pathD}
                        fill="none"
                        stroke={
                          arc.kind === 'attended'
                            ? 'rgba(95,78,148,0.18)'
                            : 'rgba(63,120,101,0.18)'
                        }
                        strokeWidth={4.6 * invZoom}
                        strokeLinecap="round"
                      />
                    ) : null}
                    <Path
                      d={arc.pathD}
                      fill="none"
                      stroke={
                        selectedTrip
                          ? arc.kind === 'attended'
                            ? soraAccent.irisPrimary
                            : soraSemantics.pine.dot
                          : arc.kind === 'attended'
                            ? 'rgba(95,78,148,0.34)'
                            : 'rgba(63,120,101,0.52)'
                      }
                      strokeWidth={
                        (selectedTrip ? 2.0 : 1.35) * invZoom
                      }
                      strokeDasharray={
                        selectedTrip
                          ? `${5 * invZoom} ${3.5 * invZoom}`
                          : `${3.4 * invZoom} ${3.8 * invZoom}`
                      }
                      strokeLinecap="round"
                    />
                  </G>
                ))}

                {region === 'all' && !selectedTrip
                  ? mapData.clusters.map((cluster) => {
                      const fill =
                        cluster.kind === 'upcoming'
                          ? soraSemantics.pine.dot
                          : soraAccent.irisPrimary;
                      const halo =
                        cluster.kind === 'upcoming'
                          ? 'rgba(63,120,101,0.16)'
                          : 'rgba(95,78,148,0.16)';
                      return (
                        <G key={cluster.region}>
                          <Circle
                            cx={cluster.x}
                            cy={cluster.y}
                            r={13.5 * invZoom}
                            fill={halo}
                          />
                          {cluster.kind === 'mixed' ? (
                            <Circle
                              cx={cluster.x}
                              cy={cluster.y}
                              r={11.0 * invZoom}
                              fill="none"
                              stroke={soraSemantics.pine.dot}
                              strokeWidth={1.3 * invZoom}
                              strokeDasharray={`${4 * invZoom} ${3 * invZoom}`}
                            />
                          ) : null}
                          <Circle
                            cx={cluster.x}
                            cy={cluster.y}
                            r={9.4 * invZoom}
                            fill={fill}
                            stroke="#FFFFFF"
                            strokeWidth={1.8 * invZoom}
                          />
                          <SvgText
                            x={cluster.x}
                            y={cluster.y + 3.5 * invZoom}
                            fill="#FFFFFF"
                            fontSize={10 * invZoom}
                            fontWeight="700"
                            textAnchor="middle"
                          >
                            {cluster.totalEvents}
                          </SvgText>
                        </G>
                      );
                    })
                  : null}

                {visiblePins
                  .filter((p) => p.geo)
                  .map((pin) => {
                    const geo = pin.geo!;
                    const tripOrderIdx = selectedTrip
                      ? selectedTrip.cityKeys.indexOf(pin.key)
                      : -1;
                    const isInTrip = tripOrderIdx >= 0;
                    const isDimmed = Boolean(selectedTrip && !isInTrip);
                    const isSelected = selectedCityKey === pin.key;

                    if (isDimmed) {
                      return (
                        <G key={pin.key} opacity={0.22}>
                          <Circle
                            cx={geo.x}
                            cy={geo.y}
                            r={3.2 * invZoom}
                            fill="#94A3B3"
                          />
                        </G>
                      );
                    }

                    const baseCore = isInTrip
                      ? 7.8
                      : Math.min(6.2, 4.2 + Math.max(0, pin.totalCount - 1) * 0.7);
                    const coreR =
                      (isSelected ? baseCore * 1.2 : baseCore) * invZoom;
                    const haloR =
                      (isInTrip ? 12.6 : isSelected ? 12.2 : 8.5) * invZoom;
                    const seal = isInTrip
                      ? selectedTrip?.kind === 'upcoming'
                        ? soraSemantics.pine.dot
                        : soraAccent.irisPrimary
                      : pinColorForKind(pin.kind);
                    const haloFill =
                      seal === soraSemantics.pine.dot
                        ? 'rgba(63,120,101,0.16)'
                        : 'rgba(95,78,148,0.16)';

                    return (
                      <G key={pin.key}>
                        <Circle cx={geo.x} cy={geo.y} r={haloR} fill={haloFill} />

                        {!isInTrip && pin.kind === 'mixed' ? (
                          <Circle
                            cx={geo.x}
                            cy={geo.y}
                            r={7.4 * invZoom}
                            fill="none"
                            stroke={soraSemantics.pine.dot}
                            strokeWidth={1.25 * invZoom}
                            strokeDasharray={`${5 * invZoom} ${3.2 * invZoom}`}
                          />
                        ) : null}

                        {isInTrip ? (
                          <G>
                            <Circle
                              cx={geo.x}
                              cy={geo.y}
                              r={coreR}
                              fill={seal}
                              stroke="#FFFFFF"
                              strokeWidth={1.8 * invZoom}
                            />
                            <SvgText
                              x={geo.x}
                              y={geo.y + 3.0 * invZoom}
                              fill="#FFFFFF"
                              fontSize={8.5 * invZoom}
                              fontWeight="700"
                              textAnchor="middle"
                            >
                              {String(tripOrderIdx + 1)}
                            </SvgText>
                          </G>
                        ) : pin.kind === 'upcoming' ? (
                          <Circle
                            cx={geo.x}
                            cy={geo.y}
                            r={coreR}
                            fill="rgba(63,120,101,0.24)"
                            stroke={soraSemantics.pine.dot}
                            strokeWidth={2 * invZoom}
                          />
                        ) : (
                          <Circle
                            cx={geo.x}
                            cy={geo.y}
                            r={coreR}
                            fill={seal}
                            stroke="#FFFFFF"
                            strokeWidth={1.8 * invZoom}
                          />
                        )}

                        {region !== 'all' ? (
                          <SvgText
                            x={geo.x + geo.labelDx * 0.52}
                            y={geo.y + geo.labelDy * 0.55}
                            fill={
                              isSelected || isInTrip
                                ? soraInk.cedarInk
                                : soraInk.cedarSlate
                            }
                            fontSize={11 * invZoom}
                            fontWeight={isSelected || isInTrip ? '700' : '600'}
                            textAnchor={geo.labelAnchor}
                          >
                            {isInTrip ? pin.label : `${pin.label} ${pin.totalCount}`}
                          </SvgText>
                        ) : null}
                      </G>
                    );
                  })}

                {selectedPin && selectedLabelPlacement ? (
                  <G pointerEvents="none">
                    <Rect
                      x={selectedLabelPlacement.x - selectedLabelPlacement.w / 2}
                      y={selectedLabelPlacement.y - 11}
                      width={selectedLabelPlacement.w}
                      height={20}
                      rx={10}
                      fill="#FFFFFF"
                      stroke={soraCanvas.silverHairline}
                      strokeWidth={0.7}
                    />
                    <SvgText
                      x={selectedLabelPlacement.x}
                      y={selectedLabelPlacement.y + 2.5}
                      fill={soraInk.cedarInk}
                      fontSize={10}
                      fontWeight="700"
                      textAnchor="middle"
                    >
                      {`${selectedPin.label} · ${selectedPin.totalCount}`}
                    </SvgText>
                  </G>
                ) : null}
              </Svg>

              {region === 'all' && !selectedTrip
                ? mapData.clusters.map((cluster) => {
                    const pos = projectToSvgBox(cluster.x, cluster.y);
                    if (!pos) return null;
                    return (
                      <Pressable
                        key={`hit-cluster-${cluster.region}`}
                        accessibilityRole="button"
                        accessibilityLabel={`展开${cluster.label} ${cluster.totalEvents}场`}
                        onPress={() => {
                          haptics.selection();
                          setRegion(cluster.region);
                        }}
                        style={[
                          styles.mapHitTarget,
                          { left: pos.left - 20, top: pos.top - 20 },
                        ]}
                      />
                    );
                  })
                : null}

              {visiblePins
                .filter((p) => p.geo)
                .map((pin) => {
                  const pos = projectToSvgBox(pin.geo!.x, pin.geo!.y);
                  if (!pos) return null;
                  return (
                    <Pressable
                      key={`hit-pin-${pin.key}`}
                      accessibilityRole="button"
                      accessibilityLabel={`查看${pin.label} ${pin.totalCount}场`}
                      onPress={() => handleSelectCity(pin.key, true)}
                      style={[
                        styles.mapHitTarget,
                        { left: pos.left - 20, top: pos.top - 20 },
                      ]}
                    />
                  );
                })}
            </View>

            {mapData.distantOverseasPins.length > 0 ? (
              <View style={styles.overseasCornerStrip}>
                <AppIcon name="flight" size={11} color={soraAccent.irisPrimary} />
                <Text style={styles.overseasCornerText} numberOfLines={1}>
                  {mapData.distantOverseasPins
                    .map((p) => `${p.label} ${p.totalCount}`)
                    .join(' · ')}
                </Text>
              </View>
            ) : null}

            {selectedTrip ? (
              <View style={styles.tripSummaryStrip}>
                <Text numberOfLines={1} style={styles.tripRouteText}>
                  {selectedTrip.cityLabels.join(' → ')}
                </Text>
                <Text style={styles.tripMetaText}>
                  {`${selectedTrip.eventCount}`}
                </Text>
              </View>
            ) : null}
          </LinearGradient>

          {activePins.length > 0 || mapData.tripLensItems.length > 0 ? (
            <ScrollView
              ref={pillScrollRef}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.cityStrip}
            >
              <Pressable
                accessibilityRole="button"
                onPress={() => handleSelectCity(null)}
                style={[
                  styles.cityPill,
                  selectedCityKey === null &&
                    selectedTripId === null &&
                    styles.cityPillActive,
                ]}
              >
                <Text
                  style={[
                    styles.cityPillText,
                    selectedCityKey === null &&
                      selectedTripId === null &&
                      styles.cityPillTextActive,
                  ]}
                >
                  {String(activeRegionTotal)}
                </Text>
              </Pressable>

              {mapData.tripLensItems.map((trip) => {
                const active = selectedTripId === trip.id;
                const accentDot =
                  trip.kind === 'upcoming'
                    ? soraSemantics.pine.dot
                    : soraAccent.irisPrimary;
                return (
                  <Pressable
                    key={trip.id}
                    accessibilityRole="button"
                    accessibilityLabel={`聚焦行程 ${trip.label} ${trip.dateRange}`}
                    onPress={() => handleSelectTrip(trip)}
                    style={[
                      styles.tripLensPill,
                      active && styles.cityPillActive,
                    ]}
                  >
                    <AppIcon
                      name="navigate"
                      size={11}
                      color={active ? '#FFFFFF' : accentDot}
                    />
                    <Text
                      style={[
                        styles.cityPillText,
                        active && styles.cityPillTextActive,
                      ]}
                    >
                      {`${trip.label} · ${trip.dateRange}`}
                    </Text>
                  </Pressable>
                );
              })}

              {mapData.tripLensItems.length > 0 && activePins.length > 0 ? (
                <View style={styles.railDivider} />
              ) : null}

              {activePins.map((pin) => {
                const active = !selectedTrip && selectedCityKey === pin.key;
                return (
                  <Pressable
                    key={pin.key}
                    accessibilityRole="button"
                    onLayout={(e) => {
                      pillOffsetMapRef.current[pin.key] =
                        e.nativeEvent.layout.x;
                    }}
                    onPress={() => handleSelectCity(pin.key, false)}
                    style={[
                      styles.cityPill,
                      active && styles.cityPillActive,
                    ]}
                  >
                    <View
                      style={[
                        styles.cityDot,
                        {
                          backgroundColor: active
                            ? '#FFFFFF'
                            : pinColorForKind(pin.kind),
                        },
                      ]}
                    />
                    <Text
                      style={[
                        styles.cityPillText,
                        active && styles.cityPillTextActive,
                      ]}
                    >
                      {pin.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}

          {displayedEvents.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyTitle}>
                {region !== 'all'
                  ? `${MAP_VIEW_BOXES[region].label}暂无记录`
                  : filter === 'attended'
                    ? '暂无已打卡足迹'
                    : filter === 'upcoming'
                      ? '暂无待赴约计划'
                      : '还没有活动记录'}
              </Text>
              <Text style={styles.emptyDesc}>
                记下活动或打卡足迹后，对应城市会自动点亮
              </Text>
            </View>
          ) : (
            <View style={styles.listCard}>
              {displayedEvents.map((event, idx) => {
                const pDate = parseDateParts(event.date);
                const mmdd = pDate
                  ? spansMultipleYears
                    ? `${String(pDate.year).slice(-2)}.${String(pDate.month).padStart(2, '0')}.${String(pDate.day).padStart(2, '0')}`
                    : `${String(pDate.month).padStart(2, '0')}.${String(pDate.day).padStart(2, '0')}`
                  : event.date;
                const wkJp = formatWeekdayJp(event.date);
                const wkKind = getWeekdayKind(event.date);
                const isAttended = event.status === 'attended';
                const cat = CATEGORY_META[event.category];
                const dayTag = getTripDayTag(event.date);
                const pt = parseDisplayTitle(event.title);

                return (
                  <View key={event.id}>
                    {idx > 0 ? <View style={styles.rowDivider} /> : null}
                    <View style={styles.eventRow}>
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => {
                          haptics.selection();
                          onSelectEvent(event);
                        }}
                        style={styles.eventMain}
                      >
                        <View style={styles.eventDateCol}>
                          <Text style={styles.eventDateText}>{mmdd}</Text>
                          <Text
                            style={[
                              styles.eventCitySub,
                              wkKind === 'sat' && styles.weekdaySat,
                              wkKind === 'sun' && styles.weekdaySun,
                            ]}
                          >
                            {dayTag ? `${wkJp} · ${dayTag}` : wkJp}
                          </Text>
                        </View>
                        <View style={styles.eventInfoCol}>
                          <Text numberOfLines={2} style={styles.eventTitle}>
                            {pt.badge ? `${pt.primary} · ${pt.badge}` : pt.primary}
                          </Text>
                          {pt.secondary ? (
                            <Text numberOfLines={1} style={styles.eventSubTitle}>
                              {pt.secondary}
                            </Text>
                          ) : null}
                          <Text numberOfLines={1} style={styles.eventMeta}>
                            {event.venue || cat.label}
                          </Text>
                        </View>
                        {isAttended ? (
                          <SoraStarMark size={13} color={soraAccent.irisPrimary} />
                        ) : (
                          <View style={styles.upcomingDot} />
                        )}
                      </Pressable>

                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`导航至${event.venue || event.city}`}
                        hitSlop={6}
                        onPress={() => handleNavigate(event)}
                        style={styles.navOrb}
                      >
                        <AppIcon
                          name="external-link"
                          size={14}
                          color={soraAccent.irisPrimary}
                        />
                      </Pressable>
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </ScrollView>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  container: {
    flexShrink: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.page,
    paddingTop: 10,
    paddingBottom: 10,
  },
  headerLeftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minWidth: 56,
  },
  headerPinStat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  headerPinNum: {
    fontFamily: soraFonts.monoMedium,
    fontSize: 15,
    color: soraInk.cedarInk,
    fontVariant: ['tabular-nums'],
  },
  scopeIconTrack: {
    flexDirection: 'row',
    position: 'relative',
    backgroundColor: soraCanvas.veilRecessed,
    borderRadius: radii.pill,
    padding: 3,
    width: 126,
    height: 36,
  },
  scopeIconBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
    ...(Platform.OS === 'web'
      ? ({ outlineStyle: 'none' } as unknown as ViewStyle)
      : null),
  },
  mapZoomResetOrb: {
    position: 'absolute',
    top: 10,
    right: 10,
    zIndex: 4,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(255,255,255,0.88)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekdaySat: {
    color: '#4A7EC0',
  },
  weekdaySun: {
    color: '#B85366',
  },
  headerText: {
    gap: 2,
  },
  title: {
    fontFamily: soraFonts.displaySemiBold,
    fontSize: 21,
    color: soraInk.cedarInk,
    letterSpacing: -0.4,
  },
  subtitle: {
    fontFamily: soraFonts.monoRegular,
    fontSize: 11.5,
    color: soraInk.cedarMist,
  },
  headerPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: soraCanvas.veilRecessed,
  },
  headerPillText: {
    fontFamily: soraFonts.uiMedium,
    fontSize: 11.5,
    color: soraAccent.irisPrimary,
  },
  segmentWrap: {
    paddingHorizontal: spacing.page,
    marginBottom: 12,
  },
  segmentTrack: {
    flexDirection: 'row',
    position: 'relative',
    backgroundColor: soraCanvas.veilRecessed,
    borderRadius: radii.pill,
    padding: 3,
    height: 36,
  },
  segmentBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
    ...(Platform.OS === 'web'
      ? ({ outlineStyle: 'none' } as unknown as ViewStyle)
      : null),
  },
  segmentLabel: {
    fontFamily: soraFonts.uiMedium,
    fontSize: 12.5,
    color: soraInk.cedarSlate,
  },
  segmentLabelActive: {
    fontFamily: soraFonts.uiSemiBold,
    color: soraInk.cedarInk,
  },
  scrollBody: {
    paddingHorizontal: spacing.page,
    gap: 12,
  },
  mapCard: {
    borderRadius: 22,
    paddingTop: 12,
    paddingBottom: 10,
    paddingHorizontal: 12,
    overflow: 'hidden',
  },
  regionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingLeft: 4,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  legendDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  legendHollowDot: {
    width: 7.5,
    height: 7.5,
    borderRadius: 3.75,
    borderWidth: 1.6,
    borderColor: soraSemantics.pine.dot,
    backgroundColor: 'rgba(63,120,101,0.18)',
  },
  legendText: {
    fontFamily: soraFonts.uiMedium,
    fontSize: 11,
    color: soraInk.cedarMist,
  },
  regionSwitch: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.65)',
    borderRadius: radii.pill,
    padding: 2,
    gap: 2,
  },
  regionPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radii.pill,
  },
  regionPillActive: {
    backgroundColor: soraCanvas.readingPaper,
    ...shadows.segmentedThumb,
  },
  regionText: {
    fontFamily: soraFonts.uiMedium,
    fontSize: 11,
    color: soraInk.cedarMist,
  },
  regionTextActive: {
    fontFamily: soraFonts.uiSemiBold,
    color: soraInk.cedarInk,
  },
  svgWrap: {
    position: 'relative',
    width: '100%',
    aspectRatio: 1.08,
    maxHeight: 272,
    alignSelf: 'center',
  },
  mapHitTarget: {
    position: 'absolute',
    width: 40,
    height: 40,
    borderRadius: 20,
    ...(Platform.OS === 'web'
      ? ({ outlineStyle: 'none', cursor: 'pointer' } as unknown as ViewStyle)
      : null),
  },
  tripSummaryStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: soraCanvas.readingPaper,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 9,
    marginTop: 4,
  },
  tripRouteText: {
    flex: 1,
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 12.5,
    color: soraInk.cedarInk,
  },
  tripMetaText: {
    fontFamily: soraFonts.monoRegular,
    fontSize: 11.5,
    color: soraInk.cedarSlate,
  },
  overseasCornerStrip: {
    marginTop: 6,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.90)',
  },
  overseasCornerText: {
    fontFamily: soraFonts.monoMedium,
    fontSize: 11,
    color: soraAccent.irisPrimary,
  },
  regionHint: {
    textAlign: 'center',
    fontFamily: soraFonts.uiRegular,
    fontSize: 10.5,
    color: soraInk.cedarMist,
    marginTop: 2,
  },
  cityStrip: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: 2,
  },
  tripLensPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radii.pill,
    backgroundColor: soraCanvas.veilRecessed,
  },
  railDivider: {
    width: 1,
    height: 16,
    backgroundColor: soraCanvas.silverHairline,
    marginHorizontal: 2,
  },
  cityPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: radii.pill,
    backgroundColor: soraCanvas.veilRecessed,
  },
  cityPillActive: {
    backgroundColor: soraAccent.cedarAction,
  },
  cityDot: {
    width: 6.5,
    height: 6.5,
    borderRadius: 3.25,
  },
  cityPillText: {
    fontFamily: soraFonts.uiMedium,
    fontSize: 12.5,
    color: soraInk.cedarSlate,
    fontVariant: ['tabular-nums'],
  },
  cityPillTextActive: {
    color: '#FFFFFF',
  },
  emptyBox: {
    backgroundColor: soraCanvas.readingPaper,
    borderRadius: 18,
    padding: 28,
    alignItems: 'center',
    gap: 6,
  },
  emptyTitle: {
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 14.5,
    color: soraInk.cedarInk,
  },
  emptyDesc: {
    fontFamily: soraFonts.uiRegular,
    fontSize: 12.5,
    color: soraInk.cedarMist,
  },
  listCard: {
    backgroundColor: soraCanvas.readingPaper,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 4,
  },
  rowDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: soraCanvas.silverHairline,
  },
  eventRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 11,
  },
  eventMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minWidth: 0,
  },
  eventDateCol: {
    width: 60,
    gap: 1,
  },
  eventDateText: {
    fontFamily: soraFonts.monoMedium,
    fontSize: 12.5,
    color: soraInk.cedarInk,
    fontVariant: ['tabular-nums'],
  },
  eventCitySub: {
    fontFamily: soraFonts.uiRegular,
    fontSize: 10.5,
    color: soraInk.cedarMist,
  },
  eventInfoCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  eventTitle: {
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 13.5,
    color: soraInk.cedarInk,
  },
  eventSubTitle: {
    fontFamily: soraFonts.uiRegular,
    fontSize: 11.5,
    color: soraInk.cedarSlate,
  },
  eventMeta: {
    fontFamily: soraFonts.uiRegular,
    fontSize: 11.5,
    color: soraInk.cedarMist,
  },
  upcomingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 1.8,
    borderColor: soraSemantics.pine.dot,
  },
  navOrb: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: soraAccent.irisWash,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
