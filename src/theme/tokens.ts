import { TextStyle } from 'react-native';
import {
  mineralCanvas,
  mineralGlaze,
  mineralInk,
  typeScale,
} from '../ui/tokens';

export {
  glassLevels,
  mineralCanvas,
  mineralGlaze,
  mineralInk,
  opticalCanvas,
  opticalInk,
  opticalMotion,
  radii,
  shadows,
  spacing,
  spectral,
  typeScale,
  webGlassFloating,
  webGlassLight,
  webGlassStyle,
  webInputReset,
} from '../ui/tokens';

/** Backwards-compatible semantic map backed by 「矿雾 · Mineral Light v5」 tokens */
export const colors = {
  canvas: mineralCanvas.canvas,
  webShell: mineralCanvas.webShell,
  surface: mineralCanvas.surfacePure,
  surfaceTonal: mineralCanvas.recessedOnSheet,
  surfacePressed: 'rgba(18, 20, 27, 0.08)',

  surfaceGlass: 'rgba(255, 255, 255, 0.84)',
  surfaceGlassBorder: 'transparent',
  surfaceDock: mineralCanvas.dockGlass,
  photoGlassBg: mineralGlaze.mediaSmoked,
  photoGlassLight: mineralGlaze.mediaMist,
  photoGlassBorder: 'transparent',

  hairline: mineralInk.hairline,
  hairlineStrong: mineralInk.hairlineStrong,
  handleBar: mineralCanvas.handleBar,

  ink: mineralInk.primary,
  inkSecondary: mineralInk.secondary,
  inkTertiary: mineralInk.tertiary,
  inkInverse: mineralInk.onDarkPrimary,
  inkOnPhoto: mineralInk.onDarkPrimary,
  inkOnPhotoMuted: mineralInk.onDarkSecondary,

  accent: mineralGlaze.indigoInk,
  accentSoft: mineralGlaze.indigoBg,
  stamp: mineralGlaze.cinnabar,
  stampSoft: mineralGlaze.cinnabarWash,
  liveDot: mineralGlaze.emeraldDot,

  // Low-chroma mineral category colors
  catLive: mineralGlaze.cinnabar,
  catLiveSoft: mineralGlaze.cinnabarWash,
  catExpo: mineralGlaze.indigoInk,
  catExpoSoft: mineralGlaze.indigoBg,
  catExhibition: '#5B597A',
  catExhibitionSoft: '#EAEAF1',
  catPilgrimage: '#42615B',
  catPilgrimageSoft: '#E4ECEA',
  catCafe: mineralGlaze.ochreInk,
  catCafeSoft: mineralGlaze.ochreBg,
  catOther: mineralGlaze.slateInk,
  catOtherSoft: mineralGlaze.slateBg,

  // Unified Mineral Glaze ticket status tokens
  statusLottery: mineralGlaze.ochreInk,
  statusLotterySoft: mineralGlaze.ochreBg,
  statusWon: mineralGlaze.indigoInk,
  statusWonSoft: mineralGlaze.indigoBg,
  statusIssued: mineralGlaze.slateInk,
  statusIssuedSoft: mineralGlaze.slateBg,
  statusNone: mineralInk.placeholder,
  statusNoneSoft: mineralCanvas.recessedOnWhite,

  backdrop: mineralCanvas.backdrop,
} as const;

export const typography: Record<
  | 'pageTitle'
  | 'heroMetric'
  | 'heroTitle'
  | 'cardTitle'
  | 'body'
  | 'meta'
  | 'sectionEyebrow'
  | 'micro',
  TextStyle
> = {
  pageTitle: {
    ...typeScale.display,
    color: mineralInk.primary,
  },
  heroMetric: {
    ...typeScale.display,
    color: mineralInk.primary,
  },
  heroTitle: {
    ...typeScale.heroTitle,
    color: mineralInk.primary,
  },
  cardTitle: {
    ...typeScale.cardTitle,
    color: mineralInk.primary,
  },
  body: {
    ...typeScale.body,
    color: mineralInk.secondary,
  },
  meta: {
    ...typeScale.meta,
    color: mineralInk.secondary,
  },
  sectionEyebrow: {
    ...typeScale.telemetry,
    color: mineralInk.tertiary,
  },
  micro: {
    ...typeScale.telemetry,
    fontSize: 11,
    color: mineralInk.tertiary,
  },
};
