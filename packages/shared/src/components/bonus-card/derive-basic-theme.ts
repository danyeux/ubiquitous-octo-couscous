import { getContrastColor, hexToHsl, hslToHex } from '../../utils/color';

export interface DerivedBasicTheme {
  card_bg_color: string | null;
  filled_stamp_color: string;
  filled_stamp_bg: string;
  empty_stamp_bg: string;
  complete_border_color: string | null;
}

export const DEFAULT_PRIMARY_COLOR = '#4F46E5';

/** Light desaturated tint of the primary color, used as the default empty-stamp ring. */
export function lightTintOf(hex: string): string {
  const { h } = hexToHsl(hex);
  return hslToHex(h, 30, 90);
}

/**
 * Derives every advanced-mode field from a basic-mode (primary, secondary)
 * pair. The card body always stays light (cards are conceptually physical
 * objects), so `card_bg_color` is intentionally null.
 */
export function deriveBasicTheme(primary?: string, secondary?: string): DerivedBasicTheme {
  const p = primary ?? DEFAULT_PRIMARY_COLOR;
  const s = secondary ?? lightTintOf(p);
  return {
    card_bg_color: null,
    filled_stamp_bg: p,
    filled_stamp_color: getContrastColor(p),
    empty_stamp_bg: s,
    complete_border_color: p,
  };
}
