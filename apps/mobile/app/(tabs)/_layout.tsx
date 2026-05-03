import React, { useState, useCallback, useEffect, useRef } from 'react';
import { View, useWindowDimensions } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Slot, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import Animated, {
  useAnimatedRef,
  useAnimatedScrollHandler,
  useSharedValue,
  useAnimatedReaction,
  runOnJS,
} from 'react-native-reanimated';
import { Text } from 'react-native';
import { Avatar } from 'heroui-native/avatar';
import { Button } from 'heroui-native/button';
import { Separator } from 'heroui-native/separator';
import { useThemeColor } from '@/hooks/useThemeColor';
import { Gift, User } from 'phosphor-react-native';

import { FloatingNavBar } from '../../components/FloatingNavBar';
import { ExploreContent } from '../../components/ExploreContent';
import { StampsContent } from '../../components/StampsContent';
import { useScan } from '../../lib/scan-context';

export default function TabsLayout() {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const { open: openScan, collectedCount } = useScan();

  useEffect(() => {
    if (collectedCount > 0) {
      setRefreshTrigger((prev) => prev + 1);
    }
  }, [collectedCount]);
  const [searchValue, setSearchValue] = useState('');
  const [activeTab, setActiveTab] = useState<'explore' | 'stamps'>('explore');
  const [visitedTabs, setVisitedTabs] = useState<Record<'explore' | 'stamps', boolean>>({
    explore: true,
    stamps: false,
  });

  const [refreshing, setRefreshing] = useState(false);
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  const accentColor = useThemeColor('accent');
  const mutedColor = useThemeColor('muted');

  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  const scrollX = useSharedValue(0);
  const exploreRefreshRef = useRef<(() => Promise<void>) | null>(null);
  const stampsRefreshRef = useRef<(() => Promise<void>) | null>(null);

  const scrollHandler = useAnimatedScrollHandler({
    onScroll: (e) => {
      scrollX.value = e.contentOffset.x;
    },
  });

  useAnimatedReaction(
    () => Math.round(scrollX.value / width),
    (page, prev) => {
      if (page !== prev) {
        runOnJS(setActiveTab)(page === 0 ? 'explore' : 'stamps');
      }
    },
  );

  useEffect(() => {
    if (activeTab === 'stamps') {
      setVisitedTabs((prev) => (prev.stamps ? prev : { ...prev, stamps: true }));
    }
  }, [activeTab]);

  const handleRefresh = useCallback(async () => {
    if (refreshing) return;
    setRefreshing(true);
    setRefreshTrigger((prev) => prev + 1);

    const refreshers: Array<(() => Promise<void>) | null> = [];
    if (activeTab === 'explore') refreshers.push(exploreRefreshRef.current);
    if (activeTab === 'stamps') refreshers.push(stampsRefreshRef.current);

    await Promise.all(refreshers.filter(Boolean).map((refreshFn) => refreshFn!()));
    setRefreshing(false);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, [activeTab, refreshing]);

  const handleTabChange = useCallback(
    (tab: string) => {
      const index = tab === 'stamps' ? 1 : 0;
      scrollRef.current?.scrollTo({ x: index * width, animated: true });
    },
    [width, scrollRef],
  );

  return (
    <View className="flex-1 bg-background">
      {/* Hidden Slot keeps Expo Router route matching functional */}
      <View style={{ display: 'none' }}>
        <Slot />
      </View>

      {/* Fixed header */}
      <View style={{ paddingTop: insets.top }} className="bg-background">
        <View className="flex-row items-center justify-between px-5 py-3">
          <View className="flex-row items-center gap-2">
            <Gift size={22} color={accentColor} weight="fill" />
            <Text className="text-lg font-semibold text-foreground">BonusCard</Text>
          </View>
          <Button
            testID="open-profile-button"
            variant="ghost"
            size="sm"
            onPress={() => router.push('/profile')}
            accessibilityLabel={t('profile.title')}
          >
            <Avatar size="sm" alt="User profile">
              <Avatar.Fallback>U</Avatar.Fallback>
            </Avatar>
          </Button>
        </View>
        <Separator />
      </View>

      <Animated.ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={scrollHandler}
        scrollEventThrottle={16}
        bounces={false}
        style={{ flex: 1 }}
      >
        <View style={{ width, flex: 1 }}>
          {visitedTabs.explore ? (
            <ExploreContent
              refreshing={refreshing}
              onRefresh={handleRefresh}
              refreshTrigger={refreshTrigger}
              registerRefresh={(refresh) => {
                exploreRefreshRef.current = refresh;
              }}
              searchValue={activeTab === 'explore' ? searchValue : ''}
            />
          ) : null}
        </View>
        <View style={{ width, flex: 1 }}>
          {visitedTabs.stamps ? (
            <StampsContent
              refreshing={refreshing}
              onRefresh={handleRefresh}
              refreshTrigger={refreshTrigger}
              registerRefresh={(refresh) => {
                stampsRefreshRef.current = refresh;
              }}
              searchValue={activeTab === 'stamps' ? searchValue : ''}
            />
          ) : null}
        </View>
      </Animated.ScrollView>

      <FloatingNavBar
        activeTab={activeTab}
        onTabChange={handleTabChange}
        onScanPress={openScan}
        searchValue={searchValue}
        onSearchChange={setSearchValue}
        scrollX={scrollX}
        screenWidth={width}
      />
    </View>
  );
}
