'use client';

import { ThemeProvider } from 'next-themes';
import type { ReactNode } from 'react';
import { I18nProvider } from '@/lib/i18n';
import type { Locale, LocaleMessages } from '@/lib/i18n-server';

export function Providers({
  children,
  locale,
  messages,
}: {
  children: ReactNode;
  locale: Locale;
  messages: LocaleMessages;
}) {
  return (
    <ThemeProvider attribute="data-theme" defaultTheme="dark">
      <I18nProvider locale={locale} messages={messages}>
        {children}
      </I18nProvider>
    </ThemeProvider>
  );
}
