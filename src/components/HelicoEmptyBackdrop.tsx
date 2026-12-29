import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  LinearGradient,
  Mask,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import { USE_NATIVE_DRIVER, useReducedMotion } from '../theme/motion';
import { useSoraTheme } from '../ui';

const STAR_DIAMOND_D =
  'M 0 -5.5 C 0.5 -1.6 1.6 -0.5 5.5 0 C 1.6 0.5 0.5 1.6 0 5.5 C -0.5 1.6 -1.6 0.5 -5.5 0 C -1.6 -0.5 -0.5 -1.6 0 -5.5 Z';

// Official HE-1 · 叠棱へ (Helico) geometry from brand icon mark (1024 coordinate space)
const HE1_LEFT_ARM_D = 'M 258 552 C 310 478, 370 416, 434 374';
const HE1_RIGHT_ARM_D = 'M 432 374 C 524 410, 636 500, 742 574';

interface HelicoEmptyBackdropProps {
  maxWidth?: number;
  maxHeight?: number;
}

/**
 * Quiet atmospheric empty-state stage built around the official HE-1 (Helico) motif.
 * - Zero hard clipping across 360x640 -> 430x932 viewports (all horizon lines fade out smoothly).
 * - Landing pad rests directly on the horizon baseline (reads as a grounded footprint step).
 * - Pure react-native-svg primitives (zero feDropShadow filters).
 */
export function HelicoEmptyBackdrop({
  maxWidth = 340,
  maxHeight = 264,
}: HelicoEmptyBackdropProps) {
  const { isDark } = useSoraTheme();
  const reduced = useReducedMotion();
  const floatY = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reduced) {
      floatY.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(floatY, {
          toValue: -3,
          duration: 1900,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(floatY, {
          toValue: 0,
          duration: 1900,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [floatY, reduced]);

  // Fit 360:280 aspect box cleanly inside the provided viewport budget
  const ratio = 360 / 280;
  const boundedW = Math.max(200, Math.min(340, maxWidth));
  const boundedH = Math.max(156, Math.min(264, maxHeight));
  const stageW = Math.min(boundedW, boundedH * ratio);
  const stageH = stageW / ratio;

  const haloOuter = isDark ? '#5B429B' : '#C5D7F4';
  const haloMid = isDark ? '#283354' : '#B8AEFF';
  const horizonColor = isDark ? '#9EB0CE' : '#5C6573';
  const arcColor = isDark ? '#B8AEFF' : '#5B429B';
  const stoneFill = isDark ? '#96A8E4' : '#8B7AD8';
  const nextStepStroke = isDark ? '#B8AEFF' : '#5B429B';
  const leftStops = isDark
    ? ['#9686E6', '#7663BE', '#5D4AA8']
    : ['#4B3787', '#312362', '#221C45'];
  const rightStops = isDark
    ? ['#9A8BE0', '#B3C3F4', '#D6E2FA']
    : ['#6B56C0', '#8B7AD8', '#B4C8F2'];
  const padStops = isDark ? ['#8FA4E0', '#C5D6F6'] : ['#8EA4E4', '#BED0F4'];
  const eyeFill = isDark ? '#EDF1F7' : '#F4F7FC';
  const starColor = isDark ? '#D6A54B' : '#5B429B';
  const mascotOpacity = isDark ? 0.58 : 0.58;

  return (
    <View
      pointerEvents="none"
      style={[styles.wrap, { width: stageW, height: stageH }]}
    >
      <Animated.View
        style={[
          styles.full,
          reduced ? null : { transform: [{ translateY: floatY }] },
        ]}
      >
        <Svg
          width="100%"
          height="100%"
          viewBox="0 0 360 280"
          preserveAspectRatio="xMidYMid meet"
        >
          <Defs>
            <RadialGradient id="helicoEmptyHalo" cx="50%" cy="48%" r="50%">
              <Stop
                offset="0%"
                stopColor={haloOuter}
                stopOpacity={isDark ? 0.22 : 0.28}
              />
              <Stop
                offset="55%"
                stopColor={haloMid}
                stopOpacity={isDark ? 0.08 : 0.09}
              />
              <Stop offset="100%" stopColor={haloMid} stopOpacity={0} />
            </RadialGradient>

            <LinearGradient
              id="helicoEmptyHorizon"
              x1="30"
              y1="172"
              x2="330"
              y2="172"
              gradientUnits="userSpaceOnUse"
            >
              <Stop offset="0%" stopColor={horizonColor} stopOpacity={0} />
              <Stop
                offset="50%"
                stopColor={horizonColor}
                stopOpacity={isDark ? 0.18 : 0.16}
              />
              <Stop offset="100%" stopColor={horizonColor} stopOpacity={0} />
            </LinearGradient>

            <LinearGradient
              id="helicoEmptyArc"
              x1="42"
              y1="170"
              x2="318"
              y2="154"
              gradientUnits="userSpaceOnUse"
            >
              <Stop offset="0%" stopColor={arcColor} stopOpacity={0} />
              <Stop
                offset="50%"
                stopColor={arcColor}
                stopOpacity={isDark ? 0.24 : 0.22}
              />
              <Stop offset="100%" stopColor={arcColor} stopOpacity={0} />
            </LinearGradient>

            <LinearGradient
              id="helicoEmptyLeft"
              x1="230"
              y1="570"
              x2="460"
              y2="340"
              gradientUnits="userSpaceOnUse"
            >
              <Stop offset="0%" stopColor={leftStops[0]} />
              <Stop offset="48%" stopColor={leftStops[1]} />
              <Stop offset="100%" stopColor={leftStops[2]} />
            </LinearGradient>

            <LinearGradient
              id="helicoEmptyRight"
              x1="420"
              y1="350"
              x2="780"
              y2="620"
              gradientUnits="userSpaceOnUse"
            >
              <Stop offset="0%" stopColor={rightStops[0]} />
              <Stop offset="52%" stopColor={rightStops[1]} />
              <Stop offset="100%" stopColor={rightStops[2]} />
            </LinearGradient>

            <LinearGradient
              id="helicoEmptyPad"
              x1="634"
              y1="694"
              x2="778"
              y2="694"
              gradientUnits="userSpaceOnUse"
            >
              <Stop offset="0%" stopColor={padStops[0]} />
              <Stop offset="100%" stopColor={padStops[1]} />
            </LinearGradient>

            <Mask
              id="helicoEmptyRightMask"
              maskUnits="userSpaceOnUse"
              x="0"
              y="0"
              width="360"
              height="280"
            >
              <Rect x="0" y="0" width="360" height="280" fill="black" />
              <G transform="translate(88, 44) scale(0.185)">
                <Path
                  d={HE1_RIGHT_ARM_D}
                  fill="none"
                  stroke="white"
                  strokeWidth={130}
                  strokeLinecap="round"
                />
                <Path
                  d={HE1_LEFT_ARM_D}
                  fill="none"
                  stroke="black"
                  strokeWidth={168}
                  strokeLinecap="round"
                />
              </G>
            </Mask>
          </Defs>

          {/* L1: Soft ambient halo */}
          <Ellipse cx={180} cy={134} rx={124} ry={82} fill="url(#helicoEmptyHalo)" />

          {/* L2: Fading horizon baseline + rising travel arc */}
          <Path
            d="M 30 172 L 330 172"
            stroke="url(#helicoEmptyHorizon)"
            strokeWidth={0.9}
            fill="none"
          />
          <Path
            d="M 42 204 Q 178 90, 318 154"
            stroke="url(#helicoEmptyArc)"
            strokeWidth={0.95}
            strokeDasharray="3 5"
            fill="none"
          />

          {/* L3: Stepping-stone footprints along the horizon */}
          <Ellipse
            cx={82}
            cy={186}
            rx={7.5}
            ry={2.6}
            fill={stoneFill}
            opacity={0.14}
          />
          <Ellipse
            cx={124}
            cy={178}
            rx={9.5}
            ry={3.3}
            fill={stoneFill}
            opacity={0.22}
          />
          <Ellipse
            cx={278}
            cy={172}
            rx={12.5}
            ry={4.2}
            fill="none"
            stroke={nextStepStroke}
            strokeWidth={1.05}
            strokeDasharray="3 3"
            opacity={isDark ? 0.36 : 0.34}
          />

          {/* L4: Official HE-1 · 叠棱へ silhouette with grounded footprint pad resting on y=172 */}
          <G opacity={mascotOpacity}>
            <G mask="url(#helicoEmptyRightMask)">
              <G transform="translate(88, 44) scale(0.185)">
                <Path
                  d={HE1_RIGHT_ARM_D}
                  fill="none"
                  stroke="url(#helicoEmptyRight)"
                  strokeWidth={130}
                  strokeLinecap="round"
                />
              </G>
            </G>

            <G transform="translate(88, 44) scale(0.185)">
              <Path
                d={HE1_LEFT_ARM_D}
                fill="none"
                stroke="url(#helicoEmptyLeft)"
                strokeWidth={142}
                strokeLinecap="round"
              />
              <G transform="rotate(-18 382 418)">
                <Ellipse cx={358} cy={420} rx={15} ry={21.5} fill={eyeFill} />
                <Ellipse cx={408} cy={420} rx={15} ry={21.5} fill={eyeFill} />
              </G>
              <Ellipse cx={706} cy={694} rx={72} ry={25} fill="url(#helicoEmptyPad)" />
            </G>
          </G>

          {/* L5: Single forward star (strictly <= 1 star per viewport) */}
          <G
            transform="translate(258, 96)"
            opacity={isDark ? 0.72 : 0.46}
          >
            <Path d={STAR_DIAMOND_D} fill={starColor} />
          </G>
        </Svg>
      </Animated.View>
    </View>
  );
}

const TICKET_STUB_D =
  'M 58 60 H 182 A 14 14 0 0 1 196 74 V 88.5 A 7.5 7.5 0 0 0 196 103.5 V 118 A 14 14 0 0 1 182 132 H 58 A 14 14 0 0 1 44 118 V 103.5 A 7.5 7.5 0 0 0 44 88.5 V 74 A 14 14 0 0 1 58 60 Z';

/**
 * Distinct sister scene for MemoriesScreen empty state:
 * "Ticket-Peek Helico (ひょっこり)" — rounded iris head peeks over a clean concert stub,
 * guarding the centered waiting "first star stamp" ring.
 */
export function HelicoMemoriesEmpty() {
  const { isDark } = useSoraTheme();
  const haloOuter = isDark ? '#5B429B' : '#C5D7F4';
  const haloMid = isDark ? '#283354' : '#B8AEFF';
  const baselineColor = isDark ? '#9EB0CE' : '#5C6573';
  const ticketFill = isDark ? '#1A2233' : '#FFFFFF';
  const ticketFillOpacity = isDark ? 0.84 : 0.82;
  const ticketStroke = isDark ? '#435373' : '#131C2B';
  const ticketStrokeOpacity = isDark ? 0.72 : 0.11;
  const tearColor = isDark ? '#9EB0CE' : '#7E8B9E';
  const slotColor = isDark ? '#B8AEFF' : '#5B429B';
  const headStops = isDark
    ? ['#9686E6', '#7663BE', '#5D4AA8']
    : ['#4B3787', '#312362', '#221C45'];
  const padColor = isDark ? '#9EB2E8' : '#8EA4E4';
  const eyeFill = isDark ? '#EDF1F7' : '#F4F7FC';
  const starColor = isDark ? '#D6A54B' : '#5B429B';

  return (
    <View pointerEvents="none" style={styles.memoriesWrap}>
      <Svg
        width={216}
        height={148}
        viewBox="0 0 240 164"
        preserveAspectRatio="xMidYMid meet"
      >
        <Defs>
          <RadialGradient id="helicoMemHalo" cx="50%" cy="54%" r="50%">
            <Stop
              offset="0%"
              stopColor={haloOuter}
              stopOpacity={isDark ? 0.22 : 0.26}
            />
            <Stop
              offset="55%"
              stopColor={haloMid}
              stopOpacity={isDark ? 0.07 : 0.08}
            />
            <Stop offset="100%" stopColor={haloMid} stopOpacity={0} />
          </RadialGradient>

          <LinearGradient
            id="helicoMemLine"
            x1="34"
            y1="150"
            x2="206"
            y2="150"
            gradientUnits="userSpaceOnUse"
          >
            <Stop offset="0%" stopColor={baselineColor} stopOpacity={0} />
            <Stop
              offset="50%"
              stopColor={baselineColor}
              stopOpacity={isDark ? 0.18 : 0.16}
            />
            <Stop offset="100%" stopColor={baselineColor} stopOpacity={0} />
          </LinearGradient>

          <LinearGradient
            id="helicoMemHead"
            x1="84"
            y1="58"
            x2="136"
            y2="30"
            gradientUnits="userSpaceOnUse"
          >
            <Stop offset="0%" stopColor={headStops[0]} />
            <Stop offset="50%" stopColor={headStops[1]} />
            <Stop offset="100%" stopColor={headStops[2]} />
          </LinearGradient>

          <Mask
            id="helicoMemHeadMask"
            maskUnits="userSpaceOnUse"
            x="0"
            y="0"
            width="240"
            height="164"
          >
            <Rect x="0" y="0" width="240" height="164" fill="white" />
            <Path
              d={TICKET_STUB_D}
              fill="black"
              stroke="black"
              strokeWidth={7}
              strokeLinejoin="round"
            />
          </Mask>
        </Defs>

        {/* L1: Soft ambient halo */}
        <Ellipse
          cx={120}
          cy={92}
          rx={94}
          ry={58}
          fill="url(#helicoMemHalo)"
        />

        {/* Grounded horizontal baseline + soft footprint pad (un-tilted for steady gravity) */}
        <Path
          d="M 34 150 L 206 150"
          stroke="url(#helicoMemLine)"
          strokeWidth={0.85}
          fill="none"
        />
        <Ellipse
          cx={120}
          cy={150}
          rx={40}
          ry={3.8}
          fill={padColor}
          opacity={isDark ? 0.24 : 0.22}
        />

        <G transform="rotate(-2.5 120 96)">
          {/* L2: Peeking Helico iris head lifted slightly for relaxed cheek clearance */}
          <G mask="url(#helicoMemHeadMask)" opacity={isDark ? 0.72 : 0.68}>
            <Path
              d="M 94 58.5 Q 112 36.5, 130 58.5"
              stroke="url(#helicoMemHead)"
              strokeWidth={42}
              strokeLinecap="round"
              fill="none"
            />
            <G transform="rotate(-8 112 43.5)">
              <Ellipse cx={104.5} cy={43.5} rx={3.3} ry={4.6} fill={eyeFill} />
              <Ellipse cx={116.5} cy={43.5} rx={3.3} ry={4.6} fill={eyeFill} />
            </G>
          </G>

          {/* L3: Clean symmetrical concert ticket stub */}
          <Path
            d={TICKET_STUB_D}
            fill={ticketFill}
            fillOpacity={ticketFillOpacity}
            stroke={ticketStroke}
            strokeOpacity={ticketStrokeOpacity}
            strokeWidth={1}
          />
          <Path
            d="M 152 68 V 124"
            stroke={tearColor}
            strokeOpacity={isDark ? 0.22 : 0.24}
            strokeWidth={0.85}
            strokeDasharray="3 4"
            fill="none"
          />

          {/* L4: Centered waiting "first star stamp" ring */}
          <Circle
            cx={98}
            cy={96}
            r={16.5}
            fill="none"
            stroke={slotColor}
            strokeWidth={1}
            strokeDasharray="3 3"
            opacity={isDark ? 0.34 : 0.3}
          />
          <G
            transform="translate(98, 96) scale(0.95)"
            opacity={isDark ? 0.74 : 0.48}
          >
            <Path d={STAR_DIAMOND_D} fill={starColor} />
          </G>
        </G>
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  full: {
    width: '100%',
    height: '100%',
  },
  memoriesWrap: {
    width: 216,
    height: 148,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
