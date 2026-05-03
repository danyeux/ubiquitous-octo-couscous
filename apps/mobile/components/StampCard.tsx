import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { resolveCardTheme, getContrastColor, type CardTheme } from '@bonuscard/shared';
import { Gift } from 'phosphor-react-native';
import { useTranslation } from 'react-i18next';
import { StampGrid } from './StampGrid';

export interface StampCardProps {
  reward: string;
  currentStamps: number;
  targetStamps: number;
  cardTheme?: CardTheme;
  hasAvailableReward?: boolean;
  onRedeemPress?: () => void;
}

export function StampCard({
  reward,
  currentStamps,
  targetStamps,
  cardTheme,
  hasAvailableReward,
  onRedeemPress,
}: StampCardProps) {
  const { t } = useTranslation();
  const isComplete = currentStamps >= targetStamps;
  const showRedeem = isComplete && hasAvailableReward && !!onRedeemPress;
  const resolved = resolveCardTheme(cardTheme);

  const borderColor = isComplete
    ? (resolved.complete_border_color ?? resolved.filled_stamp_bg)
    : undefined;

  const hasCustomColors = cardTheme?.filled_stamp_bg || cardTheme?.filled_stamp_color || cardTheme?.empty_stamp_bg || cardTheme?.empty_stamp_color;

  return (
    <View
      className={`rounded-lg ${isComplete && !borderColor ? 'border border-success' : ''}`}
      style={{
        ...(resolved.card_bg_color ? { backgroundColor: resolved.card_bg_color } : {}),
        ...(borderColor ? { borderWidth: 1, borderColor } : {}),
      }}
    >
      <View className="p-4 gap-3">
        <View className="flex-row items-center justify-between">
          <Text
            className="text-sm font-semibold"
            style={resolved.card_bg_color ? { color: getContrastColor(resolved.card_bg_color) } : undefined}
          >
            {reward}
          </Text>
          <Text
            className="text-xs font-medium"
            style={{ color: resolved.card_bg_color ? getContrastColor(resolved.card_bg_color) : '#9CA3AF' }}
          >
            {t('stamps.collected', { current: currentStamps, total: targetStamps })}
          </Text>
        </View>
        <StampGrid
          current={currentStamps}
          target={targetStamps}
          filledColor={hasCustomColors ? resolved.filled_stamp_color : undefined}
          filledBg={hasCustomColors ? resolved.filled_stamp_bg : undefined}
          emptyBg={hasCustomColors ? resolved.empty_stamp_bg : undefined}
          stampIcon={resolved.stamp_icon}
          stampShape={resolved.stamp_shape}
        />
        {showRedeem && (
          <Pressable
            onPress={onRedeemPress}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              alignSelf: 'center',
              gap: 6,
              paddingHorizontal: 14,
              paddingVertical: 6,
              borderRadius: 16,
              backgroundColor: resolved.filled_stamp_bg ?? '#4F46E5',
              marginTop: 4,
            }}
          >
            <Gift
              size={14}
              color={resolved.filled_stamp_color ?? '#fff'}
              weight="fill"
            />
            <Text
              style={{
                fontSize: 13,
                fontWeight: '600',
                color: resolved.filled_stamp_color ?? '#fff',
              }}
            >
              {t('rewards.redeem')}
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}
