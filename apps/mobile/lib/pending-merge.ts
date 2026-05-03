import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = '@bonuscard/pending_merge';
const MAX_ATTEMPTS = 5;
const BASE_DELAY_MS = 30_000;

export interface PendingMergeState {
  attempts: number;
  lastAttempt: string;
}

export async function markMergePending(): Promise<void> {
  const current = await getMergePending();
  const state: PendingMergeState = {
    attempts: (current?.attempts ?? 0) + 1,
    lastAttempt: new Date().toISOString(),
  };
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export async function clearMergePending(): Promise<void> {
  await AsyncStorage.removeItem(STORAGE_KEY);
}

export async function getMergePending(): Promise<PendingMergeState | null> {
  const raw = await AsyncStorage.getItem(STORAGE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<PendingMergeState>;
    if (typeof parsed.attempts !== 'number' || typeof parsed.lastAttempt !== 'string') {
      return null;
    }
    return { attempts: parsed.attempts, lastAttempt: parsed.lastAttempt };
  } catch {
    return null;
  }
}

export async function shouldRetryMerge(): Promise<boolean> {
  const state = await getMergePending();
  if (!state) return false;
  if (state.attempts >= MAX_ATTEMPTS) return false;

  const lastAttemptMs = Date.parse(state.lastAttempt);
  if (Number.isNaN(lastAttemptMs)) return true;

  const backoffMs = BASE_DELAY_MS * 2 ** Math.max(0, state.attempts - 1);
  return Date.now() - lastAttemptMs >= backoffMs;
}
