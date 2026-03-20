/**
 * Currency formatting and conversion utilities.
 */

export type MonetaryAmount = {
  amount: number;
  currencyCode: string;
};

const CURRENCY_FORMATS: Record<string, { locale: string; decimals: number }> = {
  CZK: { locale: 'cs-CZ', decimals: 0 },
  EUR: { locale: 'de-DE', decimals: 2 },
  PLN: { locale: 'pl-PL', decimals: 2 },
  HUF: { locale: 'hu-HU', decimals: 0 },
  SEK: { locale: 'sv-SE', decimals: 2 },
  DKK: { locale: 'da-DK', decimals: 2 },
  RON: { locale: 'ro-RO', decimals: 2 },
  BGN: { locale: 'bg-BG', decimals: 2 },
  GBP: { locale: 'en-GB', decimals: 2 },
  USD: { locale: 'en-US', decimals: 2 },
};

/**
 * Formats a monetary amount for display.
 */
export function formatCurrency(monetary: MonetaryAmount, locale?: string): string {
  const format = CURRENCY_FORMATS[monetary.currencyCode];
  const displayLocale = locale ?? format?.locale ?? 'en-US';

  return new Intl.NumberFormat(displayLocale, {
    style: 'currency',
    currency: monetary.currencyCode,
    minimumFractionDigits: format?.decimals ?? 2,
    maximumFractionDigits: format?.decimals ?? 2,
  }).format(monetary.amount);
}

/**
 * Converts an amount between currencies using a provided exchange rate.
 *
 * Note: Exchange rates must be provided externally; this function does
 * not fetch live rates.
 */
export function convertAmount(
  from: MonetaryAmount,
  toCurrencyCode: string,
  exchangeRate: number
): MonetaryAmount {
  if (from.currencyCode === toCurrencyCode) {
    return { ...from };
  }

  return {
    amount: Math.round(from.amount * exchangeRate * 100) / 100,
    currencyCode: toCurrencyCode,
  };
}
