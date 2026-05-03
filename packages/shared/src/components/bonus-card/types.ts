import type { CardTheme } from '../../constants/card-theme';

export type BonusCardState = 'auto' | 'empty' | 'in_progress' | 'complete';
export type BonusCardMode = 'real' | 'demo';

export interface BonusCardProps {
  businessName: string;
  /** `null` / `undefined` → renders the initials fallback chip. */
  businessLogo?: string | null;
  currentStamps: number;
  targetStamps: number;
  rewardName: string;
  /** Required — caller supplies a (resolved or raw) theme. */
  cardTheme: CardTheme;
  /** `'auto'` derives state from `currentStamps` / `targetStamps`. */
  state?: BonusCardState;
  mode?: BonusCardMode;
  /** When supplied AND state resolves to `complete`, a Claim button is rendered. */
  onClaim?: () => void;
  /** Mobile-only: wraps the card root in a Pressable with accessibility role `button`. */
  onPress?: () => void;
}

/** Resolves `'auto'` into a concrete state from current/target progress. */
export function resolveBonusCardState(
  state: BonusCardState | undefined,
  current: number,
  target: number,
): Exclude<BonusCardState, 'auto'> {
  if (state && state !== 'auto') return state;
  if (current >= target) return 'complete';
  if (current > 0) return 'in_progress';
  return 'empty';
}
