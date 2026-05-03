import type { TFunction } from 'i18next';

import { mapAuthError, type AuthErrorContext } from './auth-errors';

interface ToastActionArgs {
  hide: () => void;
}

interface AuthToastOptions {
  variant: 'danger';
  label: string;
  description?: string;
  actionLabel?: string;
  onActionPress?: (args: ToastActionArgs) => void;
  duration: number;
  placement: 'top';
}

interface AuthToastApi {
  show: (options: AuthToastOptions) => void;
}

interface ShowAuthErrorToastParams {
  err: unknown;
  context: AuthErrorContext;
  toast: AuthToastApi;
  t: TFunction;
  onRetry?: () => void;
}

export function buildAuthErrorToastOptions(
  err: unknown,
  context: AuthErrorContext,
  t: TFunction,
  onRetry?: () => void,
): AuthToastOptions {
  const info = mapAuthError(err, context);

  return {
    variant: 'danger',
    label: t(info.key),
    description: info.retriable ? t('auth.errors.retriableHint') : undefined,
    actionLabel: info.retriable && onRetry ? t('auth.errors.retry') : undefined,
    onActionPress: info.retriable && onRetry
      ? ({ hide }) => {
          hide();
          onRetry();
        }
      : undefined,
    duration: info.retriable ? 6000 : 4000,
    placement: 'top',
  };
}

export function showAuthErrorToast({ err, context, toast, t, onRetry }: ShowAuthErrorToastParams): void {
  const info = mapAuthError(err, context);
  const options = buildAuthErrorToastOptions(err, context, t, onRetry);

  if (typeof __DEV__ !== 'undefined' && __DEV__ && info.retriable) {
    console.warn(`[auth] ${context} failed: ${info.key}`);
  }

  toast.show(options);
}
