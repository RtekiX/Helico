import { Platform, TextStyle, ViewStyle } from 'react-native';
import { motion } from '../theme/motion';

/**
 * 「矿雾 · Mineral Light v5」 Design Tokens
 * Borderless tonal luminance ladder + low-chroma mineral glaze icons + single cinnabar seal focal.
 */

export const mineralCanvas = {
  /** Open luminous Soraori clear-sky atmospheric canvas */
  canvas: '#F4F7FB',
  webShell: '#E2E9F2',
  /** Solid opaque sheet base (eliminates translucent header ghost text bleed) */
  sheetBase: '#F8FBFF',
  sheetFrostedWeb: '#F8FBFF',
  sheetFrostedIos: '#F8FBFF',
  sheetFrostedAndroid: '#F8FBFF',
  /** Recessed sky-mist tonal surfaces (zero border) */
  recessedOnCanvas: '#E8EFF8',
  recessedOnSheet: '#EDF3FB',
  recessedOnWhite: '#EEF3FA',
  /** Pure optical reading paper surface */
  surfacePure: '#FFFFFF',
  /** Frosted sunlit veil floating Dock glass */
  dockGlass: 'rgba(252, 254, 255, 0.86)',
  dockGlassAndroid: 'rgba(252, 254, 255, 0.95)',
  dockLens: '#E6EFFA',
  /** Non-blurred twilight slate backdrop behind sheets */
  backdrop: 'rgba(20, 28, 44, 0.30)',
  handleBar: 'rgba(29, 41, 47, 0.16)',
  /** Subtle skylight crown wash at top of main canvas */
  skyWashStart: 'rgba(223, 236, 250, 0.56)',
  skyWashEnd: 'rgba(244, 247, 251, 0)',
} as const;

export const mineralInk = {
  primary: '#1D292F',
  secondary: '#4F606B',
  /** Accessible cool slate-mist for metadata */
  tertiary: '#6C7D8D',
  /** Placeholder & disabled controls only */
  placeholder: '#94A3B3',
  hairline: 'rgba(116, 142, 178, 0.16)',
  hairlineStrong: 'rgba(116, 142, 178, 0.28)',

  onDarkPrimary: '#F7FAFF',
  onDarkSecondary: 'rgba(232, 241, 252, 0.86)',
  onDarkTertiary: 'rgba(196, 214, 236, 0.68)',
} as const;

/** Soraori photo-derived mineral palette (Chroma disciplined, zero neon / zero red spam) */
export const mineralGlaze = {
  // 漏光金 · Autumn Amber
  ochreBg: '#F8F1E3',
  ochreInk: '#9C7330',
  // 鸢尾织紫 · Iris Weave
  indigoBg: '#ECEAF6',
  indigoInk: '#5F4E94',
  // 拉丝银 · Brushed Silver Slate
  slateBg: '#E8EFF8',
  slateInk: '#4F606B',
  // 冷莓暗绯（仅删除/延误/报错，禁用番茄红）
  cinnabar: '#B84A52',
  cinnabarPressed: '#9E3B42',
  cinnabarWash: '#F9ECEE',
  // 日本杉松青（成功/展会/巡礼）
  emeraldDot: '#3F7865',
  // 星纱黑透
  mediaSmoked: 'rgba(24, 29, 46, 0.74)',
  mediaMist: 'rgba(255, 255, 255, 0.16)',
  // 主杉墨按钮
  obsidianAction: '#1D292F',
  obsidianPressed: '#2B3A42',
  // 静态压暗反馈膜（浅底按压）
  pressDarken: 'rgba(29, 41, 47, 0.065)',
  pressLighten: 'rgba(255, 255, 255, 0.16)',
  rowPressWash: 'rgba(116, 142, 178, 0.09)',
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
