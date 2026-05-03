import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { GET } from './route';

describe('GET /s', () => {
  beforeEach(() => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://project.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role-key';
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns 400 json for invalid stamp links', async () => {
    const response = await GET(new NextRequest('https://bonuscard.test/s?uid=qr_business-1'));

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({ error: 'Invalid stamp link' });
  });

  it('renders a success page for valid QR stamp links', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        stamps_collected: 2,
        reward_granted: true,
      }),
      status: 200,
    } as Response);

    const response = await GET(
      new NextRequest(
        'https://bonuscard.test/s?uid=qr_business-1&ctr=nonce-1&cmac=hmac-1&ts=1710000000',
      ),
    );

    const html = await response.text();

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('text/html');
    expect(html).toContain('Stamp collected!');
    expect(html).toContain('2 stamps collected');
    expect(html).toContain('You earned a reward.');
    expect(html).toContain('uid%3Dqr_business-1');
    expect(html).toContain('ts%3D1710000000');
    expect(fetchMock).toHaveBeenCalledWith(
      'https://project.supabase.co/functions/v1/collect-qr',
      expect.objectContaining({
        method: 'POST',
      }),
    );
  });

  it('renders an error page for failed NFC collection', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: false,
      status: 429,
      json: async () => ({ error: 'Too many taps' }),
    } as Response);

    const response = await GET(
      new NextRequest('https://bonuscard.test/s?uid=nfc_tag-1&ctr=5&cmac=abcd1234'),
    );

    const html = await response.text();

    expect(response.status).toBe(429);
    expect(html).toContain('Too many taps');
    expect(html).toContain('Open in the Android app');
    expect(fetchMock).toHaveBeenCalledWith(
      'https://project.supabase.co/functions/v1/collect-nfc',
      expect.objectContaining({
        method: 'POST',
      }),
    );
  });

  it('renders a generic error page when stamp processing throws', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('network down'));

    const response = await GET(
      new NextRequest('https://bonuscard.test/s?uid=qr_business-1&ctr=nonce-1&cmac=hmac-1'),
    );

    const html = await response.text();

    expect(response.status).toBe(500);
    expect(html).toContain('Something went wrong. Please try again.');
  });
});
