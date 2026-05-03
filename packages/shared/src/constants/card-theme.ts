import { deriveBasicTheme } from '../components/bonus-card/derive-basic-theme';

// Re-export color utilities so existing `@bonuscard/shared` consumers keep
// working through their familiar import path. The implementations live in
// `utils/color.ts` to break a cycle with the bonus-card module.
export {
  HSL_LIMITS,
  clampColorToGoodRange,
  getContrastColor,
  hexToHsl,
  hslToHex,
  isColorInGoodRange,
} from '../utils/color';

// ---------------------------------------------------------------------------
// Stamp icon catalogue — curated Phosphor icons grouped by category.
// SYNC WITH: apps/{web,mobile}/.../stamp-icon-map.tsx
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

type FlatCategories = typeof STAMP_ICON_CATEGORIES;
type AllIcons = FlatCategories[keyof FlatCategories][number];

// `as` cast is needed so z.enum() sees a non-empty tuple instead of string[].
export const STAMP_ICON_KEYS: readonly [AllIcons, ...AllIcons[]] = Object.values(
  STAMP_ICON_CATEGORIES,
).flat() as unknown as [AllIcons, ...AllIcons[]];

export type StampIconKey = AllIcons;
export type StampIconCategory = keyof typeof STAMP_ICON_CATEGORIES;

// ---------------------------------------------------------------------------
// Stamp shape — v2 enum. `auto` resolves to circle when the row is sparse
// and pill when it is dense; see computeStampLayout().
// ---------------------------------------------------------------------------

export const STAMP_SHAPES = ['auto', 'circle', 'pill'] as const;
export type StampShape = (typeof STAMP_SHAPES)[number];

// ---------------------------------------------------------------------------
// Theme mode — basic (primary + secondary, auto-derive everything else)
// vs advanced (granular per-element fields).
// ---------------------------------------------------------------------------

export const THEME_MODES = ['basic', 'advanced'] as const;
export type ThemeMode = (typeof THEME_MODES)[number];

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
// Card theme — v2 schema
// ---------------------------------------------------------------------------

export interface CardTheme {
  /** Drives which set of fields is the source of truth at render time. */
  theme_mode: ThemeMode;

  // Basic-mode source values (used when theme_mode === 'basic').
  primary_color?: string;
  secondary_color?: string;

  // Advanced-mode source values (used when theme_mode === 'advanced').
  card_bg_color?: string | null;
  filled_stamp_color?: string;
  filled_stamp_bg?: string;
  empty_stamp_bg?: string;
  complete_border_color?: string | null;

  // Common (used in both modes).
  stamp_icon?: StampIconKey;
  stamp_shape?: StampShape;
}

export interface ResolvedCardTheme {
  /** Always null at the moment — body is conceptually a physical card face. */
  card_bg_color: string | null;
  filled_stamp_color: string;
  filled_stamp_bg: string;
  empty_stamp_bg: string;
  complete_border_color: string | null;
  stamp_icon: StampIconKey;
  stamp_shape: StampShape;
}

const ADVANCED_DEFAULTS: ResolvedCardTheme = {
  card_bg_color: null,
  filled_stamp_color: '#FFFFFF',
  filled_stamp_bg: '#17C964',
  empty_stamp_bg: '#D4D4D8',
  stamp_icon: 'check',
  stamp_shape: 'auto',
  complete_border_color: null,
};

export const DEFAULT_CARD_THEME: CardTheme = {
  theme_mode: 'basic',
  primary_color: '#4F46E5',
  stamp_icon: 'check',
  stamp_shape: 'auto',
};

// ---------------------------------------------------------------------------
// Resolver — collapses CardTheme into the granular fields the renderer needs.
// ---------------------------------------------------------------------------

export function resolveCardTheme(partial?: CardTheme | null): ResolvedCardTheme {
  if (!partial) {
    const derived = deriveBasicTheme(DEFAULT_CARD_THEME.primary_color);
    return {
      ...derived,
      stamp_icon: DEFAULT_CARD_THEME.stamp_icon ?? ADVANCED_DEFAULTS.stamp_icon,
      stamp_shape: DEFAULT_CARD_THEME.stamp_shape ?? ADVANCED_DEFAULTS.stamp_shape,
    };
  }

  const stamp_icon = partial.stamp_icon ?? ADVANCED_DEFAULTS.stamp_icon;
  const stamp_shape = partial.stamp_shape ?? ADVANCED_DEFAULTS.stamp_shape;

  if (partial.theme_mode === 'basic') {
    const derived = deriveBasicTheme(partial.primary_color, partial.secondary_color);
    return { ...derived, stamp_icon, stamp_shape };
  }

  return {
    card_bg_color: partial.card_bg_color ?? ADVANCED_DEFAULTS.card_bg_color,
    filled_stamp_color: partial.filled_stamp_color ?? ADVANCED_DEFAULTS.filled_stamp_color,
    filled_stamp_bg: partial.filled_stamp_bg ?? ADVANCED_DEFAULTS.filled_stamp_bg,
    empty_stamp_bg: partial.empty_stamp_bg ?? ADVANCED_DEFAULTS.empty_stamp_bg,
    complete_border_color:
      partial.complete_border_color ?? ADVANCED_DEFAULTS.complete_border_color,
    stamp_icon,
    stamp_shape,
  };
}
