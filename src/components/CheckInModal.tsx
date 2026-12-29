import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  Image,
  Keyboard,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CheckInPayload, EventItem, MoodTag } from '../types/event';
import { MOOD_META, MOOD_ORDER } from '../utils/eventMeta';
import {
  AppButton,
  AppIcon,
  GlassChip,
  GlassIconButton,
  soraFixedStage,
  soraFonts,
  soraRadius,
  useSoraTheme,
  webInputReset,
} from '../ui';
import { motion, useReducedMotion } from '../theme/motion';
import * as haptics from '../utils/haptics';
import {
  BottomSheet,
  BottomSheetDragHeader,
  BottomSheetScrollView,
} from './motion/BottomSheet';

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
  const { theme } = useSoraTheme();
  const c = theme.color;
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
    if (event) setDisplayEvent(event);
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
    Animated.spring(stampScale, { toValue: 0.88, ...motion.springSnappy }).start();
  };

  const handlePressOut = () => {
    if (stamped || reduced) return;
    Animated.spring(stampScale, { toValue: 1, ...motion.springSnappy }).start();
  };

  const handleSaveEdit = () => {
    if (!activeEvent) return;
    haptics.notifySuccess();
    Keyboard.dismiss();
    onConfirm(
      activeEvent.id,
      { photoUri, mood, memoryLine: memoryLine.trim() || undefined },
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
          Animated.spring(stampScale, { toValue: 1, ...motion.springStamp }),
        ]),
        Animated.spring(stampRotate, { toValue: 1, ...motion.springStamp }),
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

  const sealColor = c.semantic.danger;

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      surface="frosted"
      keyboardAware
      maxHeight="88%"
      zIndex={48}
    >
      <BottomSheetDragHeader style={styles.topBar}>
        <Text
          style={[styles.title, { color: c.text.primary }]}
          numberOfLines={1}
        >
          {activeEvent?.title}
        </Text>
        <GlassIconButton
          variant="tonal"
          size={34}
          iconSize={16}
          icon="close"
          iconColor={c.text.secondary}
          accessibilityLabel="取消"
          onPress={onClose}
        />
      </BottomSheetDragHeader>

      <BottomSheetScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 20) + 10 },
        ]}
      >
        {photoUri ? (
          <View style={[styles.photoPreviewWrap, { backgroundColor: c.bg.layer.recessed }]}>
            <Image source={{ uri: photoUri }} style={styles.photoPreview} />
            <View style={styles.photoActions}>
              <Pressable
                onPress={handlePickPhoto}
                style={[styles.photoChip, { backgroundColor: soraFixedStage.scrimLow }]}
              >
                <AppIcon name="refresh" size={14} color={soraFixedStage.inkPrimary} />
              </Pressable>
              <Pressable
                onPress={() => setPhotoUri(undefined)}
                style={[styles.photoChip, { backgroundColor: soraFixedStage.scrimLow }]}
              >
                <AppIcon name="close" size={14} color={soraFixedStage.inkPrimary} />
              </Pressable>
            </View>
          </View>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="添加照片"
            onPress={handlePickPhoto}
            style={[
              styles.photoPicker,
              { backgroundColor: c.bg.surface.elevated },
            ]}
          >
            <AppIcon name="photo-plus" size={24} color={c.semantic.accent} />
          </Pressable>
        )}

        <View style={styles.moodRow}>
          {MOOD_ORDER.map((key) => {
            const item = MOOD_META[key];
            const active = mood === key;
            return (
              <GlassChip
                key={key}
                size="sm"
                tone="tonal"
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
          placeholder="此刻"
          placeholderTextColor={c.text.disabled}
          multiline
          textAlignVertical="top"
          style={[
            styles.input,
            styles.memoryInput,
            { backgroundColor: c.bg.surface.elevated, color: c.text.primary },
            webInputReset,
          ]}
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
              label="保存"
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
                    borderColor: sealColor,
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
                    borderColor: sealColor,
                    opacity: ripple2Opacity,
                    transform: [{ scale: ripple2Scale }],
                  },
                ]}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={stamped ? '已落印' : '落印打卡'}
                onPressIn={handlePressIn}
                onPressOut={handlePressOut}
                onPress={handleSubmitCheckIn}
              >
                <Animated.View
                  style={[
                    styles.physicalSeal,
                    { backgroundColor: sealColor },
                    theme.shadow.drop.md,
                    {
                      transform: reduced
                        ? []
                        : [{ scale: stampScale }, { rotate: spin }],
                    },
                  ]}
                >
                  <View style={styles.sealInnerRing}>
                    <Text style={[styles.sealText, { color: c.text.onPrimary }]}>済</Text>
                  </View>
                </Animated.View>
              </Pressable>
            </View>
          </View>
        )}
      </BottomSheetScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 4,
    paddingBottom: 12,
    gap: 12,
  },
  title: {
    flex: 1,
    fontFamily: soraFonts.uiSemiBold,
    fontSize: 17,
    lineHeight: 23,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 4,
    gap: 16,
  },
  photoPicker: {
    borderRadius: soraRadius.md,
    height: 92,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoPreviewWrap: {
    position: 'relative',
    borderRadius: soraRadius.md,
    overflow: 'hidden',
    aspectRatio: 4 / 3,
    maxHeight: 210,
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
    gap: 10,
  },
  photoChip: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moodRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  input: {
    borderRadius: soraRadius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: soraFonts.uiRegular,
    fontSize: 14,
  },
  memoryInput: {
    minHeight: 76,
    maxHeight: 132,
    lineHeight: 20,
  },
  saveStage: {
    paddingTop: 4,
  },
  stampStage: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 12,
    paddingBottom: 10,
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
  },
  physicalSeal: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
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
    fontFamily: soraFonts.displaySemiBold,
    fontSize: 28,
    lineHeight: 31,
    includeFontPadding: false,
  },
});
