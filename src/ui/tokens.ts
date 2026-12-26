import { Platform, TextStyle, ViewStyle } from 'react-native';
import { motion } from '../theme/motion';

/**
 * 「矿雾 · Mineral Light v5」 Design Tokens
 * Borderless tonal luminance ladder + low-chroma mineral glaze icons + single cinnabar seal focal.
 */

export const mineralCanvas = {
  /** Open luminous mineral alabaster canvas (L* ≈ 95.6) */
  canvas: '#F1F3F6',
  webShell: '#E2E5EC',
  /** Tool & Composer sheet base (ΔL* = 6.3 against pure white #FFFFFF controls) */
  sheetBase: '#ECEEF2',
  sheetFrostedWeb: 'rgba(236, 238, 242, 0.84)',
  sheetFrostedIos: 'rgba(236, 238, 242, 0.80)',
  sheetFrostedAndroid: 'rgba(236, 238, 242, 0.94)',
  /** Recessed tonal surfaces (zero border) */
  recessedOnCanvas: '#E2E5EC',
  recessedOnSheet: '#E0E3EB',
  recessedOnWhite: '#EEF0F5',
  /** Pure ceramic elevated surface */
  surfacePure: '#FFFFFF',
  /** Single-point L3 floating Dock glass */
  dockGlass: 'rgba(255, 255, 255, 0.84)',
  dockGlassAndroid: 'rgba(255, 255, 255, 0.94)',
  dockLens: '#E9ECF2',
  /** Non-blurred cool slate backdrop behind sheets */
  backdrop: 'rgba(15, 18, 28, 0.28)',
  handleBar: 'rgba(18, 20, 27, 0.16)',
  /** Subtle sky wash at top of main canvas */
  skyWashStart: 'rgba(214, 228, 248, 0.44)',
  skyWashEnd: 'rgba(241, 243, 246, 0)',
} as const;

export const mineralInk = {
  primary: '#12141B',
  secondary: '#575D6B',
  /** WCAG AA compliant on #FFFFFF (5.1:1) and #F1F3F6 (4.76:1) */
  tertiary: '#666D7C',
  /** Placeholder & disabled controls only */
  placeholder: '#8B92A0',
  hairline: 'rgba(18, 20, 27, 0.055)',
  hairlineStrong: 'rgba(18, 20, 27, 0.11)',

  onDarkPrimary: '#FFFFFF',
  onDarkSecondary: 'rgba(255, 255, 255, 0.86)',
  onDarkTertiary: 'rgba(255, 255, 255, 0.68)',
} as const;

/** Low-chroma mineral glaze palette (Chroma ≤ 0.075) + single cinnabar seal focal */
export const mineralGlaze = {
  // 待抽 · 岩砂褐 (Mineral Ochre)
  ochreBg: '#EAE6DF',
  ochreInk: '#7D6340',
  // 中选 · 靛青釉 (Mineral Indigo)
  indigoBg: '#E2E7F0',
  indigoInk: '#3D5482',
  // 出票 · 月银灰 (Mineral Slate)
  slateBg: '#E5E8EE',
  slateInk: '#5A6170',
  // 唯一仪式焦点 · 朱印泥 (Mineral Cinnabar)
  cinnabar: '#C44336',
  cinnabarPressed: '#A83529',
  cinnabarWash: '#F9EAE8',
  // 克制状态灯
  emeraldDot: '#267D5E',
  // 摄影卡无边框内嵌实透面
  mediaSmoked: 'rgba(14, 17, 26, 0.72)',
  mediaMist: 'rgba(255, 255, 255, 0.16)',
  // 主墨按钮
  obsidianAction: '#12141B',
  obsidianPressed: '#222633',
  // 静态压暗反馈膜（浅底按压）
  pressDarken: 'rgba(18, 20, 27, 0.075)',
  pressLighten: 'rgba(255, 255, 255, 0.16)',
  rowPressWash: 'rgba(18, 20, 27, 0.042)',
} as const;

// Backwards-compatible aliases
export const opticalCanvas = {
  canvas: mineralCanvas.canvas,
  webShell: mineralCanvas.webShell,
  surfacePure: mineralCanvas.surfacePure,
  surfaceSheet: mineralCanvas.sheetBase,
  airGlowCool: mineralCanvas.skyWashStart,
  airGlowWarm: 'rgba(241, 243, 246, 0)',
  backdrop: mineralCanvas.backdrop,
  handleBar: mineralCanvas.handleBar,
} as const;

export const opticalInk = {
  primary: mineralInk.primary,
  secondary: mineralInk.secondary,
  tertiary: mineralInk.tertiary,
  hairline: mineralInk.hairline,
  hairlineStrong: mineralInk.hairlineStrong,
  onDarkPrimary: mineralInk.onDarkPrimary,
  onDarkSecondary: mineralInk.onDarkSecondary,
  onDarkTertiary: mineralInk.onDarkTertiary,
  onDarkWatermark: 'rgba(255, 255, 255, 0.15)',
} as const;

export const spectral = {
  obsidianAction: mineralGlaze.obsidianAction,
  obsidianPressed: mineralGlaze.obsidianPressed,
  obsidianTopRim: 'rgba(255, 255, 255, 0.18)',

  prismCobalt: mineralGlaze.indigoInk,
  prismCobaltWash: mineralGlaze.indigoBg,

  vermilionSeal: mineralGlaze.cinnabar,
  vermilionWash: mineralGlaze.cinnabarWash,
  vermilionGlow: 'rgba(196, 67, 54, 0.28)',

  jadeSignal: mineralGlaze.emeraldDot,
  jadeWash: mineralGlaze.slateBg,
  jadeGlow: 'rgba(38, 125, 94, 0.22)',

  amberDrift: mineralGlaze.ochreInk,
  amberWash: mineralGlaze.ochreBg,

  violetMist: '#5B597A',
  violetWash: '#EAEAF1',

  slateNeutral: mineralGlaze.slateInk,
  slateWash: mineralGlaze.slateBg,

  prismRimColors: [
    'rgba(255, 255, 255, 0.08)',
    'rgba(255, 255, 255, 0.68)',
    'rgba(255, 255, 255, 0.08)',
  ] as const,
  lightSpecularRim: [
    'rgba(255, 255, 255, 0.06)',
    'rgba(255, 255, 255, 0.78)',
    'rgba(255, 255, 255, 0.06)',
  ] as const,
  darkSpecularRim: [
    'rgba(255, 255, 255, 0.04)',
    'rgba(255, 255, 255, 0.22)',
    'rgba(255, 255, 255, 0.04)',
  ] as const,
} as const;

export const glassLevels = {
  recessed: {
    gradient: [mineralCanvas.recessedOnWhite, mineralCanvas.recessedOnWhite] as const,
    border: 'transparent',
    rim: spectral.lightSpecularRim,
  },
  card: {
    gradient: [mineralCanvas.surfacePure, mineralCanvas.surfacePure] as const,
    border: 'transparent',
    rim: spectral.lightSpecularRim,
  },
  floating: {
    gradient: [
      Platform.OS === 'android' ? mineralCanvas.dockGlassAndroid : mineralCanvas.dockGlass,
      Platform.OS === 'android' ? mineralCanvas.dockGlassAndroid : mineralCanvas.dockGlass,
    ] as const,
    border: 'transparent',
    rim: spectral.lightSpecularRim,
  },
  darkGlass: {
    gradient: [mineralGlaze.mediaSmoked, mineralGlaze.mediaSmoked] as const,
    border: 'transparent',
    rim: spectral.darkSpecularRim,
  },
} as const;

export type GlassLevelVariant = keyof typeof glassLevels;

export const spacing = {
  xxs: 4,
  xs: 8,
  sm: 12,
  md: 16,
  page: 20,
  lg: 24,
  xl: 32,
} as const;

export const radii = {
  xs: 8,
  sm: 12,
  md: 16,
  lg: 22,
  xl: 26,
  sheet: 28,
  dock: 28,
  pill: 9999,
} as const;

export const webGlassLight: ViewStyle =
  Platform.OS === 'web'
    ? ({
        backdropFilter: 'blur(22px) saturate(155%)',
        WebkitBackdropFilter: 'blur(22px) saturate(155%)',
      } as unknown as ViewStyle)
    : {};

export const webGlassFloating: ViewStyle =
  Platform.OS === 'web'
    ? ({
        backdropFilter: 'blur(24px) saturate(155%)',
        WebkitBackdropFilter: 'blur(24px) saturate(155%)',
      } as unknown as ViewStyle)
    : {};

export const webGlassStyle: ViewStyle = webGlassLight;

export const webInputReset: TextStyle =
  Platform.OS === 'web'
    ? ({ outlineStyle: 'none', outlineWidth: 0 } as unknown as TextStyle)
    : {};

export const shadows: Record<
  | 'floatingOrb'
  | 'surfaceCard'
  | 'heroCard'
  | 'photoCard'
  | 'floatingDock'
  | 'segmentedThumb'
  | 'obsidianOrb'
  | 'cinnabarSeal',
  ViewStyle
> = {
  floatingOrb:
    Platform.select<ViewStyle>({
      ios: {
        shadowColor: '#0F172A',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.06,
        shadowRadius: 10,
      },
      android: {
        elevation: 2,
        shadowColor: 'rgba(15, 23, 42, 0.22)',
      },
      web: {
        boxShadow:
          '0 3px 12px rgba(15, 23, 42, 0.055), 0 1px 2px rgba(15, 23, 42, 0.03)',
      },
      default: {},
    }) ?? {},
  surfaceCard:
    Platform.select<ViewStyle>({
      ios: {
        shadowColor: '#0F172A',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.045,
        shadowRadius: 16,
      },
      android: {
        elevation: 2,
        shadowColor: 'rgba(15, 23, 42, 0.18)',
      },
      web: {
        boxShadow:
          '0 4px 18px rgba(15, 23, 42, 0.045), 0 1px 2px rgba(15, 23, 42, 0.025)',
      },
      default: {},
    }) ?? {},
  heroCard:
    Platform.select<ViewStyle>({
      ios: {
        shadowColor: '#0F172A',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.11,
        shadowRadius: 24,
      },
      android: {
        elevation: 4,
        shadowColor: 'rgba(15, 23, 42, 0.30)',
      },
      web: {
        boxShadow:
          '0 12px 30px rgba(15, 23, 42, 0.10), 0 2px 6px rgba(15, 23, 42, 0.04)',
      },
      default: {},
    }) ?? {},
  photoCard:
    Platform.select<ViewStyle>({
      ios: {
        shadowColor: '#0F172A',
        shadowOffset: { width: 0, height: 12 },
        shadowOpacity: 0.13,
        shadowRadius: 24,
      },
      android: {
        elevation: 5,
        shadowColor: 'rgba(15, 23, 42, 0.34)',
      },
      web: {
        boxShadow:
          '0 14px 32px rgba(15, 23, 42, 0.12), 0 2px 8px rgba(15, 23, 42, 0.045)',
      },
      default: {},
    }) ?? {},
  floatingDock:
    Platform.select<ViewStyle>({
      ios: {
        shadowColor: '#0F172A',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.09,
        shadowRadius: 24,
      },
      android: {
        elevation: 7,
        shadowColor: 'rgba(15, 23, 42, 0.32)',
      },
      web: {
        boxShadow:
          '0 10px 28px rgba(15, 23, 42, 0.09), 0 2px 6px rgba(15, 23, 42, 0.04)',
      },
      default: {},
    }) ?? {},
  segmentedThumb:
    Platform.select<ViewStyle>({
      ios: {
        shadowColor: '#0F172A',
        shadowOffset: { width: 0, height: 1.5 },
        shadowOpacity: 0.06,
        shadowRadius: 4,
      },
      android: {
        elevation: 1.5,
        shadowColor: 'rgba(15, 23, 42, 0.16)',
      },
      web: {
        boxShadow:
          '0 1px 5px rgba(15, 23, 42, 0.07), 0 0.5px 1px rgba(15, 23, 42, 0.04)',
      },
      default: {},
    }) ?? {},
  obsidianOrb:
    Platform.select<ViewStyle>({
      ios: {
        shadowColor: '#0E121D',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.22,
        shadowRadius: 18,
      },
      android: {
        elevation: 8,
        shadowColor: 'rgba(14, 18, 29, 0.44)',
      },
      web: {
        boxShadow:
          '0 8px 22px rgba(14, 18, 29, 0.22), 0 2px 6px rgba(14, 18, 29, 0.10)',
      },
      default: {},
    }) ?? {},
  cinnabarSeal:
    Platform.select<ViewStyle>({
      ios: {
        shadowColor: '#C44336',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.32,
        shadowRadius: 14,
      },
      android: {
        elevation: 5,
        shadowColor: 'rgba(196, 67, 54, 0.46)',
      },
      web: {
        boxShadow:
          '0 6px 18px rgba(196, 67, 54, 0.30), 0 1px 4px rgba(196, 67, 54, 0.18)',
      },
      default: {},
    }) ?? {},
};

export const typeScale: Record<
  | 'yearHeading'
  | 'display'
  | 'heroTitle'
  | 'cardTitle'
  | 'numericTile'
  | 'body'
  | 'meta'
  | 'telemetry'
  | 'sealGlyph'
  | 'watermark',
  TextStyle
> = {
  yearHeading: {
    fontSize: 24,
    lineHeight: 28,
    fontWeight: '700',
    letterSpacing: -0.6,
    fontVariant: ['tabular-nums'],
  },
  display: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '700',
    letterSpacing: -0.8,
    fontVariant: ['tabular-nums'],
  },
  heroTitle: {
    fontSize: 21,
    lineHeight: 26,
    fontWeight: '700',
    letterSpacing: -0.35,
  },
  cardTitle: {
    fontSize: 15.5,
    lineHeight: 21,
    fontWeight: '600',
    letterSpacing: -0.15,
  },
  numericTile: {
    fontSize: 22,
    lineHeight: 24,
    fontWeight: '700',
    letterSpacing: -0.6,
    fontVariant: ['tabular-nums'],
  },
  body: {
    fontSize: 14,
    lineHeight: 21,
    fontWeight: '400',
    letterSpacing: 0,
  },
  meta: {
    fontSize: 12.5,
    lineHeight: 17,
    fontWeight: '500',
    letterSpacing: 0,
    fontVariant: ['tabular-nums'],
  },
  telemetry: {
    fontSize: 11.5,
    lineHeight: 15,
    fontWeight: '600',
    letterSpacing: 0.7,
    fontVariant: ['tabular-nums'],
  },
  sealGlyph: {
    fontFamily: Platform.select({
      ios: 'Georgia',
      android: 'serif',
      web: 'Georgia, "Songti SC", "Noto Serif SC", serif',
    }),
    fontWeight: '700',
  },
  watermark: {
    fontSize: 52,
    lineHeight: 56,
    fontWeight: '300',
    letterSpacing: -2,
    fontVariant: ['tabular-nums'],
  },
};

/** Delegates directly to src/theme/motion.ts (single physics truth) */
export const opticalMotion = {
  pressScale: motion.pressScale,
  springPressIn: motion.timingMicro,
  springPressOut: motion.springPressOut,
  springLens: motion.springSnappy,
} as const;
