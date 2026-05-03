import { describe, expect, it } from 'vitest';

import { routePolicy } from './route-policy';

describe('routePolicy', () => {
  it('routes the marketing root and stamp handler to the root host', () => {
    expect(routePolicy('/')).toEqual({ host: 'root', auth: 'public' });
    expect(routePolicy('/s')).toEqual({ host: 'root', auth: 'public' });
    expect(routePolicy('/s/anything')).toEqual({ host: 'root', auth: 'public' });
  });

  it('routes admin paths to the admin host', () => {
    expect(routePolicy('/admin')).toEqual({ host: 'admin', auth: 'admin' });
    expect(routePolicy('/admin/users')).toEqual({ host: 'admin', auth: 'admin' });
    expect(routePolicy('/admin/businesses/abc')).toEqual({ host: 'admin', auth: 'admin' });
  });

  it('does NOT match /admin-fake or similar near-misses', () => {
    expect(routePolicy('/admin-fake')).toEqual({ host: 'app', auth: 'onboarded-business' });
    expect(routePolicy('/administer')).toEqual({ host: 'app', auth: 'onboarded-business' });
  });

  it('routes login/register to app host as public', () => {
    expect(routePolicy('/login')).toEqual({ host: 'app', auth: 'public' });
    expect(routePolicy('/register')).toEqual({ host: 'app', auth: 'public' });
  });

  it('routes onboarding/logout to app host as authed (no onboarded-business check)', () => {
    expect(routePolicy('/onboarding')).toEqual({ host: 'app', auth: 'authed' });
    expect(routePolicy('/logout')).toEqual({ host: 'app', auth: 'authed' });
  });

  it('treats every other path as onboarded-business on app host', () => {
    expect(routePolicy('/dashboard')).toEqual({ host: 'app', auth: 'onboarded-business' });
    expect(routePolicy('/dashboard/program/qr')).toEqual({ host: 'app', auth: 'onboarded-business' });
    expect(routePolicy('/billing')).toEqual({ host: 'app', auth: 'onboarded-business' });
    expect(routePolicy('/settings')).toEqual({ host: 'app', auth: 'onboarded-business' });
    expect(routePolicy('/profile')).toEqual({ host: 'app', auth: 'onboarded-business' });
  });

  it('strips trailing slashes and is case-insensitive', () => {
    expect(routePolicy('/Login')).toEqual({ host: 'app', auth: 'public' });
    expect(routePolicy('/login/')).toEqual({ host: 'app', auth: 'public' });
    expect(routePolicy('/admin/')).toEqual({ host: 'admin', auth: 'admin' });
    expect(routePolicy('//')).toEqual({ host: 'root', auth: 'public' });
  });
});
