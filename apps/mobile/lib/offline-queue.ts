import AsyncStorage from '@react-native-async-storage/async-storage';

const QUEUE_KEY = '@bonuscard/offline_queue';

export interface QueuedEvent {
  id: string;
  type: 'stamp' | 'point';
  source: 'nfc' | 'qr';
  payload: Record<string, unknown>;
  timestamp: string;
  retryCount: number;
}

export async function enqueue(event: Omit<QueuedEvent, 'id' | 'timestamp' | 'retryCount'>): Promise<void> {
  const queue = await getQueue();
  queue.push({
    ...event,
    id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    timestamp: new Date().toISOString(),
    retryCount: 0,
  });
  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
}

export async function getQueue(): Promise<QueuedEvent[]> {
  const raw = await AsyncStorage.getItem(QUEUE_KEY);
  return raw ? JSON.parse(raw) : [];
}

export async function removeFromQueue(eventId: string): Promise<void> {
  const queue = await getQueue();
  const filtered = queue.filter((e) => e.id !== eventId);
  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(filtered));
}

export async function processQueue(
  handler: (event: QueuedEvent) => Promise<boolean>,
): Promise<number> {
  const queue = await getQueue();
  let processed = 0;

  for (const event of queue) {
    try {
      const success = await handler(event);
      if (success) {
        await removeFromQueue(event.id);
        processed++;
      }
    } catch (err) {
      console.warn('[offline-queue] Sync failed, will retry:', err);
    }
  }

  return processed;
}

export async function clearAll(): Promise<void> {
  await AsyncStorage.removeItem(QUEUE_KEY);
}
