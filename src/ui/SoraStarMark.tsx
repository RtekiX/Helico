import React from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';
import Svg, {
  Circle,
  Line,
  Path,
  Text as SvgText,
} from 'react-native-svg';
import {
  soraAccent,
  soraCanvas,
  soraFonts,
  soraInk,
  soraSemantics,
} from '../theme/soraori';

interface SoraStarMarkProps {
  size?: number;
  color?: string;
  centerColor?: string;
  strokeOnly?: boolean;
  opacity?: number;
}

/**
 * Simplified Signature Mark: Crisp concave 4-point star (「四芒织星」).
 * Optically legible from 10px to 48px without muddy overlapping points.
 */
export function SoraStarMark({
  size = 14,
  color = soraAccent.irisPrimary,
  centerColor = soraSemantics.amber.dot,
  strokeOnly = false,
  opacity = 1,
}: SoraStarMarkProps) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      opacity={opacity}
    >
      <Path
        d="M12 2.2 Q12.7 11.3 21.8 12 Q12.7 12.7 12 21.8 Q11.3 12.7 2.2 12 Q11.3 11.3 12 2.2 Z"
        fill={strokeOnly ? 'none' : color}
        stroke={strokeOnly ? color : 'none'}
        strokeWidth={strokeOnly ? 1.6 : 0}
        strokeLinejoin="round"
      />
      {size >= 18 && !strokeOnly ? (
        <Path
          d="M12 9.6 L14.4 12 L12 14.4 L9.6 12 Z"
          fill={centerColor}
        />
      ) : null}
    </Svg>
  );
}

interface SoraDiamondRuleProps {
  dark?: boolean;
  style?: ViewStyle;
}

/**
 * Brushed-silver hairline broken by a single 5px diamond node (── ◇ ──).
 */
export function SoraDiamondRule({ dark = false, style }: SoraDiamondRuleProps) {
  const lineColor = dark
    ? 'rgba(206, 222, 245, 0.16)'
    : soraCanvas.silverHairline;
  const diaBorder = dark ? soraAccent.irisLuminous : soraAccent.irisPrimary;
  return (
    <View style={[styles.ruleRow, style]}>
      <View style={[styles.ruleLine, { backgroundColor: lineColor }]} />
      <View
        style={[
          styles.ruleDiamond,
          {
            borderColor: diaBorder,
            backgroundColor: dark ? '#1B2438' : soraCanvas.skySunflare,
          },
        ]}
      />
      <View style={[styles.ruleLine, { backgroundColor: lineColor }]} />
    </View>
  );
}

interface SoraMedallionProps {
  year?: string | number;
  size?: number;
  dark?: boolean;
}

/**
 * Minimalist fine-art circular colophon stamp:
 * 1 thin circle + 4 subtle cardinal ticks + Sora 300Light year + 1 tiny 4-point star at 12 o'clock.
 */
export function SoraMedallion({
  year = '26',
  size = 54,
  dark = false,
}: SoraMedallionProps) {
  const ring = dark
    ? 'rgba(206, 222, 245, 0.44)'
    : 'rgba(79, 96, 107, 0.30)';
  const star = dark ? soraAccent.irisLuminous : soraAccent.irisPrimary;
  const numColor = dark ? soraInk.stageIvory : soraInk.cedarInk;
  const rawStr = String(year).trim();
  const label = /^\d{2,4}$/.test(rawStr) ? `'${rawStr.slice(-2)}` : rawStr.slice(0, 3);

  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
      <Circle cx={32} cy={32} r={26} stroke={ring} strokeWidth={1.1} />
      {/* Cardinal ticks (skip 12 o'clock where the tiny 4-point star sits) */}
      <Line x1={55} y1={32} x2={58} y2={32} stroke={ring} strokeWidth={1.1} strokeLinecap="round" />
      <Line x1={32} y1={55} x2={32} y2={58} stroke={ring} strokeWidth={1.1} strokeLinecap="round" />
      <Line x1={6} y1={32} x2={9} y2={32} stroke={ring} strokeWidth={1.1} strokeLinecap="round" />
      {/* Single clean 4-point star at 12 o'clock */}
      <Path
        d="M32 3.2 Q32.4 6.2 35.4 6.6 Q32.4 7.0 32 10.0 Q31.6 7.0 28.6 6.6 Q31.6 6.2 32 3.2 Z"
        fill={star}
      />
      <SvgText
        x={32}
        y={38}
        textAnchor="middle"
        fontFamily={soraFonts.displayLight}
        fontSize={20}
        letterSpacing={-0.6}
        fill={numColor}
      >
        {label}
      </SvgText>
    </Svg>
  );
}

const styles = StyleSheet.create({
  ruleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  ruleLine: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
  },
  ruleDiamond: {
    width: 5.5,
    height: 5.5,
    transform: [{ rotate: '45deg' }],
    borderWidth: 1,
  },
});
