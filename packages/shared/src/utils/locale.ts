/**
 * Locale and internationalization utilities.
 */

export const DEFAULT_LOCALE = 'cs-CZ';

const SUPPORTED_LOCALES = [
  'cs-CZ',
  'sk-SK',
  'de-DE',
  'de-AT',
  'pl-PL',
  'hu-HU',
  'fr-FR',
  'it-IT',
  'es-ES',
  'nl-NL',
  'nl-BE',
  'pt-PT',
  'en-IE',
  'sv-SE',
  'da-DK',
  'fi-FI',
  'ro-RO',
  'bg-BG',
  'hr-HR',
  'sl-SI',
  'lt-LT',
  'lv-LV',
  'et-EE',
  'fr-LU',
  'en-MT',
  'el-CY',
  'el-GR',
  'en-US',
  'en-GB',
] as const;

export type SupportedLocale = typeof SUPPORTED_LOCALES[number];

/**
 * Returns the list of all supported locales.
 */
export function getSupportedLocales(): readonly string[] {
  return SUPPORTED_LOCALES;
}

/**
 * Checks whether a given locale string is in the supported list.
 */
export function isValidLocale(locale: string): locale is SupportedLocale {
  return (SUPPORTED_LOCALES as readonly string[]).includes(locale);
}
