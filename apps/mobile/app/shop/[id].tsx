import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, ScrollView, Text } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Button } from 'heroui-native/button';
import { Chip } from 'heroui-native/chip';
import { Separator } from 'heroui-native/separator';
import { Skeleton } from 'heroui-native/skeleton';
import { useToast } from 'heroui-native';
import { useThemeColor } from '@/hooks/useThemeColor';
import {
  ArrowLeft,
  Storefront,
  Scan,
  MapPin,
} from 'phosphor-react-native';

import {
  DEFAULT_CARD_THEME,
  resolveCardTheme,
  type CardTheme,
  type PublicBusinessLocation,
} from '@bonuscard/shared';
import { supabase } from '../../lib/supabase';
import { getShopById } from '../../data/shops';
import { getDeviceId } from '../../lib/device-id';
import { useRewards } from '../../hooks/useRewards';
import { useAuth } from '../../hooks/useAuth';
import { useScan } from '../../lib/scan-context';
import { BonusCard } from '../../components/bonus-card/BonusCard';
import { BusinessAvatar } from '../../components/business-avatar';
import { RedeemBottomSheet } from '../../components/RedeemBottomSheet';
import type { AvailableReward } from '../../hooks/useStamps';

type ShopDetail = {
  name: string;
  description: string | null;
  category: string;
  /** Card header color, derived from the resolved theme. */
  accentColor: string;
  /** Single source of truth: businesses.logo_url. null → initials fallback. */
  logo: string | null;
  stampTarget: number;
  reward: string;
  cardTheme?: CardTheme;
  locations: PublicBusinessLocation[];
};

type BusinessWithProgramsRow = {
  name: string;
  description: string | null;
  slug: string;
  logo_url: string | null;
  loyalty_programs: Array<{
    id: string;
    reward: string;
    stamp_target: number | null;
    program_type: string;
    card_theme: CardTheme | null;
  }>;
};

function isProgramRow(
  value: unknown,
): value is BusinessWithProgramsRow['loyalty_programs'][number] {
  return Boolean(
    value &&
    typeof value === 'object' &&
    'id' in value &&
    'program_type' in value &&
    'reward' in value,
  );
}

function isBusinessWithProgramsRow(value: unknown): value is BusinessWithProgramsRow {
  return Boolean(
    value &&
    typeof value === 'object' &&
    'name' in value &&
    'loyalty_programs' in value &&
    Array.isArray((value as { loyalty_programs?: unknown }).loyalty_programs) &&
    (value as { loyalty_programs: unknown[] }).loyalty_programs.every(isProgramRow),
  );
}

function isPublicBusinessLocation(value: unknown): value is PublicBusinessLocation {
  return Boolean(
    value &&
    typeof value === 'object' &&
    'location_id' in value &&
    'city_name' in value &&
    'formatted_address' in value,
  );
}

function LoadingSkeleton() {
  return (
    <View className="px-5 pt-8 gap-6">
      <View className="items-center gap-3">
        <Skeleton className="w-20 h-20 rounded-2xl" />
        <Skeleton className="h-6 w-48 rounded-md" />
        <Skeleton className="h-5 w-20 rounded-full" />
      </View>
      <Skeleton className="h-1 w-full rounded-full" />
      <View className="gap-2">
        <Skeleton className="h-4 w-full rounded-md" />
        <Skeleton className="h-4 w-3/4 rounded-md" />
      </View>
      <Skeleton className="h-28 w-full rounded-xl" />
    </View>
  );
}

export default function ShopDetailScreen() {
  const { id, cityId } = useLocalSearchParams<{ id: string; cityId?: string }>();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const [shop, setShop] = useState<ShopDetail | null>(null);
  const [currentStamps, setCurrentStamps] = useState(0);
  const [cardId, setCardId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const { open: openScan } = useScan();
  const { rewards, redeemReward, refresh: refreshRewards } = useRewards(cardId ?? undefined);
  const { user } = useAuth();
  const { toast } = useToast();
  const accentForeground = useThemeColor('accent-foreground');
  const accentColor = useThemeColor('accent');
  const mutedColor = useThemeColor('muted');

  const [redeemSheetOpen, setRedeemSheetOpen] = useState(false);

  const oldestAvailableReward = useMemo<AvailableReward | null>(() => {
    const available = rewards
      .filter((r) => r.status === 'available' && (!r.expiresAt || new Date(r.expiresAt) > new Date()))
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
    const r = available[0];
    if (!r) return null;
    return { id: r.id, reward: r.reward, rewardCode: r.rewardCode, expiresAt: r.expiresAt };
  }, [rewards]);

  const hasAvailableReward = user
    ? oldestAvailableReward !== null
    : currentStamps >= (shop?.stampTarget ?? Number.MAX_SAFE_INTEGER);

  const handleRedeemPress = useCallback(() => {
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
    if (oldestAvailableReward) {
      setRedeemSheetOpen(true);
    }
  }, [user, toast, t, oldestAvailableReward]);

  const handleRedeem = useCallback(
    async (rewardId: string) => {
      return redeemReward(rewardId);
    },
    [redeemReward],
  );

  const handleRedeemComplete = useCallback(async () => {
    await refreshRewards();
    if (supabase && cardId) {
      const { data: card } = await supabase
        .from('customer_cards')
        .select('current_stamps')
        .eq('id', cardId)
        .single();
      if (card) {
        setCurrentStamps(card.current_stamps);
      }
    }
  }, [refreshRewards, cardId]);

  useEffect(() => {
    async function fetchShop() {
      if (supabase) {
        const [{ data }, { data: locationData }] = await Promise.all([
          supabase
            .from('businesses')
            .select(
              'name, description, slug, logo_url, loyalty_programs(id, reward, stamp_target, program_type, card_theme)',
            )
            .eq('id', id)
            .single(),
          supabase.rpc('get_public_business_locations', {
            p_business_id: id,
            p_city_id: cityId ?? null,
          }),
        ]);

        if (isBusinessWithProgramsRow(data)) {
          const program = data.loyalty_programs[0];
          const theme = resolveCardTheme(program?.card_theme);
          const locations = Array.isArray(locationData)
            ? locationData.filter(isPublicBusinessLocation)
            : [];

          setShop({
            name: data.name,
            description: data.description,
            category: program?.program_type === 'stamps' ? 'Stamps' : 'Points',
            accentColor: theme.filled_stamp_bg,
            logo: data.logo_url ?? null,
            stampTarget: program?.stamp_target ?? 10,
            reward: program?.reward ?? 'Loyalty Program',
            cardTheme: program?.card_theme ?? undefined,
            locations,
          });

          if (program?.id) {
            const {
              data: { user },
            } = await supabase.auth.getUser();

            let card: { id: string; current_stamps: number } | null = null;

            if (user) {
              const { data } = await supabase
                .from('customer_cards')
                .select('id, current_stamps')
                .eq('program_id', program.id)
                .eq('customer_id', user.id)
                .limit(1)
                .single();
              card = data;
            } else {
              const deviceId = await getDeviceId();
              const { data } = await supabase.rpc('get_visible_stamp_cards', {
                p_device_id: deviceId,
              });
              const cardRow = ((data as Array<Record<string, unknown>> | null) ?? []).find(
                (row) => row.program_id === program.id,
              );
              if (cardRow) {
                card = {
                  id: String(cardRow.card_id),
                  current_stamps: Number(cardRow.current_stamps ?? 0),
                };
              }
            }

            if (card) {
              setCurrentStamps(card.current_stamps);
              setCardId(card.id);
            }
          }

          setLoading(false);
          return;
        }
      }

      const localShop = getShopById(id);
      if (localShop) {
        setShop({
          name: localShop.name,
          description: localShop.description,
          category: localShop.category,
          accentColor: localShop.accentColor,
          logo: null,
          stampTarget: localShop.stampTarget,
          reward: 'Stamp Card',
          locations: [],
        });
      }
      setLoading(false);
    }

    fetchShop();
  }, [cityId, id]);

  if (loading) {
    return (
      <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
        <View className="px-4 py-3">
          <Button
            variant="ghost"
            size="sm"
            onPress={() => router.back()}
            accessibilityLabel="Go back"
          >
            <ArrowLeft size={22} color={mutedColor} />
          </Button>
        </View>
        <LoadingSkeleton />
      </View>
    );
  }

  if (!shop) {
    return (
      <View className="flex-1 items-center justify-center bg-background gap-4">
        <View className="w-20 h-20 rounded-full bg-surface items-center justify-center">
          <Storefront size={40} color={mutedColor} />
        </View>
        <Text className="text-muted text-base">Shop not found</Text>
        <Button variant="secondary" onPress={() => router.back()}>
          <Button.Label>Go back</Button.Label>
        </Button>
      </View>
    );
  }

  return (
    <ScrollView className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <View className="px-4 py-3">
        <Button
          variant="ghost"
          size="sm"
          onPress={() => router.back()}
          accessibilityLabel="Go back"
        >
          <ArrowLeft size={22} color={mutedColor} />
        </Button>
      </View>

      <View className="items-center px-5 pb-5">
        <View className="mb-4">
          <BusinessAvatar
            business={{ name: shop.name, logo_url: shop.logo }}
            size={80}
            tintColor={shop.accentColor}
            borderRadius={16}
          />
        </View>
        <Text className="text-2xl font-semibold text-foreground">{shop.name}</Text>
        <View className="flex-row items-center gap-2 mt-2">
          <Chip color="default">
            <Chip.Label>{shop.category}</Chip.Label>
          </Chip>
        </View>
      </View>

      <Separator className="mx-5" />

      <View className="px-5 py-4">
        <Text className="text-sm font-medium text-muted mb-2">{t('shop.about')}</Text>
        <Text className="text-base text-foreground leading-6">
          {shop.description ?? 'No description available.'}
        </Text>
      </View>

      <Separator className="mx-5 my-2" />

      <View className="px-5 py-4">
        <Text className="text-sm font-medium text-muted mb-3">{t('shop.locations')}</Text>
        {shop.locations.length > 0 ? (
          <View className="gap-3">
            {shop.locations.map((location) => (
              <View
                key={location.location_id}
                className={`rounded-xl border p-3 ${location.is_selected_city ? 'border-accent bg-accent/5' : 'border-border bg-surface'}`}
              >
                <View className="flex-row items-start gap-2">
                  <MapPin size={16} color={location.is_selected_city ? accentColor : mutedColor} />
                  <View className="flex-1">
                    <Text className="text-sm font-medium text-foreground">
                      {location.location_name || location.city_name}
                    </Text>
                    <Text className="text-xs text-muted mt-0.5">{location.formatted_address}</Text>
                  </View>
                </View>
              </View>
            ))}
          </View>
        ) : (
          <Text className="text-sm text-muted">{t('shop.noPublishedLocations')}</Text>
        )}
      </View>

      <Separator className="mx-5 my-2" />

      <View className="px-5 py-4">
        <Text className="text-sm font-medium text-muted mb-3">{t('shop.program')}</Text>
        <BonusCard
          businessName={shop.name}
          businessLogo={shop.logo}
          rewardName={shop.reward}
          currentStamps={currentStamps}
          targetStamps={shop.stampTarget}
          cardTheme={shop.cardTheme ?? DEFAULT_CARD_THEME}
          onClaim={hasAvailableReward ? handleRedeemPress : undefined}
        />
      </View>

      <View className="px-5 pb-10">
        <Button size="lg" className="w-full" onPress={openScan}>
          <Scan size={20} color={accentForeground} weight="bold" />
          <Button.Label>{t('shop.scanToCollect')}</Button.Label>
        </Button>
      </View>

      <RedeemBottomSheet
        isOpen={redeemSheetOpen}
        onOpenChange={setRedeemSheetOpen}
        reward={oldestAvailableReward}
        onRedeem={handleRedeem}
        onRedeemComplete={handleRedeemComplete}
      />
    </ScrollView>
  );
}
