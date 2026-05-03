import React, { useState } from 'react';
import { View, Text, Alert as RNAlert } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Button } from 'heroui-native/button';
import { Chip } from 'heroui-native/chip';
import { Separator } from 'heroui-native/separator';
import { Spinner } from 'heroui-native/spinner';
import { ArrowLeft, Gift, CheckCircle } from 'phosphor-react-native';

import { useRewards } from '../../hooks/useRewards';

export default function RewardDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const { getReward, redeemReward, isLoading } = useRewards();
  const [redeeming, setRedeeming] = useState(false);

  const reward = getReward(id);

  if (isLoading) {
    return (
      <View className="flex-1 items-center justify-center bg-background gap-3">
        <Spinner size="lg" />
        <Text className="text-base text-muted">{t('common.loading')}</Text>
      </View>
    );
  }

  if (!reward) {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        <Gift size={64} color="#d1d5db" />
        <Text className="text-base text-muted mt-4">Reward not found</Text>
      </View>
    );
  }

  const isExpired = reward.expiresAt ? new Date(reward.expiresAt) < new Date() : false;
  const isRedeemed = reward.status === 'redeemed';
  const canRedeem = !isExpired && !isRedeemed;

  const handleRedeem = () => {
    RNAlert.alert(
      t('rewards.redeem'),
      `Are you sure you want to redeem "${reward.reward}"? This action cannot be undone.`,
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('rewards.redeem'),
          onPress: async () => {
            setRedeeming(true);
            try {
              await redeemReward(id);
              RNAlert.alert(t('common.success'), t('rewards.redeemedSuccess'), [
                { text: t('common.ok'), onPress: () => router.back() },
              ]);
            } catch {
              RNAlert.alert(t('common.error'), t('rewards.redeemedError'));
            } finally {
              setRedeeming(false);
            }
          },
        },
      ],
    );
  };

  return (
    <View className="flex-1 bg-background px-4" style={{ paddingTop: insets.top }}>
      <View className="py-3">
        <Button
          variant="ghost"
          size="sm"
          onPress={() => router.back()}
          accessibilityLabel="Go back"
        >
          <ArrowLeft size={22} color="#9ca3af" />
        </Button>
      </View>

      <View className="mt-2 rounded-lg bg-background-50 p-8 items-center">
        {isRedeemed ? (
          <CheckCircle size={64} color="#10b981" weight="fill" />
        ) : (
          <Gift size={64} color="#4F46E5" weight="fill" />
        )}

        <Text className="text-2xl font-bold mt-5 text-center">{reward.reward}</Text>

        <Separator className="my-4 w-full" />

        {reward.expiresAt && (
          <Text className={`text-sm mt-4 ${isExpired ? 'text-danger' : 'text-muted'}`}>
            {isExpired
              ? t('rewards.expired')
              : `Expires: ${new Date(reward.expiresAt).toLocaleDateString()}`}
          </Text>
        )}

        {isRedeemed && (
          <Chip color="success" className="mt-5">
            <Chip.Label>{t('rewards.redeemed')}</Chip.Label>
          </Chip>
        )}
      </View>

      {canRedeem && (
        <Button size="lg" className="w-full mt-6" onPress={handleRedeem} isDisabled={redeeming}>
          {redeeming ? <Spinner size="sm" /> : <Gift size={20} color="#fff" weight="fill" />}
          <Button.Label>{t('rewards.redeem')}</Button.Label>
        </Button>
      )}
    </View>
  );
}
