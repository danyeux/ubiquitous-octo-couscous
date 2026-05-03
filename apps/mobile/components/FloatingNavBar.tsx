import React, { useState } from 'react';
import {
  View,
  TextInput,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Text,
  type LayoutChangeEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Button } from 'heroui-native/button';
import { useThemeColor } from '@/hooks/useThemeColor';
import { MagnifyingGlass, X, Scan } from 'phosphor-react-native';
import Animated, { useAnimatedStyle, interpolate, type SharedValue } from 'react-native-reanimated';

const LIST_PADDING = 3;
const TAB_COUNT = 2;

interface FloatingNavBarProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
  onScanPress: () => void;
  searchValue: string;
  onSearchChange: (value: string) => void;
  scrollX: SharedValue<number>;
  screenWidth: number;
}

export function FloatingNavBar({
  activeTab,
  onTabChange,
  onScanPress,
  searchValue,
  onSearchChange,
  scrollX,
  screenWidth,
}: FloatingNavBarProps) {
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const [listLayout, setListLayout] = useState({ width: 0, height: 0 });
  const accentForeground = useThemeColor('accent-foreground');
  const mutedColor = useThemeColor('muted');

  const handleListLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setListLayout({ width, height });
  };

  const indicatorStyle = useAnimatedStyle(() => {
    if (listLayout.width === 0) return { opacity: 0 };

    const innerWidth = listLayout.width - LIST_PADDING * 2;
    const tabWidth = innerWidth / TAB_COUNT;
    const progress = scrollX.value / screenWidth;

    return {
      width: tabWidth,
      height: listLayout.height - LIST_PADDING * 2,
      transform: [
        { translateX: interpolate(progress, [0, 1], [LIST_PADDING, LIST_PADDING + tabWidth]) },
      ],
      opacity: 1,
    };
  });

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={[styles.container, { bottom: insets.bottom + 12 }]}
      keyboardVerticalOffset={0}
    >
      <View className="rounded-2xl p-3 gap-2.5 bg-surface shadow-lg">
        {/* Search Field */}
        <View className="flex-row items-center bg-background rounded-lg px-3 h-10">
          <MagnifyingGlass size={18} color={mutedColor} />
          <TextInput
            className="flex-1 ml-2 text-sm text-foreground"
            placeholder={t('common.search')}
            placeholderTextColor={mutedColor}
            value={searchValue}
            onChangeText={onSearchChange}
          />
          {searchValue.length > 0 && (
            <Pressable onPress={() => onSearchChange('')}>
              <X size={16} color={mutedColor} />
            </Pressable>
          )}
        </View>

        <View style={styles.row}>
          <View style={styles.tabsWrapper}>
            {/* Custom Tabs */}
            <View
              className="bg-background rounded-lg"
              style={{ padding: LIST_PADDING }}
              onLayout={handleListLayout}
            >
              <Animated.View className="absolute bg-accent rounded-md" style={indicatorStyle} />
              <View className="flex-row">
                <Pressable
                  testID="nav-tab-explore"
                  onPress={() => onTabChange('explore')}
                  className="flex-1 items-center py-2"
                >
                  <Text
                    className={
                      activeTab === 'explore'
                        ? 'text-sm font-semibold text-accent-foreground'
                        : 'text-sm text-muted'
                    }
                  >
                    {t('tabs.explore')}
                  </Text>
                </Pressable>
                <Pressable
                  testID="nav-tab-stamps"
                  onPress={() => onTabChange('stamps')}
                  className="flex-1 items-center py-2"
                >
                  <Text
                    className={
                      activeTab === 'stamps'
                        ? 'text-sm font-semibold text-accent-foreground'
                        : 'text-sm text-muted'
                    }
                  >
                    {t('tabs.stamps')}
                  </Text>
                </Pressable>
              </View>
            </View>
          </View>

          <Button
            testID="nav-scan-button"
            onPress={onScanPress}
            className="rounded-xl"
            size="lg"
            accessibilityLabel={t('scan.title')}
          >
            <Scan size={22} color={accentForeground} weight="bold" />
          </Button>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: 12,
    right: 12,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  tabsWrapper: {
    flex: 1,
  },
});
