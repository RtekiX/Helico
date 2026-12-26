import React, { useEffect, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EventItem } from '../types/event';
import {
  AppButton,
  AppIcon,
  GlassIconButton,
  GlassSurface,
  LuminousPressable,
  mineralCanvas,
  mineralGlaze,
  mineralInk,
  radii,
  spacing,
  webInputReset,
} from '../ui';
import { copyText } from '../utils/clipboard';
import { confirmAction } from '../utils/confirm';
import * as haptics from '../utils/haptics';
import { BottomSheet } from './motion/BottomSheet';
import { FadeSlideIn } from './motion/FadeSlideIn';

interface UtilitySheetProps {
  visible: boolean;
  events: EventItem[];
  hasSampleData: boolean;
  onClose: () => void;
  onOpenBulkImport?: () => void;
  onLoadReal2026?: () => void;
  onClearSamples: () => void;
  onRestoreSamples: () => void;
  onReplaceAllEvents: (next: EventItem[]) => void;
  onShowToast: (msg: string) => void;
}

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

export function UtilitySheet({
  visible,
  events,
  hasSampleData,
  onClose,
  onOpenBulkImport,
  onLoadReal2026,
  onClearSamples,
  onRestoreSamples,
  onReplaceAllEvents,
  onShowToast,
}: UtilitySheetProps) {
  const insets = useSafeAreaInsets();
  const [exportPreview, setExportPreview] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState('');
  const [importError, setImportError] = useState('');

  useEffect(() => {
    if (!visible) {
      setExportPreview(null);
      setImportOpen(false);
      setImportText('');
      setImportError('');
    }
  }, [visible]);

  const handleExport = async () => {
    const json = JSON.stringify(events, null, 2);
    setExportPreview(json);
    const copied = await copyText(json);
    haptics.notifySuccess();
    onShowToast(copied ? '已复制备份数据' : '已生成备份文本');
  };

  const handleImport = () => {
    setImportError('');
    try {
      const parsed: unknown = JSON.parse(importText.trim());
      if (!isValidEventArray(parsed)) {
        setImportError('格式无效，请粘贴 FlashGuide 导出的 JSON 数组');
        return;
      }
      confirmAction({
        title: `导入 ${parsed.length} 条记录？`,
        message: '将替换当前本地保存的全部活动。',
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
      setImportError('JSON 解析失败，请检查粘贴内容是否完整');
    }
  };

  const handleClearSamples = () => {
    confirmAction({
      title: '清空示例数据？',
      message: '只会移除自带的示例活动，不影响你自己记录的内容。',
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

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      surface="frosted"
      keyboardAware
      maxHeight="86%"
    >
      <View style={styles.topBar}>
        <Text style={styles.title}>数据与管理</Text>
        <GlassIconButton
          variant="tonal"
          size={34}
          iconSize={16}
          icon="close"
          iconColor={mineralInk.secondary}
          accessibilityLabel="关闭"
          onPress={onClose}
        />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 22) + 8 },
        ]}
      >
        <GlassSurface variant="card" radius={18}>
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
                <AppIcon
                  name="sparkle"
                  size={18}
                  color={mineralGlaze.indigoInk}
                  active
                />
                <View style={styles.rowTextCol}>
                  <Text style={styles.rowTitle}>批量文本导入</Text>
                  <Text style={styles.rowSub}>
                    粘贴多条演出、航班与观光一键解析
                  </Text>
                </View>
                <AppIcon
                  name="chevron-right"
                  size={14}
                  color={mineralInk.tertiary}
                />
              </LuminousPressable>
              <View style={styles.divider} />
            </>
          ) : null}

          <LuminousPressable
            scaleTo={0.985}
            disabled={events.length === 0}
            onPress={handleExport}
            contentStyle={[
              styles.actionRow,
              events.length === 0 && styles.disabledRow,
            ]}
          >
            <AppIcon name="copy" size={18} color={mineralInk.primary} />
            <View style={styles.rowTextCol}>
              <Text style={styles.rowTitle}>备份数据</Text>
              <Text style={styles.rowSub}>
                {events.length === 0
                  ? '暂无可备份的记录'
                  : `复制 ${events.length} 条记录的 JSON`}
              </Text>
            </View>
            <AppIcon
              name="chevron-right"
              size={14}
              color={mineralInk.tertiary}
            />
          </LuminousPressable>

          <View style={styles.divider} />

          <LuminousPressable
            scaleTo={0.985}
            haptic="selection"
            onPress={() => {
              setImportOpen((prev) => !prev);
              setImportError('');
            }}
            contentStyle={styles.actionRow}
          >
            <AppIcon name="download" size={18} color={mineralInk.primary} />
            <View style={styles.rowTextCol}>
              <Text style={styles.rowTitle}>恢复备份</Text>
              <Text style={styles.rowSub}>粘贴 JSON 导入本地记录</Text>
            </View>
            <AppIcon
              name={importOpen ? 'chevron-up' : 'chevron-down'}
              size={14}
              color={mineralInk.tertiary}
            />
          </LuminousPressable>
        </GlassSurface>

        {exportPreview ? (
          <FadeSlideIn distance={4} style={styles.box}>
            <Text style={styles.boxLabel}>已生成备份（可长按全选）</Text>
            <TextInput
              value={exportPreview}
              multiline
              editable={false}
              selectTextOnFocus
              style={styles.jsonBox}
            />
          </FadeSlideIn>
        ) : null}

        {importOpen ? (
          <FadeSlideIn distance={4} style={styles.box}>
            <TextInput
              value={importText}
              onChangeText={(v) => {
                setImportText(v);
                if (importError) setImportError('');
              }}
              placeholder="在此粘贴备份 JSON 内容"
              placeholderTextColor={mineralInk.placeholder}
              multiline
              textAlignVertical="top"
              style={styles.jsonInput}
            />
            {importError ? (
              <Text style={styles.errorText}>{importError}</Text>
            ) : null}
            <AppButton
              variant="primary"
              size="md"
              fullWidth
              disabled={!importText.trim()}
              label="导入并覆盖"
              onPress={handleImport}
            />
          </FadeSlideIn>
        ) : null}

        <GlassSurface variant="card" radius={18}>
          {hasSampleData ? (
            <LuminousPressable
              scaleTo={0.985}
              onPress={handleClearSamples}
              contentStyle={styles.actionRow}
            >
              <AppIcon
                name="trash"
                size={18}
                color={mineralGlaze.cinnabar}
              />
              <View style={styles.rowTextCol}>
                <Text
                  style={[
                    styles.rowTitle,
                    { color: mineralGlaze.cinnabar },
                  ]}
                >
                  清空示例数据
                </Text>
                <Text style={styles.rowSub}>
                  仅移除自带示例，保留个人记录
                </Text>
              </View>
            </LuminousPressable>
          ) : onLoadReal2026 ? (
            <LuminousPressable
              scaleTo={0.985}
              onPress={() => {
                confirmAction({
                  title: '重置为 2026 真实远征（17 条）？',
                  message: '将替换为 2026 全年 14 场演出 + 2 趟航班 + 1 次观光。',
                  confirmLabel: '重置载入',
                  destructive: true,
                  onConfirm: () => {
                    onLoadReal2026();
                    haptics.notifySuccess();
                    onShowToast('已载入 2026 真实远征（17 条）');
                    onClose();
                  },
                });
              }}
              contentStyle={styles.actionRow}
            >
              <AppIcon
                name="refresh"
                size={18}
                color={mineralInk.primary}
              />
              <View style={styles.rowTextCol}>
                <Text style={styles.rowTitle}>载入 2026 真实远征</Text>
                <Text style={styles.rowSub}>
                  14 场现场 · 2 趟航班 · 1 次奈良观光
                </Text>
              </View>
            </LuminousPressable>
          ) : (
            <LuminousPressable
              scaleTo={0.985}
              onPress={handleRestoreSamples}
              contentStyle={styles.actionRow}
            >
              <AppIcon
                name="sparkle"
                size={18}
                color={mineralInk.primary}
                active
              />
              <View style={styles.rowTextCol}>
                <Text style={styles.rowTitle}>载入示例行程</Text>
                <Text style={styles.rowSub}>
                  快速体验完整日程与足迹样式
                </Text>
              </View>
            </LuminousPressable>
          )}
        </GlassSurface>
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.page,
    paddingTop: 2,
    paddingBottom: spacing.sm,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
    color: mineralInk.primary,
    letterSpacing: -0.25,
  },
  scrollContent: {
    paddingHorizontal: spacing.page,
    paddingTop: 6,
    gap: 14,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 15,
    paddingVertical: 14,
    gap: 13,
  },
  disabledRow: {
    opacity: 0.4,
  },
  rowTextCol: {
    flex: 1,
  },
  rowTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: mineralInk.primary,
  },
  rowSub: {
    fontSize: 12,
    color: mineralInk.tertiary,
    marginTop: 2,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: mineralInk.hairline,
    marginLeft: 46,
    marginRight: 15,
  },
  box: {
    backgroundColor: mineralCanvas.recessedOnSheet,
    borderRadius: radii.md,
    padding: 12,
    gap: 8,
  },
  boxLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: mineralInk.secondary,
  },
  jsonBox: {
    backgroundColor: mineralCanvas.surfacePure,
    borderRadius: radii.sm,
    padding: 10,
    fontSize: 11.5,
    color: mineralInk.secondary,
    maxHeight: 110,
    ...webInputReset,
  },
  jsonInput: {
    backgroundColor: mineralCanvas.surfacePure,
    borderRadius: radii.sm,
    padding: 10,
    minHeight: 88,
    maxHeight: 140,
    fontSize: 12,
    color: mineralInk.primary,
    ...webInputReset,
  },
  errorText: {
    fontSize: 12,
    fontWeight: '600',
    color: mineralGlaze.cinnabar,
  },
});
