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
  JAPAN_ISLAND_PATHS,
  MAP_VIEW_BOXES,
  MapFilterScope,
  MapRegionKey,
  OKINAWA_BRACKET_PATH,
  aggregateMapData,
} from '../data/japanGeo';
import {
  AppIcon,
  GlassIconButton,
  mineralCanvas,
  mineralGlaze,
  mineralInk,
  radii,
  shadows,
  spacing,
  typeScale,
} from '../ui';
import { formatShortDate } from '../utils/date';
import { openVenueInMaps } from '../utils/maps';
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
      setRegion('all');
      setSelectedCityKey(null);
    }
    wasVisibleRef.current = visible;
  }, [initialFilter, visible]);

  const mapData = useMemo(
    () => aggregateMapData(events, filter, yearFilter),
    [events, filter, yearFilter]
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
    if (selectedCityKey && !activePins.some((p) => p.key === selectedCityKey)) {
      setSelectedCityKey(null);
    }
  }, [activePins, selectedCityKey]);

  const selectedPin = useMemo<CityPinAggregate | null>(
    () =>
      selectedCityKey
        ? activePins.find((p) => p.key === selectedCityKey) ?? null
        : null,
    [activePins, selectedCityKey]
  );

  const displayedEvents = useMemo(() => {
    if (selectedPin) return selectedPin.events;
    const all = activePins.flatMap((p) => p.events);
    return all.sort((a, b) => {
      if (a.status !== b.status) return a.status === 'upcoming' ? -1 : 1;
      return a.status === 'upcoming'
        ? a.date.localeCompare(b.date)
        : b.date.localeCompare(a.date);
    });
  }, [activePins, selectedPin]);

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
      if (region === 'all') {
        // When a metro cluster has >= 2 cities in nationwide view, show its cluster bubble instead of overlapping dots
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
  }, [clusterRegions, mapData.mappedPins, region]);

  const handleSelectCity = (key: string | null, fromMap = false) => {
    haptics.selection();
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
        // Auto-zoom to metro region when picking a dense city from the pill strip
        if (
          region === 'all' &&
          ((pin.geo.region === 'kanto' && clusterRegions.has('kanto')) ||
            (pin.geo.region === 'kansai' && clusterRegions.has('kansai')))
        ) {
          setRegion(pin.geo.region);
        } else if (region !== 'all' && pin.geo.region !== region) {
          setRegion(pin.geo.region === 'other' ? 'all' : pin.geo.region);
        }
      }
    }
  };

  const handleNavigate = async (event: EventItem) => {
    haptics.selection();
    const ok = await openVenueInMaps(event.venue, event.city);
    if (!ok) {
      onShowToast?.('暂时无法打开地图应用');
    }
  };

  const selectedLabelPlacement = useMemo(() => {
    if (!selectedPin?.geo || region !== 'all') return null;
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
            <Text style={styles.subtitle}>
              {mapData.litCities > 0
                ? `${yearFilter ? `${yearFilter} 年 · ` : ''}已点亮 ${mapData.litCities} 城 · ${mapData.totalEvents} 场`
                : '点亮你的下一座城市'}
            </Text>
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

                {/* White ceramic island landmasses */}
                <Path
                  d={JAPAN_ISLAND_PATHS.hokkaido}
                  fill="#FFFFFF"
                  stroke="rgba(18,20,27,0.085)"
                  strokeWidth={0.85 * invZoom}
                />
                <Path
                  d={JAPAN_ISLAND_PATHS.honshu}
                  fill="#FFFFFF"
                  stroke="rgba(18,20,27,0.085)"
                  strokeWidth={0.85 * invZoom}
                />
                <Path
                  d={JAPAN_ISLAND_PATHS.shikoku}
                  fill="#FFFFFF"
                  stroke="rgba(18,20,27,0.085)"
                  strokeWidth={0.85 * invZoom}
                />
                <Path
                  d={JAPAN_ISLAND_PATHS.kyushu}
                  fill="#FFFFFF"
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
                      fill="#FFFFFF"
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

                {/* Dashed Bezier trip arcs */}
                {mapData.tripArcs.map((arc) => (
                  <Path
                    key={arc.id}
                    d={arc.pathD}
                    fill="none"
                    stroke={
                      arc.kind === 'attended'
                        ? 'rgba(18,20,27,0.32)'
                        : 'rgba(61,84,130,0.58)'
                    }
                    strokeWidth={(arc.kind === 'attended' ? 1.35 : 1.5) * invZoom}
                    strokeDasharray={`${3.4 * invZoom} ${3.8 * invZoom}`}
                    strokeLinecap="round"
                  />
                ))}

                {/* Metro cluster bubbles in nationwide view */}
                {region === 'all'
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

                {/* Individual city pins */}
                {visiblePins.map((pin) => {
                  const geo = pin.geo!;
                  const isSelected = selectedCityKey === pin.key;
                  const baseCore = Math.min(
                    6.2,
                    4.2 + Math.max(0, pin.totalCount - 1) * 0.7
                  );
                  const coreR = (isSelected ? baseCore * 1.2 : baseCore) * invZoom;
                  const haloR = (isSelected ? 12.2 : 8.5) * invZoom;
                  const seal = pinColorForKind(pin.kind);
                  const haloFill =
                    pin.kind === 'upcoming'
                      ? 'rgba(61,84,130,0.14)'
                      : 'rgba(196,67,54,0.16)';

                  return (
                    <G key={pin.key}>
                      <Circle cx={geo.x} cy={geo.y} r={haloR} fill={haloFill} />

                      {pin.kind === 'mixed' ? (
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

                      {pin.kind === 'upcoming' ? (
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
                            isSelected
                              ? mineralInk.primary
                              : 'rgba(18,20,27,0.72)'
                          }
                          fontSize={11 * invZoom}
                          fontWeight={isSelected ? '700' : '600'}
                          textAnchor={geo.labelAnchor}
                        >
                          {`${pin.label} ${pin.totalCount}`}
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

              {/* Native/Web Pressable hit targets overlay (avoids react-native-svg Web responder warnings) */}
              {region === 'all'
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

              {visiblePins.map((pin) => {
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

            {region !== 'all' ? (
              <Text style={styles.regionHint}>
                轻点右上角「全日本」返回全国视角
              </Text>
            ) : mapData.clusters.length > 0 ? (
              <Text style={styles.regionHint}>
                轻点数字聚落或上方切换查看关东 / 关西明细
              </Text>
            ) : null}
          </LinearGradient>

          {/* Synced Horizontal City Pill Strip */}
          {activePins.length > 0 ? (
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
                  selectedCityKey === null && styles.cityPillActive,
                ]}
              >
                <Text
                  style={[
                    styles.cityPillText,
                    selectedCityKey === null && styles.cityPillTextActive,
                  ]}
                >
                  {`${region === 'all' ? '全部' : MAP_VIEW_BOXES[region].label} ${activeRegionTotal}`}
                </Text>
              </Pressable>

              {activePins.map((pin) => {
                const active = selectedCityKey === pin.key;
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
                          <Text style={styles.eventCitySub}>{event.city}</Text>
                        </View>
                        <View style={styles.eventInfoCol}>
                          <Text numberOfLines={1} style={styles.eventTitle}>
                            {event.title}
                          </Text>
                          <Text numberOfLines={1} style={styles.eventMeta}>
                            {[event.venue || cat.label, isAttended ? '已打卡' : ticket.label]
                              .filter(Boolean)
                              .join(' · ')}
                          </Text>
                        </View>
                        {isAttended ? (
                          <View style={styles.miniSeal}>
                            <Text style={styles.miniSealText}>済</Text>
                          </View>
                        ) : (
                          <View
                            style={[
                              styles.ticketMiniDot,
                              { backgroundColor: ticket.dotColor },
                            ]}
                          />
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
  regionHint: {
    textAlign: 'center',
    fontSize: 10.5,
    color: mineralInk.tertiary,
    marginTop: 2,
  },
  cityStrip: {
    gap: 8,
    paddingVertical: 2,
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
  miniSeal: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: mineralGlaze.cinnabar,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '-6deg' }],
  },
  miniSealText: {
    ...typeScale.sealGlyph,
    fontSize: 11,
    color: '#FFF9F7',
  },
  ticketMiniDot: {
    width: 7.5,
    height: 7.5,
    borderRadius: 3.75,
    marginRight: 4,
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
