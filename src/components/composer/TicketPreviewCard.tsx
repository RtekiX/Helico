import React from 'react';
import {
  Animated,
  ImageSourcePropType,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { EventCategory, TicketStatus } from '../../types/event';
import { CATEGORY_META } from '../../data/seed';
import {
  AppIcon,
  AppIconName,
  LuminousPressable,
  mineralGlaze,
  mineralInk,
  radii,
  shadows,
  typeScale,
} from '../../ui';
import { SmoothImage } from '../motion/SmoothImage';

const SHORT_TICKET_LABEL: Record<TicketStatus, string> = {
  lottery: '待抽',
  won: '中选',
  issued: '出票',
  none: '免票',
};

const TICKET_ICON: Record<TicketStatus, AppIconName> = {
  lottery: 'status-lottery',
  won: 'status-won',
  issued: 'status-issued',
  none: 'ticket',
};

interface TicketPreviewCardProps {
  source: ImageSourcePropType;
  category: EventCategory;
  ticketStatus: TicketStatus;
  isMemoryMode?: boolean;
  coverTrayOpen?: boolean;
  title: string;
  dateEyebrow: string;
  metaLine: string;
  flashOpacity: Animated.Value;
  onTapCategory: () => void;
  onTapTicket: () => void;
  onToggleCoverTray: () => void;
  onTapDate: () => void;
  onTapTitle: () => void;
  onTapPlace: () => void;
}

/**
 * Direct-manipulation 104pt preview card — zero fake chevron-down arrows!
 * Every visible element maps honestly to its corresponding editor panel or input.
 */
export const TicketPreviewCard = React.memo(function TicketPreviewCard({
  source,
  category,
  ticketStatus,
  isMemoryMode = false,
  coverTrayOpen = false,
  title,
  dateEyebrow,
  metaLine,
  flashOpacity,
  onTapCategory,
  onTapTicket,
  onToggleCoverTray,
  onTapDate,
  onTapTitle,
  onTapPlace,
}: TicketPreviewCardProps) {
  const categoryMeta = CATEGORY_META[category];
  const hasTitle = Boolean(title.trim());

  return (
    <View style={styles.card}>
      <SmoothImage source={source} style={StyleSheet.absoluteFill} />

      <LinearGradient
        colors={[
          'rgba(14, 17, 26, 0)',
          'rgba(14, 17, 26, 0.1)',
          'rgba(14, 17, 26, 0.62)',
          'rgba(14, 17, 26, 0.88)',
        ]}
        locations={[0, 0.34, 0.68, 1]}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />

      <Animated.View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          styles.flashOverlay,
          { opacity: flashOpacity },
        ]}
      />

      {/* Top row: Category pill | Ticket pill (plan mode) + Cover swatch orb */}
      <View style={styles.topRow}>
        <LuminousPressable
          scaleTo={0.93}
          sheenTone="dark"
          onPress={onTapCategory}
          accessibilityLabel="选择活动品类"
          hitSlop={6}
          contentStyle={styles.smokedPill}
        >
          <AppIcon
            name={category}
            size={12}
            color={mineralInk.onDarkPrimary}
            active
          />
          <Text style={styles.pillText}>{categoryMeta.label}</Text>
        </LuminousPressable>

        <View style={styles.topRight}>
          {!isMemoryMode ? (
            <LuminousPressable
              scaleTo={0.93}
              sheenTone="dark"
              onPress={onTapTicket}
              accessibilityLabel="设置票态与座位"
              hitSlop={6}
              contentStyle={styles.smokedPill}
            >
              <AppIcon
                name={TICKET_ICON[ticketStatus]}
                size={12}
                color={mineralInk.onDarkPrimary}
                active
              />
              <Text style={styles.pillText}>
                {SHORT_TICKET_LABEL[ticketStatus]}
              </Text>
            </LuminousPressable>
          ) : null}

          <LuminousPressable
            scaleTo={0.9}
            sheenTone="dark"
            onPress={onToggleCoverTray}
            accessibilityLabel="更换封面氛围"
            hitSlop={6}
            contentStyle={[
              styles.coverOrb,
              coverTrayOpen && styles.coverOrbActive,
            ]}
          >
            <AppIcon
              name="photo"
              size={13}
              color={coverTrayOpen ? mineralInk.primary : mineralInk.onDarkPrimary}
              active={coverTrayOpen}
            />
          </LuminousPressable>
        </View>
      </View>

      {/* Bottom: Date pill + clickable title & meta */}
      <View style={styles.bottomBlock}>
        <LuminousPressable
          scaleTo={0.95}
          sheenTone="dark"
          onPress={onTapDate}
          hitSlop={5}
          accessibilityLabel="调整日期"
          style={styles.datePillWrap}
          contentStyle={styles.datePill}
        >
          <Text style={styles.eyebrow} numberOfLines={1}>
            {dateEyebrow}
          </Text>
        </LuminousPressable>

        <View style={styles.titleRow}>
          <Pressable
            onPress={onTapTitle}
            accessibilityLabel="编辑活动标题"
            style={styles.titleHit}
          >
            <Text
              style={[styles.title, !hasTitle && styles.titlePlaceholder]}
              numberOfLines={1}
            >
              {hasTitle ? title.trim() : '你的下一场活动…'}
            </Text>
          </Pressable>
          {metaLine ? (
            <Pressable
              onPress={onTapPlace}
              hitSlop={6}
              accessibilityLabel="编辑地点"
              style={styles.metaHit}
            >
              <Text style={styles.meta} numberOfLines={1}>
                {metaLine}
              </Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  card: {
    height: 104,
    borderRadius: radii.lg,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: '#181C26',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(18, 20, 27, 0.08)',
    justifyContent: 'space-between',
    paddingHorizontal: 13,
    paddingVertical: 11,
    ...shadows.heroCard,
  },
  flashOverlay: {
    backgroundColor: '#FFFFFF',
    zIndex: 3,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  topRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  smokedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4.5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: mineralGlaze.mediaSmoked,
    overflow: 'hidden',
  },
  pillText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: mineralInk.onDarkPrimary,
    includeFontPadding: false,
  },
  coverOrb: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: mineralGlaze.mediaSmoked,
    overflow: 'hidden',
  },
  coverOrbActive: {
    backgroundColor: '#FFFFFF',
  },
  bottomBlock: {
    gap: 2,
  },
  datePillWrap: {
    alignSelf: 'flex-start',
  },
  datePill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(14, 17, 26, 0.44)',
    overflow: 'hidden',
  },
  eyebrow: {
    ...typeScale.telemetry,
    fontSize: 10.5,
    letterSpacing: 0.35,
    color: mineralInk.onDarkPrimary,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 10,
  },
  titleHit: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.25,
    color: mineralInk.onDarkPrimary,
  },
  titlePlaceholder: {
    color: 'rgba(255, 255, 255, 0.5)',
    fontWeight: '500',
  },
  metaHit: {
    maxWidth: '42%',
    flexShrink: 0,
  },
  meta: {
    fontSize: 11.5,
    fontWeight: '500',
    color: mineralInk.onDarkSecondary,
    fontVariant: ['tabular-nums'],
  },
});
