// ---------------------------------------------------------------------------
// Color utilities used by card-theme and bonus-card.
// Lives in utils/ so that derive-basic-theme.ts can use these without creating
// a circular dependency through constants/card-theme.ts.
// ---------------------------------------------------------------------------

export function hexToHsl(hex: string): { h: number; s: number; l: number } {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;

  if (max === min) return { h: 0, s: 0, l: Math.round(l * 100) };

  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);

  let h = 0;
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
  else if (max === g) h = ((b - r) / d + 2) / 6;
  else h = ((r - g) / d + 4) / 6;

  return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
}

export function hslToHex(h: number, s: number, l: number): string {
  const sn = s / 100;
  const ln = l / 100;

  const a = sn * Math.min(ln, 1 - ln);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const color = ln - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    return Math.round(255 * color)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

/** HSL guard-rails that keep picked colors visually legible on the card. */
export const HSL_LIMITS = { sMin: 30, sMax: 80, lMin: 25, lMax: 60 } as const;

export function clampColorToGoodRange(hex: string): string {
  const { h, s, l } = hexToHsl(hex);
  const cs = Math.max(HSL_LIMITS.sMin, Math.min(HSL_LIMITS.sMax, s));
  const cl = Math.max(HSL_LIMITS.lMin, Math.min(HSL_LIMITS.lMax, l));
  return hslToHex(h, cs, cl);
}

export function isColorInGoodRange(hex: string): boolean {
  const { s, l } = hexToHsl(hex);
  return s >= HSL_LIMITS.sMin && s <= HSL_LIMITS.sMax && l >= HSL_LIMITS.lMin && l <= HSL_LIMITS.lMax;
}

const LUMINANCE_R = 0.299;
const LUMINANCE_G = 0.587;
const LUMINANCE_B = 0.114;

/**
 * Returns a 7-character hex string ('#ffffff' or '#000000') for a readable
 * foreground on the given background hex. Use 7-char (not 4-char) so callers
 * can safely append a 2-digit alpha (`#RRGGBBAA`) without producing an
 * invalid 5-char value like `#fff20`.
 */
export function getContrastColor(hex: string): '#ffffff' | '#000000' {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const luminance = (LUMINANCE_R * r + LUMINANCE_G * g + LUMINANCE_B * b) / 255;
  return luminance > 0.5 ? '#000000' : '#ffffff';
}
