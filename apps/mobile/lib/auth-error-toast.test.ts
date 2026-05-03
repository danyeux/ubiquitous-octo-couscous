import { describe, expect, it, vi } from 'vitest';

import { buildAuthErrorToastOptions, showAuthErrorToast } from './auth-error-toast';

const t = ((key: string) => `translated:${key}`) as any;

describe('buildAuthErrorToastOptions', () => {
  it('builds a friendly invalid-credentials toast without retry affordances', () => {
    const options = buildAuthErrorToastOptions(
      { status: 400, message: 'Invalid login credentials' },
      'signin',
      t,
      vi.fn(),
    );

    expect(options).toEqual({
      variant: 'danger',
      label: 'translated:auth.errors.invalidCredentials',
      description: undefined,
      actionLabel: undefined,
      onActionPress: undefined,
      duration: 4000,
      placement: 'top',
    });
  });

  it('builds a retriable network toast with retry action', () => {
    const onRetry = vi.fn();
    const options = buildAuthErrorToastOptions(
      new TypeError('Network request failed'),
      'signup',
      t,
      onRetry,
    );

    expect(options.variant).toBe('danger');
    expect(options.label).toBe('translated:auth.errors.network');
    expect(options.description).toBe('translated:auth.errors.retriableHint');
    expect(options.actionLabel).toBe('translated:auth.errors.retry');
    expect(options.duration).toBe(6000);
    expect(options.placement).toBe('top');

    const hide = vi.fn();
    options.onActionPress?.({ hide });

    expect(hide).toHaveBeenCalledTimes(1);
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('does not add retry action when no retry callback is provided', () => {
    const options = buildAuthErrorToastOptions(
      new Error('Something cryptic from Supabase internals'),
      'signin',
      t,
    );

    expect(options.label).toBe('translated:auth.errors.generic');
    expect(options.description).toBe('translated:auth.errors.retriableHint');
    expect(options.actionLabel).toBeUndefined();
    expect(options.onActionPress).toBeUndefined();
  });
});

describe('showAuthErrorToast', () => {
  it('shows the built toast options', () => {
    const show = vi.fn();

    showAuthErrorToast({
      err: { status: 400, message: 'Invalid login credentials' },
      context: 'signin',
      toast: { show },
      t,
      onRetry: vi.fn(),
    });

    expect(show).toHaveBeenCalledWith({
      variant: 'danger',
      label: 'translated:auth.errors.invalidCredentials',
      description: undefined,
      actionLabel: undefined,
      onActionPress: undefined,
      duration: 4000,
      placement: 'top',
    });
  });
});
