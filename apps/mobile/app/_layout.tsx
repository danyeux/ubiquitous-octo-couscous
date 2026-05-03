import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { HeroUINativeProvider } from 'heroui-native/provider';
import { I18nextProvider } from 'react-i18next';
import React from 'react';
import {
  FiraSans_400Regular,
  FiraSans_500Medium,
  FiraSans_600SemiBold,
  FiraSans_700Bold,
  useFonts,
} from '@expo-google-fonts/fira-sans';

import i18n from '../lib/i18n';
import { ScanProvider, useScan } from '../lib/scan-context';
import { ScanBottomSheet } from '../components/ScanBottomSheet';
import '../global.css';

const heroConfig = {
  textProps: { maxFontSizeMultiplier: 1.5 },
} as const;

function AppContent() {
  const { isOpen, setOpen } = useScan();

  return (
    <>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="card" options={{ headerShown: false, presentation: 'card' }} />
        <Stack.Screen
          name="reward"
          options={{ headerShown: true, title: 'Reward', presentation: 'modal' }}
        />
        <Stack.Screen
          name="stamp"
          options={{ headerShown: true, title: 'Confirm Stamp', presentation: 'modal' }}
        />
        <Stack.Screen name="shop" options={{ headerShown: false }} />
        <Stack.Screen name="profile" options={{ presentation: 'modal', headerShown: false }} />
      </Stack>
      <ScanBottomSheet isOpen={isOpen} onOpenChange={setOpen} />
    </>
  );
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    FiraSans_400Regular,
    FiraSans_500Medium,
    FiraSans_600SemiBold,
    FiraSans_700Bold,
  });

  if (!fontsLoaded) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <I18nextProvider i18n={i18n}>
        <HeroUINativeProvider config={heroConfig}>
          <ScanProvider>
            <AppContent />
          </ScanProvider>
        </HeroUINativeProvider>
      </I18nextProvider>
    </GestureHandlerRootView>
  );
}
