export type ResolvedStampShape = 'circle' | 'pill';
export type StampShapeInput = 'auto' | 'circle' | 'pill';

export interface StampLayout {
  resolvedShape: ResolvedStampShape;
  stampHeight: number;
  stampWidth: number;
  iconSize: number;
  gap: number;
}

const AUTO_PILL_THRESHOLD = 8;

const HEIGHT_LARGE = 36;
const HEIGHT_MEDIUM = 32;
const HEIGHT_SMALL = 28;

const PILL_WIDTH_RATIO = 1.4;
const ICON_SIZE_RATIO = 0.5;

const GAP_DENSE = 4;
const GAP_NORMAL = 6;

/**
 * Computes per-stamp sizing and the resolved shape for a row of `target`
 * stamps. `auto` picks `pill` once the row gets too dense to read as circles.
 *
 * Web and mobile renderers consume the same numbers so the card looks
 * identical at the same width on both platforms.
 */
export function computeStampLayout(target: number, shape: StampShapeInput): StampLayout {
  const resolvedShape: ResolvedStampShape =
    shape === 'auto' ? (target > AUTO_PILL_THRESHOLD ? 'pill' : 'circle') : shape;

  const stampHeight =
    target > 9 ? HEIGHT_SMALL : target > 6 ? HEIGHT_MEDIUM : HEIGHT_LARGE;
  const stampWidth =
    resolvedShape === 'pill' ? Math.round(stampHeight * PILL_WIDTH_RATIO) : stampHeight;
  const iconSize = Math.round(stampHeight * ICON_SIZE_RATIO);
  const gap = target > 9 ? GAP_DENSE : GAP_NORMAL;

  return { resolvedShape, stampHeight, stampWidth, iconSize, gap };
}
