export interface CountryConfig {
  code: string;
  name: string;
  currency: string;
  vatRate: number;
  locale: string;
}

export const SUPPORTED_COUNTRIES: Record<string, CountryConfig> = {
  CZ: { code: 'CZ', name: 'Czech Republic', currency: 'CZK', vatRate: 21, locale: 'cs-CZ' },
  SK: { code: 'SK', name: 'Slovakia', currency: 'EUR', vatRate: 20, locale: 'sk-SK' },
  DE: { code: 'DE', name: 'Germany', currency: 'EUR', vatRate: 19, locale: 'de-DE' },
  AT: { code: 'AT', name: 'Austria', currency: 'EUR', vatRate: 20, locale: 'de-AT' },
  PL: { code: 'PL', name: 'Poland', currency: 'PLN', vatRate: 23, locale: 'pl-PL' },
  HU: { code: 'HU', name: 'Hungary', currency: 'HUF', vatRate: 27, locale: 'hu-HU' },
  FR: { code: 'FR', name: 'France', currency: 'EUR', vatRate: 20, locale: 'fr-FR' },
  IT: { code: 'IT', name: 'Italy', currency: 'EUR', vatRate: 22, locale: 'it-IT' },
  ES: { code: 'ES', name: 'Spain', currency: 'EUR', vatRate: 21, locale: 'es-ES' },
  NL: { code: 'NL', name: 'Netherlands', currency: 'EUR', vatRate: 21, locale: 'nl-NL' },
  BE: { code: 'BE', name: 'Belgium', currency: 'EUR', vatRate: 21, locale: 'nl-BE' },
  PT: { code: 'PT', name: 'Portugal', currency: 'EUR', vatRate: 23, locale: 'pt-PT' },
  IE: { code: 'IE', name: 'Ireland', currency: 'EUR', vatRate: 23, locale: 'en-IE' },
  SE: { code: 'SE', name: 'Sweden', currency: 'SEK', vatRate: 25, locale: 'sv-SE' },
  DK: { code: 'DK', name: 'Denmark', currency: 'DKK', vatRate: 25, locale: 'da-DK' },
  FI: { code: 'FI', name: 'Finland', currency: 'EUR', vatRate: 24, locale: 'fi-FI' },
  RO: { code: 'RO', name: 'Romania', currency: 'RON', vatRate: 19, locale: 'ro-RO' },
  BG: { code: 'BG', name: 'Bulgaria', currency: 'BGN', vatRate: 20, locale: 'bg-BG' },
  HR: { code: 'HR', name: 'Croatia', currency: 'EUR', vatRate: 25, locale: 'hr-HR' },
  SI: { code: 'SI', name: 'Slovenia', currency: 'EUR', vatRate: 22, locale: 'sl-SI' },
  LT: { code: 'LT', name: 'Lithuania', currency: 'EUR', vatRate: 21, locale: 'lt-LT' },
  LV: { code: 'LV', name: 'Latvia', currency: 'EUR', vatRate: 21, locale: 'lv-LV' },
  EE: { code: 'EE', name: 'Estonia', currency: 'EUR', vatRate: 22, locale: 'et-EE' },
  LU: { code: 'LU', name: 'Luxembourg', currency: 'EUR', vatRate: 17, locale: 'fr-LU' },
  MT: { code: 'MT', name: 'Malta', currency: 'EUR', vatRate: 18, locale: 'en-MT' },
  CY: { code: 'CY', name: 'Cyprus', currency: 'EUR', vatRate: 19, locale: 'el-CY' },
  EL: { code: 'EL', name: 'Greece', currency: 'EUR', vatRate: 24, locale: 'el-GR' },
} as const;

export const SUPPORTED_COUNTRY_CODES = Object.keys(SUPPORTED_COUNTRIES);
