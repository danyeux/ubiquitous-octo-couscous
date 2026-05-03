import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, FlatList, RefreshControl, Text, Pressable } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Button } from 'heroui-native/button';
import { Card } from 'heroui-native/card';
import { Skeleton } from 'heroui-native/skeleton';
import { useToast } from 'heroui-native';
import { useThemeColor } from '@/hooks/useThemeColor';
import { GridFour, Scan } from 'phosphor-react-native';

import { DEFAULT_CARD_THEME } from '@bonuscard/shared';
import { useStamps, StampCard as StampCardType, AvailableReward } from '../hooks/useStamps';
import { useRewards } from '../hooks/useRewards';
import { useAuth } from '../hooks/useAuth';
import { BonusCard } from './bonus-card/BonusCard';
import { RedeemBottomSheet } from './RedeemBottomSheet';
import { useScan } from '../lib/scan-context';

function StampCardSkeleton() {
  return (
    <View className="mx-4 mb-3">
      <Skeleton style={{ aspectRatio: 1.588, width: '100%', borderRadius: 14 }} />
    </View>
  );
}

const StampListItem = React.memo(function StampListItem({
  card,
  onRedeemPress,
}: {
  card: StampCardType;
  onRedeemPress?: () => void;
}) {
  return (
    <View className="mx-4 mb-3">
      <BonusCard
        businessName={card.businessName}
        businessLogo={card.businessLogo}
        rewardName={card.reward}
        currentStamps={card.currentStamps}
        targetStamps={card.targetStamps}
        cardTheme={card.cardTheme ?? DEFAULT_CARD_THEME}
        onPress={() => router.push({ pathname: '/shop/[id]', params: { id: card.businessId } })}
        onClaim={card.hasAvailableReward && onRedeemPress ? onRedeemPress : undefined}
      />
    </View>
  );
});

interface StampsContentProps {
  refreshing?: boolean;
  onRefresh?: () => void;
  refreshTrigger?: number;
  registerRefresh?: (refresh: () => Promise<void>) => void;
  searchValue?: string;
}

export function StampsContent({
  refreshing,
  onRefresh,
  refreshTrigger,
  registerRefresh,
  searchValue = '',
}: StampsContentProps) {
  const { t } = useTranslation();
  const accentColor = useThemeColor('accent');
  const mutedColor = useThemeColor('muted');
  const accentForeground = useThemeColor('accent-foreground');
  const { open: openScan } = useScan();
  const { cards, isLoading, refresh } = useStamps();
  const { redeemReward } = useRewards();
  const { user } = useAuth();
  const { toast } = useToast();

  const [redeemSheetOpen, setRedeemSheetOpen] = useState(false);
  const [selectedReward, setSelectedReward] = useState<AvailableReward | null>(null);

  const handleRedeemPress = useCallback(
    (card: StampCardType) => {
      if (!user) {
        toast.show({
          variant: 'accent',
          label: t('rewards.signUpToRedeem'),
          description: t('rewards.signUpToRedeemDesc'),
          actionLabel: t('auth.register'),
          onActionPress: ({ hide }) => {
            hide();
            router.push({ pathname: '/profile', params: { mode: 'signup' } });
          },
        });
        return;
      }
      if (card.oldestAvailableReward) {
        setSelectedReward(card.oldestAvailableReward);
        setRedeemSheetOpen(true);
      }
    },
    [user, toast, t],
  );

  const handleRedeem = useCallback(
    async (rewardId: string) => {
      return redeemReward(rewardId);
    },
    [redeemReward],
  );

  const handleRedeemComplete = useCallback(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    if (refreshTrigger && refreshTrigger > 0) {
      refresh();
    }
  }, [refreshTrigger, refresh]);

  useEffect(() => {
    registerRefresh?.(refresh);
  }, [refresh, registerRefresh]);

  const normalizedQuery = searchValue.trim().toLowerCase();

  const filteredCards = useMemo(() => {
    if (!normalizedQuery) return cards;

    return cards.filter((card) => card.reward.toLowerCase().includes(normalizedQuery));
  }, [cards, normalizedQuery]);

  return (
    <View className="flex-1 bg-background">
      <View className="px-5 pb-3 pt-4">
        <View className="flex-row items-center gap-2">
          <GridFour size={20} color={accentColor} weight="fill" />
          <Text className="text-lg font-semibold text-foreground">{t('stamps.title')}</Text>
        </View>
      </View>

      {isLoading ? (
        <View>
          <StampCardSkeleton />
          <StampCardSkeleton />
          <StampCardSkeleton />
        </View>
      ) : filteredCards.length === 0 ? (
        <View className="flex-1 items-center justify-center px-8 gap-4">
          <View className="w-20 h-20 rounded-full bg-surface items-center justify-center">
            <GridFour size={40} color={mutedColor} />
          </View>
          <Text className="text-muted text-center text-base">{t('stamps.empty')}</Text>
          <Button onPress={openScan}>
            <Scan size={18} color={accentForeground} />
            <Button.Label>{t('scan.title')}</Button.Label>
          </Button>
        </View>
      ) : (
        <FlatList
          data={filteredCards}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => <StampListItem card={item} onRedeemPress={() => handleRedeemPress(item)} />}
          contentContainerStyle={{ paddingBottom: 180 }}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} />}
        />
      )}

      <RedeemBottomSheet
        isOpen={redeemSheetOpen}
        onOpenChange={setRedeemSheetOpen}
        reward={selectedReward}
        onRedeem={handleRedeem}
        onRedeemComplete={handleRedeemComplete}
      />
    </View>
  );
}
