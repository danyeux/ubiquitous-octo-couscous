import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

const DEVICE_ID_KEY = 'bonuscard_device_id';
const LEGACY_ASYNC_STORAGE_KEYS = ['@bonuscard/device_id', '@bonuscard/device-id'];

let cached: string | null = null;

function generateDeviceId(): string {
  const randomPart = () => Math.random().toString(36).slice(2, 10);
  return `device_${Date.now().toString(36)}_${randomPart()}${randomPart()}`;
}

async function readLegacyAsyncStorageKey(): Promise<string | null> {
  for (const key of LEGACY_ASYNC_STORAGE_KEYS) {
    const stored = await AsyncStorage.getItem(key);
    if (stored) {
      for (const legacyKey of LEGACY_ASYNC_STORAGE_KEYS) {
        if (legacyKey !== key) {
          await AsyncStorage.removeItem(legacyKey);
        }
      }
      return stored;
    }
  }

  return null;
}

export async function getDeviceId(): Promise<string> {
  if (cached) return cached;

  const secureValue = await SecureStore.getItemAsync(DEVICE_ID_KEY);
  if (secureValue) {
    cached = secureValue;
    return secureValue;
  }

  const legacyValue = await readLegacyAsyncStorageKey();
  if (legacyValue) {
    await SecureStore.setItemAsync(DEVICE_ID_KEY, legacyValue);
    for (const key of LEGACY_ASYNC_STORAGE_KEYS) {
      await AsyncStorage.removeItem(key);
    }
    cached = legacyValue;
    return legacyValue;
  }

  const id = generateDeviceId();
  await SecureStore.setItemAsync(DEVICE_ID_KEY, id);
  cached = id;
  return id;
}

export async function clearDeviceId(): Promise<void> {
  cached = null;
  await SecureStore.deleteItemAsync(DEVICE_ID_KEY);
  for (const key of LEGACY_ASYNC_STORAGE_KEYS) {
    await AsyncStorage.removeItem(key);
  }
}
