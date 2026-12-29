import React, { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path, Polygon, Rect } from 'react-native-svg';
import { USE_NATIVE_DRIVER, motion, useReducedMotion } from '../theme/motion';
import { useSoraTheme } from '../theme/v8/ThemeContext';

export type AppIconName =
  | 'plan'
  | 'memories'
  | 'map'
  | 'plus'
  | 'filter'
  | 'search'
  | 'more'
  | 'close'
  | 'chevron-right'
  | 'chevron-down'
  | 'chevron-up'
  | 'live'
  | 'expo'
  | 'exhibition'
  | 'pilgrimage'
  | 'cafe'
  | 'flight'
  | 'other'
  | 'external-link'
  | 'navigate'
  | 'check-circle'
  | 'check'
  | 'ticket'
  | 'copy'
  | 'duplicate'
  | 'edit'
  | 'sparkle'
  | 'calendar'
  | 'clock'
  | 'location'
  | 'note'
  | 'camera'
  | 'trash'
  | 'download'
  | 'refresh'
  | 'all'
  | 'photo'
  | 'paste'
  | 'sun'
  | 'moon'
  | 'expand'
  | 'share'
  | 'photo-plus'
  | 'restore'
  | 'globe'
  | 'x-logo'
  | 'status-lottery'
  | 'status-won'
  | 'status-issued'
  | 'deck'
  | 'scroll';

interface AppIconProps {
  name: AppIconName;
  size?: number;
  color?: string;
  duotoneColor?: string;
  active?: boolean;
  /** @deprecated kept for transitional compatibility; halo blobs are removed in Mineral Light v5 */
  glow?: boolean;
  /** @deprecated kept for transitional compatibility */
  glowColor?: string;
  animatePop?: boolean;
}

/**
 * 「矿雾 · Mineral Light v5」 Mineral Duotone SVG Icon Library
 * - Strict 24×24 viewBox (20×20 optical safe zone)
 * - Single uniform stroke weight: 1.85px (1.95px active), round caps & joins
 * - Unified 16% translucent inner duotone fill (zero muddy blobs, zero solid/thin mismatch)
 */
function renderGlyph(
  name: AppIconName,
  color: string,
  fill: string,
  fillOpacity: number,
  strokeWidth: number
) {
  const sp = {
    stroke: color,
    strokeWidth,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    fill: 'none',
  };

  switch (name) {
    case 'status-lottery':
      return (
        <>
          <Line x1="6.5" y1="4.5" x2="17.5" y2="4.5" {...sp} />
          <Line x1="6.5" y1="19.5" x2="17.5" y2="19.5" {...sp} />
          {/* Lower sand translucent duotone fill */}
          <Path
            d="M8 19.5v-2.2c0-1.6 1.7-3 4-4.2 2.3 1.2 4 2.6 4 4.2v2.2z"
            fill={fill}
            fillOpacity={Math.max(fillOpacity, 0.2)}
          />
          <Path
            d="M8 4.5v2.3c0 2 1.8 3.6 4 5.2 2.2-1.6 4-3.2 4-5.2V4.5"
            {...sp}
          />
          <Path
            d="M8 19.5v-2.3c0-2 1.8-3.6 4-5.2 2.2 1.6 4 3.2 4 5.2v2.3"
            {...sp}
          />
          <Circle cx="12" cy="14.9" r="0.9" fill={color} />
        </>
      );
    case 'status-won':
      return (
        <>
          <Path
            d="M3.8 8.8a2 2 0 0 1 2-2h12.4a2 2 0 0 1 2 2v1.3a1.9 1.9 0 0 0 0 3.8v1.3a2 2 0 0 1-2 2H5.8a2 2 0 0 1-2-2v-1.3a1.9 1.9 0 0 0 0-3.8V8.8z"
            fill={fill}
            fillOpacity={Math.max(fillOpacity, 0.16)}
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinejoin="round"
          />
          <Line
            x1="14"
            y1="9.2"
            x2="14"
            y2="14.8"
            {...sp}
            strokeDasharray="1.8 2.2"
          />
        </>
      );
    case 'status-issued':
      return (
        <>
          <Circle
            cx="12"
            cy="12"
            r="8"
            fill={fill}
            fillOpacity={Math.max(fillOpacity, 0.14)}
            stroke={color}
            strokeWidth={strokeWidth}
          />
          <Path d="M8.6 12.1l2.3 2.3 4.5-4.6" {...sp} />
        </>
      );
    case 'plan':
    case 'calendar':
      return (
        <>
          <Rect
            x="3.8"
            y="5.6"
            width="16.4"
            height="14.6"
            rx="3.8"
            fill={fill}
            fillOpacity={fillOpacity}
            stroke={color}
            strokeWidth={strokeWidth}
          />
          <Line x1="3.8" y1="10.1" x2="20.2" y2="10.1" {...sp} />
          <Line x1="8.2" y1="3.6" x2="8.2" y2="6.8" {...sp} />
          <Line x1="15.8" y1="3.6" x2="15.8" y2="6.8" {...sp} />
          <Circle cx="8.8" cy="14.6" r="1.15" fill={color} />
          <Circle cx="12.6" cy="14.6" r="1.15" fill={color} opacity={0.42} />
        </>
      );
    case 'memories':
      return (
        <>
          {/* Clean Ticket-Bookmark silhouette with a single 4-point star punch — orthogonal to Plan calendar */}
          <Path
            d="M6.2 4.2h11.6a1.8 1.8 0 0 1 1.8 1.8v14.0l-7.6-4.1-7.6 4.1V6a1.8 1.8 0 0 1 1.8-1.8Z"
            fill={fill}
            fillOpacity={fillOpacity > 0 ? Math.max(fillOpacity, 0.16) : 0}
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinejoin="round"
          />
          <Path
            d="M12 7.6Q12.3 9.7 14.4 10Q12.3 10.3 12 12.4Q11.7 10.3 9.6 10Q11.7 9.7 12 7.6Z"
            fill={fillOpacity > 0 ? '#D6A54B' : color}
          />
        </>
      );
    case 'map':
      return (
        <>
          <Polygon
            points="3.5,6.8 9.2,4.8 9.2,17.2 3.5,19.2"
            fill={fill}
            fillOpacity={fillOpacity}
          />
          <Polygon
            points="14.8,6.8 20.5,4.8 20.5,17.2 14.8,19.2"
            fill={fill}
            fillOpacity={fillOpacity}
          />
          <Polygon
            points="9.2,4.8 14.8,6.8 14.8,19.2 9.2,17.2"
            fill={fill}
            fillOpacity={Math.min(fillOpacity * 1.55, 0.3)}
          />
          <Path
            d="M3.5 6.8L9.2 4.8L14.8 6.8L20.5 4.8V17.2L14.8 19.2L9.2 17.2L3.5 19.2V6.8Z"
            {...sp}
          />
          <Line
            x1="9.2"
            y1="4.8"
            x2="9.2"
            y2="17.2"
            {...sp}
            strokeWidth={strokeWidth * 0.9}
          />
          <Line
            x1="14.8"
            y1="6.8"
            x2="14.8"
            y2="19.2"
            {...sp}
            strokeWidth={strokeWidth * 0.9}
          />
          <Circle cx="12" cy="12.2" r="1.15" fill={color} />
        </>
      );
    case 'photo':
      return (
        <>
          <Rect
            x="3.8"
            y="4.8"
            width="16.4"
            height="14.4"
            rx="3.8"
            fill={fill}
            fillOpacity={fillOpacity}
            stroke={color}
            strokeWidth={strokeWidth}
          />
          <Circle
            cx="9"
            cy="9.6"
            r="1.7"
            fill={fill}
            fillOpacity={0.22}
            stroke={color}
            strokeWidth={strokeWidth}
          />
          <Path
            d="M4.6 16.4l4.4-4a1.4 1.4 0 0 1 1.9 0l2.5 2.2 2-1.7a1.2 1.2 0 0 1 1.6 0l2.2 2"
            {...sp}
          />
        </>
      );
    case 'x-logo':
      return (
        <Path
          d="M17.9 4.2h2.7l-5.9 6.7 6.9 9.1h-5.4l-4.2-5.6-4.9 5.6H4.4l6.3-7.2L4.1 4.2h5.5l3.8 5.1 4.5-5.1zm-.9 14.2h1.5L8.7 5.7H7.1l9.9 12.7z"
          fill={color}
          stroke="none"
        />
      );
    case 'globe':
      return (
        <>
          <Circle cx="12" cy="12" r="8.2" {...sp} />
          <Path d="M12 3.8c2.2 2.3 3.4 5.1 3.4 8.2s-1.2 5.9-3.4 8.2c-2.2-2.3-3.4-5.1-3.4-8.2S9.8 6.1 12 3.8z" {...sp} strokeWidth={strokeWidth * 0.85} />
          <Line x1="4.1" y1="12" x2="19.9" y2="12" {...sp} strokeWidth={strokeWidth * 0.85} />
        </>
      );
    case 'photo-plus':
      return (
        <>
          <Path
            d="M14.2 4.8H7.6a3.8 3.8 0 0 0-3.8 3.8v6.8a3.8 3.8 0 0 0 3.8 3.8h6.8a3.8 3.8 0 0 0 3.8-3.8v-4.2"
            {...sp}
          />
          <Circle
            cx="9"
            cy="9.8"
            r="1.55"
            fill={fill}
            fillOpacity={0.22}
            stroke={color}
            strokeWidth={strokeWidth}
          />
          <Path
            d="M4.6 16.4l4.1-3.7a1.3 1.3 0 0 1 1.8 0l2.2 1.9 1.8-1.5a1.2 1.2 0 0 1 1.6 0l1.9 1.7"
            {...sp}
          />
          <Line x1="18.2" y1="3.4" x2="18.2" y2="8.2" {...sp} />
          <Line x1="15.8" y1="5.8" x2="20.6" y2="5.8" {...sp} />
        </>
      );
    case 'sun':
      return (
        <>
          <Circle
            cx="12"
            cy="12"
            r="4.2"
            fill={fill}
            fillOpacity={fillOpacity}
            stroke={color}
            strokeWidth={strokeWidth}
          />
          <Line x1="12" y1="3.2" x2="12" y2="5.2" {...sp} />
          <Line x1="12" y1="18.8" x2="12" y2="20.8" {...sp} />
          <Line x1="3.2" y1="12" x2="5.2" y2="12" {...sp} />
          <Line x1="18.8" y1="12" x2="20.8" y2="12" {...sp} />
          <Line x1="5.8" y1="5.8" x2="7.2" y2="7.2" {...sp} />
          <Line x1="16.8" y1="16.8" x2="18.2" y2="18.2" {...sp} />
          <Line x1="18.2" y1="5.8" x2="16.8" y2="7.2" {...sp} />
          <Line x1="7.2" y1="16.8" x2="5.8" y2="18.2" {...sp} />
        </>
      );
    case 'moon':
      return (
        <Path
          d="M19.2 14.5A7.6 7.6 0 0 1 9.5 4.8a7.8 7.8 0 1 0 9.7 9.7z"
          fill={fill}
          fillOpacity={Math.max(fillOpacity, 0.14)}
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinejoin="round"
        />
      );
    case 'expand':
      return (
        <>
          <Path d="M14.5 4.8h4.7v4.7" {...sp} />
          <Line x1="19" y1="5" x2="13.8" y2="10.2" {...sp} />
          <Path d="M9.5 19.2H4.8v-4.7" {...sp} />
          <Line x1="5" y1="19" x2="10.2" y2="13.8" {...sp} />
        </>
      );
    case 'share':
      return (
        <>
          <Path d="M12 4.2v10.2" {...sp} />
          <Path d="M8.4 7.6L12 4l3.6 3.6" {...sp} />
          <Path
            d="M5.6 12.2v5.4a2.2 2.2 0 0 0 2.2 2.2h8.4a2.2 2.2 0 0 0 2.2-2.2v-5.4"
            {...sp}
          />
        </>
      );
    case 'restore':
      return (
        <>
          <Path d="M6.4 8.2A7.4 7.4 0 1 1 4.9 14.4" {...sp} />
          <Path d="M5.4 4.6v4h4" {...sp} />
        </>
      );
    case 'paste':
      return (
        <>
          <Rect
            x="5.4"
            y="5.6"
            width="13.2"
            height="14.4"
            rx="2.8"
            fill={fill}
            fillOpacity={fillOpacity}
            stroke={color}
            strokeWidth={strokeWidth}
          />
          <Rect
            x="8.8"
            y="3.6"
            width="6.4"
            height="3.2"
            rx="1.4"
            fill={fill}
            fillOpacity={0.2}
            stroke={color}
            strokeWidth={strokeWidth}
          />
          <Line x1="8.8" y1="11.2" x2="15.2" y2="11.2" {...sp} />
          <Line x1="8.8" y1="14.8" x2="13.2" y2="14.8" {...sp} />
        </>
      );
    case 'plus':
      return (
        <>
          <Line x1="12" y1="5.2" x2="12" y2="18.8" {...sp} />
          <Line x1="5.2" y1="12" x2="18.8" y2="12" {...sp} />
        </>
      );
    case 'filter':
      return (
        <>
          <Line x1="4" y1="7.8" x2="20" y2="7.8" {...sp} />
          <Line x1="4" y1="16.2" x2="20" y2="16.2" {...sp} />
          <Circle
            cx="9.2"
            cy="7.8"
            r="2.3"
            fill={fill}
            fillOpacity={Math.max(fillOpacity, 0.14)}
            stroke={color}
            strokeWidth={strokeWidth}
          />
          <Circle
            cx="14.8"
            cy="16.2"
            r="2.3"
            fill={fill}
            fillOpacity={Math.max(fillOpacity, 0.14)}
            stroke={color}
            strokeWidth={strokeWidth}
          />
        </>
      );
    case 'search':
      return (
        <>
          <Circle
            cx="11"
            cy="11"
            r="6.2"
            fill={fill}
            fillOpacity={fillOpacity}
            stroke={color}
            strokeWidth={strokeWidth}
          />
          <Line x1="15.7" y1="15.7" x2="19.8" y2="19.8" {...sp} />
        </>
      );
    case 'more':
      return (
        <>
          <Circle cx="6.2" cy="12" r="1.4" fill={color} />
          <Circle cx="12" cy="12" r="1.4" fill={color} />
          <Circle cx="17.8" cy="12" r="1.4" fill={color} />
        </>
      );
    case 'close':
      return (
        <>
          <Line x1="6.8" y1="6.8" x2="17.2" y2="17.2" {...sp} />
          <Line x1="17.2" y1="6.8" x2="6.8" y2="17.2" {...sp} />
        </>
      );
    case 'chevron-right':
      return <Path d="M9.6 6.6L15 12l-5.4 5.4" {...sp} />;
    case 'chevron-down':
      return <Path d="M6.6 9.6L12 15l5.4-5.4" {...sp} />;
    case 'chevron-up':
      return <Path d="M6.6 14.4L12 9l5.4 5.4" {...sp} />;
    case 'live':
      return (
        <>
          <Circle cx="12" cy="12" r="7.2" fill={fill} fillOpacity={fillOpacity} />
          <Path d="M9.2 16.8V7.4l8.8-2v9.6" {...sp} />
          <Circle
            cx="7.1"
            cy="16.8"
            r="2.1"
            fill={fill}
            fillOpacity={0.22}
            stroke={color}
            strokeWidth={strokeWidth}
          />
          <Circle
            cx="15.9"
            cy="15"
            r="2.1"
            fill={fill}
            fillOpacity={0.22}
            stroke={color}
            strokeWidth={strokeWidth}
          />
        </>
      );
    case 'expo':
      return (
        <>
          <Rect x="4.2" y="4.2" width="6.4" height="6.4" rx="2" fill={fill} fillOpacity={fillOpacity} stroke={color} strokeWidth={strokeWidth} />
          <Rect x="13.4" y="4.2" width="6.4" height="6.4" rx="2" fill={fill} fillOpacity={fillOpacity * 0.7} stroke={color} strokeWidth={strokeWidth} />
          <Rect x="4.2" y="13.4" width="6.4" height="6.4" rx="2" fill={fill} fillOpacity={fillOpacity * 0.7} stroke={color} strokeWidth={strokeWidth} />
          <Rect x="13.4" y="13.4" width="6.4" height="6.4" rx="2" fill={fill} fillOpacity={fillOpacity} stroke={color} strokeWidth={strokeWidth} />
        </>
      );
    case 'exhibition':
      return (
        <>
          <Rect x="3.8" y="4.8" width="16.4" height="14.4" rx="3.4" fill={fill} fillOpacity={fillOpacity} stroke={color} strokeWidth={strokeWidth} />
          <Polygon points="8,15.4 11.4,10.2 14.4,13.4 16.4,11.2 18.4,15.4" fill={fill} fillOpacity={fillOpacity} stroke={color} strokeWidth={strokeWidth} strokeLinejoin="round" />
          <Circle cx="8.6" cy="9" r="1.3" fill={color} />
        </>
      );
    case 'pilgrimage':
      return (
        <>
          <Circle cx="12" cy="12" r="8" fill={fill} fillOpacity={fillOpacity} stroke={color} strokeWidth={strokeWidth} />
          <Polygon points="15.3,8.7 13.4,13.4 8.7,15.3 10.6,10.6" fill={fill} fillOpacity={0.22} stroke={color} strokeWidth={strokeWidth} strokeLinejoin="round" />
        </>
      );
    case 'cafe':
      return (
        <>
          <Path d="M4.8 9.6h11.2v5.4a4.4 4.4 0 0 1-4.4 4.4H9.2a4.4 4.4 0 0 1-4.4-4.4V9.6z" fill={fill} fillOpacity={fillOpacity} stroke={color} strokeWidth={strokeWidth} />
          <Path d="M16 10.9h1.9a2.4 2.4 0 0 1 0 4.8H16" {...sp} />
          <Line x1="8.2" y1="4.8" x2="8.2" y2="7" {...sp} />
          <Line x1="12" y1="4.2" x2="12" y2="7" {...sp} />
        </>
      );
    case 'other':
      return (
        <Path
          d="M12 4l2.1 5.2 5.5.5-4.2 3.6 1.3 5.5L12 16l-4.7 2.8 1.3-5.5-4.2-3.6 5.5-.5L12 4z"
          fill={fill}
          fillOpacity={fillOpacity}
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinejoin="round"
        />
      );
    case 'all':
      return (
        <>
          <Circle cx="8" cy="8" r="2.5" fill={fill} fillOpacity={fillOpacity} stroke={color} strokeWidth={strokeWidth} />
          <Circle cx="16" cy="8" r="2.5" fill={fill} fillOpacity={fillOpacity * 0.7} stroke={color} strokeWidth={strokeWidth} />
          <Circle cx="8" cy="16" r="2.5" fill={fill} fillOpacity={fillOpacity * 0.7} stroke={color} strokeWidth={strokeWidth} />
          <Circle cx="16" cy="16" r="2.5" fill={fill} fillOpacity={fillOpacity} stroke={color} strokeWidth={strokeWidth} />
        </>
      );
    case 'navigate':
      return (
        <Polygon
          points="19.2,4.8 11.4,19.4 10.1,13.9 4.6,12.6"
          fill={fill}
          fillOpacity={Math.max(fillOpacity, 0.16)}
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinejoin="round"
        />
      );
    case 'check-circle':
      return (
        <>
          <Circle cx="12" cy="12" r="8" fill={fill} fillOpacity={fillOpacity} stroke={color} strokeWidth={strokeWidth} />
          <Path d="M8.6 12.1l2.3 2.3 4.5-4.6" {...sp} />
        </>
      );
    case 'check':
      return <Path d="M5.6 12.6l4.2 4.2 8.6-9" {...sp} />;
    case 'ticket':
      return (
        <>
          <Path
            d="M3.8 8.8a2 2 0 0 1 2-2h12.4a2 2 0 0 1 2 2v1.3a1.9 1.9 0 0 0 0 3.8v1.3a2 2 0 0 1-2 2H5.8a2 2 0 0 1-2-2v-1.3a1.9 1.9 0 0 0 0-3.8V8.8z"
            fill={fill}
            fillOpacity={fillOpacity}
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinejoin="round"
          />
          <Line x1="14" y1="9.2" x2="14" y2="14.8" {...sp} strokeDasharray="1.8 2.2" />
        </>
      );
    case 'copy':
      return (
        <>
          <Rect x="8.6" y="8.6" width="10.8" height="10.8" rx="2.6" fill={fill} fillOpacity={fillOpacity} stroke={color} strokeWidth={strokeWidth} />
          <Path d="M5.6 15.2H5.2a1.4 1.4 0 0 1-1.4-1.4V6.2A2.4 2.4 0 0 1 6.2 3.8h7.6a1.4 1.4 0 0 1 1.4 1.4v.4" {...sp} />
        </>
      );
    case 'duplicate':
      return (
        <>
          <Rect x="8.2" y="8.2" width="11.6" height="11.6" rx="2.8" fill={fill} fillOpacity={fillOpacity} stroke={color} strokeWidth={strokeWidth} />
          <Path d="M5.6 14.4V6.6A2.4 2.4 0 0 1 8 4.2h7.8" {...sp} />
          <Line x1="14" y1="11.6" x2="14" y2="16.4" {...sp} />
          <Line x1="11.6" y1="14" x2="16.4" y2="14" {...sp} />
        </>
      );
    case 'edit':
      return (
        <>
          <Path d="M4.8 19.2h4l10-10a2 2 0 0 0-2.8-2.8l-10 10-1.2 2.8z" fill={fill} fillOpacity={fillOpacity} stroke={color} strokeWidth={strokeWidth} strokeLinejoin="round" />
          <Line x1="14.5" y1="7.8" x2="17.2" y2="10.5" {...sp} />
        </>
      );
    case 'sparkle':
      return (
        <>
          <Path
            d="M12 3.6c.6 4 3.2 6.8 7.2 7.6-4 .8-6.6 3.6-7.2 7.6-.6-4-3.2-6.8-7.2-7.6 4-.8 6.6-3.6 7.2-7.6z"
            fill={fill}
            fillOpacity={Math.max(fillOpacity, 0.16)}
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinejoin="round"
          />
          <Circle cx="18" cy="6" r="1.15" fill={color} opacity={0.65} />
        </>
      );
    case 'clock':
      return (
        <>
          <Circle cx="12" cy="12" r="8" fill={fill} fillOpacity={fillOpacity} stroke={color} strokeWidth={strokeWidth} />
          <Path d="M12 7.6v4.6l2.9 1.7" {...sp} />
        </>
      );
    case 'location':
      return (
        <>
          <Path
            d="M12 20.2s6.2-5.4 6.2-10a6.2 6.2 0 0 0-12.4 0c0 4.6 6.2 10 6.2 10z"
            fill={fill}
            fillOpacity={fillOpacity}
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinejoin="round"
          />
          <Circle cx="12" cy="10.1" r="2.1" fill={fill} fillOpacity={0.22} stroke={color} strokeWidth={strokeWidth} />
        </>
      );
    case 'note':
      return (
        <>
          <Rect x="5.2" y="3.8" width="13.6" height="16.4" rx="2.8" fill={fill} fillOpacity={fillOpacity} stroke={color} strokeWidth={strokeWidth} />
          <Line x1="8.6" y1="8.8" x2="15.4" y2="8.8" {...sp} />
          <Line x1="8.6" y1="12.4" x2="15.4" y2="12.4" {...sp} />
          <Line x1="8.6" y1="16" x2="12.4" y2="16" {...sp} />
        </>
      );
    case 'camera':
      return (
        <>
          <Path
            d="M4.2 9.2A2.4 2.4 0 0 1 6.6 6.8h1.5l1.2-1.9h5.4l1.2 1.9h1.5a2.4 2.4 0 0 1 2.4 2.4v8a2.4 2.4 0 0 1-2.4 2.4H6.6a2.4 2.4 0 0 1-2.4-2.4v-8z"
            fill={fill}
            fillOpacity={fillOpacity}
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinejoin="round"
          />
          <Circle cx="12" cy="13" r="3" fill={fill} fillOpacity={0.22} stroke={color} strokeWidth={strokeWidth} />
        </>
      );
    case 'trash':
      return (
        <>
          <Path d="M6.6 7.2h10.8l-.8 11.4a2 2 0 0 1-2 1.8H9.4a2 2 0 0 1-2-1.8L6.6 7.2z" fill={fill} fillOpacity={fillOpacity} stroke={color} strokeWidth={strokeWidth} strokeLinejoin="round" />
          <Line x1="4.6" y1="7.2" x2="19.4" y2="7.2" {...sp} />
          <Path d="M9.6 7.2V5.4a1.4 1.4 0 0 1 1.4-1.4h2a1.4 1.4 0 0 1 1.4 1.4v1.8" {...sp} />
        </>
      );
    case 'download':
      return (
        <>
          <Path d="M12 4.8v9.8" {...sp} />
          <Path d="M8.4 11.2L12 14.8l3.6-3.6" {...sp} />
          <Path d="M5.2 17.4v.8a1.6 1.6 0 0 0 1.6 1.6h10.4a1.6 1.6 0 0 0 1.6-1.6v-.8" {...sp} />
        </>
      );
    case 'refresh':
      return (
        <>
          <Path d="M19 11a7 7 0 0 0-12.4-3.4L5 9" {...sp} />
          <Path d="M5 5.2V9h3.8" {...sp} />
          <Path d="M5 13a7 7 0 0 0 12.4 3.4L19 15" {...sp} />
          <Path d="M19 18.8V15h-3.8" {...sp} />
        </>
      );
    case 'flight':
      return (
        <>
          <Path
            d="M17.8 19.2L16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"
            fill={fill}
            fillOpacity={Math.max(fillOpacity, 0.18)}
            stroke={color}
            strokeWidth={strokeWidth - 0.15}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      );
    case 'deck':
      return (
        <>
          <Rect
            x="4"
            y="4.5"
            width="12"
            height="15"
            rx="2.2"
            fill={fill}
            fillOpacity={fillOpacity}
            stroke={color}
            strokeWidth={strokeWidth}
          />
          <Path
            d="M16 7.5 H18.2 A1.8 1.8 0 0 1 20 9.3 V18.2 A1.8 1.8 0 0 1 18.2 20 H10"
            {...sp}
          />
        </>
      );
    case 'scroll':
      return (
        <>
          <Rect
            x="6.5"
            y="3"
            width="11"
            height="18"
            rx="2.2"
            fill={fill}
            fillOpacity={fillOpacity}
            stroke={color}
            strokeWidth={strokeWidth}
          />
          <Line x1="9.5" y1="8" x2="14.5" y2="8" {...sp} />
          <Line x1="9.5" y1="12" x2="14.5" y2="12" {...sp} />
          <Line x1="9.5" y1="16" x2="13" y2="16" {...sp} />
        </>
      );
    case 'external-link':
      return (
        <>
          <Path
            d="M14 5h5v5"
            {...sp}
          />
          <Line x1="10.2" y1="13.8" x2="19" y2="5" {...sp} />
          <Path
            d="M18.2 13.4v3.4a2 2 0 0 1-2 2H7.2a2 2 0 0 1-2-2V7.8a2 2 0 0 1 2-2h3.4"
            fill={fill}
            fillOpacity={fillOpacity}
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      );
  }
}

export function AppIcon({
  name,
  size = 20,
  color,
  duotoneColor,
  active = false,
  animatePop = false,
}: AppIconProps) {
  const { theme } = useSoraTheme();
  const resolvedColor = color ?? theme.color.text.primary;
  const reduced = useReducedMotion();
  const popScale = useRef(new Animated.Value(1)).current;
  const prevActive = useRef(active);

  useEffect(() => {
    if (animatePop && active && !prevActive.current && !reduced) {
      popScale.setValue(0.86);
      Animated.spring(popScale, {
        toValue: 1,
        ...motion.springPressOut,
      }).start();
    }
    prevActive.current = active;
  }, [active, animatePop, popScale, reduced]);

  const fillOpacity = active ? 0.18 : 0.08;
  const strokeWidth = active ? 1.95 : 1.85;
  const fill = duotoneColor ?? resolvedColor;
  void fill;

  return (
    <Animated.View
      style={[
        styles.wrap,
        { width: size, height: size },
        animatePop && !reduced ? { transform: [{ scale: popScale }] } : null,
      ]}
    >
      <Svg width={size} height={size} viewBox="0 0 24 24">
        {renderGlyph(name, resolvedColor, duotoneColor ?? resolvedColor, fillOpacity, strokeWidth)}
      </Svg>
    </Animated.View>
  );
}

interface MorphIconProps {
  from: AppIconName;
  to: AppIconName;
  morphed: boolean;
  size?: number;
  fromColor?: string;
  toColor?: string;
}

export function MorphIcon({
  from,
  to,
  morphed,
  size = 16,
  fromColor,
  toColor,
}: MorphIconProps) {
  const { theme } = useSoraTheme();
  const resolvedFrom = fromColor ?? theme.color.text.tertiary;
  const resolvedTo = toColor ?? theme.color.semantic.success;
  const reduced = useReducedMotion();
  const progress = useRef(new Animated.Value(morphed ? 1 : 0)).current;

  useEffect(() => {
    if (reduced) {
      progress.setValue(morphed ? 1 : 0);
      return;
    }
    Animated.timing(progress, {
      toValue: morphed ? 1 : 0,
      duration: motion.timingMicro.duration,
      easing: motion.timingMicro.easing,
      useNativeDriver: USE_NATIVE_DRIVER,
    }).start();
  }, [morphed, progress, reduced]);

  const fromScale = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0.72],
  });
  const fromOpacity = progress.interpolate({
    inputRange: [0, 0.5],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  });
  const toScale = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0.72, 1],
  });
  const toOpacity = progress.interpolate({
    inputRange: [0.35, 1],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });

  return (
    <View style={[styles.wrap, { width: size, height: size }]}>
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          styles.center,
          { opacity: fromOpacity, transform: reduced ? [] : [{ scale: fromScale }] },
        ]}
      >
        <AppIcon name={from} size={size} color={resolvedFrom} />
      </Animated.View>
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          styles.center,
          { opacity: toOpacity, transform: reduced ? [] : [{ scale: toScale }] },
        ]}
      >
        <AppIcon name={to} size={size} color={resolvedTo} active />
      </Animated.View>
    </View>
  );
}

interface RatchetIconProps {
  name: AppIconName;
  color: string;
  size?: number;
  active?: boolean;
}

/**
 * Coaxial ±8px vertical mechanical ratchet swap (150ms total) for status discs.
 */
export function RatchetIcon({
  name,
  color,
  size = 16,
  active = true,
}: RatchetIconProps) {
  const reduced = useReducedMotion();
  const [current, setCurrent] = useState({ name, color });
  const [outgoing, setOutgoing] = useState<{ name: AppIconName; color: string } | null>(null);

  const inY = useRef(new Animated.Value(0)).current;
  const inOpacity = useRef(new Animated.Value(1)).current;
  const inScale = useRef(new Animated.Value(1)).current;
  const outY = useRef(new Animated.Value(0)).current;
  const outOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (name === current.name && color === current.color) return;
    if (reduced) {
      setCurrent({ name, color });
      setOutgoing(null);
      return;
    }

    setOutgoing(current);
    setCurrent({ name, color });

    outY.setValue(0);
    outOpacity.setValue(1);
    inY.setValue(8);
    inOpacity.setValue(0);
    inScale.setValue(0.8);

    Animated.parallel([
      Animated.timing(outY, {
        toValue: -8,
        duration: 75,
        easing: motion.timingExit.easing,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
      Animated.timing(outOpacity, {
        toValue: 0,
        duration: 75,
        easing: motion.timingExit.easing,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
      Animated.spring(inY, {
        toValue: 0,
        delay: 30,
        ...motion.springPressOut,
      }),
      Animated.timing(inOpacity, {
        toValue: 1,
        delay: 30,
        duration: 110,
        easing: motion.timingMicro.easing,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
      Animated.spring(inScale, {
        toValue: 1,
        delay: 30,
        ...motion.springPressOut,
      }),
    ]).start(({ finished }) => {
      if (finished) setOutgoing(null);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name, color, reduced]);

  return (
    <View style={[styles.ratchetViewport, { width: size + 6, height: size + 6 }]}>
      {outgoing ? (
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            styles.center,
            {
              opacity: outOpacity,
              transform: [{ translateY: outY }],
            },
          ]}
        >
          <AppIcon name={outgoing.name} size={size} color={outgoing.color} active={active} />
        </Animated.View>
      ) : null}
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          styles.center,
          {
            opacity: inOpacity,
            transform: reduced ? [] : [{ translateY: inY }, { scale: inScale }],
          },
        ]}
      >
        <AppIcon name={current.name} size={size} color={current.color} active={active} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  ratchetViewport: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    position: 'relative',
  },
});
