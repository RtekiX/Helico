import React from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';
import Svg, {
  Circle,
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
 * Signature 2: Brushed-Silver 8-Point Star (「八芒银星」).
 * Quota rule: max 1 prominent star per screen (max 2 on Annual Poster). Never spam on lists/checklists.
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
        d="M12 1.2 L13.7 8.9 L22.8 12 L13.7 15.1 L12 22.8 L10.3 15.1 L1.2 12 L10.3 8.9 Z"
        fill={strokeOnly ? 'none' : color}
        stroke={strokeOnly ? color : 'none'}
        strokeWidth={strokeOnly ? 1.35 : 0}
      />
      <Path
        d="M17.23 6.77 L13.56 12 L17.23 17.23 L12 13.56 L6.77 17.23 L10.44 12 L6.77 6.77 L12 10.44 Z"
        fill={strokeOnly ? 'none' : color}
        fillOpacity={strokeOnly ? 0 : 0.72}
        stroke={strokeOnly ? color : 'none'}
        strokeWidth={strokeOnly ? 1.0 : 0}
      />
      <Path
        d="M12 9.4 L14.6 12 L12 14.6 L9.4 12 Z"
        fill={centerColor}
      />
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
 * Collectible sterling-silver 8-point Pilgrimage Medallion (replaces generic red `済` stamp).
 */
export function SoraMedallion({
  year = '26',
  size = 54,
  dark = false,
}: SoraMedallionProps) {
  const ring = dark
    ? 'rgba(206, 222, 245, 0.50)'
    : 'rgba(95, 78, 148, 0.36)';
  const inner = dark ? soraAccent.irisLuminous : soraAccent.irisPrimary;
  const numColor = dark ? soraInk.stageIvory : soraInk.cedarInk;
  const label = String(year).slice(-2);

  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
      <Circle cx={32} cy={32} r={29} stroke={ring} strokeWidth={1} />
      <Circle
        cx={32}
        cy={32}
        r={24.5}
        stroke={ring}
        strokeWidth={0.65}
        strokeDasharray="2.5 2.5"
      />
      <Path
        d="M32 6 L34.6 24.4 L58 32 L34.6 39.6 L32 58 L29.4 39.6 L6 32 L29.4 24.4 Z"
        stroke={inner}
        strokeWidth={1.1}
        fill={dark ? 'rgba(158,143,255,0.12)' : 'rgba(95,78,148,0.06)'}
      />
      <Path
        d="M45.43 18.57 L37.37 29.17 L45.43 45.43 L29.17 37.37 L18.57 45.43 L26.63 34.83 L18.57 18.57 L34.83 26.63 Z"
        stroke={ring}
        strokeWidth={0.8}
        fill="none"
      />
      <Circle
        cx={32}
        cy={32}
        r={10.5}
        fill={dark ? '#1B2438' : '#F4F8FD'}
        stroke={inner}
        strokeWidth={0.9}
      />
      <SvgText
        x={32}
        y={35.8}
        textAnchor="middle"
        fontFamily={soraFonts.displayLight}
        fontSize={11.5}
        fill={numColor}
      >
        {label}
      </SvgText>
      <Circle cx={32} cy={11.5} r={1.6} fill={soraSemantics.amber.dot} />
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
