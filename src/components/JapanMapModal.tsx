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
  G,
  Line,
  Path,
  Rect,
  Text as SvgText,
} from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EventItem } from '../types/event';
import { CATEGORY_META, TICKET_STATUS_META } from '../data/seed';
import {
  CityPinAggregate,
  IslandKey,
  JAPAN_ISLAND_PATHS,
  MAP_VIEW_BOXES,
  MapFilterScope,
  MapRegionKey,
  MapTripLensItem,
  OKINAWA_BRACKET_PATH,
  aggregateMapData,
} from '../data/japanGeo';
import {
  AppIcon,
  AppIconName,
  GlassIconButton,
  mineralCanvas,
  mineralGlaze,
  mineralInk,
  radii,
  shadows,
  spacing,
  typeScale,
} from '../ui';
import { formatShortDate, parseDateParts } from '../utils/date';
import { openVenueInMaps } from '../utils/maps';
import { parseDisplayTitle } from '../utils/titleFormat';
import * as haptics from '../utils/haptics';
import { BottomSheet } from './motion/BottomSheet';

const SCOPE_OPTIONS: { key: MapFilterScope; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'attended', label: '足迹' },
  { key: 'upcoming', label: '计划' },
];

const REGION_OPTIONS: MapRegionKey[] = ['all', 'kanto', 'kansai'];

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

  // Only reset filter/region/selection when opening freshly from closed state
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

  // Clear invalid trip/city selections when filter changes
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

  // Keep selectedCityKey valid when filter or region changes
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
      Math.round((Date.UTC(p.year, p.month - 1, p.day) - tripDayBaseMs) / 86_400_000)
    );
    return `D${offset + 1}`;
  };

  const viewConfig = MAP_VIEW_BOXES[region];
  const invZoom = 1 / viewConfig.zoom;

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
    return mapData.mappedPins.filter((pin) => {
      if (!pin.geo) return false;
      if (selectedTrip) {
        // Spotlight mode: show all stops in selectedTrip directly (no cluster hiding)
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
  }, [clusterRegions, mapData.mappedPins, region, selectedTrip]);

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
    if (selectedTrip) return '#F5F7FA';
    const st = mapData.islandStatus[key];
    if (st === 'attended_dense') return '#FBF2F1';
    if (st === 'attended') return '#FDF8F7';
    if (st === 'upcoming') return '#F5F7FB';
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

  const subtitleText = useMemo(() => {
    if (mapData.litCities === 0) return '点亮你的下一座城市';
    const parts: string[] = [];
    if (yearFilter) parts.push(`${yearFilter} 年`);
    if (mapData.overseasCityCount > 0) {
      parts.push(
        `已点亮 ${mapData.litCities} 城（日本 ${mapData.japanCityCount} · 海外 ${mapData.overseasCityCount}）`
      );
    } else {
      parts.push(`已点亮 ${mapData.litCities} 城`);
      if (mapData.distance.regionsCovered.length > 0) {
        parts.push(`覆盖 ${mapData.distance.regionsCovered.length}/7 大区`);
      }
    }
    if (mapData.distance.distanceScope === 'cross_city') {
      parts.push(
        `约 ${mapData.distance.totalDistanceKm.toLocaleString('en-US')} km`
      );
    }
    return parts.join(' · ');
  }, [
    mapData.distance,
    mapData.japanCityCount,
    mapData.litCities,
    mapData.overseasCityCount,
    yearFilter,
  ]);

  const handleNavigate = async (event: EventItem) => {
    haptics.selection();
    const ok = await openVenueInMaps(event.venue, event.city);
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
    kind === 'upcoming' ? mineralGlaze.indigoInk : mineralGlaze.cinnabar;

  const dotColorForKind = (kind: CityPinAggregate['kind']) =>
    kind === 'upcoming' ? mineralGlaze.indigoInk : mineralGlaze.cinnabar;

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      surface="frosted"
      maxHeight="92%"
      zIndex={zIndex}
    >
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text style={styles.title}>日本版图</Text>
            <Text style={styles.subtitle}>{subtitleText}</Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            {yearFilter && onClearYearFilter ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="清除年份筛选"
                onPress={() => {
                  haptics.selection();
                  onClearYearFilter();
                }}
                style={{
                  paddingHorizontal: 10,
                  paddingVertical: 5,
                  borderRadius: radii.pill,
                  backgroundColor: mineralCanvas.recessedOnSheet,
                }}
              >
                <Text
                  style={{
                    fontSize: 11.5,
                    fontWeight: '600',
                    color: mineralInk.primary,
                  }}
                >
                  {`${yearFilter} ×`}
                </Text>
              </Pressable>
            ) : onOpenYearReview && filter === 'attended' ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="查看年度年鉴"
                onPress={() => {
                  haptics.selection();
                  onOpenYearReview();
                }}
                style={{
                  paddingHorizontal: 10,
                  paddingVertical: 5,
                  borderRadius: radii.pill,
                  backgroundColor: mineralCanvas.recessedOnSheet,
                }}
              >
                <Text
                  style={{
                    fontSize: 11.5,
                    fontWeight: '600',
                    color: mineralInk.primary,
                  }}
                >
                  年鉴 ›
                </Text>
              </Pressable>
            ) : null}
            <GlassIconButton
              variant="light"
              size={36}
              iconSize={16}
              icon="close"
              accessibilityLabel="关闭地图"
              onPress={onClose}
            />
          </View>
        </View>

        {/* Scope Segmented Control */}
        <View style={styles.segmentWrap}>
          <View style={styles.segmentTrack}>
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
                    backgroundColor: mineralCanvas.surfacePure,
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
                  accessibilityState={{ selected: active }}
                  onPress={() => {
                    haptics.selection();
                    setFilter(opt.key);
                  }}
                  style={styles.segmentBtn}
                >
                  <Text
                    style={[
                      styles.segmentLabel,
                      active && styles.segmentLabelActive,
                    ]}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.scrollBody,
            { paddingBottom: Math.max(insets.bottom, 20) + 12 },
          ]}
        >
          {/* Ceramic Relief SVG Map Card */}
          <LinearGradient
            colors={['#E7EBF2', '#EFF2F6']}
            start={{ x: 0.1, y: 0 }}
            end={{ x: 0.9, y: 1 }}
            style={styles.mapCard}
          >
            {/* Regional Focus Mini Pills */}
            <View style={styles.regionRow}>
              <View style={styles.legendRow}>
                <View style={styles.legendItem}>
                  <View
                    style={[
                      styles.legendDot,
                      { backgroundColor: mineralGlaze.cinnabar },
                    ]}
                  />
                  <Text style={styles.legendText}>足迹</Text>
                </View>
                <View style={styles.legendItem}>
                  <View style={styles.legendHollowDot} />
                  <Text style={styles.legendText}>计划</Text>
                </View>
              </View>

              <View style={styles.regionSwitch}>
                {REGION_OPTIONS.map((rk) => {
                  const active = region === rk;
                  return (
                    <Pressable
                      key={rk}
                      accessibilityRole="button"
                      onPress={() => {
                        haptics.selection();
                        setRegion(rk);
                      }}
                      style={[
                        styles.regionPill,
                        active && styles.regionPillActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.regionText,
                          active && styles.regionTextActive,
                        ]}
                      >
                        {MAP_VIEW_BOXES[rk].label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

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
                {/* Faint cartographic graticule */}
                <Line
                  x1="0"
                  y1="115"
                  x2="340"
                  y2="115"
                  stroke="rgba(18,20,27,0.045)"
                  strokeWidth={0.75 * invZoom}
                  strokeDasharray={`${2 * invZoom} ${6 * invZoom}`}
                />
                <Line
                  x1="0"
                  y1="225"
                  x2="340"
                  y2="225"
                  stroke="rgba(18,20,27,0.045)"
                  strokeWidth={0.75 * invZoom}
                  strokeDasharray={`${2 * invZoom} ${6 * invZoom}`}
                />
                <Line
                  x1="150"
                  y1="0"
                  x2="150"
                  y2="340"
                  stroke="rgba(18,20,27,0.04)"
                  strokeWidth={0.75 * invZoom}
                  strokeDasharray={`${2 * invZoom} ${6 * invZoom}`}
                />

                {/* Physical drop shadow beneath islands (zero GPU blur) */}
                <G transform={`translate(0, ${2.6 * invZoom})`}>
                  <Path
                    d={JAPAN_ISLAND_PATHS.hokkaido}
                    fill="rgba(15,23,42,0.08)"
                  />
                  <Path
                    d={JAPAN_ISLAND_PATHS.honshu}
                    fill="rgba(15,23,42,0.08)"
                  />
                  <Path
                    d={JAPAN_ISLAND_PATHS.shikoku}
                    fill="rgba(15,23,42,0.08)"
                  />
                  <Path
                    d={JAPAN_ISLAND_PATHS.kyushu}
                    fill="rgba(15,23,42,0.08)"
                  />
                  {region === 'all' ? (
                    <Path
                      d={JAPAN_ISLAND_PATHS.okinawa}
                      fill="rgba(15,23,42,0.08)"
                    />
                  ) : null}
                </G>

                {/* Regional mineral glaze island landmasses */}
                <Path
                  d={JAPAN_ISLAND_PATHS.hokkaido}
                  fill={getIslandFill('hokkaido')}
                  stroke="rgba(18,20,27,0.085)"
                  strokeWidth={0.85 * invZoom}
                />
                <Path
                  d={JAPAN_ISLAND_PATHS.honshu}
                  fill={getIslandFill('honshu')}
                  stroke="rgba(18,20,27,0.085)"
                  strokeWidth={0.85 * invZoom}
                />
                <Path
                  d={JAPAN_ISLAND_PATHS.shikoku}
                  fill={getIslandFill('shikoku')}
                  stroke="rgba(18,20,27,0.085)"
                  strokeWidth={0.85 * invZoom}
                />
                <Path
                  d={JAPAN_ISLAND_PATHS.kyushu}
                  fill={getIslandFill('kyushu')}
                  stroke="rgba(18,20,27,0.085)"
                  strokeWidth={0.85 * invZoom}
                />

                {/* Okinawa L-bracket inset (only in nationwide view) */}
                {region === 'all' ? (
                  <G>
                    <Path
                      d={OKINAWA_BRACKET_PATH}
                      fill="none"
                      stroke="rgba(18,20,27,0.10)"
                      strokeWidth={0.75}
                    />
                    <Path
                      d={JAPAN_ISLAND_PATHS.okinawa}
                      fill={getIslandFill('okinawa')}
                      stroke="rgba(18,20,27,0.085)"
                      strokeWidth={0.8}
                    />
                    <SvgText
                      x={28}
                      y={36}
                      fill="rgba(18,20,27,0.34)"
                      fontSize={8}
                      fontWeight="500"
                    >
                      冲绳
                    </SvgText>
                  </G>
                ) : null}

                {/* Dashed Bezier trip arcs (spotlighted glow when Trip Lens is active) */}
                {visibleArcs.map((arc) => (
                  <G key={arc.id}>
                    {selectedTrip ? (
                      <Path
                        d={arc.pathD}
                        fill="none"
                        stroke={
                          arc.kind === 'attended'
                            ? 'rgba(196,67,54,0.18)'
                            : 'rgba(61,84,130,0.18)'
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
                            ? mineralGlaze.cinnabar
                            : mineralGlaze.indigoInk
                          : arc.kind === 'attended'
                            ? 'rgba(18,20,27,0.32)'
                            : 'rgba(61,84,130,0.58)'
                      }
                      strokeWidth={
                        (selectedTrip ? 2.0 : arc.kind === 'attended' ? 1.35 : 1.5) *
                        invZoom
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

                {/* Metro cluster bubbles in nationwide overview (hidden in Trip Lens spotlight) */}
                {region === 'all' && !selectedTrip
                  ? mapData.clusters.map((cluster) => {
                      const fill =
                        cluster.kind === 'upcoming'
                          ? mineralGlaze.indigoInk
                          : mineralGlaze.cinnabar;
                      const halo =
                        cluster.kind === 'upcoming'
                          ? 'rgba(61,84,130,0.16)'
                          : 'rgba(196,67,54,0.18)';
                      return (
                        <G key={cluster.region}>
                          <Circle
                            cx={cluster.x}
                            cy={cluster.y}
                            r={12.5}
                            fill={halo}
                          />
                          {cluster.kind === 'mixed' ? (
                            <Circle
                              cx={cluster.x}
                              cy={cluster.y}
                              r={10.2}
                              fill="none"
                              stroke={mineralGlaze.indigoInk}
                              strokeWidth={1.3}
                              strokeDasharray="4 3"
                            />
                          ) : null}
                          <Circle
                            cx={cluster.x}
                            cy={cluster.y}
                            r={8.4}
                            fill={fill}
                            stroke="#FFFFFF"
                            strokeWidth={1.8}
                          />
                          <SvgText
                            x={cluster.x}
                            y={cluster.y + 3.2}
                            fill="#FFFFFF"
                            fontSize={9}
                            fontWeight="700"
                            textAnchor="middle"
                          >
                            {cluster.totalEvents}
                          </SvgText>
                        </G>
                      );
                    })
                  : null}

                {/* Individual city pins (Japan only — overseas cities use Scope Rail & corner badge) */}
                {visiblePins
                  .filter((p) => p.geo && p.geo.scope === 'japan')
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
                          fill="#9CA3B2"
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
                      ? mineralGlaze.indigoInk
                      : mineralGlaze.cinnabar
                    : pinColorForKind(pin.kind);
                  const haloFill =
                    seal === mineralGlaze.indigoInk
                      ? 'rgba(61,84,130,0.16)'
                      : 'rgba(196,67,54,0.18)';

                  return (
                    <G key={pin.key}>
                      <Circle cx={geo.x} cy={geo.y} r={haloR} fill={haloFill} />

                      {!isInTrip && pin.kind === 'mixed' ? (
                        <Circle
                          cx={geo.x}
                          cy={geo.y}
                          r={7.4 * invZoom}
                          fill="none"
                          stroke={mineralGlaze.indigoInk}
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
                          fill="rgba(61,84,130,0.26)"
                          stroke={mineralGlaze.indigoInk}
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

                      {/* Regional zoom non-overlapping fixed-quadrant labels */}
                      {region !== 'all' ? (
                        <SvgText
                          x={geo.x + geo.labelDx * 0.52}
                          y={geo.y + geo.labelDy * 0.55}
                          fill={
                            isSelected || isInTrip
                              ? mineralInk.primary
                              : 'rgba(18,20,27,0.72)'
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

                {/* Floating selected pill label in nationwide view */}
                {selectedPin && selectedLabelPlacement ? (
                  <G pointerEvents="none">
                    <Rect
                      x={selectedLabelPlacement.x - selectedLabelPlacement.w / 2}
                      y={selectedLabelPlacement.y - 11}
                      width={selectedLabelPlacement.w}
                      height={20}
                      rx={10}
                      fill="#FFFFFF"
                      stroke="rgba(18,20,27,0.08)"
                      strokeWidth={0.7}
                    />
                    <SvgText
                      x={selectedLabelPlacement.x}
                      y={selectedLabelPlacement.y + 2.5}
                      fill={mineralInk.primary}
                      fontSize={10}
                      fontWeight="700"
                      textAnchor="middle"
                    >
                      {`${selectedPin.label} · ${selectedPin.totalCount}场`}
                    </SvgText>
                  </G>
                ) : null}
              </Svg>

              {/* Native/Web Pressable hit targets overlay */}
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
                .filter((p) => p.geo && p.geo.scope === 'japan')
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

            {selectedTrip ? (
              <View style={styles.tripSummaryStrip}>
                <Text numberOfLines={1} style={styles.tripRouteText}>
                  {selectedTrip.cityLabels.join(' → ')}
                </Text>
                <Text style={styles.tripMetaText}>
                  {[
                    `${selectedTrip.spanDays}天`,
                    `${selectedTrip.eventCount}场`,
                    selectedTrip.distanceKm > 0
                      ? `${selectedTrip.distanceKm} km`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
              </View>
            ) : region === 'all' && mapData.overseasPins.length > 0 ? (
              <View style={styles.overseasCornerStrip}>
                <AppIcon
                  name="flight"
                  size={11}
                  color={mineralGlaze.indigoInk}
                  active
                />
                <Text numberOfLines={1} style={styles.overseasCornerText}>
                  {`海外站 · ${mapData.overseasPins
                    .map((p) => `${p.label} ${p.totalCount}`)
                    .join(' · ')}`}
                </Text>
              </View>
            ) : region !== 'all' ? (
              <Text style={styles.regionHint}>
                轻点右上角「全日本」返回全国视角
              </Text>
            ) : mapData.clusters.length > 0 ? (
              <Text style={styles.regionHint}>
                轻点数字聚落或下方行程胶囊聚焦航迹
              </Text>
            ) : null}
          </LinearGradient>

          {/* Unified Scope Rail: [All] + [Trip Lens pills] | [City pills] */}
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
                  {`${region === 'all' ? '全部' : MAP_VIEW_BOXES[region].label} ${activeRegionTotal}`}
                </Text>
              </Pressable>

              {mapData.tripLensItems.map((trip) => {
                const active = selectedTripId === trip.id;
                const accentDot =
                  trip.kind === 'upcoming'
                    ? mineralGlaze.indigoInk
                    : mineralGlaze.cinnabar;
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
                      {`${trip.label} ${trip.dateRange}`}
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
                            : dotColorForKind(pin.kind),
                        },
                      ]}
                    />
                    <Text
                      style={[
                        styles.cityPillText,
                        active && styles.cityPillTextActive,
                      ]}
                    >
                      {`${pin.label} ${pin.totalCount}`}
                    </Text>
                    {pin.geo === null ? (
                      <Text
                        style={[
                          styles.customTag,
                          active && styles.customTagActive,
                        ]}
                      >
                        ·
                      </Text>
                    ) : null}
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}

          {/* City Event List */}
          {displayedEvents.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyTitle}>
                {region !== 'all'
                  ? `${MAP_VIEW_BOXES[region].label}暂无记录`
                  : filter === 'attended'
                    ? '暂无已打卡足迹'
                    : filter === 'upcoming'
                      ? '暂无待赴约计划'
                      : '还没有日本活动记录'}
              </Text>
              <Text style={styles.emptyDesc}>
                记下活动或打卡足迹后，对应城市会自动点亮
              </Text>
            </View>
          ) : (
            <View style={styles.listCard}>
              {displayedEvents.map((event, idx) => {
                const short = formatShortDate(event.date);
                const isAttended = event.status === 'attended';
                const cat = CATEGORY_META[event.category];
                const ticket = TICKET_STATUS_META[event.ticketStatus];
                const dayTag = getTripDayTag(event.date);
                const statusBadgeMeta: {
                  bg: string;
                  ink: string;
                  icon: AppIconName;
                } | null =
                  !isAttended && event.ticketStatus !== 'none'
                    ? event.ticketStatus === 'lottery'
                      ? {
                          bg: mineralGlaze.ochreBg,
                          ink: mineralGlaze.ochreInk,
                          icon: 'status-lottery',
                        }
                      : event.ticketStatus === 'won'
                        ? {
                            bg: mineralGlaze.indigoBg,
                            ink: mineralGlaze.indigoInk,
                            icon: 'status-won',
                          }
                        : {
                            bg: mineralGlaze.slateBg,
                            ink: mineralGlaze.slateInk,
                            icon: 'status-issued',
                          }
                    : null;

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
                          <Text style={styles.eventDateText}>
                            {short.monthDay}
                          </Text>
                          <Text style={styles.eventCitySub}>
                            {dayTag ? `${dayTag} · ${event.city}` : event.city}
                          </Text>
                        </View>
                        <View style={styles.eventInfoCol}>
                          {(() => {
                            const pt = parseDisplayTitle(event.title);
                            return (
                              <>
                                <Text numberOfLines={2} style={styles.eventTitle}>
                                  {pt.badge ? `[${pt.badge}] ${pt.primary}` : pt.primary}
                                </Text>
                                {pt.secondary ? (
                                  <Text numberOfLines={1} style={styles.eventSubTitle}>
                                    {pt.secondary}
                                  </Text>
                                ) : null}
                              </>
                            );
                          })()}
                          <Text numberOfLines={1} style={styles.eventMeta}>
                            {[event.venue || cat.label, isAttended ? '已打卡' : ticket.label]
                              .filter(Boolean)
                              .join(' · ')}
                          </Text>
                        </View>
                        {isAttended ? (
                          <View style={styles.hollowSealOuter}>
                            <View style={styles.hollowSealInner}>
                              <Text style={styles.hollowSealText}>済</Text>
                            </View>
                          </View>
                        ) : statusBadgeMeta ? (
                          <View
                            style={[
                              styles.statusMiniDisc,
                              { backgroundColor: statusBadgeMeta.bg },
                            ]}
                          >
                            <AppIcon
                              name={statusBadgeMeta.icon}
                              size={13}
                              color={statusBadgeMeta.ink}
                            />
                          </View>
                        ) : null}
                      </Pressable>

                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`导航至${event.venue || event.city}`}
                        hitSlop={6}
                        onPress={() => handleNavigate(event)}
                        style={styles.navOrb}
                      >
                        <AppIcon
                          name="navigate"
                          size={15}
                          color={mineralGlaze.indigoInk}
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
  headerText: {
    gap: 2,
  },
  title: {
    ...typeScale.yearHeading,
    fontSize: 22,
    color: mineralInk.primary,
  },
  subtitle: {
    ...typeScale.telemetry,
    fontSize: 11.5,
    color: mineralInk.secondary,
  },
  segmentWrap: {
    paddingHorizontal: spacing.page,
    marginBottom: 12,
  },
  segmentTrack: {
    flexDirection: 'row',
    position: 'relative',
    backgroundColor: mineralCanvas.recessedOnCanvas,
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
    fontSize: 12.5,
    fontWeight: '600',
    color: mineralInk.secondary,
  },
  segmentLabelActive: {
    color: mineralInk.primary,
  },
  scrollBody: {
    paddingHorizontal: spacing.page,
    paddingBottom: 28,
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
    borderColor: mineralGlaze.indigoInk,
    backgroundColor: 'rgba(61,84,130,0.2)',
  },
  legendText: {
    fontSize: 11,
    fontWeight: '500',
    color: mineralInk.tertiary,
  },
  regionSwitch: {
    flexDirection: 'row',
    backgroundColor: mineralCanvas.recessedOnCanvas,
    borderRadius: radii.pill,
    padding: 2,
    gap: 2,
  },
  regionPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radii.pill,
    ...(Platform.OS === 'web'
      ? ({ outlineStyle: 'none' } as unknown as ViewStyle)
      : null),
  },
  regionPillActive: {
    backgroundColor: mineralCanvas.surfacePure,
    ...shadows.segmentedThumb,
  },
  regionText: {
    fontSize: 11,
    fontWeight: '600',
    color: mineralInk.tertiary,
  },
  regionTextActive: {
    color: mineralInk.primary,
  },
  svgWrap: {
    position: 'relative',
    width: '100%',
    aspectRatio: 1.08,
    maxHeight: 276,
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
    backgroundColor: mineralCanvas.surfacePure,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 9,
    marginTop: 4,
    ...shadows.surfaceCard,
  },
  tripRouteText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '700',
    color: mineralInk.primary,
  },
  tripMetaText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: mineralInk.secondary,
    fontVariant: ['tabular-nums'],
  },
  overseasCornerStrip: {
    marginTop: 6,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 5.5,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.90)',
  },
  overseasCornerText: {
    fontSize: 11,
    fontWeight: '600',
    color: mineralGlaze.indigoInk,
    fontVariant: ['tabular-nums'],
  },
  eventSubTitle: {
    fontSize: 11.5,
    fontWeight: '500',
    color: mineralInk.secondary,
    marginTop: 1,
  },
  regionHint: {
    textAlign: 'center',
    fontSize: 10.5,
    color: mineralInk.tertiary,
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
    backgroundColor: mineralCanvas.surfacePure,
    ...shadows.surfaceCard,
    ...(Platform.OS === 'web'
      ? ({ outlineStyle: 'none' } as unknown as ViewStyle)
      : null),
  },
  railDivider: {
    width: 1,
    height: 16,
    backgroundColor: 'rgba(18,20,27,0.12)',
    marginHorizontal: 2,
  },
  cityPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: radii.pill,
    backgroundColor: mineralCanvas.recessedOnCanvas,
    ...(Platform.OS === 'web'
      ? ({ outlineStyle: 'none' } as unknown as ViewStyle)
      : null),
  },
  cityPillActive: {
    backgroundColor: mineralInk.primary,
  },
  cityDot: {
    width: 6.5,
    height: 6.5,
    borderRadius: 3.25,
  },
  cityPillText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: mineralInk.secondary,
    fontVariant: ['tabular-nums'],
  },
  cityPillTextActive: {
    color: '#FFFFFF',
  },
  customTag: {
    fontSize: 12,
    color: mineralInk.tertiary,
    marginLeft: -3,
  },
  customTagActive: {
    color: 'rgba(255,255,255,0.65)',
  },
  listCard: {
    backgroundColor: mineralCanvas.surfacePure,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 4,
    ...shadows.surfaceCard,
  },
  rowDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(18,20,27,0.07)',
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
    ...(Platform.OS === 'web'
      ? ({ outlineStyle: 'none' } as unknown as ViewStyle)
      : null),
  },
  eventDateCol: {
    width: 44,
    gap: 1,
  },
  eventDateText: {
    fontSize: 13,
    fontWeight: '700',
    color: mineralInk.primary,
    fontVariant: ['tabular-nums'],
  },
  eventCitySub: {
    fontSize: 10.5,
    color: mineralInk.tertiary,
  },
  eventInfoCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  eventTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: mineralInk.primary,
  },
  eventMeta: {
    fontSize: 11.5,
    color: mineralInk.tertiary,
  },
  hollowSealOuter: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(196,67,54,0.52)',
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '-6deg' }],
  },
  hollowSealInner: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 0.6,
    borderColor: 'rgba(196,67,54,0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hollowSealText: {
    ...typeScale.sealGlyph,
    fontSize: 10.5,
    color: mineralGlaze.cinnabar,
  },
  statusMiniDisc: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navOrb: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: mineralGlaze.indigoBg,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web'
      ? ({ outlineStyle: 'none' } as unknown as ViewStyle)
      : null),
  },
  emptyBox: {
    paddingVertical: 32,
    alignItems: 'center',
    gap: 6,
  },
  emptyTitle: {
    fontSize: 14.5,
    fontWeight: '600',
    color: mineralInk.secondary,
  },
  emptyDesc: {
    fontSize: 12.5,
    color: mineralInk.tertiary,
  },
});
