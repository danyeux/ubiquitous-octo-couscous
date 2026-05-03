const FALLBACK_TIMEZONES = [
  'UTC',
  'Europe/Prague',
  'Europe/London',
  'Europe/Berlin',
  'Europe/Paris',
  'Europe/Madrid',
  'Europe/Rome',
  'Europe/Warsaw',
  'Europe/Bratislava',
  'Europe/Vienna',
  'Europe/Budapest',
  'Europe/Bucharest',
  'Europe/Sofia',
  'Europe/Zagreb',
  'Europe/Ljubljana',
  'Europe/Vilnius',
  'Europe/Riga',
  'Europe/Tallinn',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'Asia/Tokyo',
  'Asia/Singapore',
  'Australia/Sydney',
] as const;

export const DEFAULT_BUSINESS_TIMEZONE = 'UTC';
export const DEFAULT_CZECH_BUSINESS_TIMEZONE = 'Europe/Prague';

export const COMMON_TIMEZONES = [...FALLBACK_TIMEZONES];

export function getSupportedTimeZones(): string[] {
  if (typeof Intl !== 'undefined' && 'supportedValuesOf' in Intl) {
    try {
      const values = Intl.supportedValuesOf('timeZone');

      if (values.length > 0) {
        return values;
      }
    } catch {
      // Fallback to a curated list when runtime support is partial.
    }
  }

  return [...COMMON_TIMEZONES];
}

export function isValidTimeZone(value: string): boolean {
  try {
    const resolved = new Intl.DateTimeFormat('en-US', { timeZone: value }).resolvedOptions().timeZone;
    return resolved === value;
  } catch {
    return false;
  }
}
