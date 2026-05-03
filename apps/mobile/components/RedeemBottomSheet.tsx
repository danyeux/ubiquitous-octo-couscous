import React, { useState, useCallback, useMemo, useRef } from 'react';
import { View, Text } from 'react-native';
import { BottomSheet } from 'heroui-native/bottom-sheet';
import { Spinner } from 'heroui-native/spinner';
import { Button } from 'heroui-native/button';
import { useThemeColor } from '@/hooks/useThemeColor';
import { CheckCircle, XCircle, Gift, Clock } from 'phosphor-react-native';
import { useTranslation } from 'react-i18next';
import * as Haptics from 'expo-haptics';

import { SlideToRedeem } from './SlideToRedeem';
import type { AvailableReward } from '../hooks/useStamps';

type RedeemState = 'idle' | 'redeeming' | 'success' | 'error';

interface RedeemBottomSheetProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  reward: AvailableReward | null;
  onRedeem: (rewardId: string) => Promise<{ stampsRemaining: number }>;
  onRedeemComplete?: () => void;
}

export function RedeemBottomSheet({
  isOpen,
  onOpenChange,
  reward,
  onRedeem,
  onRedeemComplete,
}: RedeemBottomSheetProps) {
  const [redeemState, setRedeemState] = useState<RedeemState>('idle');
  const [stampsRemaining, setStampsRemaining] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const { t } = useTranslation();
  const autoCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const successColor = useThemeColor('success');
  const dangerColor = useThemeColor('danger');
  const mutedColor = useThemeColor('muted');

  const snapPoints = useMemo(() => ['50%'], []);

  const resetState = useCallback(() => {
    setRedeemState('idle');
    setStampsRemaining(null);
    setErrorMsg('');
    if (autoCloseTimerRef.current) {
      clearTimeout(autoCloseTimerRef.current);
    }
  }, []);

  const handleOpenChange = useCallback(
    (open: boolean) => {
      if (!open) {
        resetState();
      }
      onOpenChange(open);
    },
    [onOpenChange, resetState],
  );

  const handleSlideComplete = useCallback(async () => {
    if (!reward || redeemState !== 'idle') return;

    setRedeemState('redeeming');

    try {
      const result = await onRedeem(reward.id);
      setStampsRemaining(result.stampsRemaining);
      setRedeemState('success');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onRedeemComplete?.();

      autoCloseTimerRef.current = setTimeout(() => {
        handleOpenChange(false);
      }, 2000);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('rewards.redeemedError'));
      setRedeemState('error');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    }
  }, [reward, redeemState, onRedeem, onRedeemComplete, handleOpenChange, t]);

  const expiresLabel = reward?.expiresAt
    ? new Date(reward.expiresAt).toLocaleDateString()
    : null;

  return (
    <BottomSheet isOpen={isOpen} onOpenChange={handleOpenChange}>
      <BottomSheet.Portal>
        <BottomSheet.Overlay />
        <BottomSheet.Content snapPoints={snapPoints} enablePanDownToClose>
          <View className="px-5 pb-8 flex-1">
            <BottomSheet.Title className="text-center mb-6 text-lg font-semibold">
              {t('rewards.redeem')}
            </BottomSheet.Title>

            {redeemState === 'idle' && reward && (
              <View className="flex-1 justify-between">
                <View className="items-center gap-3">
                  <View className="w-16 h-16 rounded-full bg-accent/10 items-center justify-center">
                    <Gift size={32} color={successColor} weight="fill" />
                  </View>
                  <Text className="text-xl font-bold text-foreground text-center">
                    {reward.reward}
                  </Text>
                  {expiresLabel && (
                    <View className="flex-row items-center gap-1">
                      <Clock size={14} color={mutedColor} />
                      <Text className="text-sm text-muted">
                        {expiresLabel}
                      </Text>
                    </View>
                  )}
                </View>

                <View className="mt-6">
                  <SlideToRedeem
                    label={t('rewards.slideToRedeem')}
                    onComplete={handleSlideComplete}
                  />
                </View>
              </View>
            )}

            {redeemState === 'redeeming' && (
              <View className="flex-1 items-center justify-center gap-4">
                <Spinner size="lg" />
                <Text className="text-base text-muted">{t('rewards.redeeming')}</Text>
              </View>
            )}

            {redeemState === 'success' && (
              <View className="flex-1 items-center justify-center gap-4">
                <CheckCircle size={64} color={successColor} weight="fill" />
                <Text className="text-2xl font-bold text-success">
                  {t('rewards.redeemSuccess')}
                </Text>
                {stampsRemaining !== null && (
                  <Text className="text-base text-muted">
                    {t('rewards.stampsRemaining', { count: stampsRemaining })}
                  </Text>
                )}
              </View>
            )}

            {redeemState === 'error' && (
              <View className="flex-1 items-center justify-center gap-4">
                <XCircle size={64} color={dangerColor} weight="fill" />
                <Text className="text-2xl font-bold text-danger">
                  {t('common.error')}
                </Text>
                <Text className="text-base text-muted text-center">{errorMsg}</Text>
                <Button onPress={() => handleOpenChange(false)} className="mt-4 w-full">
                  <Button.Label>{t('common.close')}</Button.Label>
                </Button>
              </View>
            )}
          </View>
        </BottomSheet.Content>
      </BottomSheet.Portal>
    </BottomSheet>
  );
}
