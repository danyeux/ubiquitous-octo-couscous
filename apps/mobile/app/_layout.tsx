import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React from 'react';

export default function RootLayout() {
  return (
    <>
      <StatusBar style="auto" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: '#4F46E5' },
          headerTintColor: '#ffffff',
          headerTitleStyle: { fontWeight: 'bold' },
        }}
      >
        <Stack.Screen name="(auth)/login" options={{ headerShown: false }} />
        <Stack.Screen name="(auth)/register" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen
          name="card/[id]"
          options={{ title: 'Card Detail', presentation: 'card' }}
        />
        <Stack.Screen
          name="reward/[id]"
          options={{ title: 'Reward', presentation: 'modal' }}
        />
        <Stack.Screen
          name="stamp/confirm"
          options={{ title: 'Confirm Stamp', presentation: 'modal' }}
        />
      </Stack>
    </>
  );
}
