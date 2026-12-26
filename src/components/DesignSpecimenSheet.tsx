import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  GlassIconButton,
  SoraBadge,
  SoraCard,
  SoraDiamondRule,
  SoraMedallion,
  SoraStarMark,
  soraAccent,
  soraCanvas,
  soraFonts,
  soraInk,
  soraSemantics,
  soraTwilight,
  spacing,
} from '../ui';
import { BottomSheet } from './motion/BottomSheet';

interface DesignSpecimenSheetProps {
  visible: boolean;
  onClose: () => void;
}

const SWATCHES = [
  { name: 'Sky Canvas', hex: soraCanvas.skyCanvas },
  { name: 'Reading Paper', hex: soraCanvas.readingPaper },
  { name: 'Iris Primary', hex: soraAccent.irisPrimary },
  { name: 'Twilight', hex: soraTwilight.zenith },
  { name: 'Cedar Ink', hex: soraInk.cedarInk },
  { name: 'Pine', hex: soraSemantics.pine.dot },
  { name: 'Autumn Gold', hex: soraSemantics.amber.dot },
  { name: 'Berry Alert', hex: soraSemantics.crimson.dot },
];

export function DesignSpecimenSheet({
  visible,
  onClose,
}: DesignSpecimenSheetProps) {
  const insets = useSafeAreaInsets();

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      surface="solid"
      maxHeight="88%"
      zIndex={55}
    >
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>空織 · Soraori v7 规范标本</Text>
          <Text style={styles.sub}>长按版本号打开 · 封闭原语防劣化校验</Text>
        </View>
        <GlassIconButton
          variant="tonal"
          size={34}
          iconSize={16}
          icon="close"
          iconColor={soraInk.cedarSlate}
          accessibilityLabel="关闭设计标本"
          onPress={onClose}
        />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.body,
          { paddingBottom: Math.max(insets.bottom, 22) + 12 },
        ]}
      >
        <Text style={styles.sectionLabel}>色彩基准</Text>
        <View style={styles.swatchGrid}>
          {SWATCHES.map((s) => (
            <View key={s.name} style={styles.swatchCell}>
              <View
                style={[
                  styles.swatchChip,
                  {
                    backgroundColor: s.hex,
                    borderWidth:
                      s.hex === '#FFFFFF' || s.hex === '#F4F7FB'
                        ? StyleSheet.hairlineWidth
                        : 0,
                    borderColor: soraCanvas.silverHairline,
                  },
                ]}
              />
              <Text style={styles.swatchName}>{s.name}</Text>
              <Text style={styles.swatchHex}>{s.hex}</Text>
            </View>
          ))}
        </View>

        <SoraDiamondRule />

        <Text style={styles.sectionLabel}>三声部字体（Sora 下限 300Light）</Text>
        <SoraCard tone="paper" style={styles.typeCard}>
          <Text style={styles.displaySample}>2026 · 39</Text>
          <Text style={styles.uiSample}>
            {"BanG Dream! 13th · Poppin'Party · 晴空织夜"}
          </Text>
          <Text style={styles.monoSample}>
            2027.02.03 · HND · 17:30 · 01–12
          </Text>
        </SoraCard>

        <Text style={styles.sectionLabel}>标志徽记与闭环语义</Text>
        <SoraCard tone="paper" style={styles.markCard}>
          <View style={styles.markRow}>
            <View style={styles.markItem}>
              <SoraStarMark size={24} />
              <Text style={styles.markCaption}>八芒银星</Text>
            </View>
            <View style={styles.markItem}>
              <SoraMedallion year={26} size={48} />
              <Text style={styles.markCaption}>晴空徽章</Text>
            </View>
            <View style={[styles.markItem, styles.darkMedallionBg]}>
              <SoraMedallion year={26} size={48} dark />
              <Text style={[styles.markCaption, { color: soraInk.stageSecondary }]}>
                星夜徽章
              </Text>
            </View>
          </View>
          <View style={styles.badgeRow}>
            <SoraBadge tone="iris" label="主推 · 现场" />
            <SoraBadge tone="pine" label="已确认" />
            <SoraBadge tone="amber" label="即将开演" />
            <SoraBadge tone="crimson" label="需留意" />
            <SoraBadge tone="silver" label="已归档" />
          </View>
        </SoraCard>

        <Text style={styles.sectionLabel}>单行细线约束样例</Text>
        <View style={styles.ledgerSample}>
          {[
            { dd: '10.09', title: 'MU539 · 上海浦东 → 东京羽田', city: '航班' },
            { dd: '10.10', title: 'BanG Dream! 13th · Poppin\'Party', city: '东京' },
            { dd: '10.11', title: 'BanG Dream! 13th · 夢限大みゅーたいぷ', city: '东京' },
          ].map((r, i) => (
            <View
              key={r.dd}
              style={[styles.sampleRow, i > 0 && styles.sampleRowBorder]}
            >
              <Text style={styles.sampleDate}>{r.dd}</Text>
              <Text numberOfLines={1} style={styles.sampleTitle}>
                {r.title}
              </Text>
              <Text style={styles.sampleCity}>{r.city}</Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.page,
    paddingTop: 6,
    paddingBottom: 12,
  },
  title: {
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 16.5,
    color: soraInk.cedarInk,
  },
  sub: {
    fontFamily: soraFonts.uiRegular,
    fontSize: 11.5,
    color: soraInk.cedarMist,
    marginTop: 2,
  },
  body: {
    paddingHorizontal: spacing.page,
    gap: 14,
  },
  sectionLabel: {
    fontFamily: soraFonts.uiMedium,
    fontSize: 12,
    color: soraInk.cedarMist,
    marginTop: 2,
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
    borderRadius: 10,
  },
  swatchName: {
    fontFamily: soraFonts.uiMedium,
    fontSize: 10.5,
    color: soraInk.cedarInk,
  },
  swatchHex: {
    fontFamily: soraFonts.monoRegular,
    fontSize: 9.5,
    color: soraInk.cedarMist,
  },
  typeCard: {
    padding: 16,
    gap: 8,
  },
  displaySample: {
    fontFamily: soraFonts.displayLight,
    fontSize: 36,
    color: soraInk.cedarInk,
    letterSpacing: -1,
  },
  uiSample: {
    fontFamily: soraFonts.uiMedium,
    fontSize: 14.5,
    color: soraInk.cedarSlate,
  },
  monoSample: {
    fontFamily: soraFonts.monoRegular,
    fontSize: 12,
    color: soraInk.cedarMist,
    fontVariant: ['tabular-nums'],
  },
  markCard: {
    padding: 16,
    gap: 14,
  },
  markRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  markItem: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
  },
  darkMedallionBg: {
    backgroundColor: soraTwilight.zenith,
  },
  markCaption: {
    fontFamily: soraFonts.uiMedium,
    fontSize: 11,
    color: soraInk.cedarSlate,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  ledgerSample: {
    backgroundColor: soraCanvas.readingPaper,
    borderRadius: 16,
    paddingHorizontal: 14,
  },
  sampleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 11,
  },
  sampleRowBorder: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: soraCanvas.silverHairline,
  },
  sampleDate: {
    fontFamily: soraFonts.monoRegular,
    fontSize: 12,
    color: soraInk.cedarMist,
    width: 42,
  },
  sampleTitle: {
    flex: 1,
    fontFamily: soraFonts.uiMedium,
    fontSize: 13.5,
    color: soraInk.cedarInk,
  },
  sampleCity: {
    fontFamily: soraFonts.uiRegular,
    fontSize: 12,
    color: soraInk.cedarMist,
  },
});
