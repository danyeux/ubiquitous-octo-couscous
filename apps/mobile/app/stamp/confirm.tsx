import React from 'react';
import { View, Text } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Alert } from 'heroui-native/alert';
import { Button } from 'heroui-native/button';
import { Spinner } from 'heroui-native/spinner';
import {
  WarningCircle,
  XCircle,
  CheckCircle,
  Gift,
  CreditCard,
  Question,
} from 'phosphor-react-native';

import { useStampCollection } from '../../hooks/useStampCollection';

export default function StampConfirmScreen() {
  const { data } = useLocalSearchParams<{ data: string }>();
  const { t } = useTranslation();
  const { result, collecting, collected, error, collectStamp } = useStampCollection(data);

  if (!data) {
    return (
      <View className="flex-1 items-center justify-center bg-background px-8">
        <WarningCircle size={64} color="#9ca3af" />
        <Text className="text-base text-muted mt-4">No stamp data received</Text>
      </View>
    );
  }

  if (collecting) {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        <Spinner size="lg" />
        <Text className="text-base text-muted mt-4">{t('common.loading')}</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View className="flex-1 items-center justify-center bg-background px-8">
        <XCircle size={80} color="#ef4444" weight="fill" />
        <Text className="text-2xl font-bold text-danger mt-4">{t('scan.failed')}</Text>
        <Alert status="danger" className="mt-4 w-full">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Description>{t(error.key)}</Alert.Description>
          </Alert.Content>
        </Alert>
        <Button className="w-full mt-8" onPress={() => router.back()}>
          <Button.Label>{t(error.retriable ? 'common.retry' : 'common.close')}</Button.Label>
        </Button>
      </View>
    );
  }

  if (collected) {
    return (
      <View className="flex-1 items-center justify-center bg-background px-8">
        <CheckCircle size={80} color="#10b981" weight="fill" />
        <Text className="text-[28px] font-bold text-success mt-4">{t('scan.success')}</Text>
        <Text className="text-lg text-accent font-medium mt-2">{result?.reward}</Text>
        <Text className="text-base text-muted mt-2">
          {result?.stampsCollected} / {result?.stampTarget} stamps
        </Text>

        {result?.rewardGranted && (
          <View className="mt-6 w-full rounded-lg bg-surface p-4 flex-row items-center gap-3">
            <Gift size={24} color="#f59e0b" weight="fill" />
            <Text className="font-semibold text-foreground">{t('cards.reward')}</Text>
          </View>
        )}

        <Button
          className="w-full mt-8"
          onPress={() => {
            if (result?.cardId) {
              router.replace(`/card/${result.cardId}`);
            } else {
              router.replace('/(tabs)/stamps');
            }
          }}
        >
          <CreditCard size={18} color="#fff" weight="fill" />
          <Button.Label>View Card</Button.Label>
        </Button>
      </View>
    );
  }

  return (
    <View className="flex-1 items-center justify-center bg-background px-8">
      <Question size={64} color="#4F46E5" />
      <Text className="text-2xl font-bold mt-4 text-foreground">Collect Stamp?</Text>
      <Text className="text-lg text-accent font-medium mt-2">{result?.reward ?? 'Stamp Card'}</Text>
      <Text className="text-base text-muted text-center mt-4">
        You are about to collect a stamp at this business.
      </Text>

      <Button size="lg" className="w-full mt-8" onPress={collectStamp}>
        <Button.Label>{t('common.confirm')}</Button.Label>
      </Button>
      <Button variant="ghost" className="w-full mt-3" onPress={() => router.back()}>
        <Button.Label>{t('common.cancel')}</Button.Label>
      </Button>
    </View>
  );
}
