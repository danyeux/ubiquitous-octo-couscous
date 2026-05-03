import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  checkRateLimit: vi.fn(),
  fetchPhotoStream: vi.fn(),
  wasRecentlySeen: vi.fn(),
  fromQuery: vi.fn(),
}));

vi.mock('@/lib/supabase/server', () => ({
  createServerClient: () => Promise.resolve({
    auth: { getUser: mocks.getUser },
    from: () => mocks.fromQuery(),
  }),
}));

vi.mock('@/lib/places/rate-limit', () => ({
  checkRateLimit: mocks.checkRateLimit,
}));

vi.mock('@/lib/places/client', async () => {
  const actual = await vi.importActual<typeof import('@/lib/places/client')>('@/lib/places/client');
  return {
    ...actual,
    fetchPhotoStream: mocks.fetchPhotoStream,
  };
});

vi.mock('@/lib/places/session-store', () => ({
  wasRecentlySeen: mocks.wasRecentlySeen,
}));

import { GET } from './route';

const validPlaceId = 'ChIJ_abc123-DEF';
const validResource = `places/${validPlaceId}/photos/photo1`;

function get(query: Record<string, string>): NextRequest {
  const url = new URL('https://app.bonuscard.cz/api/places/photo');
  for (const [k, v] of Object.entries(query)) url.searchParams.set(k, v);
  return new NextRequest(url);
}

function chainNotOwned() {
  return {
    select: () => ({
      eq: () => ({
        eq: () => ({
          neq: () => ({
            limit: () => ({
              maybeSingle: () => Promise.resolve({ data: null }),
            }),
          }),
        }),
      }),
    }),
  };
}

function chainOwned() {
  return {
    select: () => ({
      eq: () => ({
        eq: () => ({
          neq: () => ({
            limit: () => ({
              maybeSingle: () => Promise.resolve({ data: { id: 'loc-1' } }),
            }),
          }),
        }),
      }),
    }),
  };
}

beforeEach(() => {
  for (const m of Object.values(mocks)) m.mockReset();
});

describe('GET /api/places/photo', () => {
  it('returns 401 when unauthenticated', async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null } });
    const res = await GET(get({ place_id: validPlaceId, photo_resource: validResource, size: '256' }));
    expect(res.status).toBe(401);
  });

  it('returns 400 for invalid place_id', async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: 'u1' } } });
    mocks.checkRateLimit.mockResolvedValue({ allowed: true, remaining: 60 });
    const res = await GET(get({ place_id: '../', photo_resource: validResource, size: '256' }));
    expect(res.status).toBe(400);
  });

  it('returns 400 when photo_resource does not match place_id', async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: 'u1' } } });
    mocks.checkRateLimit.mockResolvedValue({ allowed: true, remaining: 60 });
    const res = await GET(get({
      place_id: validPlaceId,
      photo_resource: 'places/OTHER_PLACE/photos/photo1',
      size: '256',
    }));
    expect(res.status).toBe(400);
  });

  it('returns 400 for unsupported size', async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: 'u1' } } });
    mocks.checkRateLimit.mockResolvedValue({ allowed: true, remaining: 60 });
    const res = await GET(get({ place_id: validPlaceId, photo_resource: validResource, size: '999' }));
    expect(res.status).toBe(400);
  });

  it('returns 401 when user neither owns the place nor has seen it recently', async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: 'u1' } } });
    mocks.checkRateLimit.mockResolvedValue({ allowed: true, remaining: 60 });
    mocks.fromQuery.mockReturnValue(chainNotOwned());
    mocks.wasRecentlySeen.mockReturnValue(false);

    const res = await GET(get({ place_id: validPlaceId, photo_resource: validResource, size: '256' }));
    expect(res.status).toBe(401);
    expect(mocks.fetchPhotoStream).not.toHaveBeenCalled();
  });

  it('streams the photo when user owns the place', async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: 'u1' } } });
    mocks.checkRateLimit.mockResolvedValue({ allowed: true, remaining: 60 });
    mocks.fromQuery.mockReturnValue(chainOwned());
    mocks.wasRecentlySeen.mockReturnValue(false);

    const fakeBytes = new Uint8Array([0xff, 0xd8, 0xff]); // JPEG magic
    const fakeStream = new ReadableStream({
      start(c) { c.enqueue(fakeBytes); c.close(); },
    });
    mocks.fetchPhotoStream.mockResolvedValue({ body: fakeStream, contentType: 'image/jpeg' });

    const res = await GET(get({ place_id: validPlaceId, photo_resource: validResource, size: '256' }));
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('image/jpeg');
    expect(res.headers.get('cache-control')).toContain('private');
  });

  it('streams the photo when place was recently seen via autocomplete', async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: 'u1' } } });
    mocks.checkRateLimit.mockResolvedValue({ allowed: true, remaining: 60 });
    mocks.fromQuery.mockReturnValue(chainNotOwned());
    mocks.wasRecentlySeen.mockReturnValue(true);

    const fakeStream = new ReadableStream({
      start(c) { c.enqueue(new Uint8Array([0])); c.close(); },
    });
    mocks.fetchPhotoStream.mockResolvedValue({ body: fakeStream, contentType: 'image/jpeg' });

    const res = await GET(get({ place_id: validPlaceId, photo_resource: validResource, size: '256' }));
    expect(res.status).toBe(200);
  });
});
