import { isTransientNetworkError } from './network-retry';

export type AuthErrorContext = 'signin' | 'signup';

export interface AuthErrorInfo {
  key: string;
  retriable: boolean;
}

function readString(err: Record<string, unknown>, field: string): string {
  const value = err[field];
  return typeof value === 'string' ? value : '';
}

function readNumber(err: Record<string, unknown>, field: string): number | null {
  const value = err[field];
  return typeof value === 'number' ? value : null;
}

export function mapAuthError(err: unknown, _context: AuthErrorContext): AuthErrorInfo {
  if (isTransientNetworkError(err)) {
    return { key: 'auth.errors.network', retriable: true };
  }

  if (!err || typeof err !== 'object') {
    return { key: 'auth.errors.generic', retriable: true };
  }

  const record = err as Record<string, unknown>;
  const message = readString(record, 'message');
  const code = readString(record, 'code');
  const status = readNumber(record, 'status');

  if (
    status === 429
    || code === 'over_email_send_rate_limit'
    || code === 'over_request_rate_limit'
    || /rate limit|too many/i.test(message)
  ) {
    return { key: 'auth.errors.rateLimited', retriable: false };
  }

  if (
    code === 'user_already_exists'
    || code === 'email_exists'
    || /user already registered|already registered|already exists/i.test(message)
  ) {
    return { key: 'auth.errors.emailTaken', retriable: false };
  }

  if (
    code === 'invalid_credentials'
    || /invalid login credentials|invalid credentials/i.test(message)
  ) {
    return { key: 'auth.errors.invalidCredentials', retriable: false };
  }

  if (
    code === 'weak_password'
    || /password should be at least|weak password|password.*too short/i.test(message)
  ) {
    return { key: 'auth.errors.weakPassword', retriable: false };
  }

  if (
    code === 'email_address_invalid'
    || code === 'validation_failed'
    || /invalid email|email.*invalid/i.test(message)
  ) {
    return { key: 'auth.errors.invalidEmail', retriable: false };
  }

  return { key: 'auth.errors.generic', retriable: true };
}
