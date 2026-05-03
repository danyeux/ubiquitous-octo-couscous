import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  serverGetUser: vi.fn(),
  programSingle: vi.fn(),
  businessSingle: vi.fn(),
  adminRpc: vi.fn(),
  randomUUID: vi.fn(),
  digest: vi.fn(),
  update: vi.fn(),
}));

vi.mock('@/lib/supabase/server', () => ({
  createServerClient: vi.fn(async () => ({
    auth: {
      getUser: mocks.serverGetUser,
    },
    from: (table: string) => ({
      select: () => ({
        eq: (_field: string, _value: string) => ({
          eq: (_secondField: string, _secondValue: string) => ({
            single: table === 'businesses' ? mocks.businessSingle : mocks.programSingle,
          }),
          single: mocks.programSingle,
        }),
      }),
    }),
  })),
}));

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: vi.fn(() => ({
    rpc: mocks.adminRpc,
  })),
}));

vi.mock('crypto', () => ({
  randomUUID: mocks.randomUUID,
  createHmac: vi.fn(() => ({
    update: mocks.update,
    digest: mocks.digest,
  })),
}));

import { GET } from './route';

describe('GET /api/qr-token', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.NEXT_PUBLIC_STAMP_URL = 'https://bonuscard.test';
    delete process.env.NEXT_PUBLIC_APP_URL;
    mocks.update.mockReturnThis();
  });

  it('returns 400 when programId is missing', async () => {
    const response = await GET(new NextRequest('https://bonuscard.test/api/qr-token'));

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({ error: 'programId is required' });
  });

  it('returns 401 when the user is not authenticated', async () => {
    mocks.serverGetUser.mockResolvedValue({ data: { user: null } });

    const response = await GET(
      new NextRequest('https://bonuscard.test/api/qr-token?programId=program-1'),
    );

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({ error: 'Unauthorized' });
  });

  it('returns a signed QR payload for the program owner', async () => {
    mocks.serverGetUser.mockResolvedValue({ data: { user: { id: 'user-1' } } });
    mocks.programSingle.mockResolvedValue({ data: { id: 'program-1', business_id: 'business-1' } });
    mocks.businessSingle.mockResolvedValue({ data: { id: 'business-1', owner_id: 'user-1' } });
    mocks.adminRpc.mockResolvedValue({ data: '00112233445566778899aabbccddeeff', error: null });
    mocks.randomUUID.mockReturnValue('nonce-123');
    mocks.digest.mockReturnValue('signed-hmac');
    vi.spyOn(Date, 'now').mockReturnValue(1_710_000_000_000);

    const response = await GET(
      new NextRequest('https://bonuscard.test/api/qr-token?programId=program-1'),
    );
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload).toEqual({
      url: 'https://bonuscard.test/s?uid=qr_business-1&ctr=nonce-123&ts=1710000000&cmac=signed-hmac',
      nonce: 'nonce-123',
      generatedAt: 1_710_000_000_000,
    });
    expect(payload.url).toContain('uid=qr_business-1');
    expect(payload.url).toContain('ctr=nonce-123');
    expect(payload.url).toContain('cmac=signed-hmac');
  });

  it('returns 404 when the requested program does not exist', async () => {
    mocks.serverGetUser.mockResolvedValue({ data: { user: { id: 'user-1' } } });
    mocks.programSingle.mockResolvedValue({ data: null });

    const response = await GET(
      new NextRequest('https://bonuscard.test/api/qr-token?programId=missing-program'),
    );

    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({ error: 'Program not found' });
  });

  it('returns 403 when the program is not owned by the authenticated user', async () => {
    mocks.serverGetUser.mockResolvedValue({ data: { user: { id: 'user-1' } } });
    mocks.programSingle.mockResolvedValue({ data: { id: 'program-1', business_id: 'business-2' } });
    mocks.businessSingle.mockResolvedValue({ data: null });

    const response = await GET(
      new NextRequest('https://bonuscard.test/api/qr-token?programId=program-1'),
    );

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({ error: 'Unauthorized' });
  });

  it('returns 500 when the server cannot retrieve the signing key', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    mocks.serverGetUser.mockResolvedValue({ data: { user: { id: 'user-1' } } });
    mocks.programSingle.mockResolvedValue({ data: { id: 'program-1', business_id: 'business-1' } });
    mocks.businessSingle.mockResolvedValue({ data: { id: 'business-1', owner_id: 'user-1' } });
    mocks.adminRpc.mockResolvedValue({ data: null, error: { message: 'vault offline' } });

    const response = await GET(
      new NextRequest('https://bonuscard.test/api/qr-token?programId=program-1'),
    );

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({ error: 'Server configuration error' });
    expect(errorSpy).toHaveBeenCalledWith('Failed to retrieve AES key:', 'vault offline');
  });
});
