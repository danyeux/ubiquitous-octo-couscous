import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  checkRateLimit: vi.fn(),
  fetchPlaceDetails: vi.fn(),
  bindSessionToken: vi.fn(),
  rpc: vi.fn(),
}));

vi.mock('@/lib/supabase/server', () => ({
  createServerClient: () => Promise.resolve({
    auth: { getUser: mocks.getUser },
    rpc: mocks.rpc,
  }),
}));

vi.mock('@/lib/places/rate-limit', () => ({
  checkRateLimit: mocks.checkRateLimit,
}));

vi.mock('@/lib/places/client', async () => {
  const actual = await vi.importActual<typeof import('@/lib/places/client')>('@/lib/places/client');
  return {
    ...actual,
    fetchPlaceDetails: mocks.fetchPlaceDetails,
    bindSessionToken: mocks.bindSessionToken,
  };
});

import { POST } from './route';

const validToken = 'a'.repeat(20);
const validPlaceId = 'ChIJ_abc123';

const validRawPlace = {
  raw: {
    id: validPlaceId,
    displayName: { text: 'Café Slavia' },
    formattedAddress: 'Smetanovo nábř. 1012/2, 110 00 Praha 1',
    addressComponents: [
      { types: ['street_number'], longText: '1012/2', shortText: '1012/2' },
      { types: ['route'], longText: 'Smetanovo nábřeží', shortText: 'Smetanovo nábř.' },
      { types: ['locality'], longText: 'Prague', shortText: 'Prague' },
      { types: ['administrative_area_level_2'], longText: 'Hlavní město Praha', shortText: 'Hlavní město Praha' },
      { types: ['country'], longText: 'Czech Republic', shortText: 'CZ' },
      { types: ['postal_code'], longText: '110 00', shortText: '110 00' },
    ],
    location: { latitude: 50.0809, longitude: 14.4135 },
    types: ['cafe', 'food', 'establishment'],
    photos: [{ name: `places/${validPlaceId}/photos/photo1` }],
    googleMapsUri: 'https://maps.google.com/?cid=123',
  },
};

function postBody(body: unknown): NextRequest {
  return new NextRequest('https://app.bonuscard.cz/api/onboarding/complete', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'Content-Type': 'application/json' },
  });
}

beforeEach(() => {
  for (const m of Object.values(mocks)) m.mockReset();
  mocks.bindSessionToken.mockImplementation((_uid: string, t: string) => `bound:${t}`);
});

describe('POST /api/onboarding/complete', () => {
  it('returns 401 when unauthenticated', async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null } });
    const res = await POST(postBody({ place_id: validPlaceId, session_token: validToken }));
    expect(res.status).toBe(401);
  });

  it('returns 429 when rate limit exceeded', async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: 'u1' } } });
    mocks.checkRateLimit.mockResolvedValue({ allowed: false, remaining: 0 });
    const res = await POST(postBody({ place_id: validPlaceId, session_token: validToken }));
    expect(res.status).toBe(429);
  });

  it('returns 400 for invalid place_id (regex)', async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: 'u1' } } });
    mocks.checkRateLimit.mockResolvedValue({ allowed: true, remaining: 5 });
    const res = await POST(postBody({ place_id: 'bad id with spaces', session_token: validToken }));
    expect(res.status).toBe(400);
    expect(mocks.fetchPlaceDetails).not.toHaveBeenCalled();
  });

  it('returns 404 when place not found upstream', async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: 'u1' } } });
    mocks.checkRateLimit.mockResolvedValue({ allowed: true, remaining: 5 });
    const { PlaceNotFoundError } = await vi.importActual<typeof import('@/lib/places/client')>(
      '@/lib/places/client',
    );
    mocks.fetchPlaceDetails.mockRejectedValue(new PlaceNotFoundError(validPlaceId));
    const res = await POST(postBody({ place_id: validPlaceId, session_token: validToken }));
    expect(res.status).toBe(404);
  });

  it('returns 422 CITY_UNSUPPORTED when RPC raises P0001/CITY_UNSUPPORTED', async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: 'u1' } } });
    mocks.checkRateLimit.mockResolvedValue({ allowed: true, remaining: 5 });
    mocks.fetchPlaceDetails.mockResolvedValue(validRawPlace);
    mocks.rpc.mockResolvedValue({
      data: null,
      error: { code: 'P0001', details: 'CITY_UNSUPPORTED', message: 'City not supported' },
    });

    const res = await POST(postBody({ place_id: validPlaceId, session_token: validToken }));
    expect(res.status).toBe(422);
    const json = await res.json();
    expect(json.code).toBe('CITY_UNSUPPORTED');
  });

  it('returns 422 COUNTRY_UNSUPPORTED for non-CZ places before RPC', async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: 'u1' } } });
    mocks.checkRateLimit.mockResolvedValue({ allowed: true, remaining: 5 });
    mocks.fetchPlaceDetails.mockResolvedValue({
      raw: {
        ...validRawPlace.raw,
        addressComponents: [
          { types: ['street_number'], longText: '1', shortText: '1' },
          { types: ['route'], longText: 'Main Street', shortText: 'Main St' },
          { types: ['locality'], longText: 'New York', shortText: 'New York' },
          { types: ['country'], longText: 'United States', shortText: 'US' },
        ],
      },
    });

    const res = await POST(postBody({ place_id: validPlaceId, session_token: validToken }));
    expect(res.status).toBe(422);
    const json = await res.json();
    expect(json.code).toBe('COUNTRY_UNSUPPORTED');
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it('returns 409 PLACE_ALREADY_CLAIMED when RPC raises 23505 with PLACE_ALREADY_CLAIMED detail', async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: 'u1' } } });
    mocks.checkRateLimit.mockResolvedValue({ allowed: true, remaining: 5 });
    mocks.fetchPlaceDetails.mockResolvedValue(validRawPlace);
    mocks.rpc.mockResolvedValue({
      data: null,
      error: { code: '23505', details: 'PLACE_ALREADY_CLAIMED', message: 'duplicate' },
    });

    const res = await POST(postBody({ place_id: validPlaceId, session_token: validToken }));
    expect(res.status).toBe(409);
    const json = await res.json();
    expect(json.code).toBe('PLACE_ALREADY_CLAIMED');
  });

  it('returns 409 BUSINESS_EXISTS when RPC raises 23505 on owner_id', async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: 'u1' } } });
    mocks.checkRateLimit.mockResolvedValue({ allowed: true, remaining: 5 });
    mocks.fetchPlaceDetails.mockResolvedValue(validRawPlace);
    mocks.rpc.mockResolvedValue({
      data: null,
      error: {
        code: '23505',
        details: null,
        message: 'duplicate key value violates unique constraint "businesses_owner_id_unique"',
      },
    });

    const res = await POST(postBody({ place_id: validPlaceId, session_token: validToken }));
    expect(res.status).toBe(409);
    const json = await res.json();
    expect(json.code).toBe('BUSINESS_EXISTS');
  });

  it('returns 200 with business_id on the happy path', async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: 'u1' } } });
    mocks.checkRateLimit.mockResolvedValue({ allowed: true, remaining: 5 });
    mocks.fetchPlaceDetails.mockResolvedValue(validRawPlace);
    mocks.rpc.mockResolvedValue({ data: 'biz-uuid-456' });

    const res = await POST(postBody({ place_id: validPlaceId, session_token: validToken }));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.business_id).toBe('biz-uuid-456');
    expect(json.place_id).toBe(validPlaceId);

    const rpcArgs = mocks.rpc.mock.calls[0]![1] as Record<string, unknown>;
    expect(rpcArgs.p_country).toBe('CZ');
    expect(rpcArgs.p_currency).toBe('CZK');
    expect(rpcArgs.p_timezone).toBe('Europe/Prague');
    expect(rpcArgs).not.toHaveProperty('p_avatar_source');
    expect(rpcArgs.p_locality).toBe('Prague');
    expect(rpcArgs.p_postal_town).toBeNull();
    expect(rpcArgs.p_admin_area_level_2).toBe('Hlavní město Praha');
    expect(rpcArgs.p_lat).toBeCloseTo(50.0809);
    expect(rpcArgs.p_lng).toBeCloseTo(14.4135);
  });

  it('uses business_name_override when provided', async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: 'u1' } } });
    mocks.checkRateLimit.mockResolvedValue({ allowed: true, remaining: 5 });
    mocks.fetchPlaceDetails.mockResolvedValue(validRawPlace);
    mocks.rpc.mockResolvedValue({ data: 'biz-uuid-456' });

    await POST(postBody({
      place_id: validPlaceId,
      session_token: validToken,
      business_name_override: 'My Slavia',
    }));

    const rpcArgs = mocks.rpc.mock.calls[0]![1] as Record<string, unknown>;
    expect(rpcArgs.p_business_name).toBe('My Slavia');
  });
});
