import React from 'react';
import { Text, TextProps, TextStyle } from 'react-native';
import {
  cleanDisplayCopy,
  hasLeadingBracket,
  soraInk,
  soraType,
} from '../theme/soraori';

export type SoraTextVariant =
  | 'displayHero'
  | 'displayYear'
  | 'poeticHeadline'
  | 'stageTitle'
  | 'eventTitle'
  | 'eventSubtitle'
  | 'prose'
  | 'meta'
  | 'mono'
  | 'monoMicro';

interface SoraTextProps extends TextProps {
  variant?: SoraTextVariant;
  tone?: 'primary' | 'slate' | 'mist' | 'stage' | 'stageSub' | 'iris';
  /** Automatically cleans double spaces & applies optical left-hang for leading 「 / 『 */
  editorialClean?: boolean;
}

const TONE_MAP: Record<NonNullable<SoraTextProps['tone']>, string> = {
  primary: soraInk.cedarInk,
  slate: soraInk.cedarSlate,
  mist: soraInk.cedarMist,
  stage: soraInk.stageIvory,
  stageSub: soraInk.stageSecondary,
  iris: '#5F4E94',
};

/**
 * Closed-world typography primitive enforcing 3-voice Sora / Manrope / IBM Plex Mono,
 * auto-collapsing duplicate Japanese punctuation spaces, and optically left-hanging 「 / 『.
 */
export function SoraText({
  variant = 'eventTitle',
  tone,
  editorialClean = true,
  style,
  children,
  ...rest
}: SoraTextProps) {
  let content = children;
  let opticalMargin: TextStyle | undefined;

  if (editorialClean && typeof children === 'string') {
    const cleaned = cleanDisplayCopy(children);
    content = cleaned;
    if (hasLeadingBracket(cleaned)) {
      opticalMargin = { marginLeft: -5 };
    }
  }

  return (
    <Text
      style={[
        soraType[variant],
        tone ? { color: TONE_MAP[tone] } : undefined,
        opticalMargin,
        style,
      ]}
      {...rest}
    >
      {content}
    </Text>
  );
}
