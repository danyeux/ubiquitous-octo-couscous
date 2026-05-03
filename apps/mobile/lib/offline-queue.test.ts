import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const store = new Map<string, string>();

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: vi.fn(async (key: string) => store.get(key) ?? null),
    setItem: vi.fn(async (key: string, value: string) => {
      store.set(key, value);
    }),
    removeItem: vi.fn(async (key: string) => {
      store.delete(key);
    }),
  },
}));

import { clearAll, enqueue, getQueue, processQueue } from './offline-queue';

describe('offline queue', () => {
  beforeEach(async () => {
    store.clear();
    vi.restoreAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(new Date(1_710_000_000_000));
    vi.spyOn(Date, 'now').mockReturnValue(1_710_000_000_000);
    vi.spyOn(Math, 'random').mockReturnValue(0.123456789);
    await clearAll();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('enqueues stamp events with generated metadata', async () => {
    await enqueue({
      type: 'stamp',
      source: 'qr',
      payload: { uid: 'qr_business-1' },
    });

    const queue = await getQueue();

    expect(queue).toHaveLength(1);
    expect(queue[0]).toMatchObject({
      type: 'stamp',
      source: 'qr',
      payload: { uid: 'qr_business-1' },
      retryCount: 0,
    });
    expect(queue[0]?.id).toEqual(expect.any(String));
    expect(Number.isNaN(Date.parse(queue[0]!.timestamp))).toBe(false);
  });

  it('removes successfully processed events and leaves failures queued', async () => {
    await enqueue({ type: 'stamp', source: 'qr', payload: { uid: 'one' } });
    vi.spyOn(Math, 'random').mockReturnValue(0.987654321);
    await enqueue({ type: 'stamp', source: 'nfc', payload: { uid: 'two' } });

    const processed = await processQueue(async (event) => event.payload.uid === 'one');

    expect(processed).toBe(1);
    const queue = await getQueue();
    expect(queue).toHaveLength(1);
    expect(queue[0]?.payload).toEqual({ uid: 'two' });
  });

  it('keeps queued events when processing throws', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    await enqueue({ type: 'stamp', source: 'qr', payload: { uid: 'one' } });

    const processed = await processQueue(async () => {
      throw new Error('network down');
    });

    expect(processed).toBe(0);
    await expect(getQueue()).resolves.toHaveLength(1);
    expect(warnSpy).toHaveBeenCalled();
  });

  it('empties the queue when all events are processed successfully', async () => {
    await enqueue({ type: 'stamp', source: 'qr', payload: { uid: 'one' } });
    vi.spyOn(Math, 'random').mockReturnValue(0.987654321);
    await enqueue({ type: 'stamp', source: 'nfc', payload: { uid: 'two' } });

    const processed = await processQueue(async () => true);

    expect(processed).toBe(2);
    await expect(getQueue()).resolves.toEqual([]);
  });
});
