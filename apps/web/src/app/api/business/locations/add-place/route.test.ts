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
const validPlaceId = 'ChIJ_addPlace123';

const validRawPlace = {
  raw: {
    id: validPlaceId,
    displayName: { text: 'Brno Coffee' },
    formattedAddress: 'Masarykova 1, 602 00 Brno-střed',
    addressComponents: [
      { types: ['street_number'], longText: '1', shortText: '1' },
      { types: ['route'], longText: 'Masarykova', shortText: 'Masarykova' },
      { types: ['postal_town'], longText: 'Brno', shortText: 'Brno' },
      { types: ['administrative_area_level_2'], longText: 'Brno-město', shortText: 'Brno-město' },
      { types: ['country'], longText: 'Czech Republic', shortText: 'CZ' },
      { types: ['postal_code'], longText: '602 00', shortText: '602 00' },
    ],
    location: { latitude: 49.1951, longitude: 16.6068 },
    types: ['cafe', 'food', 'establishment'],
    photos: [{ name: `places/${validPlaceId}/photos/photo1` }],
    googleMapsUri: 'https://maps.google.com/?cid=456',
  },
};

function postBody(body: unknown): NextRequest {
  return new NextRequest('https://app.bonuscard.cz/api/business/locations/add-place', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'Content-Type': 'application/json' },
  });
}

beforeEach(() => {
  for (const m of Object.values(mocks)) m.mockReset();
  mocks.bindSessionToken.mockImplementation((_uid: string, t: string) => `bound:${t}`);
});

describe('POST /api/business/locations/add-place', () => {
  it('returns 401 when unauthenticated', async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null } });

    const res = await POST(postBody({ place_id: validPlaceId, session_token: validToken }));

    expect(res.status).toBe(401);
  });

  it('rejects invalid place_id before Google fetch', async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: 'u1' } } });
    mocks.checkRateLimit.mockResolvedValue({ allowed: true, remaining: 10 });

    const res = await POST(postBody({ place_id: '../bad', session_token: validToken }));

    expect(res.status).toBe(400);
    expect(mocks.fetchPlaceDetails).not.toHaveBeenCalled();
  });

  it('returns COUNTRY_UNSUPPORTED for non-CZ places', async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: 'u1' } } });
    mocks.checkRateLimit.mockResolvedValue({ allowed: true, remaining: 10 });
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
    const json = await res.json();

    expect(res.status).toBe(422);
    expect(json.code).toBe('COUNTRY_UNSUPPORTED');
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it('maps unsupported city RPC errors', async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: 'u1' } } });
    mocks.checkRateLimit.mockResolvedValue({ allowed: true, remaining: 10 });
    mocks.fetchPlaceDetails.mockResolvedValue(validRawPlace);
    mocks.rpc.mockResolvedValue({
      data: null,
      error: { code: 'P0001', details: 'CITY_UNSUPPORTED', message: 'City not supported' },
    });

    const res = await POST(postBody({ place_id: validPlaceId, session_token: validToken }));
    const json = await res.json();

    expect(res.status).toBe(422);
    expect(json.code).toBe('CITY_UNSUPPORTED');
  });

  it('adds a Google place location on the happy path', async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: 'u1' } } });
    mocks.checkRateLimit.mockResolvedValue({ allowed: true, remaining: 10 });
    mocks.fetchPlaceDetails.mockResolvedValue(validRawPlace);
    mocks.rpc.mockResolvedValue({ data: 'location-uuid-123', error: null });

    const res = await POST(postBody({ place_id: validPlaceId, session_token: validToken }));
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.location_id).toBe('location-uuid-123');
    expect(json.place_id).toBe(validPlaceId);

    expect(mocks.rpc).toHaveBeenCalledWith('add_business_google_place_location', {
      p_google_place_id: validPlaceId,
      p_google_place_resource_name: `places/${validPlaceId}/photos/photo1`,
      p_google_place_display_name: 'Brno Coffee',
      p_google_maps_uri: 'https://maps.google.com/?cid=456',
      p_country: 'CZ',
      p_address_line1: 'Masarykova 1',
      p_address_line2: null,
      p_postal_code: '602 00',
      p_region: null,
      p_locality: null,
      p_postal_town: 'Brno',
      p_admin_area_level_2: 'Brno-město',
      p_formatted_address: 'Masarykova 1, 602 00 Brno-střed',
      p_lat: 49.1951,
      p_lng: 16.6068,
    });
  });
});
