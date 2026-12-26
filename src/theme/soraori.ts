import { Platform, TextStyle, ViewStyle } from 'react-native';

/**
 * 「空織 · Soraori」v7 Design Tokens
 * Distilled directly from the user's #1 photograph of 2026:
 * Clear sunlit sky + cedar shade + brushed sterling silver + woven iris violet + micro autumn glint.
 * Zero warm-beige AI cliché, zero generic red stamp spam, zero loud neon purple.
 */

export const soraCanvas = {
  /** Top-left backlit skylight flare (upper 25–35% crown only) */
  skySunflare: '#F7FAFF',
  /** Low-blue-cast atmospheric base (B - R <= 7, friendly to warm live photos) */
  skyCanvas: '#F4F7FB',
  /** Pure optical white for long-form reading, setlists, and dense photo grids */
  readingPaper: '#FFFFFF',
  /** Gentle sunlit reading tint */
  readingTint: '#FAFBFD',
  /** Soft upper skylight diagonal wash */
  skyHorizon: '#DFECFA',
  /** Clear zenith sky tint (watermarks, subtle map fills) */
  skyAzure: '#7BB0EC',
  /** Subtle warm top-left sun glow */
  sunWarmGlow: 'rgba(255, 250, 236, 0.72)',
  /** Frosted sunlit veil surface (dock, pills, hero utility modules) */
  veilSurface: 'rgba(252, 254, 255, 0.84)',
  /** High-opacity veil for live map SDK overlays */
  veilHigh: 'rgba(252, 254, 255, 0.94)',
  /** Solid opaque sheet base (eliminates translucent header ghost text bleed) */
  sheetSolid: '#F8FBFF',
  sheetBase: '#F2F6FC',
  /** Recessed sky-mist strip (inputs, borderless cover dropzone, transit ribbons) */
  veilRecessed: '#E8EFF8',
  recessedSoft: '#EDF3FB',
  /** Web desktop presentation shell */
  webShell: '#E2E9F2',
  /** Sheet dim backdrop */
  backdrop: 'rgba(20, 28, 44, 0.30)',
  handleBar: 'rgba(29, 41, 47, 0.16)',
  /** Brushed silver specular catch & hairlines */
  silverSpecular: 'rgba(255, 255, 255, 0.94)',
  silverHairline: 'rgba(116, 142, 178, 0.22)',
  silverHairlineStrong: 'rgba(116, 142, 178, 0.34)',
  silverMetallic: '#B8C6D8',
  /** Dock active lens tint */
  dockLens: '#E6EFFA',
} as const;

export const soraInk = {
  /** Primary pine-charcoal ink (contrast >= 11:1 on #FFFFFF / #F4F7FB) */
  cedarInk: '#1D292F',
  /** Secondary legible cool slate (contrast >= 5.5:1) */
  cedarSlate: '#4F606B',
  /** Metadata, eyebrows, weekdays (never body prose) */
  cedarMist: '#7D8E9C',
  /** Disabled / placeholder only */
  placeholder: '#94A3B3',
  /** Deep cedar botanical shadow */
  canopyDeep: '#2E3D39',
  /** On-dark twilight ivory print text */
  stageIvory: '#F7FAFF',
  stageSecondary: 'rgba(232, 241, 252, 0.84)',
  stageTertiary: 'rgba(196, 214, 236, 0.64)',
  stageMuted: 'rgba(184, 198, 216, 0.50)',
} as const;

export const soraAccent = {
  /** Signature woven iris violet (desaturated textile tone, NOT neon/Stripe purple) */
  irisPrimary: '#5F4E94',
  irisPressed: '#4D3D7E',
  /** Luminous violet highlight on twilight dark stages */
  irisLuminous: '#9E8FFF',
  /** Soft textile lilac wash */
  irisWash: '#ECEAF6',
  irisHalo: 'rgba(95, 78, 148, 0.14)',
  /** Primary dark CTA button */
  cedarAction: '#1D292F',
  cedarActionPressed: '#2B3A42',
} as const;

export const soraTwilight = {
  /** Deep twilight clear-sky hero poster & dark annual poster */
  zenith: '#1B2438',
  horizon: '#2A3454',
  deepEdge: '#141B2D',
  /** Mandatory 2-stop sheer gauze scrim over user-uploaded covers */
  tulleTop: 'rgba(24, 29, 46, 0.34)',
  tulleMid: 'rgba(24, 29, 46, 0.18)',
  tulleLow: 'rgba(21, 27, 44, 0.74)',
  tulleBottom: 'rgba(18, 24, 38, 0.94)',
  /** Subtle inner silver filigree hairline on dark posters */
  filigreeFrame: 'rgba(220, 232, 248, 0.18)',
  filigreeStrong: 'rgba(220, 232, 248, 0.32)',
  /** Solid translucent dark button (zero 1px border crutch) */
  mistButton: 'rgba(255, 255, 255, 0.14)',
  mistButtonPressed: 'rgba(255, 255, 255, 0.22)',
  /** Future neutral dark mode reserve (not esports blue!) */
  nightWeaveBase: '#11131C',
  nightWeaveSurface: '#191C28',
} as const;

/**
 * Closed photo-derived mineral semantics (<= 2% chroma budget).
 * Strictly forbids system #FF3B30 / #34C759 / #007AFF.
 */
export const soraSemantics = {
  iris: {
    ink: soraAccent.irisPrimary,
    bg: soraAccent.irisWash,
    dot: soraAccent.irisPrimary,
  },
  pine: {
    ink: '#3F7865',
    bg: '#E9F3EF',
    dot: '#3F7865',
  },
  amber: {
    ink: '#B3873C',
    bg: '#F8F1E3',
    dot: '#D6A54B',
  },
  crimson: {
    ink: '#B84A52',
    bg: '#F9ECEE',
    dot: '#B84A52',
  },
  silver: {
    ink: '#4F606B',
    bg: '#E8EFF8',
    dot: '#8FA2B8',
  },
  zenith: {
    ink: '#3B78C2',
    bg: '#E8F1FA',
    dot: '#3B78C2',
  },
} as const;

export type SoraSemanticTone = Exclude<keyof typeof soraSemantics, 'zenith'>;

/**
 * 3-Voice Crystalline Typography (~260 KB mobile payload total).
 * Mobile weight floor locked at Sora 300Light (NEVER 200ExtraLight!).
 */
export const soraFonts = {
  displayLight: Platform.select({
    web: "'Sora_300Light', 'Zen Kaku Gothic New', 'PingFang SC', 'Hiragino Sans', sans-serif",
    default: 'Sora_300Light',
  }) as string,
  displaySemiBold: Platform.select({
    web: "'Sora_600SemiBold', 'Zen Kaku Gothic New', 'PingFang SC', 'Hiragino Sans', sans-serif",
    default: 'Sora_600SemiBold',
  }) as string,
  uiRegular: Platform.select({
    web: "'Manrope_400Regular', 'Zen Kaku Gothic New', 'PingFang SC', 'Hiragino Sans', 'Microsoft YaHei UI', sans-serif",
    default: 'Manrope_400Regular',
  }) as string,
  uiMedium: Platform.select({
    web: "'Manrope_500Medium', 'Zen Kaku Gothic New', 'PingFang SC', 'Hiragino Sans', 'Microsoft YaHei UI', sans-serif",
    default: 'Manrope_500Medium',
  }) as string,
  uiSemiBold: Platform.select({
    web: "'Manrope_600SemiBold', 'Zen Kaku Gothic New', 'PingFang SC', 'Hiragino Sans', 'Microsoft YaHei UI', sans-serif",
    default: 'Manrope_600SemiBold',
  }) as string,
  monoRegular: Platform.select({
    web: "'IBMPlexMono_400Regular', ui-monospace, SFMono-Regular, Menlo, monospace",
    default: 'IBMPlexMono_400Regular',
  }) as string,
  monoMedium: Platform.select({
    web: "'IBMPlexMono_500Medium', ui-monospace, SFMono-Regular, Menlo, monospace",
    default: 'IBMPlexMono_500Medium',
  }) as string,
  editorialCJK: Platform.select({
    ios: 'Hiragino Sans',
    android: 'sans-serif-light',
    web: "'Zen Kaku Gothic New', 'Hiragino Sans', 'PingFang SC', 'Microsoft YaHei UI', sans-serif",
  }) as string,
} as const;

export const soraType: Record<string, TextStyle> = {
  /** Monumental countdown / year numeral (>= 42px) */
  displayHero: {
    fontFamily: soraFonts.displayLight,
    fontSize: 48,
    lineHeight: 50,
    letterSpacing: -1.8,
    color: soraInk.cedarInk,
    fontVariant: ['tabular-nums'],
  },
  /** Year heading / modal masthead (28–36px) */
  displayYear: {
    fontFamily: soraFonts.displayLight,
    fontSize: 32,
    lineHeight: 36,
    letterSpacing: -1,
    color: soraInk.cedarInk,
    fontVariant: ['tabular-nums'],
  },
  /** Poetic headline (0-state cover) */
  poeticHeadline: {
    fontFamily: soraFonts.editorialCJK,
    fontSize: 28,
    lineHeight: 38,
    fontWeight: '300',
    letterSpacing: 0.5,
    color: soraInk.cedarInk,
  },
  /** Hero concert title / Folio headline */
  stageTitle: {
    fontFamily: soraFonts.displaySemiBold,
    fontSize: 22,
    lineHeight: 29,
    letterSpacing: -0.3,
    color: soraInk.stageIvory,
  },
  /** List event title (CJK capped at 600, 1.42x lineHeight) */
  eventTitle: {
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 15.5,
    lineHeight: 22,
    letterSpacing: 0.05,
    color: soraInk.cedarInk,
  },
  /** Subtle band/tour subtitle */
  eventSubtitle: {
    fontFamily: soraFonts.uiRegular,
    fontSize: 13,
    lineHeight: 18.5,
    color: soraInk.cedarSlate,
  },
  /** Long-form reading prose (1.8x lineHeight) */
  prose: {
    fontFamily: soraFonts.uiRegular,
    fontSize: 15,
    lineHeight: 27,
    letterSpacing: 0.25,
    color: soraInk.cedarInk,
  },
  /** Venue / secondary metadata */
  meta: {
    fontFamily: soraFonts.uiRegular,
    fontSize: 12,
    lineHeight: 17,
    color: soraInk.cedarMist,
  },
  /** Tabular dates / flight codes / coordinates */
  mono: {
    fontFamily: soraFonts.monoMedium,
    fontSize: 12.5,
    lineHeight: 17,
    fontVariant: ['tabular-nums'],
    color: soraInk.cedarSlate,
  },
  monoMicro: {
    fontFamily: soraFonts.monoRegular,
    fontSize: 10.5,
    lineHeight: 14,
    letterSpacing: 0.6,
    fontVariant: ['tabular-nums'],
    color: soraInk.cedarMist,
  },
};

export const soraRadii = {
  micro: 6,
  strip: 12,
  folio: 14,
  card: 16,
  module: 18,
  poster: 26,
  sheet: 30,
  pill: 9999,
} as const;

export const soraShadows: Record<string, ViewStyle> = {
  veilCard: Platform.select<ViewStyle>({
    ios: {
      shadowColor: '#233E66',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.065,
      shadowRadius: 20,
    },
    android: { elevation: 2 },
    web: {
      boxShadow: '0 10px 28px rgba(35, 62, 102, 0.065), inset 0 1px 0 rgba(255, 255, 255, 0.92)',
    } as unknown as ViewStyle,
  })!,
  twilightHero: Platform.select<ViewStyle>({
    ios: {
      shadowColor: '#1B2438',
      shadowOffset: { width: 0, height: 18 },
      shadowOpacity: 0.24,
      shadowRadius: 34,
    },
    android: { elevation: 8 },
    web: {
      boxShadow: '0 22px 48px rgba(27, 36, 56, 0.24)',
    } as unknown as ViewStyle,
  })!,
  dock: Platform.select<ViewStyle>({
    ios: {
      shadowColor: '#233E66',
      shadowOffset: { width: 0, height: 10 },
      shadowOpacity: 0.11,
      shadowRadius: 24,
    },
    android: { elevation: 6 },
    web: {
      boxShadow: '0 14px 32px rgba(35, 62, 102, 0.11), inset 0 1px 0 rgba(255, 255, 255, 0.94)',
    } as unknown as ViewStyle,
  })!,
  coverThumb: Platform.select<ViewStyle>({
    ios: {
      shadowColor: '#1D292F',
      shadowOffset: { width: 0, height: 3 },
      shadowOpacity: 0.12,
      shadowRadius: 8,
    },
    android: { elevation: 2 },
    web: {
      boxShadow: '0 4px 12px rgba(29, 41, 47, 0.12)',
    } as unknown as ViewStyle,
  })!,
};

/**
 * Normalize display copy (typography anti-decay):
 * - Collapses double spaces left by Japanese punctuation (e.g. "一家Dumb Rock!  1st GIG")
 * - Normalizes fullwidth ideographic spaces
 */
export function cleanDisplayCopy(raw: string): string {
  return raw
    .trim()
    .replace(/\u3000/g, ' ')
    .replace(/\s{2,}/g, ' ');
}

export function hasLeadingBracket(raw: string): boolean {
  const t = raw.trimStart();
  return t.startsWith('「') || t.startsWith('『');
}
