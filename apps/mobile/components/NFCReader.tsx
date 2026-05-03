import React from 'react';
import { View, Text } from 'react-native';
import { Alert } from 'heroui-native/alert';
import { Button } from 'heroui-native/button';
import { Spinner } from 'heroui-native/spinner';
import { Chip } from 'heroui-native/chip';
import { useTranslation } from 'react-i18next';
import { CheckCircle, Lightning, Clover, Star } from 'phosphor-react-native';
import { useThemeColor } from '@/hooks/useThemeColor';
import { useNFC } from '../hooks/useNFC';

export interface NFCReaderProps {
  onCollected?: () => void;
}

export function NFCReader({ onCollected }: NFCReaderProps) {
  const { t } = useTranslation();
  const accentColor = useThemeColor('accent');
  const successColor = useThemeColor('success');
  const { isScanning, result, error, startScan } = useNFC();

  React.useEffect(() => {
    if (result?.success) {
      onCollected?.();
    }
  }, [onCollected, result]);

  return (
    <View className="items-center justify-center p-8">
      {isScanning ? (
        <>
          <Spinner size="lg" />
          <Text className="text-base text-muted mt-4 text-center">{t('scan.nfcHoldNearTag')}</Text>
        </>
      ) : result?.success ? (
        <View className="items-center gap-3">
          <CheckCircle size={56} color={successColor} weight="fill" />
          <Text className="text-xl font-semibold text-success">
            {(result.effectiveValue ?? 1) > 1
              ? t('scan.stamps_collected_count', { count: result.effectiveValue ?? 1 })
              : t('scan.success')}
          </Text>
          {result.stampsCollected != null ? (
            <Text className="text-base text-muted">
              {t('scan.collectedTotal', { count: result.stampsCollected })}
            </Text>
          ) : null}
          {result.appliedModifiers?.length ? (
            <View className="flex-row flex-wrap justify-center gap-2">
              {result.appliedModifiers.includes('first_visit_double') ? (
                <Chip color="accent">
                  <Star size={14} color={accentColor} weight="fill" />
                  <Chip.Label>{t('scan.modifier_first_visit')}</Chip.Label>
                </Chip>
              ) : null}
              {result.appliedModifiers.includes('streak_bonus') ? (
                <Chip color="accent">
                  <Lightning size={14} color={accentColor} weight="fill" />
                  <Chip.Label>{t('scan.modifier_streak')}</Chip.Label>
                </Chip>
              ) : null}
              {result.appliedModifiers.includes('lucky_double') ? (
                <Chip color="accent">
                  <Clover size={14} color={accentColor} weight="fill" />
                  <Chip.Label>{t('scan.modifier_lucky')}</Chip.Label>
                </Chip>
              ) : null}
            </View>
          ) : null}
          {result.rewardGranted ? (
            <Chip color="accent">
              <Chip.Label>{t('scan.rewardEarned')}</Chip.Label>
            </Chip>
          ) : null}
          <Button onPress={startScan} variant="outline">
            <Button.Label>{t('scan.scanAgain')}</Button.Label>
          </Button>
        </View>
      ) : error ? (
        <>
          <Alert status="danger" className="w-full mb-4">
            <Alert.Indicator />
            <Alert.Content>
              <Alert.Description>{t(error.key)}</Alert.Description>
            </Alert.Content>
          </Alert>
          {error.retriable ? (
            <Button onPress={startScan}>
              <Button.Label>{t('common.retry')}</Button.Label>
            </Button>
          ) : null}
        </>
      ) : (
        <Button size="lg" onPress={startScan}>
          <Button.Label>{t('scan.startNfc')}</Button.Label>
        </Button>
      )}
    </View>
  );
}
