import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  checkRateLimit: vi.fn(),
  fetchPlaceDetails: vi.fn(),
  bindSessionToken: vi.fn(),
  recordPlacesSeen: vi.fn(),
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

vi.mock('@/lib/places/session-store', () => ({
  recordPlacesSeen: mocks.recordPlacesSeen,
}));

import { POST } from './route';

function postBody(body: unknown): NextRequest {
  return new NextRequest('https://app.bonuscard.cz/api/places/details', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'Content-Type': 'application/json' },
  });
}

const validToken = 'a'.repeat(20);
const validPlaceId = 'ChIJ_abc123-DEF';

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

beforeEach(() => {
  for (const m of Object.values(mocks)) m.mockReset();
  mocks.bindSessionToken.mockImplementation((_uid: string, t: string) => `bound:${t}`);
});

describe('POST /api/places/details', () => {
  it('returns 401 when unauthenticated', async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null } });
    const res = await POST(postBody({ place_id: validPlaceId, session_token: validToken }));
    expect(res.status).toBe(401);
  });

  it('returns 400 for invalid place_id (regex)', async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: 'u1' } } });
    mocks.checkRateLimit.mockResolvedValue({ allowed: true, remaining: 30 });
    const res = await POST(postBody({ place_id: '../etc/passwd', session_token: validToken }));
    expect(res.status).toBe(400);
    expect(mocks.fetchPlaceDetails).not.toHaveBeenCalled();
  });

  it('returns 404 when Google says place not found', async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: 'u1' } } });
    mocks.checkRateLimit.mockResolvedValue({ allowed: true, remaining: 30 });
    const { PlaceNotFoundError } = await vi.importActual<typeof import('@/lib/places/client')>(
      '@/lib/places/client',
    );
    mocks.fetchPlaceDetails.mockRejectedValue(new PlaceNotFoundError(validPlaceId));
    const res = await POST(postBody({ place_id: validPlaceId, session_token: validToken }));
    expect(res.status).toBe(404);
  });

  it('returns 400 PLACE_INVALID when place is service-area-only (no location)', async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: 'u1' } } });
    mocks.checkRateLimit.mockResolvedValue({ allowed: true, remaining: 30 });
    mocks.fetchPlaceDetails.mockResolvedValue({
      raw: { ...validRawPlace.raw, location: undefined },
    });
    const res = await POST(postBody({ place_id: validPlaceId, session_token: validToken }));
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.code).toBe('PLACE_INVALID');
  });

  it('returns 400 PLACE_INVALID when types are administrative-only', async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: 'u1' } } });
    mocks.checkRateLimit.mockResolvedValue({ allowed: true, remaining: 30 });
    mocks.fetchPlaceDetails.mockResolvedValue({
      raw: { ...validRawPlace.raw, types: ['locality', 'political'] },
    });
    const res = await POST(postBody({ place_id: validPlaceId, session_token: validToken }));
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.code).toBe('PLACE_INVALID');
  });

  it('returns place + city_id when supported', async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: 'u1' } } });
    mocks.checkRateLimit.mockResolvedValue({ allowed: true, remaining: 30 });
    mocks.fetchPlaceDetails.mockResolvedValue(validRawPlace);
    mocks.rpc.mockResolvedValue({
      data: {
        city_id: 'city-uuid-123',
        city_name: 'Prague',
        city_slug: 'prague',
        matched_source: 'locality',
        matched_input: 'Prague',
      },
      error: null,
    });

    const res = await POST(postBody({ place_id: validPlaceId, session_token: validToken }));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.place).toMatchObject({
      place_id: validPlaceId,
      display_name: 'Café Slavia',
      country_code: 'CZ',
      locality: 'Prague',
      postal_town: null,
      city_id: 'city-uuid-123',
      city_name: 'Prague',
      city_status: 'supported',
      lat: 50.0809,
      lng: 14.4135,
    });
    expect(mocks.rpc).toHaveBeenCalledWith('resolve_city_for_place', {
      p_country_code: 'CZ',
      p_locality: 'Prague',
      p_postal_town: null,
      p_admin_area_level_2: 'Hlavní město Praha',
    });
    expect(mocks.recordPlacesSeen).toHaveBeenCalledWith('u1', [validPlaceId]);
  });

  it('returns place with city_unsupported when Czech city is unsupported', async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: 'u1' } } });
    mocks.checkRateLimit.mockResolvedValue({ allowed: true, remaining: 30 });
    mocks.fetchPlaceDetails.mockResolvedValue(validRawPlace);
    mocks.rpc.mockResolvedValue({
      data: { city_id: null, city_name: null, city_slug: null, matched_source: null, matched_input: null },
      error: null,
    });

    const res = await POST(postBody({ place_id: validPlaceId, session_token: validToken }));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.place.city_id).toBeNull();
    expect(json.place.city_name).toBeNull();
    expect(json.place.city_status).toBe('city_unsupported');
  });

  it('returns country_unsupported without city RPC for non-CZ places', async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: 'u1' } } });
    mocks.checkRateLimit.mockResolvedValue({ allowed: true, remaining: 30 });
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
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.place).toMatchObject({
      country_code: 'US',
      city_id: null,
      city_name: null,
      city_status: 'country_unsupported',
    });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it('returns CITY_LOOKUP_FAILED when the resolver RPC errors', async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: 'u1' } } });
    mocks.checkRateLimit.mockResolvedValue({ allowed: true, remaining: 30 });
    mocks.fetchPlaceDetails.mockResolvedValue(validRawPlace);
    mocks.rpc.mockResolvedValue({
      data: null,
      error: { code: '42883', message: 'function resolve_city_for_place does not exist' },
    });

    const res = await POST(postBody({ place_id: validPlaceId, session_token: validToken }));
    expect(res.status).toBe(503);
    const json = await res.json();
    expect(json.code).toBe('CITY_LOOKUP_FAILED');
    expect(mocks.recordPlacesSeen).not.toHaveBeenCalled();
  });

  it('uses postal_town as a separate city-resolution candidate', async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: 'u1' } } });
    mocks.checkRateLimit.mockResolvedValue({ allowed: true, remaining: 30 });
    mocks.fetchPlaceDetails.mockResolvedValue({
      raw: {
        ...validRawPlace.raw,
        addressComponents: [
          { types: ['street_number'], longText: '1', shortText: '1' },
          { types: ['route'], longText: 'Masarykova', shortText: 'Masarykova' },
          { types: ['postal_town'], longText: 'Brno', shortText: 'Brno' },
          { types: ['administrative_area_level_2'], longText: 'Brno-město', shortText: 'Brno-město' },
          { types: ['country'], longText: 'Czech Republic', shortText: 'CZ' },
        ],
      },
    });
    mocks.rpc.mockResolvedValue({
      data: { city_id: 'brno-city-id', city_name: 'Brno', city_slug: 'brno' },
      error: null,
    });

    const res = await POST(postBody({ place_id: validPlaceId, session_token: validToken }));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.place).toMatchObject({
      locality: null,
      postal_town: 'Brno',
      admin_area_level_2: 'Brno-město',
      city_id: 'brno-city-id',
      city_name: 'Brno',
      city_status: 'supported',
    });
    expect(mocks.rpc).toHaveBeenCalledWith('resolve_city_for_place', {
      p_country_code: 'CZ',
      p_locality: null,
      p_postal_town: 'Brno',
      p_admin_area_level_2: 'Brno-město',
    });
  });
});
