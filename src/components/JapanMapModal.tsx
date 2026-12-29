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
import Svg,
  {
  Circle,
  Defs,
  G,
  Path,
  RadialGradient,
  Rect,
  Stop,
  Text as SvgText,
  } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EventItem } from '../types/event';
import { CATEGORY_META } from '../utils/eventMeta';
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
  soraFonts,
  soraRadius,
  useSoraTheme,
  SoraTheme,
} from '../ui';
import {
  formatWeekdayJp,
  getWeekdayKind,
  parseDateParts,
} from '../utils/date';
import { openVenueInMaps } from '../utils/maps';
import { parseDisplayTitle } from '../utils/titleFormat';
import { formatVenueWithSmartCity } from '../utils/venueNormalize';
import * as haptics from '../utils/haptics';
import { FullScreenModalHost } from './motion/FullScreenModalHost';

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
  const { theme } = useSoraTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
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

  const chinaGradGeom = useMemo(() => {
    const [vx = 0, vy = 0, vw = 340, vh = 340] = viewConfig.viewBox
      .split(' ')
      .map(Number);
    return {
      cx: vx + vw * 0.44,
      cy: vy + vh * 0.54,
      r: Math.min(vw * 0.42, vh * 0.48),
    };
  }, [viewConfig.viewBox]);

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
    if (selectedTrip) return theme.extensions.geoMap.land;
    const st = mapData.islandStatus[key];
    if (st === 'attended_dense') return theme.semanticSoft.accent;
    if (st === 'attended') return theme.extensions.geoMap.land;
    if (st === 'upcoming') return theme.semanticSoft.warning;
    return theme.extensions.geoMap.land;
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
    const pillW = 76 * invZoom;
    const pillH = 20 * invZoom;
    const [vx, , vw] = viewConfig.viewBox.split(' ').map(Number);
    const clampedX = Math.max(
      vx + pillW / 2 + 8 * invZoom,
      Math.min(vx + vw - pillW / 2 - 8 * invZoom, x)
    );
    const clampedY = y < 44 * invZoom ? y + 18 * invZoom : y - 16 * invZoom;
    return { x: clampedX, y: clampedY, w: pillW, h: pillH };
  }, [invZoom, region, selectedPin, viewConfig.viewBox]);

  const tripsSpanMultipleYears = useMemo(() => {
    const yrs = new Set(
      mapData.tripLensItems.map((t) => parseDateParts(t.events[0]?.date ?? '')?.year).filter(Boolean)
    );
    return yrs.size > 1;
  }, [mapData.tripLensItems]);

  const pinColorForKind = (kind: CityPinAggregate['kind']) =>
    kind === 'upcoming' ? theme.color.semantic.success : theme.color.semantic.accent;

  return (
    <FullScreenModalHost
      visible={visible}
      variant="depth"
      zIndex={zIndex}
      backgroundColor={theme.color.bg.surface.base}
      paddingTop={Math.max(insets.top, 12) + 4}
    >
      <View style={styles.container}>
        {/* Zero-Chrome Map Header: [📍 6]   [⊞ | 🔖 | 📅]   [×] */}
        <View style={styles.header}>
          <View style={styles.headerLeftGroup}>
            <View style={styles.headerPinStat}>
              <AppIcon name="location" size={14} color={theme.color.semantic.accent} />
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
                    borderRadius: soraRadius.full,
                    backgroundColor: theme.color.bg.surface.elevated,
                    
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
                      active ? theme.color.text.primary : theme.color.text.tertiary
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
            iconColor={theme.color.text.secondary}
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
            colors={[theme.extensions.geoMap.sea, theme.extensions.geoMap.sea]}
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
                <AppIcon name="expand" size={14} color={theme.color.text.primary} />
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
                    <RadialGradient
                      id="mapChinaFade"
                      gradientUnits="userSpaceOnUse"
                      cx={chinaGradGeom.cx}
                      cy={chinaGradGeom.cy}
                      r={chinaGradGeom.r}
                    >
                      <Stop offset="0%" stopColor="#FFFFFF" stopOpacity={0.68} />
                      <Stop
                        offset="58%"
                        stopColor="#FFFFFF"
                        stopOpacity={0.44}
                      />
                      <Stop offset="95%" stopColor="#FFFFFF" stopOpacity={0} />
                      <Stop offset="100%" stopColor="#FFFFFF" stopOpacity={0} />
                    </RadialGradient>
                    <RadialGradient
                      id="mapChinaFadeStroke"
                      gradientUnits="userSpaceOnUse"
                      cx={chinaGradGeom.cx}
                      cy={chinaGradGeom.cy}
                      r={chinaGradGeom.r}
                    >
                      <Stop
                        offset="0%"
                        stopColor={theme.extensions.geoMap.coastline}
                        stopOpacity={1}
                      />
                      <Stop
                        offset="60%"
                        stopColor={theme.extensions.geoMap.coastline}
                        stopOpacity={0.78}
                      />
                      <Stop
                        offset="95%"
                        stopColor={theme.extensions.geoMap.coastline}
                        stopOpacity={0}
                      />
                      <Stop
                        offset="100%"
                        stopColor={theme.extensions.geoMap.coastline}
                        stopOpacity={0}
                      />
                    </RadialGradient>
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
                      stroke="url(#mapChinaFadeStroke)"
                      strokeWidth={0.9 * invZoom}
                      strokeLinecap="round"
                    />
                    <Path
                      d={EAST_ASIA_PATHS.korea}
                      fill="rgba(255,255,255,0.62)"
                      stroke={theme.extensions.geoMap.coastline}
                      strokeOpacity={0.62}
                      strokeWidth={0.75 * invZoom}
                    />
                    <Path
                      d={EAST_ASIA_PATHS.taiwan}
                      fill="rgba(255,255,255,0.68)"
                      stroke={theme.extensions.geoMap.coastline}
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
                  stroke={theme.extensions.geoMap.coastline}
                  strokeWidth={0.85 * invZoom}
                />
                <Path
                  d={JAPAN_ISLAND_PATHS.honshu}
                  fill={getIslandFill('honshu')}
                  stroke={theme.extensions.geoMap.coastline}
                  strokeWidth={0.85 * invZoom}
                />
                <Path
                  d={JAPAN_ISLAND_PATHS.shikoku}
                  fill={getIslandFill('shikoku')}
                  stroke={theme.extensions.geoMap.coastline}
                  strokeWidth={0.85 * invZoom}
                />
                <Path
                  d={JAPAN_ISLAND_PATHS.kyushu}
                  fill={getIslandFill('kyushu')}
                  stroke={theme.extensions.geoMap.coastline}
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
                            ? theme.color.semantic.accent
                            : theme.color.semantic.success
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
                          ? theme.color.semantic.success
                          : theme.color.semantic.accent;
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
                              stroke={theme.color.semantic.success}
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
                            fontWeight="600"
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
                        ? theme.color.semantic.success
                        : theme.color.semantic.accent
                      : pinColorForKind(pin.kind);
                    const haloFill =
                      seal === theme.color.semantic.success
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
                            stroke={theme.color.semantic.success}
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
                              fontWeight="600"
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
                            stroke={theme.color.semantic.success}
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
                                ? theme.color.text.primary
                                : theme.color.text.secondary
                            }
                            fontSize={11 * invZoom}
                            fontWeight="600"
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
                      y={selectedLabelPlacement.y - selectedLabelPlacement.h / 2}
                      width={selectedLabelPlacement.w}
                      height={selectedLabelPlacement.h}
                      rx={10 * invZoom}
                      fill={theme.color.bg.surface.elevated}
                      stroke={theme.color.divider.hairline.subtle}
                      strokeWidth={0.7 * invZoom}
                    />
                    <SvgText
                      x={selectedLabelPlacement.x}
                      y={selectedLabelPlacement.y + 3.2 * invZoom}
                      fill={theme.color.text.primary}
                      fontSize={10 * invZoom}
                      fontWeight="600"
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
                <AppIcon name="flight" size={11} color={theme.color.semantic.accent} />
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
                    ? theme.color.semantic.success
                    : theme.color.semantic.accent;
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
                      {`${trip.label} · ${
                        tripsSpanMultipleYears && trip.events[0]?.date
                          ? `${String(parseDateParts(trip.events[0].date)?.year ?? '').slice(-2)}'`
                          : ''
                      }${trip.dateRange}`}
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
                          <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                            <Text numberOfLines={2} style={[styles.eventTitle, { flexShrink: 1 }]}>
                              {pt.primary}
                            </Text>
                            {pt.badge ? (
                              <View style={{ paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, backgroundColor: theme.semanticSoft.accent, flexShrink: 0 }}>
                                <Text style={{ fontFamily: soraFonts.monoSemiBold, fontSize: 11, color: theme.color.semantic.accent }}>
                                  {pt.badge.replace(/ · .*/, '')}
                                </Text>
                              </View>
                            ) : null}
                          </View>
                          {pt.secondary ? (
                            <Text numberOfLines={2} style={styles.eventSubTitle}>
                              {pt.secondary}
                            </Text>
                          ) : null}
                          <Text numberOfLines={1} style={styles.eventMeta}>
                            {formatVenueWithSmartCity(event.venue, event.city, event.title) || cat.label}
                          </Text>
                        </View>
                        {!isAttended ? <View style={styles.upcomingDot} /> : null}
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
                          color={theme.color.semantic.accent}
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
    </FullScreenModalHost>
  );
}

const makeStyles = (theme: SoraTheme) => StyleSheet.create({
  l3Overlay: {
    ...StyleSheet.absoluteFill,
  },
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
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
    fontFamily: soraFonts.monoSemiBold,
    fontSize: 14,
    color: theme.color.text.primary,
    fontVariant: ['tabular-nums'],
  },
  scopeIconTrack: {
    flexDirection: 'row',
    position: 'relative',
    backgroundColor: theme.color.bg.layer.raisedSolid,
    borderRadius: soraRadius.full,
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
    color: theme.extensions.calendar.sat,
  },
  weekdaySun: {
    color: theme.extensions.calendar.sun,
  },
  headerText: {
    gap: 2,
  },
  title: {
    fontFamily: soraFonts.displaySemiBold,
    fontSize: 20,
    color: theme.color.text.primary,
    letterSpacing: -0.4,
  },
  subtitle: {
    fontFamily: soraFonts.monoRegular,
    fontSize: 12,
    color: theme.color.text.tertiary,
  },
  headerPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: soraRadius.full,
    backgroundColor: theme.color.bg.layer.raisedSolid,
  },
  headerPillText: {
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 12,
    color: theme.color.semantic.accent,
  },
  segmentWrap: {
    paddingHorizontal: 20,
    marginBottom: 12,
  },
  segmentTrack: {
    flexDirection: 'row',
    position: 'relative',
    backgroundColor: theme.color.bg.layer.raisedSolid,
    borderRadius: soraRadius.full,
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
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 12,
    color: theme.color.text.secondary,
  },
  segmentLabelActive: {
    fontFamily: soraFonts.uiSemiBold,
    color: theme.color.text.primary,
  },
  scrollBody: {
    paddingHorizontal: 20,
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
    borderColor: theme.color.semantic.success,
    backgroundColor: 'rgba(63,120,101,0.18)',
  },
  legendText: {
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 11,
    color: theme.color.text.tertiary,
  },
  regionSwitch: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.65)',
    borderRadius: soraRadius.full,
    padding: 2,
    gap: 2,
  },
  regionPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: soraRadius.full,
  },
  regionPillActive: {
    backgroundColor: theme.color.bg.surface.elevated,
    
  },
  regionText: {
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 11,
    color: theme.color.text.tertiary,
  },
  regionTextActive: {
    fontFamily: soraFonts.uiSemiBold,
    color: theme.color.text.primary,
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
    backgroundColor: theme.color.bg.surface.elevated,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 9,
    marginTop: 4,
  },
  tripRouteText: {
    flex: 1,
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 12,
    color: theme.color.text.primary,
  },
  tripMetaText: {
    fontFamily: soraFonts.monoRegular,
    fontSize: 12,
    color: theme.color.text.secondary,
  },
  overseasCornerStrip: {
    marginTop: 6,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: soraRadius.full,
    backgroundColor: 'rgba(255, 255, 255, 0.90)',
  },
  overseasCornerText: {
    fontFamily: soraFonts.monoSemiBold,
    fontSize: 11,
    color: theme.color.semantic.accent,
  },
  regionHint: {
    textAlign: 'center',
    fontFamily: soraFonts.uiRegular,
    fontSize: 12,
    color: theme.color.text.tertiary,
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
    borderRadius: soraRadius.full,
    backgroundColor: theme.color.bg.layer.raisedSolid,
  },
  railDivider: {
    width: 1,
    height: 16,
    backgroundColor: theme.color.divider.hairline.subtle,
    marginHorizontal: 2,
  },
  cityPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: soraRadius.full,
    backgroundColor: theme.color.bg.layer.raisedSolid,
  },
  cityPillActive: {
    backgroundColor: theme.color.bg.action.strong,
  },
  cityDot: {
    width: 6.5,
    height: 6.5,
    borderRadius: 3.25,
  },
  cityPillText: {
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 12,
    color: theme.color.text.secondary,
    fontVariant: ['tabular-nums'],
  },
  cityPillTextActive: {
    color: '#FFFFFF',
  },
  emptyBox: {
    backgroundColor: theme.color.bg.surface.elevated,
    borderRadius: 18,
    padding: 28,
    alignItems: 'center',
    gap: 6,
  },
  emptyTitle: {
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 14,
    color: theme.color.text.primary,
  },
  emptyDesc: {
    fontFamily: soraFonts.uiRegular,
    fontSize: 12,
    color: theme.color.text.tertiary,
  },
  listCard: {
    backgroundColor: theme.color.bg.surface.elevated,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 4,
  },
  rowDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: theme.color.divider.hairline.subtle,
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
    fontFamily: soraFonts.monoSemiBold,
    fontSize: 12,
    color: theme.color.text.primary,
    fontVariant: ['tabular-nums'],
  },
  eventCitySub: {
    fontFamily: soraFonts.uiRegular,
    fontSize: 12,
    color: theme.color.text.tertiary,
  },
  eventInfoCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  eventTitle: {
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 14,
    color: theme.color.text.primary,
  },
  eventSubTitle: {
    fontFamily: soraFonts.uiRegular,
    fontSize: 12,
    color: theme.color.text.secondary,
  },
  eventMeta: {
    fontFamily: soraFonts.uiRegular,
    fontSize: 12,
    color: theme.color.text.tertiary,
  },
  upcomingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 1.8,
    borderColor: theme.color.semantic.success,
  },
  navOrb: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: theme.semanticSoft.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
