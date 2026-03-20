import { Platform } from 'react-native';

export interface PushToken {
  token: string;
  platform: 'ios' | 'android';
}

export async function registerForPushNotifications(): Promise<PushToken | null> {
  // TODO: Implement with expo-notifications
  // 1. Request permissions
  // 2. Get Expo push token or native token
  // 3. Register token with Supabase backend

  if (Platform.OS === 'web') {
    return null;
  }

  // const { status } = await Notifications.requestPermissionsAsync();
  // if (status !== 'granted') return null;
  // const token = await Notifications.getExpoPushTokenAsync();

  return null;
}

export async function unregisterPushNotifications(): Promise<void> {
  // TODO: Remove push token from backend
}
