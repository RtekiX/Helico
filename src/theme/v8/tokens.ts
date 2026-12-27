import { Platform, TextStyle, ViewStyle } from 'react-native';

/**
 * 「Soraori v8.1.0 · 晴空碑影 (Sky & Stele)」
 * Single source of truth for FlashGuide design tokens.
 * Canonical spec: soraori_v8_tokens.json (content-agnostic abstract scale + orthogonal modifiers).
 */

export type SoraThemeMode = 'light' | 'dark';
export type SoraThemePreference = 'system' | 'light' | 'dark';

export type TypeStep =
  | 'display.xl'
  | 'display.lg'
  | 'heading.lg'
  | 'heading.sm'
  | 'title.md'
  | 'body.md'
  | 'label.md'
  | 'label.sm';

export type TypeVoice = 'display' | 'ui' | 'mono';
export type TypeWeight = 'light' | 'regular' | 'strong';
export type TypeNumeral = 'tabular' | 'proportional';
export type TypeLeading = 'default' | 'tight';

export const soraFonts = {
  displayLight: Platform.select({
    web: "'Sora_300Light', 'Zen Kaku Gothic New', 'PingFang SC', 'Hiragino Sans', sans-serif",
    default: 'Sora_300Light',
  }) as string,
  displayRegular: Platform.select({
    web: "'Sora_400Regular', 'Zen Kaku Gothic New', 'PingFang SC', 'Hiragino Sans', sans-serif",
    default: 'Sora_400Regular',
  }) as string,
  displaySemiBold: Platform.select({
    web: "'Sora_600SemiBold', 'Zen Kaku Gothic New', 'PingFang SC', 'Hiragino Sans', sans-serif",
    default: 'Sora_600SemiBold',
  }) as string,
  uiRegular: Platform.select({
    web: "'Manrope_400Regular', 'Zen Kaku Gothic New', 'PingFang SC', 'Hiragino Sans', 'Microsoft YaHei UI', sans-serif",
    default: 'Manrope_400Regular',
  }) as string,
  uiSemiBold: Platform.select({
    web: "'Manrope_600SemiBold', 'Zen Kaku Gothic New', 'PingFang SC', 'Hiragino Sans', 'Microsoft YaHei UI', sans-serif",
    default: 'Manrope_600SemiBold',
  }) as string,
  monoRegular: Platform.select({
    web: "'IBMPlexMono_400Regular', ui-monospace, SFMono-Regular, Menlo, monospace",
    default: 'IBMPlexMono_400Regular',
  }) as string,
  monoSemiBold: Platform.select({
    web: "'IBMPlexMono_600SemiBold', ui-monospace, SFMono-Regular, Menlo, monospace",
    default: 'IBMPlexMono_600SemiBold',
  }) as string,
} as const;

export const soraTypeSteps: Record<
  TypeStep,
  {
    size: number;
    leadingDefault: number;
    leadingTight: number;
    trackingEm: number;
    cjkTrackingEm: number;
  }
> = {
  'display.xl': { size: 64, leadingDefault: 68, leadingTight: 64, trackingEm: -0.03, cjkTrackingEm: 0 },
  'display.lg': { size: 52, leadingDefault: 56, leadingTight: 52, trackingEm: -0.025, cjkTrackingEm: 0 },
  'heading.lg': { size: 28, leadingDefault: 34, leadingTight: 31, trackingEm: -0.02, cjkTrackingEm: 0 },
  'heading.sm': { size: 20, leadingDefault: 25, leadingTight: 23, trackingEm: -0.01, cjkTrackingEm: 0 },
  'title.md': { size: 17, leadingDefault: 23, leadingTight: 21, trackingEm: -0.01, cjkTrackingEm: 0 },
  'body.md': { size: 14, leadingDefault: 20, leadingTight: 17, trackingEm: 0, cjkTrackingEm: 0 },
  'label.md': { size: 12, leadingDefault: 18, leadingTight: 16, trackingEm: 0, cjkTrackingEm: 0 },
  'label.sm': { size: 11, leadingDefault: 15, leadingTight: 13.5, trackingEm: 0.06, cjkTrackingEm: 0 },
};

export const soraSpacing = {
  xs: 4,
  sm: 10,
  md: 12,
  lg: 20,
  margin: 16,
  // Structural compatibility aliases pointing to frozen spacing values
  xxs: 4,
  page: 20,
  xl: 20,
} as const;

export const soraRadius = {
  sm: 10,
  md: 14,
  lg: 24,
  xl: 27,
  full: 999,
} as const;

export interface SoraColorPalette {
  bg: {
    surface: {
      base: string;
      elevated: string;
      ambientWashTop: string;
      ambientWashBottom: string;
    };
    layer: {
      raisedAlpha: string;
      raisedSolid: string;
      recessed: string;
    };
    glass: {
      broadAlpha: string;
      broadSolid: string;
      denseAlpha: string;
      denseSolid: string;
    };
    scrim: {
      flat: string;
      gradientStops: readonly [string, string, string];
    };
    action: {
      strong: string;
      subtle: string;
      subtlePressed: string;
    };
  };
  text: {
    primary: string;
    secondary: string;
    tertiary: string;
    onPrimary: string;
    disabled: string;
    ghost: string;
    ornament: string;
    link: string;
  };
  border: {
    edge: {
      creaseBottom: string;
      specularTop: string;
      specularTopStrong: string;
    };
    state: {
      focus: string;
      error: string;
    };
    accent: {
      solid: string;
      muted: string;
    };
    stroke: {
      strong: string;
    };
  };
  divider: {
    hairline: {
      subtle: string;
      strong: string;
      placeholder: string;
    };
    cap: {
      strong: string;
    };
  };
  semantic: {
    accent: string;
    accentSoft: string;
    success: string;
    warning: string;
    danger: string;
  };
  icon: {
    muted: string;
    ornament: string;
  };
}

export interface SoraExtensions {
  calendar: {
    sat: string;
    sun: string;
  };
  geoMap: {
    sea: string;
    land: string;
    coastline: string;
    dotVisited: string;
    dotUpcoming: string;
    dotRing: string;
    routeArc: string;
  };
  publication: {
    surface: string;
  };
}

export interface SoraShadowSet {
  none: ViewStyle;
  drop: {
    sm: ViewStyle;
    md: ViewStyle;
  };
  rise: {
    md: ViewStyle;
  };
}

export interface SoraBlurSet {
  none: { intensity: number; css: string };
  glass: {
    dense: { intensity: number; tint: 'light' | 'dark'; css: string };
    broad: { intensity: number; tint: 'light' | 'dark'; css: string };
  };
}

/** Fixed dark twilight surface constants for media covers & twilight stage posters */
export const soraFixedStage = {
  base: '#131822',
  horizon: '#20293D',
  deepEdge: '#0E131C',
  inkPrimary: '#EDF1F7',
  inkSecondary: '#CBD3E0',
  inkTertiary: '#B9C3D2',
  accentLuminous: '#D6C6FE',
  hairline: 'rgba(218, 235, 255, 0.16)',
  hairlineStrong: 'rgba(218, 235, 255, 0.30)',
  overlayBtn: 'rgba(255, 255, 255, 0.14)',
  overlayBtnPressed: 'rgba(255, 255, 255, 0.22)',
  scrimTop: 'rgba(14, 19, 29, 0.36)',
  scrimMid: 'rgba(14, 19, 29, 0.18)',
  scrimLow: 'rgba(14, 19, 29, 0.72)',
  scrimBottom: 'rgba(14, 19, 29, 0.92)',
} as const;

const LIGHT_COLORS: SoraColorPalette = {
  bg: {
    surface: {
      base: '#E2E7EE',
      elevated: '#F9FBFD',
      ambientWashTop: 'rgba(169, 198, 232, 0.28)',
      ambientWashBottom: 'rgba(226, 231, 238, 0)',
    },
    layer: {
      raisedAlpha: 'rgba(15, 22, 35, 0.055)',
      raisedSolid: '#ECEEF1',
      recessed: '#D7DEE8',
    },
    glass: {
      broadAlpha: 'rgba(244, 247, 251, 0.94)',
      broadSolid: '#F4F7FB',
      denseAlpha: 'rgba(249, 251, 253, 0.88)',
      denseSolid: 'rgba(249, 251, 253, 0.96)',
    },
    scrim: {
      flat: 'rgba(15, 23, 42, 0.44)',
      gradientStops: [
        'rgba(14, 19, 29, 0)',
        'rgba(14, 19, 29, 0.35)',
        'rgba(14, 19, 29, 0.72)',
      ],
    },
    action: {
      strong: '#141821',
      subtle: '#ECEEF1',
      subtlePressed: '#D4DAE2',
    },
  },
  text: {
    primary: '#141821',
    secondary: '#464E5C',
    tertiary: '#5C6573',
    onPrimary: '#F9FBFD',
    disabled: '#8E9AA8',
    ghost: '#B4BCC8',
    ornament: '#C1C8D2',
    link: '#3569B0',
  },
  border: {
    edge: {
      creaseBottom: 'rgba(19, 28, 43, 0.11)',
      specularTop: 'transparent',
      specularTopStrong: 'rgba(255, 255, 255, 0.88)',
    },
    state: {
      focus: '#5B429B',
      error: '#9B2C42',
    },
    accent: {
      solid: '#5B429B',
      muted: 'rgba(91, 66, 155, 0.55)',
    },
    stroke: {
      strong: '#464E5C',
    },
  },
  divider: {
    hairline: {
      subtle: 'rgba(19, 28, 43, 0.08)',
      strong: 'rgba(19, 28, 43, 0.14)',
      placeholder: 'rgba(19, 28, 43, 0.16)',
    },
    cap: {
      strong: '#141821',
    },
  },
  semantic: {
    accent: '#5B429B',
    accentSoft: 'rgba(91, 66, 155, 0.10)',
    success: '#246153',
    warning: '#944816',
    danger: '#9B2C42',
  },
  icon: {
    muted: '#5C6573',
    ornament: '#8B97A8',
  },
};

const DARK_COLORS: SoraColorPalette = {
  bg: {
    surface: {
      base: '#131822',
      elevated: '#1C2331',
      ambientWashTop: 'rgba(84, 114, 166, 0.16)',
      ambientWashBottom: 'rgba(19, 24, 34, 0)',
    },
    layer: {
      raisedAlpha: 'rgba(218, 235, 255, 0.07)',
      raisedSolid: '#293140',
      recessed: '#0E131C',
    },
    glass: {
      broadAlpha: 'rgba(22, 28, 40, 0.94)',
      broadSolid: '#161C28',
      denseAlpha: 'rgba(28, 35, 49, 0.86)',
      denseSolid: 'rgba(28, 35, 49, 0.96)',
    },
    scrim: {
      flat: 'rgba(6, 9, 15, 0.66)',
      gradientStops: [
        'rgba(14, 19, 29, 0)',
        'rgba(14, 19, 29, 0.35)',
        'rgba(14, 19, 29, 0.72)',
      ],
    },
    action: {
      strong: '#CBD3E0',
      subtle: '#293140',
      subtlePressed: '#353F52',
    },
  },
  text: {
    primary: '#EDF1F7',
    secondary: '#CBD3E0',
    tertiary: '#B9C3D2',
    onPrimary: '#131822',
    disabled: '#657185',
    ghost: 'rgba(182, 206, 240, 0.14)',
    ornament: '#657185',
    link: '#9BC8FD',
  },
  border: {
    edge: {
      creaseBottom: 'transparent',
      specularTop: 'rgba(218, 235, 255, 0.14)',
      specularTopStrong: 'rgba(218, 235, 255, 0.18)',
    },
    state: {
      focus: '#D6C6FE',
      error: '#F7ACBA',
    },
    accent: {
      solid: '#D6C6FE',
      muted: 'rgba(214, 198, 254, 0.48)',
    },
    stroke: {
      strong: '#9BA6B6',
    },
  },
  divider: {
    hairline: {
      subtle: 'rgba(218, 235, 255, 0.08)',
      strong: 'rgba(218, 235, 255, 0.14)',
      placeholder: 'rgba(218, 235, 255, 0.18)',
    },
    cap: {
      strong: '#CBD3E0',
    },
  },
  semantic: {
    accent: '#D6C6FE',
    accentSoft: 'rgba(214, 198, 254, 0.14)',
    success: '#93D7C7',
    warning: '#F7B98D',
    danger: '#F7ACBA',
  },
  icon: {
    muted: '#9BA6B6',
    ornament: '#D6C6FE',
  },
};

const LIGHT_EXTENSIONS: SoraExtensions = {
  calendar: {
    sat: '#3869AB',
    sun: '#A44256',
  },
  geoMap: {
    sea: '#D8E2ED',
    land: '#EEF2F6',
    coastline: '#B9C8DC',
    dotVisited: '#5B429B',
    dotUpcoming: '#944816',
    dotRing: 'rgba(91, 66, 155, 0.22)',
    routeArc: 'rgba(70, 78, 92, 0.36)',
  },
  publication: {
    surface: '#F4F6F9',
  },
};

const DARK_EXTENSIONS: SoraExtensions = {
  calendar: {
    sat: '#82B8FF',
    sun: '#F6B0BE',
  },
  geoMap: {
    sea: '#111926',
    land: '#1E2738',
    coastline: '#3C4A66',
    dotVisited: '#D6C6FE',
    dotUpcoming: '#F7B98D',
    dotRing: 'rgba(214, 198, 254, 0.26)',
    routeArc: 'rgba(185, 195, 210, 0.30)',
  },
  publication: {
    surface: '#161D2B',
  },
};

const SHADOW_NONE: ViewStyle =
  Platform.select<ViewStyle>({
    ios: { shadowOpacity: 0, shadowRadius: 0, shadowOffset: { width: 0, height: 0 } },
    android: { elevation: 0 },
    web: { boxShadow: 'none' } as unknown as ViewStyle,
    default: {},
  }) ?? {};

const LIGHT_SHADOWS: SoraShadowSet = {
  none: SHADOW_NONE,
  drop: {
    sm:
      Platform.select<ViewStyle>({
        ios: {
          shadowColor: '#131822',
          shadowOpacity: 0.11,
          shadowRadius: 14,
          shadowOffset: { width: 0, height: 6 },
        },
        android: { elevation: 4, shadowColor: '#131822' },
        web: {
          boxShadow: '0 6px 18px rgba(19, 24, 34, 0.11), 0 1px 4px rgba(19, 24, 34, 0.06)',
        } as unknown as ViewStyle,
        default: {},
      }) ?? {},
    md:
      Platform.select<ViewStyle>({
        ios: {
          shadowColor: '#131822',
          shadowOpacity: 0.14,
          shadowRadius: 16,
          shadowOffset: { width: 0, height: 8 },
        },
        android: { elevation: 8, shadowColor: '#131822' },
        web: {
          boxShadow: '0 10px 26px rgba(19, 24, 34, 0.14), 0 2px 6px rgba(19, 24, 34, 0.07)',
        } as unknown as ViewStyle,
        default: {},
      }) ?? {},
  },
  rise: {
    md:
      Platform.select<ViewStyle>({
        ios: {
          shadowColor: '#131822',
          shadowOpacity: 0.12,
          shadowRadius: 18,
          shadowOffset: { width: 0, height: -6 },
        },
        android: { elevation: 8, shadowColor: '#131822' },
        web: {
          boxShadow: '0 -8px 24px rgba(19, 24, 34, 0.12)',
        } as unknown as ViewStyle,
        default: {},
      }) ?? {},
  },
};

const DARK_SHADOWS: SoraShadowSet = {
  none: SHADOW_NONE,
  drop: {
    sm:
      Platform.select<ViewStyle>({
        ios: {
          shadowColor: '#05080F',
          shadowOpacity: 0.48,
          shadowRadius: 12,
          shadowOffset: { width: 0, height: 6 },
        },
        android: { elevation: 4, shadowColor: '#05080F' },
        web: {
          boxShadow: '0 6px 16px rgba(5, 8, 15, 0.48), 0 1px 3px rgba(5, 8, 15, 0.32)',
        } as unknown as ViewStyle,
        default: {},
      }) ?? {},
    md:
      Platform.select<ViewStyle>({
        ios: {
          shadowColor: '#05080F',
          shadowOpacity: 0.54,
          shadowRadius: 14,
          shadowOffset: { width: 0, height: 8 },
        },
        android: { elevation: 8, shadowColor: '#05080F' },
        web: {
          boxShadow: '0 10px 20px rgba(5, 8, 15, 0.54), 0 2px 5px rgba(5, 8, 15, 0.34)',
        } as unknown as ViewStyle,
        default: {},
      }) ?? {},
  },
  rise: {
    md:
      Platform.select<ViewStyle>({
        ios: {
          shadowColor: '#05080F',
          shadowOpacity: 0.52,
          shadowRadius: 16,
          shadowOffset: { width: 0, height: -6 },
        },
        android: { elevation: 8, shadowColor: '#05080F' },
        web: {
          boxShadow: '0 -8px 18px rgba(5, 8, 15, 0.52)',
        } as unknown as ViewStyle,
        default: {},
      }) ?? {},
  },
};

const LIGHT_BLURS: SoraBlurSet = {
  none: { intensity: 0, css: 'none' },
  glass: {
    dense: { intensity: 24, tint: 'light', css: 'blur(16px) saturate(135%)' },
    broad: { intensity: 28, tint: 'light', css: 'blur(20px) saturate(125%)' },
  },
};

const DARK_BLURS: SoraBlurSet = {
  none: { intensity: 0, css: 'none' },
  glass: {
    dense: { intensity: 30, tint: 'dark', css: 'blur(18px) saturate(130%)' },
    broad: { intensity: 34, tint: 'dark', css: 'blur(22px) saturate(120%)' },
  },
};

export interface SoraTheme {
  mode: SoraThemeMode;
  isDark: boolean;
  color: SoraColorPalette;
  shadow: SoraShadowSet;
  blur: SoraBlurSet;
  extensions: SoraExtensions;
  spacing: typeof soraSpacing;
  radius: typeof soraRadius;
  fonts: typeof soraFonts;
  semanticSoft: {
    accent: string;
    success: string;
    warning: string;
    danger: string;
  };
}

export const soraLightTheme: SoraTheme = {
  mode: 'light',
  isDark: false,
  color: LIGHT_COLORS,
  shadow: LIGHT_SHADOWS,
  blur: LIGHT_BLURS,
  extensions: LIGHT_EXTENSIONS,
  spacing: soraSpacing,
  radius: soraRadius,
  fonts: soraFonts,
  semanticSoft: {
    accent: 'rgba(91, 66, 155, 0.10)',
    success: 'rgba(36, 97, 83, 0.10)',
    warning: 'rgba(148, 72, 22, 0.10)',
    danger: 'rgba(155, 44, 66, 0.10)',
  },
};

export const soraDarkTheme: SoraTheme = {
  mode: 'dark',
  isDark: true,
  color: DARK_COLORS,
  shadow: DARK_SHADOWS,
  blur: DARK_BLURS,
  extensions: DARK_EXTENSIONS,
  spacing: soraSpacing,
  radius: soraRadius,
  fonts: soraFonts,
  semanticSoft: {
    accent: 'rgba(214, 198, 254, 0.14)',
    success: 'rgba(147, 215, 199, 0.14)',
    warning: 'rgba(247, 185, 141, 0.14)',
    danger: 'rgba(247, 172, 186, 0.14)',
  },
};

/**
 * Resolve content-agnostic Soraori v8.1.0 typography modifiers onto one of the 8 closed steps.
 * Enforces:
 * - Zero 500 weight (UI/Mono strictly 400 or 600)
 * - Weight 300 (light) restricted to Display voice at >= 52pt
 * - Tight or default leading from canonical table
 */
export function resolveTypeStyle(
  step: TypeStep,
  opts: {
    voice?: TypeVoice;
    weight?: TypeWeight;
    numeral?: TypeNumeral;
    leading?: TypeLeading;
    isDark?: boolean;
  } = {}
): TextStyle {
  const def = soraTypeSteps[step];
  const voice: TypeVoice = opts.voice ?? (step.startsWith('display') ? 'display' : 'ui');
  const rawWeight: TypeWeight = opts.weight ?? 'regular';
  const weight: TypeWeight =
    rawWeight === 'light' && !(voice === 'display' && def.size >= 52 && opts.isDark)
      ? 'regular'
      : rawWeight;

  let fontFamily = soraFonts.uiRegular;
  if (voice === 'display') {
    fontFamily =
      weight === 'light'
        ? soraFonts.displayLight
        : weight === 'strong'
          ? soraFonts.displaySemiBold
          : soraFonts.displayRegular;
  } else if (voice === 'mono') {
    fontFamily = weight === 'strong' ? soraFonts.monoSemiBold : soraFonts.monoRegular;
  } else {
    fontFamily = weight === 'strong' ? soraFonts.uiSemiBold : soraFonts.uiRegular;
  }

  const lineHeight = opts.leading === 'tight' ? def.leadingTight : def.leadingDefault;
  const letterSpacing = Number((def.size * def.trackingEm).toFixed(2));

  return {
    fontFamily,
    fontSize: def.size,
    lineHeight,
    letterSpacing,
    fontVariant: opts.numeral === 'tabular' ? ['tabular-nums'] : undefined,
  };
}

export const webInputReset: TextStyle =
  Platform.OS === 'web'
    ? ({ outlineStyle: 'none', outlineWidth: 0 } as unknown as TextStyle)
    : {};

export const noOutline: ViewStyle =
  Platform.OS === 'web'
    ? ({ outlineStyle: 'none' } as unknown as ViewStyle)
    : {};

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
