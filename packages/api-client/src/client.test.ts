import { afterEach, describe, expect, it, vi } from 'vitest';
import { BonusCardClient } from './client';

describe('BonusCardClient', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('sends authenticated JSON requests to the configured base URL', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      json: async () => ({ data: { ok: true } }),
    } as Response);

    const client = new BonusCardClient({
      apiKey: 'secret-key',
      baseUrl: 'https://api.bonuscard.test',
    });

    const result = await client.request<{ ok: boolean }>('POST', '/programs', {
      reward: 'Free coffee',
    });

    expect(fetchMock).toHaveBeenCalledWith('https://api.bonuscard.test/programs', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer secret-key',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ reward: 'Free coffee' }),
    });
    expect(result).toEqual({ data: { ok: true } });
  });

  it('uses the default API base URL when none is provided', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      json: async () => ({ data: { ok: true } }),
    } as Response);

    const client = new BonusCardClient({ apiKey: 'secret-key' });

    await client.request('GET', '/health');

    expect(fetchMock).toHaveBeenCalledWith('https://api.bonuscard.app/health', expect.any(Object));
  });

  it('omits the request body when none is provided', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      json: async () => ({ data: { ok: true } }),
    } as Response);

    const client = new BonusCardClient({ apiKey: 'secret-key' });

    await client.request('GET', '/programs');

    expect(fetchMock).toHaveBeenCalledWith('https://api.bonuscard.app/programs', {
      method: 'GET',
      headers: {
        Authorization: 'Bearer secret-key',
        'Content-Type': 'application/json',
      },
      body: undefined,
    });
  });

  it('passes through API error payloads to callers', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      json: async () => ({ error: 'Unauthorized' }),
    } as Response);

    const client = new BonusCardClient({ apiKey: 'bad-key' });

    await expect(client.request('GET', '/programs')).resolves.toEqual({ error: 'Unauthorized' });
  });
});
