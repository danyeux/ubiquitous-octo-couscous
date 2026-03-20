import AsyncStorage from '@react-native-async-storage/async-storage';

const DEVICE_ID_KEY = '@bonuscard/device_id';

/**
 * Returns a stable device UUID for anonymous stamp collection.
 * Generated once and persisted in AsyncStorage.
 * Used to link anonymous stamps to a device before user registration.
 * Anonymous stamps expire after 30 days.
 */
export async function getDeviceId(): Promise<string> {
  let deviceId = await AsyncStorage.getItem(DEVICE_ID_KEY);

  if (!deviceId) {
    deviceId = generateUUID();
    await AsyncStorage.setItem(DEVICE_ID_KEY, deviceId);
  }

  return deviceId;
}

export async function clearDeviceId(): Promise<void> {
  await AsyncStorage.removeItem(DEVICE_ID_KEY);
}

function generateUUID(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}
