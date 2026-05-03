'use client';

import type { ReactNode } from 'react';
import { createContext, createElement, useCallback, useContext } from 'react';
import type { Locale, LocaleMessages } from '@/lib/i18n-server';

const COOKIE_KEY = 'bonuscard_locale';

type I18nContextValue = {
  locale: Locale;
  messages: LocaleMessages;
};

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({
  children,
  locale,
  messages,
}: I18nContextValue & { children: ReactNode }) {
  return createElement(I18nContext.Provider, { value: { locale, messages } }, children);
}

export function setLocale(locale: Locale) {
  document.cookie = `${COOKIE_KEY}=${locale};path=/;max-age=31536000`;
}

function get(obj: Record<string, unknown>, path: string): string {
  const val = path.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown>)?.[k], obj);
  return typeof val === 'string' ? val : path;
}

export function useT(namespace?: string) {
  const value = useContext(I18nContext);

  if (!value) {
    throw new Error('useT must be used within Providers');
  }

  const { locale, messages } = value;

  const t = useCallback(
    (key: string, vars?: Record<string, string | number>) => {
      const fullKey = namespace ? `${namespace}.${key}` : key;
      let str = get(messages as unknown as Record<string, unknown>, fullKey);
      if (vars) {
        for (const [k, v] of Object.entries(vars)) {
          str = str.replace(new RegExp(`{{${k}}}`, 'g'), String(v));
        }
      }
      return str;
    },
    [messages, namespace],
  );

  return { t, locale, setLocale };
}
