import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AppButton,
  GlassIconButton,
  SoraBadge,
  SoraCard,
  SoraDiamondRule,
  SoraMedallion,
  SoraStarMark,
  soraFixedStage,
  soraFonts,
  soraRadius,
  useSoraTheme,
} from '../ui';
import {
  BottomSheet,
  BottomSheetDragHeader,
  BottomSheetScrollView,
} from './motion/BottomSheet';

interface DesignSpecimenSheetProps {
  visible: boolean;
  onLoadReal2026?: () => void;
  onClose: () => void;
}

export function DesignSpecimenSheet({
  visible,
  onLoadReal2026,
  onClose,
}: DesignSpecimenSheetProps) {
  const { theme, isDark } = useSoraTheme();
  const c = theme.color;
  const insets = useSafeAreaInsets();

  const swatches = [
    { name: 'base', hex: c.bg.surface.base },
    { name: 'elevated', hex: c.bg.surface.elevated },
    { name: 'raised', hex: c.bg.layer.raisedSolid },
    { name: 'recessed', hex: c.bg.layer.recessed },
    { name: 'primary', hex: c.text.primary },
    { name: 'secondary', hex: c.text.secondary },
    { name: 'tertiary', hex: c.text.tertiary },
    { name: 'accent', hex: c.semantic.accent },
    { name: 'success', hex: c.semantic.success },
    { name: 'warning', hex: c.semantic.warning },
    { name: 'danger', hex: c.semantic.danger },
    { name: 'link', hex: c.text.link },
  ];

  const typeSteps = [
    { key: 'display.xl', size: 64, sample: '2026', family: isDark ? soraFonts.displayLight : soraFonts.displayRegular },
    { key: 'display.lg', size: 52, sample: '38', family: isDark ? soraFonts.displayLight : soraFonts.displayRegular },
    { key: 'heading.lg', size: 28, sample: '2026', family: soraFonts.displaySemiBold },
    { key: 'heading.sm', size: 20, sample: '晴空碑影', family: soraFonts.uiSemiBold },
    { key: 'title.md', size: 17, sample: '17:30 – 20:00', family: soraFonts.monoSemiBold },
    { key: 'body.md', size: 14, sample: '正文与列表主标题 400 / 600', family: soraFonts.uiRegular },
    { key: 'label.md', size: 12, sample: '元信息与辅助标签 APCA ≥ 63', family: soraFonts.uiRegular },
    { key: 'label.sm', size: 11, sample: '月 火 水 木 金 土 日  DAY1', family: soraFonts.monoSemiBold },
  ];

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      surface="frosted"
      maxHeight="88%"
      zIndex={55}
    >
      <BottomSheetDragHeader style={styles.header}>
        <View>
          <Text style={[styles.title, { color: c.text.primary }]}>
            Soraori v8.1.0
          </Text>
          <Text style={[styles.sub, { color: c.text.tertiary }]}>
            {isDark ? 'Dark' : 'Light'}
          </Text>
        </View>
        <GlassIconButton
          variant="tonal"
          size={34}
          iconSize={16}
          icon="close"
          iconColor={c.text.secondary}
          accessibilityLabel="关闭设计标本"
          onPress={onClose}
        />
      </BottomSheetDragHeader>

      <BottomSheetScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.body,
          { paddingBottom: Math.max(insets.bottom, 20) + 12 },
        ]}
      >
        <Text style={[styles.sectionLabel, { color: c.text.tertiary }]}>
          color.*
        </Text>
        <View style={styles.swatchGrid}>
          {swatches.map((s) => (
            <View key={s.name} style={styles.swatchCell}>
              <View
                style={[
                  styles.swatchChip,
                  {
                    backgroundColor: s.hex,
                    borderBottomWidth: StyleSheet.hairlineWidth,
                    borderBottomColor: c.divider.hairline.strong,
                  },
                ]}
              />
              <Text style={[styles.swatchName, { color: c.text.primary }]}>
                {s.name}
              </Text>
              <Text style={[styles.swatchHex, { color: c.text.tertiary }]}>
                {s.hex}
              </Text>
            </View>
          ))}
        </View>

        <SoraDiamondRule />

        <Text style={[styles.sectionLabel, { color: c.text.tertiary }]}>
          type.* (8 steps)
        </Text>
        <SoraCard material="opaqueReset" radius={soraRadius.md} padding={16} style={styles.typeCard}>
          {typeSteps.map((row, idx) => (
            <View
              key={row.key}
              style={[
                styles.typeRow,
                idx > 0 && {
                  borderTopWidth: StyleSheet.hairlineWidth,
                  borderTopColor: c.divider.hairline.subtle,
                },
              ]}
            >
              <Text style={[styles.typeKey, { color: c.text.tertiary }]}>
                {`${row.key}  ${row.size}`}
              </Text>
              <Text
                numberOfLines={1}
                style={{
                  fontFamily: row.family,
                  fontSize: row.size,
                  color: c.text.primary,
                }}
              >
                {row.sample}
              </Text>
            </View>
          ))}
        </SoraCard>

        <Text style={[styles.sectionLabel, { color: c.text.tertiary }]}>
          marks & semantic.*
        </Text>
        <SoraCard material="opaqueReset" radius={soraRadius.md} padding={16} style={styles.markCard}>
          <View style={styles.markRow}>
            <SoraStarMark size={24} />
            <SoraMedallion year={26} size={48} dark={isDark} />
            <View style={[styles.darkStageBox, { backgroundColor: soraFixedStage.base }]}>
              <SoraMedallion year={26} size={48} dark />
            </View>
          </View>
          <View style={styles.badgeRow}>
            <SoraBadge tone="accent" label="Accent" />
            <SoraBadge tone="success" label="Success" />
            <SoraBadge tone="warning" label="Warning" />
            <SoraBadge tone="danger" label="Danger" />
            <SoraBadge tone="neutral" label="Neutral" />
          </View>
        </SoraCard>

        {onLoadReal2026 ? (
          <View style={styles.devBlock}>
            <AppButton
              variant="tonal"
              size="md"
              fullWidth
              icon="refresh"
              label="载入 2026–2027 真实远征"
              onPress={onLoadReal2026}
            />
          </View>
        ) : null}
      </BottomSheetScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 4,
    paddingBottom: 12,
  },
  title: {
    fontFamily: soraFonts.displaySemiBold,
    fontSize: 17,
  },
  sub: {
    fontFamily: soraFonts.monoRegular,
    fontSize: 12,
    marginTop: 4,
  },
  body: {
    paddingHorizontal: 20,
    gap: 12,
  },
  sectionLabel: {
    fontFamily: soraFonts.monoSemiBold,
    fontSize: 12,
  },
  swatchGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  swatchCell: {
    width: '22%',
    gap: 4,
  },
  swatchChip: {
    height: 36,
    borderRadius: soraRadius.sm,
  },
  swatchName: {
    fontFamily: soraFonts.monoSemiBold,
    fontSize: 11,
  },
  swatchHex: {
    fontFamily: soraFonts.monoRegular,
    fontSize: 11,
  },
  typeCard: {
    gap: 0,
  },
  typeRow: {
    paddingVertical: 10,
    gap: 4,
  },
  typeKey: {
    fontFamily: soraFonts.monoRegular,
    fontSize: 11,
  },
  markCard: {
    gap: 12,
  },
  markRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  darkStageBox: {
    padding: 10,
    borderRadius: soraRadius.md,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  devBlock: {
    paddingTop: 4,
  },
});
