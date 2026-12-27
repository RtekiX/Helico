import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EventItem } from '../types/event';
import { TEST_SCENARIOS, TestScenarioId } from '../data/testScenarios';
import {
  AppButton,
  AppIcon,
  GlassIconButton,
  LuminousPressable,
  MorphIcon,
  SoraCard,
  SoraThemePreference,
  noOutline,
  soraFonts,
  soraRadius,
  useSoraTheme,
  webInputReset,
} from '../ui';
import { USE_NATIVE_DRIVER } from '../theme/motion';
import { copyText } from '../utils/clipboard';
import { confirmAction } from '../utils/confirm';
import * as haptics from '../utils/haptics';
import { DesignSpecimenSheet } from './DesignSpecimenSheet';
import {
  BottomSheet,
  BottomSheetDragHeader,
  BottomSheetScrollView,
} from './motion/BottomSheet';
import { FadeSlideIn } from './motion/FadeSlideIn';

interface UtilitySheetProps {
  visible: boolean;
  events: EventItem[];
  hasSampleData: boolean;
  closeRequestRef?: React.MutableRefObject<(() => boolean) | null>;
  onClose: () => void;
  onOpenBulkImport?: () => void;
  onLoadReal2026?: () => void;
  onLoadScenario?: (id: TestScenarioId) => void;
  onOpenUrl?: (url: string, title?: string) => void;
  onClearSamples: () => void;
  onRestoreSamples: () => void;
  onReplaceAllEvents: (next: EventItem[]) => void;
  onShowToast: (msg: string) => void;
}

const THEME_OPTIONS: { key: SoraThemePreference; label: string }[] = [
  { key: 'system', label: '自动' },
  { key: 'light', label: '浅色' },
  { key: 'dark', label: '暗色' },
];

const OSM_COPYRIGHT_URL = 'https://www.openstreetmap.org/copyright';

function isValidEventArray(data: unknown): data is EventItem[] {
  if (!Array.isArray(data)) return false;
  return data.every(
    (item) =>
      typeof item === 'object' &&
      item !== null &&
      typeof (item as EventItem).id === 'string' &&
      typeof (item as EventItem).title === 'string' &&
      typeof (item as EventItem).date === 'string' &&
      ((item as EventItem).status === 'upcoming' ||
        (item as EventItem).status === 'attended')
  );
}

/**
 * Top-right menu (Soraori v8.1.0):
 * - Single L2 frosted sheet with horizontal sub-view transition (管理 ↔ 关于) — zero L2→L2 nesting
 * - Full header + blank-area pull-down dismissal via BottomSheetDragHeader / BottomSheetScrollView
 * - Clean main actions (no permanent footer copyright text)
 * - Dedicated 关于 sub-view with version, OSM attribution (↗), Soraori specimen (›), and collapsible test scenarios (⌄/⌃)
 */
export function UtilitySheet({
  visible,
  events,
  hasSampleData,
  closeRequestRef,
  onClose,
  onOpenBulkImport,
  onLoadReal2026,
  onLoadScenario,
  onOpenUrl,
  onClearSamples,
  onRestoreSamples,
  onReplaceAllEvents,
  onShowToast,
}: UtilitySheetProps) {
  const { theme, preference, setPreference } = useSoraTheme();
  const c = theme.color;
  const insets = useSafeAreaInsets();
  const [subView, setSubView] = useState<'main' | 'about'>('main');
  const [scenariosOpen, setScenariosOpen] = useState(false);
  const [exportPreview, setExportPreview] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState('');
  const [importError, setImportError] = useState('');
  const [exportCopied, setExportCopied] = useState(false);
  const [specimenOpen, setSpecimenOpen] = useState(false);

  const subAnim = useRef(new Animated.Value(0)).current;

  const switchSubView = (next: 'main' | 'about') => {
    haptics.selection();
    setSubView(next);
    subAnim.setValue(next === 'about' ? 18 : -18);
    Animated.timing(subAnim, {
      toValue: 0,
      duration: 180,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: USE_NATIVE_DRIVER,
    }).start();
  };

  useEffect(() => {
    if (!visible) {
      setSubView('main');
      setScenariosOpen(false);
      setExportPreview(null);
      setImportOpen(false);
      setImportText('');
      setImportError('');
      setSpecimenOpen(false);
    }
  }, [visible]);

  useEffect(() => {
    if (!closeRequestRef) return;
    if (visible) {
      closeRequestRef.current = () => {
        if (subView === 'about') {
          switchSubView('main');
          return true;
        }
        onClose();
        return true;
      };
    } else {
      closeRequestRef.current = null;
    }
    return () => {
      if (closeRequestRef) closeRequestRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [closeRequestRef, onClose, subView, visible]);

  const handleExport = async () => {
    const json = JSON.stringify(events, null, 2);
    setExportPreview(json);
    const copied = await copyText(json);
    haptics.notifySuccess();
    setExportCopied(true);
    setTimeout(() => setExportCopied(false), 1600);
    onShowToast(copied ? '已复制备份数据' : '已生成备份文本');
  };

  const handleImport = () => {
    setImportError('');
    try {
      const parsed: unknown = JSON.parse(importText.trim());
      if (!isValidEventArray(parsed)) {
        setImportError('格式无效');
        return;
      }
      confirmAction({
        title: `导入 ${parsed.length} 条记录？`,
        message: '将替换当前本地记录。',
        confirmLabel: '导入覆盖',
        destructive: true,
        onConfirm: () => {
          onReplaceAllEvents(parsed);
          haptics.notifySuccess();
          onShowToast(`已恢复 ${parsed.length} 条活动`);
          onClose();
        },
      });
    } catch {
      setImportError('JSON 解析失败');
    }
  };

  const handleClearSamples = () => {
    confirmAction({
      title: '清空示例数据？',
      message: '仅移除示例，保留个人记录。',
      confirmLabel: '清空',
      destructive: true,
      onConfirm: () => {
        haptics.selection();
        onClearSamples();
        onShowToast('已清空示例数据');
        onClose();
      },
    });
  };

  const handleRestoreSamples = () => {
    haptics.selection();
    onRestoreSamples();
    onShowToast('已载入示例行程');
    onClose();
  };

  const handleOpenOsm = () => {
    haptics.selection();
    if (onOpenUrl) {
      onOpenUrl(OSM_COPYRIGHT_URL, 'OpenStreetMap');
    } else {
      void Linking.openURL(OSM_COPYRIGHT_URL);
    }
  };

  return (
    <>
      <BottomSheet
        visible={visible}
        onClose={onClose}
        surface="frosted"
        keyboardAware
        maxHeight="86%"
      >
        <BottomSheetDragHeader style={styles.topBar}>
          <View style={styles.topLeftGroup}>
            {subView === 'about' ? (
              <GlassIconButton
                variant="tonal"
                size={34}
                iconSize={15}
                icon="chevron-right"
                iconColor={c.text.primary}
                accessibilityLabel="返回管理"
                onPress={() => switchSubView('main')}
                style={styles.backFlip}
              />
            ) : null}
            <Text style={[styles.title, { color: c.text.primary }]}>
              {subView === 'about' ? '关于' : '管理'}
            </Text>
          </View>
          <GlassIconButton
            variant="tonal"
            size={34}
            iconSize={16}
            icon="close"
            iconColor={c.text.secondary}
            accessibilityLabel="关闭"
            onPress={onClose}
          />
        </BottomSheetDragHeader>

        <Animated.View
          style={[
            styles.subViewBody,
            { transform: [{ translateX: subAnim }] },
          ]}
        >
          {subView === 'main' ? (
            <BottomSheetScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={[
                styles.scrollContent,
                { paddingBottom: Math.max(insets.bottom, 20) + 12 },
              ]}
            >
              {/* Appearance Switcher */}
              <SoraCard material="opaqueReset" radius={soraRadius.md} padding={10}>
                <View style={styles.themeRow}>
                  <View style={styles.themeLeft}>
                    <AppIcon name="sun" size={16} color={c.text.secondary} />
                    <Text style={[styles.rowTitle, { color: c.text.primary }]}>
                      外观
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.themeSegTrack,
                      { backgroundColor: c.bg.layer.raisedSolid },
                    ]}
                  >
                    {THEME_OPTIONS.map((opt) => {
                      const active = preference === opt.key;
                      return (
                        <Pressable
                          key={opt.key}
                          accessibilityRole="button"
                          accessibilityState={{ selected: active }}
                          onPress={() => {
                            haptics.selection();
                            setPreference(opt.key);
                          }}
                          style={[
                            styles.themeSegBtn,
                            active && { backgroundColor: c.bg.surface.elevated },
                          ]}
                        >
                          <Text
                            style={[
                              styles.themeSegText,
                              {
                                color: active ? c.text.primary : c.text.secondary,
                                fontFamily: active
                                  ? soraFonts.uiSemiBold
                                  : soraFonts.uiRegular,
                                fontWeight: active ? '600' : '400',
                              },
                            ]}
                          >
                            {opt.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              </SoraCard>

              {/* Compact Single-Line Actions */}
              <SoraCard material="opaqueReset" radius={soraRadius.md} padding={0}>
                {onOpenBulkImport ? (
                  <>
                    <LuminousPressable
                      scaleTo={0.985}
                      haptic="selection"
                      onPress={() => {
                        onClose();
                        onOpenBulkImport();
                      }}
                      contentStyle={styles.actionRow}
                    >
                      <AppIcon name="sparkle" size={18} color={c.semantic.accent} active />
                      <Text style={[styles.rowTitle, styles.flex1, { color: c.text.primary }]}>
                        批量导入
                      </Text>
                      <AppIcon name="chevron-right" size={14} color={c.icon.muted} />
                    </LuminousPressable>
                    <View
                      style={[styles.divider, { backgroundColor: c.divider.hairline.subtle }]}
                    />
                  </>
                ) : null}

                <LuminousPressable
                  scaleTo={0.985}
                  disabled={events.length === 0}
                  onPress={handleExport}
                  contentStyle={styles.actionRow}
                >
                  <AppIcon
                    name="copy"
                    size={18}
                    color={events.length === 0 ? c.text.disabled : c.text.primary}
                  />
                  <Text
                    style={[
                      styles.rowTitle,
                      styles.flex1,
                      { color: events.length === 0 ? c.text.disabled : c.text.primary },
                    ]}
                  >
                    导出备份
                  </Text>
                  <Text
                    style={[
                      styles.rowCount,
                      { color: events.length === 0 ? c.text.disabled : c.text.tertiary },
                    ]}
                  >
                    {events.length}
                  </Text>
                  <MorphIcon
                    from="copy"
                    to="check"
                    morphed={exportCopied}
                    size={14}
                    fromColor={events.length === 0 ? c.text.disabled : c.icon.muted}
                    toColor={c.semantic.success}
                  />
                </LuminousPressable>

                <View
                  style={[styles.divider, { backgroundColor: c.divider.hairline.subtle }]}
                />

                <LuminousPressable
                  scaleTo={0.985}
                  haptic="selection"
                  onPress={() => {
                    setImportOpen((prev) => !prev);
                    setImportError('');
                  }}
                  contentStyle={styles.actionRow}
                >
                  <AppIcon name="download" size={18} color={c.text.primary} />
                  <Text style={[styles.rowTitle, styles.flex1, { color: c.text.primary }]}>
                    恢复备份
                  </Text>
                  <AppIcon
                    name={importOpen ? 'chevron-up' : 'chevron-down'}
                    size={14}
                    color={c.icon.muted}
                  />
                </LuminousPressable>
              </SoraCard>

              {exportPreview ? (
                <FadeSlideIn
                  distance={4}
                  style={[styles.box, { backgroundColor: c.bg.layer.raisedSolid }]}
                >
                  <Text style={[styles.boxLabel, { color: c.text.secondary }]}>
                    备份 JSON
                  </Text>
                  <TextInput
                    value={exportPreview}
                    multiline
                    editable={false}
                    selectTextOnFocus
                    style={[
                      styles.jsonBox,
                      {
                        backgroundColor: c.bg.surface.elevated,
                        color: c.text.secondary,
                      },
                      webInputReset,
                    ]}
                  />
                </FadeSlideIn>
              ) : null}

              {importOpen ? (
                <FadeSlideIn
                  distance={4}
                  style={[styles.box, { backgroundColor: c.bg.layer.raisedSolid }]}
                >
                  <TextInput
                    value={importText}
                    onChangeText={(v) => {
                      setImportText(v);
                      if (importError) setImportError('');
                    }}
                    placeholder="粘贴备份 JSON"
                    placeholderTextColor={c.text.disabled}
                    multiline
                    textAlignVertical="top"
                    style={[
                      styles.jsonInput,
                      {
                        backgroundColor: c.bg.surface.elevated,
                        color: c.text.primary,
                      },
                      webInputReset,
                    ]}
                  />
                  {importError ? (
                    <Text style={[styles.errorText, { color: c.semantic.danger }]}>
                      {importError}
                    </Text>
                  ) : null}
                  <AppButton
                    variant="primary"
                    size="md"
                    fullWidth
                    disabled={!importText.trim()}
                    label="导入覆盖"
                    onPress={handleImport}
                  />
                </FadeSlideIn>
              ) : null}

              {hasSampleData ? (
                <SoraCard material="opaqueReset" radius={soraRadius.md} padding={0}>
                  <LuminousPressable
                    scaleTo={0.985}
                    onPress={handleClearSamples}
                    contentStyle={styles.actionRow}
                  >
                    <AppIcon name="trash" size={18} color={c.semantic.danger} />
                    <Text style={[styles.rowTitle, { color: c.semantic.danger }]}>
                      清空示例数据
                    </Text>
                  </LuminousPressable>
                </SoraCard>
              ) : events.length === 0 ? (
                <SoraCard material="opaqueReset" radius={soraRadius.md} padding={0}>
                  <LuminousPressable
                    scaleTo={0.985}
                    onPress={handleRestoreSamples}
                    contentStyle={styles.actionRow}
                  >
                    <AppIcon name="sparkle" size={18} color={c.semantic.accent} active />
                    <Text style={[styles.rowTitle, { color: c.text.primary }]}>
                      载入示例
                    </Text>
                  </LuminousPressable>
                </SoraCard>
              ) : null}

              {/* Dedicated 关于 entry (replaces permanent copyright footer) */}
              <SoraCard material="opaqueReset" radius={soraRadius.md} padding={0}>
                <LuminousPressable
                  scaleTo={0.985}
                  onPress={() => switchSubView('about')}
                  contentStyle={styles.actionRow}
                >
                  <AppIcon name="all" size={18} color={c.text.secondary} />
                  <Text style={[styles.rowTitle, styles.flex1, { color: c.text.primary }]}>
                    关于
                  </Text>
                  <Text style={[styles.rowCount, { color: c.text.tertiary }]}>
                    1.1
                  </Text>
                  <AppIcon name="chevron-right" size={14} color={c.icon.muted} />
                </LuminousPressable>
              </SoraCard>
            </BottomSheetScrollView>
          ) : (
            <BottomSheetScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={[
                styles.scrollContent,
                { paddingBottom: Math.max(insets.bottom, 20) + 12 },
              ]}
            >
              {/* Identity Card */}
              <SoraCard material="opaqueReset" radius={soraRadius.md} padding={16}>
                <Text style={[styles.aboutBrand, { color: c.text.primary }]}>
                  FlashGuide
                </Text>
                <Text style={[styles.aboutVer, { color: c.text.secondary }]}>
                  版本 1.1.0
                </Text>
              </SoraCard>

              {/* Compliance & Design Language Card */}
              <SoraCard material="opaqueReset" radius={soraRadius.md} padding={0}>
                <LuminousPressable
                  scaleTo={0.985}
                  onPress={handleOpenOsm}
                  contentStyle={styles.actionRow}
                >
                  <View style={styles.flex1}>
                    <Text style={[styles.rowTitle, { color: c.text.primary }]}>
                      地图数据
                    </Text>
                    <Text style={[styles.aboutSub, { color: c.text.tertiary }]}>
                      © OpenStreetMap contributors
                    </Text>
                  </View>
                  <AppIcon name="external-link" size={14} color={c.icon.muted} />
                </LuminousPressable>

                <View
                  style={[styles.dividerPlain, { backgroundColor: c.divider.hairline.subtle }]}
                />

                <LuminousPressable
                  scaleTo={0.985}
                  onPress={() => {
                    haptics.selection();
                    setSpecimenOpen(true);
                  }}
                  contentStyle={styles.actionRow}
                >
                  <Text style={[styles.rowTitle, styles.flex1, { color: c.text.primary }]}>
                    设计语言
                  </Text>
                  <Text style={[styles.aboutMeta, { color: c.text.tertiary }]}>
                    Soraori v8.1
                  </Text>
                  <AppIcon name="chevron-right" size={14} color={c.icon.muted} />
                </LuminousPressable>
              </SoraCard>

              {/* Collapsible Multi-Scenario Test Presets (L0 inline inside 关于) */}
              {onLoadScenario ? (
                <SoraCard material="opaqueReset" radius={soraRadius.md} padding={0}>
                  <LuminousPressable
                    scaleTo={0.985}
                    onPress={() => {
                      haptics.selection();
                      setScenariosOpen((prev) => !prev);
                    }}
                    contentStyle={styles.actionRow}
                  >
                    <AppIcon name="sparkle" size={16} color={c.semantic.accent} active />
                    <Text style={[styles.rowTitle, styles.flex1, { color: c.text.primary }]}>
                      测试场景预设
                    </Text>
                    <AppIcon
                      name={scenariosOpen ? 'chevron-up' : 'chevron-down'}
                      size={14}
                      color={c.icon.muted}
                    />
                  </LuminousPressable>

                  {scenariosOpen ? (
                    <FadeSlideIn distance={4}>
                      {TEST_SCENARIOS.map((sc) => (
                        <View key={sc.id}>
                          <View
                            style={[
                              styles.dividerPlain,
                              { backgroundColor: c.divider.hairline.subtle },
                            ]}
                          />
                          <LuminousPressable
                            scaleTo={0.985}
                            onPress={() => {
                              haptics.notifySuccess();
                              onLoadScenario(sc.id);
                              onShowToast(`已切换：${sc.label}`);
                              onClose();
                            }}
                            contentStyle={styles.scenarioRow}
                          >
                            <View style={styles.flex1}>
                              <Text style={[styles.scenarioTitle, { color: c.text.primary }]}>
                                {sc.label}
                              </Text>
                              <Text style={[styles.scenarioSub, { color: c.text.tertiary }]}>
                                {sc.summary}
                              </Text>
                            </View>
                            <AppIcon name="chevron-right" size={13} color={c.icon.muted} />
                          </LuminousPressable>
                        </View>
                      ))}
                    </FadeSlideIn>
                  ) : null}
                </SoraCard>
              ) : null}
            </BottomSheetScrollView>
          )}
        </Animated.View>
      </BottomSheet>

      <DesignSpecimenSheet
        visible={specimenOpen}
        onLoadReal2026={
          onLoadReal2026
            ? () => {
                setSpecimenOpen(false);
                onLoadReal2026();
                onShowToast('已载入真实远征（2026–2027）');
                onClose();
              }
            : undefined
        }
        onClose={() => setSpecimenOpen(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 4,
    paddingBottom: 12,
  },
  topLeftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  backFlip: {
    transform: [{ rotate: '180deg' }],
  },
  title: {
    fontFamily: soraFonts.uiSemiBold,
    fontWeight: '600',
    fontSize: 17,
    lineHeight: 23,
  },
  subViewBody: {
    flexShrink: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 4,
    gap: 12,
  },
  themeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    gap: 12,
  },
  themeLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  themeSegTrack: {
    flexDirection: 'row',
    borderRadius: soraRadius.full,
    padding: 4,
    gap: 4,
  },
  themeSegBtn: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: soraRadius.full,
    ...noOutline,
  },
  themeSegText: {
    fontSize: 12,
    lineHeight: 16,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
  },
  rowTitle: {
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 14,
    lineHeight: 20,
  },
  rowCount: {
    fontFamily: soraFonts.monoSemiBold,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 46,
    marginRight: 16,
  },
  dividerPlain: {
    height: StyleSheet.hairlineWidth,
    marginHorizontal: 16,
  },
  box: {
    borderRadius: soraRadius.md,
    padding: 12,
    gap: 10,
  },
  boxLabel: {
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 12,
  },
  jsonBox: {
    borderRadius: soraRadius.sm,
    padding: 10,
    fontFamily: soraFonts.monoRegular,
    fontSize: 12,
    maxHeight: 112,
  },
  jsonInput: {
    borderRadius: soraRadius.sm,
    padding: 10,
    minHeight: 88,
    maxHeight: 140,
    fontFamily: soraFonts.monoRegular,
    fontSize: 12,
  },
  errorText: {
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 12,
  },
  aboutBrand: {
    fontFamily: soraFonts.displaySemiBold,
    fontSize: 20,
    lineHeight: 25,
    letterSpacing: -0.2,
  },
  aboutVer: {
    fontFamily: soraFonts.monoRegular,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 4,
    fontVariant: ['tabular-nums'],
  },
  aboutSub: {
    fontFamily: soraFonts.uiRegular,
    fontSize: 12,
    lineHeight: 16,
    marginTop: 2,
  },
  aboutMeta: {
    fontFamily: soraFonts.monoRegular,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  scenarioRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
  },
  scenarioTitle: {
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 14,
    lineHeight: 20,
  },
  scenarioSub: {
    fontFamily: soraFonts.uiRegular,
    fontSize: 12,
    lineHeight: 16,
    marginTop: 2,
  },
});
