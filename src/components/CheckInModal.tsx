import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  Image,
  Keyboard,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CheckInPayload, EventItem, MoodTag } from '../types/event';
import { MOOD_META, MOOD_ORDER } from '../data/seed';
import {
  AppButton,
  AppIcon,
  GlassChip,
  GlassIconButton,
  LuminousPressable,
  mineralCanvas,
  mineralGlaze,
  mineralInk,
  radii,
  shadows,
  spacing,
  typeScale,
  webInputReset,
} from '../ui';
import { motion, useReducedMotion } from '../theme/motion';
import * as haptics from '../utils/haptics';
import { BottomSheet } from './motion/BottomSheet';

interface CheckInModalProps {
  visible: boolean;
  event: EventItem | null;
  mode?: 'checkin' | 'edit';
  onClose: () => void;
  onConfirm: (eventId: string, payload: CheckInPayload, isEdit: boolean) => void;
}

export function CheckInModal({
  visible,
  event,
  mode = 'checkin',
  onClose,
  onConfirm,
}: CheckInModalProps) {
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const [displayEvent, setDisplayEvent] = useState<EventItem | null>(event);
  const [photoUri, setPhotoUri] = useState<string | undefined>(undefined);
  const [mood, setMood] = useState<MoodTag | undefined>('worth');
  const [memoryLine, setMemoryLine] = useState('');
  const [stamped, setStamped] = useState(false);

  const submitTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stampScale = useRef(new Animated.Value(1)).current;
  const stampRotate = useRef(new Animated.Value(0)).current;
  const ripple1Scale = useRef(new Animated.Value(0.9)).current;
  const ripple1Opacity = useRef(new Animated.Value(0)).current;
  const ripple2Scale = useRef(new Animated.Value(0.9)).current;
  const ripple2Opacity = useRef(new Animated.Value(0)).current;

  const isEditMode = mode === 'edit';

  useEffect(() => {
    if (event) {
      setDisplayEvent(event);
    }
  }, [event]);

  useEffect(() => {
    if (visible && event) {
      setPhotoUri(event.photoUri);
      setMood(event.mood ?? (isEditMode ? undefined : 'worth'));
      setMemoryLine(event.memoryLine ?? '');
      setStamped(false);
      stampScale.setValue(1);
      stampRotate.setValue(0);
      ripple1Scale.setValue(0.9);
      ripple1Opacity.setValue(0);
      ripple2Scale.setValue(0.9);
      ripple2Opacity.setValue(0);
    }
    return () => {
      if (submitTimer.current) {
        clearTimeout(submitTimer.current);
        submitTimer.current = null;
      }
    };
  }, [
    event,
    isEditMode,
    ripple1Opacity,
    ripple1Scale,
    ripple2Opacity,
    ripple2Scale,
    stampRotate,
    stampScale,
    visible,
  ]);

  const activeEvent = event ?? displayEvent;

  const handlePickPhoto = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
      });
      if (!result.canceled && result.assets[0]?.uri) {
        setPhotoUri(result.assets[0].uri);
      }
    } catch {
      if (Platform.OS !== 'web') {
        Alert.alert('无法打开相册', '请确认已授予相册访问权限。');
      }
    }
  };

  const handlePressIn = () => {
    if (stamped || reduced) return;
    Animated.spring(stampScale, {
      toValue: 0.88,
      ...motion.springSnappy,
    }).start();
  };

  const handlePressOut = () => {
    if (stamped || reduced) return;
    Animated.spring(stampScale, {
      toValue: 1,
      ...motion.springSnappy,
    }).start();
  };

  const handleSaveEdit = () => {
    if (!activeEvent) return;
    haptics.notifySuccess();
    Keyboard.dismiss();
    onConfirm(
      activeEvent.id,
      {
        photoUri,
        mood,
        memoryLine: memoryLine.trim() || undefined,
      },
      true
    );
    onClose();
  };

  const handleSubmitCheckIn = () => {
    if (!activeEvent || stamped) return;
    Keyboard.dismiss();
    setStamped(true);
    haptics.notifySuccess();

    if (!reduced) {
      ripple1Scale.setValue(0.9);
      ripple1Opacity.setValue(0.45);
      ripple2Scale.setValue(0.9);
      ripple2Opacity.setValue(0.32);

      Animated.parallel([
        Animated.sequence([
          Animated.spring(stampScale, {
            toValue: 1.24,
            stiffness: 420,
            damping: 14,
            mass: 0.7,
            useNativeDriver: motion.springStamp.useNativeDriver,
          }),
          Animated.spring(stampScale, {
            toValue: 1,
            ...motion.springStamp,
          }),
        ]),
        Animated.spring(stampRotate, {
          toValue: 1,
          ...motion.springStamp,
        }),
        Animated.parallel([
          Animated.timing(ripple1Scale, {
            toValue: 2.15,
            duration: 520,
            easing: motion.timingEnter.easing,
            useNativeDriver: motion.timingEnter.useNativeDriver,
          }),
          Animated.timing(ripple1Opacity, {
            toValue: 0,
            duration: 520,
            useNativeDriver: motion.timingEnter.useNativeDriver,
          }),
        ]),
        Animated.parallel([
          Animated.timing(ripple2Scale, {
            toValue: 1.75,
            delay: 90,
            duration: 460,
            easing: motion.timingEnter.easing,
            useNativeDriver: motion.timingEnter.useNativeDriver,
          }),
          Animated.timing(ripple2Opacity, {
            toValue: 0,
            delay: 90,
            duration: 460,
            useNativeDriver: motion.timingEnter.useNativeDriver,
          }),
        ]),
      ]).start();
    }

    const payload: CheckInPayload = {
      photoUri,
      mood,
      memoryLine: memoryLine.trim() || undefined,
    };

    submitTimer.current = setTimeout(() => {
      onConfirm(activeEvent.id, payload, false);
      onClose();
    }, 440);
  };

  const spin = stampRotate.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '-8deg'],
  });

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      surface="frosted"
      keyboardAware
      maxHeight="88%"
      zIndex={48}
    >
      <View style={styles.topBar}>
        <View style={styles.titleWrap}>
          {isEditMode ? (
            <Text style={styles.eyebrowLabel}>编辑足迹</Text>
          ) : null}
          <Text style={styles.title} numberOfLines={1}>
            {activeEvent?.title}
          </Text>
        </View>
        <GlassIconButton
          variant="tonal"
          size={34}
          iconSize={16}
          icon="close"
          iconColor={mineralInk.secondary}
          accessibilityLabel="取消"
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
        {photoUri ? (
          <View style={styles.photoPreviewWrap}>
            <Image source={{ uri: photoUri }} style={styles.photoPreview} />
            <View style={styles.photoActions}>
              <Pressable onPress={handlePickPhoto} style={styles.photoChip}>
                <AppIcon name="refresh" size={13} color={mineralInk.primary} />
                <Text style={styles.photoChipText}>更换</Text>
              </Pressable>
              <Pressable
                onPress={() => setPhotoUri(undefined)}
                style={styles.photoChip}
              >
                <AppIcon name="close" size={13} color={mineralInk.primary} />
                <Text style={styles.photoChipText}>移除</Text>
              </Pressable>
            </View>
          </View>
        ) : (
          <LuminousPressable
            scaleTo={0.98}
            sheenTone="light"
            onPress={handlePickPhoto}
            contentStyle={styles.photoPicker}
          >
            <AppIcon name="camera" size={24} color={mineralInk.tertiary} />
            <Text style={styles.photoPickerText}>现场照 / 票根（可选）</Text>
          </LuminousPressable>
        )}

        <View style={styles.moodRow}>
          {MOOD_ORDER.map((key) => {
            const item = MOOD_META[key];
            const active = mood === key;
            return (
              <GlassChip
                key={key}
                size="sm"
                tone="glass"
                label={`${item.symbol} ${item.label}`}
                active={active}
                onPress={() => setMood(active ? undefined : key)}
              />
            );
          })}
        </View>

        <TextInput
          value={memoryLine}
          onChangeText={setMemoryLine}
          placeholder="记下一句此刻…"
          placeholderTextColor={mineralInk.placeholder}
          multiline
          textAlignVertical="top"
          style={[styles.input, styles.memoryInput]}
          maxLength={140}
          returnKeyType="done"
          blurOnSubmit
          onSubmitEditing={() => Keyboard.dismiss()}
        />

        {isEditMode ? (
          <View style={styles.saveStage}>
            <AppButton
              variant="primary"
              size="lg"
              icon="check"
              label="保存修改"
              onPress={handleSaveEdit}
            />
          </View>
        ) : (
          <View style={styles.stampStage}>
            <View style={styles.stampAnchor}>
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.rippleRing,
                  {
                    opacity: ripple1Opacity,
                    transform: [{ scale: ripple1Scale }],
                  },
                ]}
              />
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.rippleRing,
                  {
                    opacity: ripple2Opacity,
                    transform: [{ scale: ripple2Scale }],
                  },
                ]}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="落印打卡"
                onPressIn={handlePressIn}
                onPressOut={handlePressOut}
                onPress={handleSubmitCheckIn}
              >
                <Animated.View
                  style={[
                    styles.physicalSeal,
                    {
                      transform: reduced
                        ? []
                        : [{ scale: stampScale }, { rotate: spin }],
                    },
                  ]}
                >
                  <View style={styles.sealInnerRing}>
                    <Text style={styles.sealText}>済</Text>
                  </View>
                </Animated.View>
              </Pressable>
            </View>

            <Text style={styles.stampCaption}>
              {stamped ? '已落印' : '轻点落印'}
            </Text>
          </View>
        )}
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
    gap: 12,
  },
  titleWrap: {
    flex: 1,
    gap: 1,
  },
  eyebrowLabel: {
    ...typeScale.telemetry,
    fontSize: 10.5,
    color: mineralInk.tertiary,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
    color: mineralInk.primary,
    letterSpacing: -0.25,
  },
  scrollContent: {
    paddingHorizontal: spacing.page,
    paddingTop: 4,
    gap: 16,
  },
  photoPicker: {
    backgroundColor: mineralCanvas.surfacePure,
    borderRadius: 20,
    paddingVertical: 28,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    overflow: 'hidden',
    ...shadows.surfaceCard,
  },
  photoPickerText: {
    fontSize: 13,
    fontWeight: '500',
    color: mineralInk.secondary,
  },
  photoPreviewWrap: {
    position: 'relative',
    borderRadius: 20,
    overflow: 'hidden',
    aspectRatio: 4 / 3,
    maxHeight: 210,
    backgroundColor: mineralCanvas.recessedOnSheet,
  },
  photoPreview: {
    width: '100%',
    height: '100%',
  },
  photoActions: {
    position: 'absolute',
    right: 10,
    bottom: 10,
    flexDirection: 'row',
    gap: 6,
  },
  photoChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.92)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.pill,
  },
  photoChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: mineralInk.primary,
  },
  moodRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  input: {
    backgroundColor: mineralCanvas.surfacePure,
    borderRadius: radii.md,
    paddingHorizontal: 14,
    paddingVertical: 13,
    fontSize: 14.5,
    color: mineralInk.primary,
    ...shadows.floatingOrb,
    ...webInputReset,
  },
  memoryInput: {
    minHeight: 74,
    maxHeight: 130,
    lineHeight: 20,
  },
  saveStage: {
    paddingTop: 4,
  },
  stampStage: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 10,
    paddingBottom: 6,
    gap: 10,
  },
  stampAnchor: {
    width: 84,
    height: 84,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  rippleRing: {
    position: 'absolute',
    width: 68,
    height: 68,
    borderRadius: 34,
    borderWidth: 2,
    borderColor: mineralGlaze.cinnabar,
  },
  physicalSeal: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: mineralGlaze.cinnabar,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    position: 'relative',
    ...shadows.cinnabarSeal,
  },
  sealInnerRing: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.44)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sealText: {
    ...typeScale.sealGlyph,
    fontSize: 28,
    color: mineralInk.onDarkPrimary,
    includeFontPadding: false,
  },
  stampCaption: {
    ...typeScale.telemetry,
    fontSize: 11.5,
    letterSpacing: 0.8,
    color: mineralInk.tertiary,
  },
});
