import { ImageSourcePropType } from 'react-native';
import { EventItem } from '../types/event';

export const AMBIENT_CANVAS: ImageSourcePropType = require('../../assets/visuals/ambient-canvas.jpg');

export interface CoverPreset {
  id: string;
  label: string;
  source: ImageSourcePropType;
}

/** 4 timeless, landmark-free Japanese light & paper mood textures */
export const COVER_PRESETS: CoverPreset[] = [
  {
    id: 'twilight',
    label: '暮色',
    source: require('../../assets/visuals/mood-twilight.jpg'),
  },
  {
    id: 'moss',
    label: '静影',
    source: require('../../assets/visuals/mood-moss-shadow.jpg'),
  },
  {
    id: 'mist',
    label: '晴岚',
    source: require('../../assets/visuals/mood-coastal-mist.jpg'),
  },
  {
    id: 'amber',
    label: '微醺',
    source: require('../../assets/visuals/mood-amber-glow.jpg'),
  },
];

const PRESET_MAP: Record<string, ImageSourcePropType> = Object.fromEntries(
  COVER_PRESETS.map((p) => [p.id, p.source])
);

export function resolveEventCoverPresetId(
  event: Pick<EventItem, 'coverPresetId' | 'category'>
): string {
  if (event.coverPresetId && PRESET_MAP[event.coverPresetId]) {
    return event.coverPresetId;
  }
  switch (event.category) {
    case 'live':
      return 'twilight';
    case 'exhibition':
      return 'moss';
    case 'expo':
    case 'flight':
      return 'mist';
    case 'pilgrimage':
    case 'cafe':
    case 'other':
    default:
      return 'amber';
  }
}

export interface EventSurface {
  source: ImageSourcePropType;
  fallbackSource: ImageSourcePropType;
  hasUserPhoto: boolean;
  presetId: string;
}

export function resolveEventSurface(
  event: Pick<EventItem, 'photoUri' | 'coverPresetId' | 'category'>
): EventSurface {
  const presetId = resolveEventCoverPresetId(event);
  const fallbackSource = PRESET_MAP[presetId] ?? PRESET_MAP.twilight;
  if (event.photoUri) {
    return {
      source: { uri: event.photoUri },
      fallbackSource,
      hasUserPhoto: true,
      presetId,
    };
  }
  return {
    source: fallbackSource,
    fallbackSource,
    hasUserPhoto: false,
    presetId,
  };
}

export function resolveEventCover(
  event: Pick<EventItem, 'photoUri' | 'coverPresetId' | 'category'>
): ImageSourcePropType {
  return resolveEventSurface(event).source;
}
