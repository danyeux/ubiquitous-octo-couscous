// ---------------------------------------------------------------------------
// Stamp icon catalogue — ~70 curated Phosphor icons organised by category
// ---------------------------------------------------------------------------

export const STAMP_ICON_CATEGORIES = {
  'Food & Drink': [
    'coffee',
    'cookie',
    'pizza',
    'beer-stein',
    'wine',
    'hamburger',
    'cake',
    'ice-cream',
    'bowl-food',
    'martini',
    'bread',
    'coffee-bean',
    'bowl-steam',
    'tea-bag',
  ],
  'Shopping & Style': [
    'scissors',
    'shopping-bag',
    'gift',
    'dress',
    'sneaker',
    'handbag',
    't-shirt',
    'tag',
    'receipt',
  ],
  'Nature & Animals': [
    'flower',
    'paw-print',
    'leaf',
    'tree',
    'sun',
    'moon',
    'butterfly',
    'fish',
    'bird',
    'cat',
    'dog',
    'flower-lotus',
    'flower-tulip',
  ],
  'Health & Fitness': [
    'barbell',
    'bicycle',
    'heartbeat',
    'first-aid',
    'person-simple-run',
  ],
  'Fun & Symbols': [
    'star',
    'heart',
    'fire',
    'lightning',
    'sparkle',
    'smiley',
    'thumbs-up',
    'diamond',
    'crown',
    'trophy',
    'medal',
    'music-note',
    'game-controller',
    'rocket',
    'camera',
    'paint-brush',
  ],
  General: [
    'check',
    'check-circle',
    'seal-check',
    'stamp',
    'ticket',
    'coins',
    'credit-card',
    'storefront',
    'map-pin',
  ],
} as const;

// Flat list of all icon keys derived from the category map
// Cast needed so z.enum() sees a non-empty tuple instead of string[]
type FlatCategories = typeof STAMP_ICON_CATEGORIES;
type AllIcons = FlatCategories[keyof FlatCategories][number];

export const STAMP_ICON_KEYS: readonly [AllIcons, ...AllIcons[]] = Object.values(
  STAMP_ICON_CATEGORIES,
).flat() as unknown as [AllIcons, ...AllIcons[]];

export type StampIconKey = AllIcons;

// Category name helper type
export type StampIconCategory = keyof typeof STAMP_ICON_CATEGORIES;

// ---------------------------------------------------------------------------
// Stamp shape
// ---------------------------------------------------------------------------

export const STAMP_SHAPES = ['circle', 'rounded', 'square'] as const;
export type StampShape = (typeof STAMP_SHAPES)[number];

// ---------------------------------------------------------------------------
// Curated colour palette
// ---------------------------------------------------------------------------

export interface CuratedColor {
  hex: string;
  name: string;
}

export const CURATED_COLORS: readonly CuratedColor[] = [
  // Reds / Warm
  { hex: '#DC2626', name: 'Red' },
  { hex: '#E11D48', name: 'Rose' },
  { hex: '#BE123C', name: 'Crimson' },
  { hex: '#F97316', name: 'Orange' },
  { hex: '#EA580C', name: 'Burnt Orange' },
  { hex: '#D97706', name: 'Amber' },
  // Yellows / Gold
  { hex: '#CA8A04', name: 'Gold' },
  { hex: '#A16207', name: 'Honey' },
  // Greens
  { hex: '#16A34A', name: 'Green' },
  { hex: '#15803D', name: 'Forest' },
  { hex: '#059669', name: 'Emerald' },
  { hex: '#0D9488', name: 'Teal' },
  { hex: '#4D7C0F', name: 'Lime' },
  // Blues
  { hex: '#2563EB', name: 'Blue' },
  { hex: '#1D4ED8', name: 'Royal Blue' },
  { hex: '#0284C7', name: 'Sky' },
  { hex: '#0891B2', name: 'Cyan' },
  { hex: '#1E40AF', name: 'Navy' },
  // Purples / Pink
  { hex: '#7C3AED', name: 'Violet' },
  { hex: '#9333EA', name: 'Purple' },
  { hex: '#6D28D9', name: 'Grape' },
  { hex: '#A21CAF', name: 'Fuchsia' },
  { hex: '#C026D3', name: 'Magenta' },
  { hex: '#DB2777', name: 'Pink' },
  // Neutrals
  { hex: '#334155', name: 'Slate' },
  { hex: '#374151', name: 'Gray' },
  { hex: '#44403C', name: 'Stone' },
  { hex: '#1E293B', name: 'Dark Slate' },
  { hex: '#18181B', name: 'Charcoal' },
  { hex: '#78716C', name: 'Warm Gray' },
] as const;

// ---------------------------------------------------------------------------
// HSL utilities (no external deps)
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

/** HSL guard-rails for "good-looking" colours */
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

// ---------------------------------------------------------------------------
// Card theme types
// ---------------------------------------------------------------------------

export interface CardTheme {
  accent_color?: string;
  card_bg_color?: string | null;
  /** Colour of the stamp icon on filled stamps */
  filled_stamp_color?: string;
  /** Background colour of filled stamp circles */
  filled_stamp_bg?: string;
  /** @deprecated Use empty_stamp_bg — kept for backward compat */
  empty_stamp_color?: string;
  /** Background colour of empty stamp circles */
  empty_stamp_bg?: string;
  stamp_icon?: StampIconKey;
  stamp_shape?: StampShape;
  complete_border_color?: string | null;
}

export interface ResolvedCardTheme {
  accent_color: string;
  card_bg_color: string | null;
  filled_stamp_color: string;
  filled_stamp_bg: string;
  empty_stamp_bg: string;
  stamp_icon: StampIconKey;
  stamp_shape: StampShape;
  complete_border_color: string | null;
}

const DEFAULT_CARD_THEME: ResolvedCardTheme = {
  accent_color: '#4F46E5',
  card_bg_color: null,
  filled_stamp_color: '#FFFFFF',
  filled_stamp_bg: '#17C964',
  empty_stamp_bg: '#D4D4D8',
  stamp_icon: 'check',
  stamp_shape: 'circle',
  complete_border_color: null,
};

export { DEFAULT_CARD_THEME };

// ---------------------------------------------------------------------------
// Stamp sizing
// ---------------------------------------------------------------------------

/** Grid density breakpoints for adaptive stamp sizing */
const LARGE_GRID_THRESHOLD = 40;
const MEDIUM_GRID_THRESHOLD = 20;

const STAMP_SIZE_SMALL = 20;
const STAMP_SIZE_MEDIUM = 24;
const STAMP_SIZE_LARGE = 36;

const ICON_SIZE_SMALL = 10;
const ICON_SIZE_MEDIUM = 12;
const ICON_SIZE_LARGE = 16;

/** Returns adaptive stamp circle size and icon size based on target count */
export function getStampSizing(target: number): { size: number; iconSize: number } {
  if (target > LARGE_GRID_THRESHOLD) return { size: STAMP_SIZE_SMALL, iconSize: ICON_SIZE_SMALL };
  if (target > MEDIUM_GRID_THRESHOLD) return { size: STAMP_SIZE_MEDIUM, iconSize: ICON_SIZE_MEDIUM };
  return { size: STAMP_SIZE_LARGE, iconSize: ICON_SIZE_LARGE };
}

// ---------------------------------------------------------------------------
// Contrast helper
// ---------------------------------------------------------------------------

/** ITU-R BT.601 luminance coefficients for perceived brightness */
const LUMINANCE_R = 0.299;
const LUMINANCE_G = 0.587;
const LUMINANCE_B = 0.114;

/** Returns '#fff' or '#000' for readable text/icon on the given background hex color */
export function getContrastColor(hex: string): '#fff' | '#000' {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const luminance = (LUMINANCE_R * r + LUMINANCE_G * g + LUMINANCE_B * b) / 255;
  return luminance > 0.5 ? '#000' : '#fff';
}

// ---------------------------------------------------------------------------
// Theme resolver (backward-compatible)
// ---------------------------------------------------------------------------

export function resolveCardTheme(partial?: CardTheme | null): ResolvedCardTheme {
  if (!partial) return { ...DEFAULT_CARD_THEME };
  return {
    accent_color: partial.accent_color ?? DEFAULT_CARD_THEME.accent_color,
    card_bg_color: partial.card_bg_color ?? DEFAULT_CARD_THEME.card_bg_color,
    filled_stamp_color: partial.filled_stamp_color ?? DEFAULT_CARD_THEME.filled_stamp_color,
    // Backward compat: old themes stored filled color as the bg
    filled_stamp_bg: partial.filled_stamp_bg ?? DEFAULT_CARD_THEME.filled_stamp_bg,
    // Backward compat: old empty_stamp_color → empty_stamp_bg
    empty_stamp_bg: partial.empty_stamp_bg ?? partial.empty_stamp_color ?? DEFAULT_CARD_THEME.empty_stamp_bg,
    stamp_icon: partial.stamp_icon ?? DEFAULT_CARD_THEME.stamp_icon,
    stamp_shape: partial.stamp_shape ?? DEFAULT_CARD_THEME.stamp_shape,
    complete_border_color: partial.complete_border_color ?? DEFAULT_CARD_THEME.complete_border_color,
  };
}
