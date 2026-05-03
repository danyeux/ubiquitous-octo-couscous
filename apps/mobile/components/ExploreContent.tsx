import React, { useEffect, useState, useCallback, useDeferredValue } from 'react';
import { View, FlatList, RefreshControl, Text, Pressable, ScrollView } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Card } from 'heroui-native/card';
import { Skeleton } from 'heroui-native/skeleton';
import { useThemeColor } from '@/hooks/useThemeColor';
import { MapPin, Compass } from 'phosphor-react-native';

import { resolveCardTheme, type CardTheme, type PublicExploreBusiness, type PublicExploreCity } from '@bonuscard/shared';
import { supabase } from '../lib/supabase';
import { BusinessAvatar } from './business-avatar';

const SELECTED_CITY_STORAGE_KEY = 'bonuscard.explore.selectedCityId.v1';

type BusinessProgram = {
  id: string;
  name: string;
  description: string | null;
  addressSummary: string;
  category: string;
  accentColor: string;
  /** business.logo_url (single source of truth, see Decision 019). null → initials fallback. */
  logoUrl: string | null;
  stampTarget: number;
  programId: string;
  cityId: string;
  cityName: string;
  locationCount: number;
};

function isExploreCity(value: unknown): value is PublicExploreCity {
  return Boolean(
    value &&
    typeof value === 'object' &&
    'city_id' in value &&
    'name' in value &&
    'available_businesses' in value,
  );
}

function isExploreBusiness(value: unknown): value is PublicExploreBusiness {
  return Boolean(
    value &&
    typeof value === 'object' &&
    'business_id' in value &&
    'name' in value &&
    'program_id' in value &&
    'representative_address' in value,
  );
}

function mapToShop(row: PublicExploreBusiness): BusinessProgram {
  const theme = resolveCardTheme(row.card_theme as CardTheme | null);
  return {
    id: row.business_id,
    name: row.name,
    description: row.description,
    addressSummary: row.location_count > 1
      ? `${row.city_name} - ${row.location_count} locations`
      : row.representative_address,
    category: row.program_type === 'stamps' ? 'Stamps' : 'Points',
    accentColor: theme.filled_stamp_bg,
    logoUrl: typeof row.logo_url === 'string' ? row.logo_url : null,
    stampTarget: row.stamp_target ?? 10,
    programId: row.program_id,
    cityId: row.city_id,
    cityName: row.city_name,
    locationCount: Number(row.location_count ?? 0),
  };
}

function ShopCardSkeleton() {
  return (
    <View className="mx-4 mb-3">
      <Card>
        <Card.Body>
          <View className="flex-row items-center gap-3">
            <Skeleton className="w-12 h-12 rounded-xl" />
            <View className="flex-1 gap-2">
              <Skeleton className="h-4 w-3/4 rounded-md" />
              <Skeleton className="h-3 w-1/2 rounded-md" />
              <Skeleton className="h-3 w-2/5 rounded-md" />
            </View>
          </View>
        </Card.Body>
      </Card>
    </View>
  );
}

function ShopCard({ shop }: { shop: BusinessProgram }) {
  const mutedColor = useThemeColor('muted');

  return (
    <Pressable
      onPress={() => router.push({ pathname: '/shop/[id]', params: { id: shop.id, cityId: shop.cityId } })}
      accessibilityRole="button"
      accessibilityLabel={shop.name}
    >
      <Card className="mx-4 mb-3">
        <Card.Body>
          <View className="flex-row items-center gap-3">
            <BusinessAvatar
              business={{ name: shop.name, logo_url: shop.logoUrl }}
              size={48}
              tintColor={shop.accentColor}
            />
            <View className="flex-1">
              <Text className="font-semibold text-base text-foreground">{shop.name}</Text>
              <View className="flex-row items-center gap-1 mt-0.5">
                <MapPin size={12} color={mutedColor} />
                <Text className="text-muted text-xs">{shop.addressSummary}</Text>
              </View>
            </View>
          </View>
        </Card.Body>
      </Card>
    </Pressable>
  );
}

interface ExploreContentProps {
  refreshing?: boolean;
  onRefresh?: () => void;
  refreshTrigger?: number;
  registerRefresh?: (refresh: () => Promise<void>) => void;
  searchValue?: string;
}

export function ExploreContent({
  refreshing,
  onRefresh,
  refreshTrigger,
  registerRefresh,
  searchValue = '',
}: ExploreContentProps) {
  const { t } = useTranslation();
  const accentColor = useThemeColor('accent');
  const mutedColor = useThemeColor('muted');
  const deferredSearchValue = useDeferredValue(searchValue.trim());
  const [cities, setCities] = useState<PublicExploreCity[]>([]);
  const [selectedCityId, setSelectedCityId] = useState<string | null>(null);
  const [businesses, setBusinesses] = useState<BusinessProgram[]>([]);
  const [loading, setLoading] = useState(true);

  const loadCities = useCallback(async () => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    const { data, error } = await supabase.rpc('get_public_explore_cities');

    if (error || !data) {
      setCities([]);
      setSelectedCityId(null);
      setLoading(false);
      return;
    }

    const rows = Array.isArray(data) ? data.filter(isExploreCity) : [];
    setCities(rows);

    if (rows.length === 0) {
      setSelectedCityId(null);
      setBusinesses([]);
      setLoading(false);
      return;
    }

    const savedCityId = await AsyncStorage.getItem(SELECTED_CITY_STORAGE_KEY);
    const nextCityId = savedCityId && rows.some((city) => city.city_id === savedCityId)
      ? savedCityId
      : rows[0]!.city_id;

    setSelectedCityId(nextCityId);
  }, []);

  const loadShops = useCallback(async () => {
    if (!supabase || !selectedCityId) {
      setBusinesses([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const { data, error } = await supabase.rpc('get_public_explore_businesses', {
      p_city_id: selectedCityId,
      p_search: deferredSearchValue || null,
      p_lat: null,
      p_lng: null,
      p_limit: 50,
      p_offset: 0,
    });

    if (error || !data) {
      setBusinesses([]);
      setLoading(false);
      return;
    }

    const rows = Array.isArray(data) ? data.filter(isExploreBusiness) : [];
    setBusinesses(rows.map((row) => mapToShop(row)));
    setLoading(false);
  }, [deferredSearchValue, selectedCityId]);

  function selectCity(cityId: string) {
    setSelectedCityId(cityId);
    AsyncStorage.setItem(SELECTED_CITY_STORAGE_KEY, cityId).catch(() => undefined);
  }

  useEffect(() => {
    loadCities();
  }, [loadCities]);

  useEffect(() => {
    loadShops();
  }, [loadShops]);

  useEffect(() => {
    registerRefresh?.(loadShops);
  }, [loadShops, registerRefresh]);

  useEffect(() => {
    if (refreshTrigger && refreshTrigger > 0) {
      loadShops();
    }
  }, [refreshTrigger, loadShops]);

  return (
    <View className="flex-1 bg-background">
      <View className="px-5 pb-3 pt-4">
        <View className="flex-row items-center gap-2 mb-3">
          <Compass size={20} color={accentColor} weight="fill" />
          <Text className="text-lg font-semibold text-foreground">{t('explore.title')}</Text>
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8, paddingRight: 20 }}
        >
          {cities.map((city) => {
            const selected = city.city_id === selectedCityId;
            return (
              <Pressable
                key={city.city_id}
                onPress={() => selectCity(city.city_id)}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                className={`rounded-full border px-3 py-1.5 ${selected ? 'border-accent bg-accent/10' : 'border-border bg-surface'}`}
              >
                <Text className={selected ? 'text-accent text-sm font-medium' : 'text-muted text-sm'}>
                  {city.name}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {cities.length === 0 && !loading ? (
        <View className="flex-1 items-center justify-center px-8 gap-3">
          <MapPin size={36} color={mutedColor} />
          <Text className="text-base font-medium text-foreground text-center">{t('explore.noCities')}</Text>
          <Text className="text-sm text-muted text-center">{t('explore.noCitiesDescription')}</Text>
        </View>
      ) : loading ? (
        <View className="gap-0">
          <ShopCardSkeleton />
          <ShopCardSkeleton />
          <ShopCardSkeleton />
          <ShopCardSkeleton />
        </View>
      ) : (
        <FlatList
          data={businesses}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => <ShopCard shop={item} />}
          ListEmptyComponent={(
            <View className="items-center justify-center px-8 py-16 gap-2">
              <Text className="text-base font-medium text-foreground text-center">{t('explore.noShopsInCity')}</Text>
              <Text className="text-sm text-muted text-center">{t('explore.tryAnotherCity')}</Text>
            </View>
          )}
          contentContainerStyle={{ paddingBottom: 180 }}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} />}
        />
      )}
    </View>
  );
}
