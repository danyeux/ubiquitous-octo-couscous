'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import type { Locale } from '@/lib/i18n-server';
import { useT } from '@/lib/i18n';

const OPTIONS: Array<{ locale: Locale; label: string }> = [
  { locale: 'cs', label: 'CZ' },
  { locale: 'en', label: 'EN' },
];

export function LanguageSwitcher() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const { locale, setLocale, t } = useT('dashboard');

  function handleChange(nextLocale: Locale) {
    if (nextLocale === locale) return;

    startTransition(() => {
      setLocale(nextLocale);
      router.refresh();
    });
  }

  return (
    <div
      className="flex overflow-hidden rounded-lg border border-separator"
      aria-label={t('languageSwitcher')}
      role="group"
    >
      {OPTIONS.map((option) => {
        const isActive = option.locale === locale;

        return (
          <button
            key={option.locale}
            type="button"
            onClick={() => handleChange(option.locale)}
            disabled={isPending}
            aria-pressed={isActive}
            aria-label={t(option.locale === 'cs' ? 'switchToCzech' : 'switchToEnglish')}
            className={`px-3 py-2 text-xs font-medium transition-colors ${
              isActive ? 'bg-accent text-accent-foreground' : 'text-muted hover:bg-default'
            } ${isPending ? 'cursor-wait' : ''}`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
