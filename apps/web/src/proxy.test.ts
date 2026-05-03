import { NextRequest, NextResponse } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  updateSession: vi.fn(),
  getOnboardingStatus: vi.fn(),
}));

vi.mock('@/lib/supabase/session', () => ({
  updateSession: mocks.updateSession,
}));

vi.mock('@/lib/onboarding-status', () => ({
  getOnboardingStatus: mocks.getOnboardingStatus,
}));

import { proxy } from './proxy';

function fakeSession(user: { id: string } | null) {
  return {
    user,
    supabase: {} as any,
    supabaseResponse: NextResponse.next(),
  };
}

function status(overrides: Partial<{
  has_business: boolean;
  is_onboarded: boolean;
  has_published_location: boolean;
  role: 'user' | 'admin';
}>) {
  return {
    has_business: false,
    is_onboarded: false,
    has_published_location: false,
    role: 'user' as const,
    ...overrides,
  };
}

beforeEach(() => {
  mocks.updateSession.mockReset();
  mocks.getOnboardingStatus.mockReset();
});

describe('proxy — onboarding gate', () => {
  it('redirects authed-but-businessless users from /dashboard to /onboarding', async () => {
    mocks.updateSession.mockResolvedValue(fakeSession({ id: 'user-1' }));
    mocks.getOnboardingStatus.mockResolvedValue(status({}));

    const request = new NextRequest('https://app.bonuscard.cz/dashboard');
    const response = await proxy(request);

    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toBe('https://app.bonuscard.cz/onboarding');
  });

  it('redirects business-but-no-published-location users to /onboarding', async () => {
    mocks.updateSession.mockResolvedValue(fakeSession({ id: 'user-1' }));
    mocks.getOnboardingStatus.mockResolvedValue(
      status({ has_business: true, has_published_location: false, is_onboarded: false }),
    );

    const request = new NextRequest('https://app.bonuscard.cz/dashboard');
    const response = await proxy(request);

    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toBe('https://app.bonuscard.cz/onboarding');
  });

  it('redirects business-with-location-but-onboarded_at-NULL users to /onboarding', async () => {
    // Edge case: business exists with a published location but onboarded_at
    // was never set (pre-backfill, or admin bypassed the RPC). Gate must still
    // bounce them through onboarding.
    mocks.updateSession.mockResolvedValue(fakeSession({ id: 'user-1' }));
    mocks.getOnboardingStatus.mockResolvedValue(
      status({ has_business: true, has_published_location: true, is_onboarded: false }),
    );

    const request = new NextRequest('https://app.bonuscard.cz/dashboard');
    const response = await proxy(request);

    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toBe('https://app.bonuscard.cz/onboarding');
  });

  it('redirects authed-but-businessless users from a non-existent path to /onboarding (no 404)', async () => {
    mocks.updateSession.mockResolvedValue(fakeSession({ id: 'user-1' }));
    mocks.getOnboardingStatus.mockResolvedValue(status({}));

    const request = new NextRequest('https://app.bonuscard.cz/profile');
    const response = await proxy(request);

    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toBe('https://app.bonuscard.cz/onboarding');
  });

  it('lets un-onboarded users hit /logout', async () => {
    mocks.updateSession.mockResolvedValue(fakeSession({ id: 'user-1' }));
    mocks.getOnboardingStatus.mockResolvedValue(status({}));

    const request = new NextRequest('https://app.bonuscard.cz/logout');
    const response = await proxy(request);

    expect(response.status).toBe(200);
    // getOnboardingStatus must NOT be queried for /logout (it is `auth: 'authed'`)
    expect(mocks.getOnboardingStatus).not.toHaveBeenCalled();
  });

  it('lets un-onboarded users hit /onboarding', async () => {
    mocks.updateSession.mockResolvedValue(fakeSession({ id: 'user-1' }));
    mocks.getOnboardingStatus.mockResolvedValue(status({}));

    const request = new NextRequest('https://app.bonuscard.cz/onboarding');
    const response = await proxy(request);

    expect(response.status).toBe(200);
    expect(mocks.getOnboardingStatus).not.toHaveBeenCalled();
  });

  it('lets onboarded users into /dashboard', async () => {
    mocks.updateSession.mockResolvedValue(fakeSession({ id: 'user-1' }));
    mocks.getOnboardingStatus.mockResolvedValue(
      status({ has_business: true, has_published_location: true, is_onboarded: true }),
    );

    const request = new NextRequest('https://app.bonuscard.cz/dashboard');
    const response = await proxy(request);

    expect(response.status).toBe(200);
  });
});

describe('proxy — auth + public routes', () => {
  it('redirects anonymous users from protected routes to /login', async () => {
    mocks.updateSession.mockResolvedValue(fakeSession(null));

    const request = new NextRequest('https://app.bonuscard.cz/dashboard');
    const response = await proxy(request);

    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toBe(
      'https://app.bonuscard.cz/login?redirect=%2Fdashboard',
    );
  });

  it('redirects authenticated users from /login away from the auth page', async () => {
    mocks.updateSession.mockResolvedValue(fakeSession({ id: 'user-1' }));

    const request = new NextRequest('https://app.bonuscard.cz/login');
    const response = await proxy(request);

    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toBe('https://app.bonuscard.cz/dashboard');
  });

  it('allows the public stamp route through without authentication', async () => {
    mocks.updateSession.mockResolvedValue(fakeSession(null));

    const request = new NextRequest(
      'https://bonuscard.cz/s?uid=qr_business-1&ctr=nonce&cmac=hmac',
    );
    const response = await proxy(request);

    expect(response.status).toBe(200);
    expect(response.headers.get('content-security-policy')).toContain("default-src 'self'");
  });
});

describe('proxy — host routing', () => {
  it('308-redirects /dashboard from the root host to the app subdomain', async () => {
    mocks.updateSession.mockResolvedValue(fakeSession(null));

    const request = new NextRequest('https://bonuscard.cz/dashboard');
    const response = await proxy(request);

    expect(response.status).toBe(308);
    expect(response.headers.get('location')).toBe('https://app.bonuscard.cz/dashboard');
  });

  it('308-redirects / from the app subdomain back to the root host', async () => {
    mocks.updateSession.mockResolvedValue(fakeSession(null));

    const request = new NextRequest('https://app.bonuscard.cz/');
    const response = await proxy(request);

    expect(response.status).toBe(308);
    expect(response.headers.get('location')).toBe('https://bonuscard.cz/');
  });

  it('308-redirects /admin to the admin subdomain', async () => {
    mocks.updateSession.mockResolvedValue(fakeSession(null));

    const request = new NextRequest('https://bonuscard.cz/admin');
    const response = await proxy(request);

    expect(response.status).toBe(308);
    expect(response.headers.get('location')).toBe('https://admin.bonuscard.cz/admin');
  });

  it('bumps localhost dashboard navigation to the lvh.me family (cookies do not work on plain localhost)', async () => {
    mocks.updateSession.mockResolvedValue(fakeSession(null));

    const request = new NextRequest('http://localhost:3000/dashboard');
    const response = await proxy(request);

    expect(response.status).toBe(308);
    expect(response.headers.get('location')).toBe('http://app.lvh.me:3000/dashboard');
  });

  it('treats /admin/users as admin (not onboarded-business)', async () => {
    mocks.updateSession.mockResolvedValue(fakeSession({ id: 'user-1' }));

    const request = new NextRequest('https://admin.bonuscard.cz/admin/users');
    const response = await proxy(request);

    expect(response.status).toBe(200);
    // admin route does NOT trigger the onboarded-business check
    expect(mocks.getOnboardingStatus).not.toHaveBeenCalled();
  });
});

describe('proxy — security headers', () => {
  it('sets stricter CSP (no inline scripts) for the admin host', async () => {
    mocks.updateSession.mockResolvedValue(fakeSession({ id: 'user-1' }));

    const request = new NextRequest('https://admin.bonuscard.cz/admin');
    const response = await proxy(request);

    const csp = response.headers.get('content-security-policy') ?? '';
    expect(csp).toContain("script-src 'self'");
    expect(csp).not.toContain("script-src 'self' 'unsafe-inline'");
  });

  it('allows inline scripts on the marketing/dashboard hosts', async () => {
    mocks.updateSession.mockResolvedValue(fakeSession(null));

    const request = new NextRequest('https://bonuscard.cz/');
    const response = await proxy(request);

    const csp = response.headers.get('content-security-policy') ?? '';
    expect(csp).toContain("'unsafe-inline'");
  });

  it('attaches shared security headers on every response', async () => {
    mocks.updateSession.mockResolvedValue(fakeSession(null));

    const request = new NextRequest('https://bonuscard.cz/');
    const response = await proxy(request);

    expect(response.headers.get('x-frame-options')).toBe('DENY');
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
    expect(response.headers.get('permissions-policy')).toContain('camera=()');
  });
});
