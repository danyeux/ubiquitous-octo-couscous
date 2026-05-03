import React, { useCallback, useState } from 'react';
import { View, Text, LayoutChangeEvent } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  interpolate,
  runOnJS,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { Gift } from 'phosphor-react-native';
import { useThemeColor } from '@/hooks/useThemeColor';

const THUMB_SIZE = 48;
const TRACK_HEIGHT = 56;
const COMPLETION_THRESHOLD = 0.85;

interface SlideToRedeemProps {
  onComplete: () => void;
  label: string;
  disabled?: boolean;
}

export function SlideToRedeem({ onComplete, label, disabled }: SlideToRedeemProps) {
  const translateX = useSharedValue(0);
  const [trackWidth, setTrackWidth] = useState(0);
  const [completed, setCompleted] = useState(false);

  const accentColor = useThemeColor('accent');
  const accentForeground = useThemeColor('accent-foreground');
  const surfaceColor = useThemeColor('surface');
  const mutedColor = useThemeColor('muted');

  const maxTranslate = trackWidth - THUMB_SIZE - 8; // 4px padding each side

  const handleComplete = useCallback(() => {
    setCompleted(true);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    onComplete();
  }, [onComplete]);

  const pan = Gesture.Pan()
    .enabled(!disabled && !completed && maxTranslate > 0)
    .onUpdate((event) => {
      translateX.value = Math.min(Math.max(event.translationX, 0), maxTranslate);
    })
    .onEnd(() => {
      if (maxTranslate > 0 && translateX.value / maxTranslate >= COMPLETION_THRESHOLD) {
        translateX.value = withSpring(maxTranslate, { damping: 15, stiffness: 200 });
        runOnJS(handleComplete)();
      } else {
        translateX.value = withSpring(0, { damping: 15, stiffness: 200 });
      }
    });

  const thumbStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  const labelStyle = useAnimatedStyle(() => {
    const opacity =
      maxTranslate > 0
        ? interpolate(translateX.value, [0, maxTranslate * 0.5], [1, 0], 'clamp')
        : 1;
    return { opacity };
  });

  const fillStyle = useAnimatedStyle(() => ({
    width: translateX.value + THUMB_SIZE + 4,
  }));

  const onLayout = useCallback((event: LayoutChangeEvent) => {
    setTrackWidth(event.nativeEvent.layout.width);
  }, []);

  return (
    <View
      onLayout={onLayout}
      style={{
        height: TRACK_HEIGHT,
        borderRadius: TRACK_HEIGHT / 2,
        backgroundColor: surfaceColor,
        justifyContent: 'center',
        overflow: 'hidden',
      }}
    >
      {/* Fill behind thumb */}
      <Animated.View
        style={[
          {
            position: 'absolute',
            left: 0,
            top: 0,
            bottom: 0,
            borderRadius: TRACK_HEIGHT / 2,
            backgroundColor: completed ? accentColor : `${accentColor}20`,
          },
          fillStyle,
        ]}
      />

      {/* Centered label */}
      <Animated.View
        style={[
          {
            position: 'absolute',
            left: 0,
            right: 0,
            alignItems: 'center',
            justifyContent: 'center',
          },
          labelStyle,
        ]}
      >
        <Text style={{ color: mutedColor, fontSize: 14, fontWeight: '600' }}>
          {completed ? '' : label}
        </Text>
      </Animated.View>

      {/* Draggable thumb */}
      <GestureDetector gesture={pan}>
        <Animated.View
          style={[
            {
              width: THUMB_SIZE,
              height: THUMB_SIZE,
              borderRadius: THUMB_SIZE / 2,
              backgroundColor: accentColor,
              alignItems: 'center',
              justifyContent: 'center',
              marginLeft: 4,
            },
            thumbStyle,
          ]}
        >
          <Gift size={22} color={accentForeground} weight="fill" />
        </Animated.View>
      </GestureDetector>
    </View>
  );
}
