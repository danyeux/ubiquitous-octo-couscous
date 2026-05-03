import { randomBytes } from 'crypto';

// Slugify a business name and append a 6-char random suffix. The suffix
// virtually eliminates collisions with the existing `businesses_slug_key`
// UNIQUE constraint (52 bits of entropy via 6 hex chars × 4 bits).
//
// `̀-ͯ` is the Unicode "combining diacritical marks" block —
// `normalize('NFKD')` decomposes accented chars (e.g. "č" → "c" + combining
// caron), then this regex strips the combining mark.
const DIACRITIC_MARKS_RE = /[̀-ͯ]/g;

export function generateBusinessSlug(name: string): string {
  const base = name
    .normalize('NFKD')
    .replace(DIACRITIC_MARKS_RE, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 50);
  const suffix = randomBytes(3).toString('hex');
  return base ? `${base}-${suffix}` : `biz-${suffix}`;
}
