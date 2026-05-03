import { describe, expect, it } from 'vitest';

import { classifyHost, cookieDomainFor, subdomainHostFor } from './host';

describe('classifyHost', () => {
  it('classifies root hosts', () => {
    expect(classifyHost('localhost')).toBe('root');
    expect(classifyHost('localhost:3000')).toBe('root');
    expect(classifyHost('lvh.me:3000')).toBe('root');
    expect(classifyHost('bonuscard.cz')).toBe('root');
    expect(classifyHost('www.bonuscard.cz')).toBe('root');
  });

  it('classifies app hosts', () => {
    expect(classifyHost('app.lvh.me:3000')).toBe('app');
    expect(classifyHost('app.bonuscard.cz')).toBe('app');
  });

  it('classifies admin hosts', () => {
    expect(classifyHost('admin.lvh.me:3000')).toBe('admin');
    expect(classifyHost('admin.bonuscard.cz')).toBe('admin');
  });

  it('returns unknown for everything else', () => {
    expect(classifyHost(null)).toBe('unknown');
    expect(classifyHost(undefined)).toBe('unknown');
    expect(classifyHost('evil.test')).toBe('unknown');
    expect(classifyHost('app.localhost')).toBe('unknown');
    expect(classifyHost('foo.lvh.me')).toBe('unknown');
  });

  it('is case-insensitive', () => {
    expect(classifyHost('App.Bonuscard.CZ')).toBe('app');
  });
});

describe('subdomainHostFor', () => {
  it('rewrites within the prod family', () => {
    expect(subdomainHostFor('bonuscard.cz', 'app')).toBe('app.bonuscard.cz');
    expect(subdomainHostFor('app.bonuscard.cz', 'admin')).toBe('admin.bonuscard.cz');
    expect(subdomainHostFor('admin.bonuscard.cz', 'root')).toBe('bonuscard.cz');
  });

  it('rewrites within the lvh.me family', () => {
    expect(subdomainHostFor('lvh.me:3000', 'app')).toBe('app.lvh.me:3000');
    expect(subdomainHostFor('app.lvh.me:3000', 'admin')).toBe(
      'admin.lvh.me:3000',
    );
    expect(subdomainHostFor('admin.lvh.me:3000', 'root')).toBe(
      'lvh.me:3000',
    );
  });

  it('bumps localhost to lvh.me family for app/admin (cookies cannot work on localhost)', () => {
    expect(subdomainHostFor('localhost:3000', 'app')).toBe('app.lvh.me:3000');
    expect(subdomainHostFor('localhost:3000', 'admin')).toBe('admin.lvh.me:3000');
    expect(subdomainHostFor('localhost:3000', 'root')).toBe('localhost:3000');
  });

  it('preserves port', () => {
    expect(subdomainHostFor('lvh.me:3001', 'app')).toBe('app.lvh.me:3001');
  });
});

describe('cookieDomainFor', () => {
  it('returns scoped domain for prod and lvh families', () => {
    expect(cookieDomainFor('bonuscard.cz')).toBe('.bonuscard.cz');
    expect(cookieDomainFor('app.bonuscard.cz')).toBe('.bonuscard.cz');
    expect(cookieDomainFor('admin.bonuscard.cz')).toBe('.bonuscard.cz');
    expect(cookieDomainFor('lvh.me:3000')).toBe('.lvh.me');
    expect(cookieDomainFor('app.lvh.me:3000')).toBe('.lvh.me');
  });

  it('returns undefined for plain localhost (host-only fallback)', () => {
    expect(cookieDomainFor('localhost')).toBeUndefined();
    expect(cookieDomainFor('localhost:3000')).toBeUndefined();
  });

  it('returns undefined for unknown hosts', () => {
    expect(cookieDomainFor(null)).toBeUndefined();
    expect(cookieDomainFor('evil.test')).toBeUndefined();
  });
});
