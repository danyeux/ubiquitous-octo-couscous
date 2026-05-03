import { describe, expect, it } from 'vitest';

import { mapAuthError } from './auth-errors';

describe('mapAuthError', () => {
  it('maps transient network errors to the network key', () => {
    expect(mapAuthError(new TypeError('Network request failed'), 'signup')).toEqual({
      key: 'auth.errors.network',
      retriable: true,
    });
    expect(mapAuthError({ status: 503, message: 'unavailable' }, 'signin')).toEqual({
      key: 'auth.errors.network',
      retriable: true,
    });
  });

  it('maps Supabase "user already registered" to emailTaken', () => {
    expect(mapAuthError({ status: 422, message: 'User already registered' }, 'signup')).toEqual({
      key: 'auth.errors.emailTaken',
      retriable: false,
    });
    expect(mapAuthError({ code: 'user_already_exists', message: '' }, 'signup')).toEqual({
      key: 'auth.errors.emailTaken',
      retriable: false,
    });
  });

  it('maps invalid credentials', () => {
    expect(mapAuthError({ status: 400, message: 'Invalid login credentials' }, 'signin')).toEqual({
      key: 'auth.errors.invalidCredentials',
      retriable: false,
    });
    expect(mapAuthError({ code: 'invalid_credentials', message: '' }, 'signin')).toEqual({
      key: 'auth.errors.invalidCredentials',
      retriable: false,
    });
  });

  it('maps weak password', () => {
    expect(
      mapAuthError({ status: 422, message: 'Password should be at least 6 characters.' }, 'signup'),
    ).toEqual({ key: 'auth.errors.weakPassword', retriable: false });
    expect(mapAuthError({ code: 'weak_password', message: '' }, 'signup')).toEqual({
      key: 'auth.errors.weakPassword',
      retriable: false,
    });
  });

  it('maps invalid email', () => {
    expect(mapAuthError({ code: 'email_address_invalid', message: '' }, 'signup')).toEqual({
      key: 'auth.errors.invalidEmail',
      retriable: false,
    });
  });

  it('maps rate limited', () => {
    expect(mapAuthError({ status: 429, message: 'rate limit' }, 'signin')).toEqual({
      key: 'auth.errors.rateLimited',
      retriable: false,
    });
    expect(
      mapAuthError({ code: 'over_email_send_rate_limit', message: '' }, 'signup'),
    ).toEqual({ key: 'auth.errors.rateLimited', retriable: false });
  });

  it('falls back to generic for unknown errors without leaking text', () => {
    const result = mapAuthError(new Error('Something cryptic from Supabase internals'), 'signin');
    expect(result).toEqual({ key: 'auth.errors.generic', retriable: true });
    expect(result.key).not.toContain('Supabase');
    expect(result.key).not.toContain('cryptic');
  });

  it('handles non-object error values safely', () => {
    expect(mapAuthError(null, 'signin')).toEqual({ key: 'auth.errors.generic', retriable: true });
    expect(mapAuthError(undefined, 'signin')).toEqual({ key: 'auth.errors.generic', retriable: true });
    expect(mapAuthError('something went wrong', 'signup')).toEqual({
      key: 'auth.errors.generic',
      retriable: true,
    });
  });
});
