import { cookies } from 'next/headers';
import en from '@/i18n/en.json';
import cs from '@/i18n/cs.json';

const LOCALES = { en, cs } as const;
const COOKIE_KEY = 'bonuscard_locale';
const DEFAULT_LOCALE: keyof typeof LOCALES = 'cs';

export type Locale = keyof typeof LOCALES;
export type LocaleMessages = (typeof LOCALES)[Locale];

function get(obj: Record<string, unknown>, path: string): string {
  const val = path.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown>)?.[k], obj);
  return typeof val === 'string' ? val : path;
}

export async function getServerT(namespace?: string) {
  const { messages } = await getServerI18n();

  return (key: string, vars?: Record<string, string | number>) => {
    const fullKey = namespace ? `${namespace}.${key}` : key;
    let str = get(messages as unknown as Record<string, unknown>, fullKey);
    if (vars) {
      for (const [k, v] of Object.entries(vars)) {
        str = str.replace(new RegExp(`{{${k}}}`, 'g'), String(v));
      }
    }
    return str;
  };
}

export async function getServerI18n() {
  const cookieStore = await cookies();
  const locale = (cookieStore.get(COOKIE_KEY)?.value as Locale | undefined) ?? DEFAULT_LOCALE;
  const messages = LOCALES[locale] ?? LOCALES[DEFAULT_LOCALE];

  return { locale, messages };
}
