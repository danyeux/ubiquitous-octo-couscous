'use client';

import { useMemo, useState } from 'react';
import { Separator } from '@heroui/react';
import {
  STAMP_ICON_CATEGORIES,
  CURATED_COLORS,
  hexToHsl,
  hslToHex,
  HSL_LIMITS,
  clampColorToGoodRange,
  resolveBonusCardState,
  type BonusCardState,
  type CardTheme,
  type StampIconKey,
  type StampShape,
  type StampIconCategory,
  type ThemeMode,
} from '@bonuscard/shared';
import { useT } from '@/lib/i18n';
import { STAMP_ICON_MAP } from '@/components/bonus-card/stamp-icon-map';
import { BonusCard } from '@/components/bonus-card/BonusCard';

// ---------------------------------------------------------------------------
// Category -> i18n key mapping
// ---------------------------------------------------------------------------

const CATEGORY_I18N: Record<StampIconCategory, string> = {
  'Food & Drink': 'iconCatFoodDrink',
  'Shopping & Style': 'iconCatShoppingStyle',
  'Nature & Animals': 'iconCatNatureAnimals',
  'Health & Fitness': 'iconCatHealthFitness',
  'Fun & Symbols': 'iconCatFunSymbols',
  General: 'iconCatGeneral',
};

// ---------------------------------------------------------------------------
// ColorPicker — curated swatches + optional HSL fine-tune. Picked colors are
// passed through clampColorToGoodRange() to avoid illegible extremes.
// ---------------------------------------------------------------------------

function ColorPicker({
  label,
  value,
  onChange,
  nullable,
  clamp = true,
}: {
  label: string;
  value: string | null | undefined;
  onChange: (v: string | null) => void;
  nullable?: boolean;
  clamp?: boolean;
}) {
  const { t } = useT('program');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const displayValue = value ?? '';
  const hasValue = displayValue.length > 0;

  const hsl = useMemo(() => {
    if (!hasValue) return { h: 220, s: 55, l: 45 };
    return hexToHsl(displayValue);
  }, [displayValue, hasValue]);

  const apply = (hex: string) => onChange(clamp ? clampColorToGoodRange(hex) : hex);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-foreground">{label}</span>
        <div className="flex items-center gap-2">
          {nullable && hasValue && (
            <button
              type="button"
              onClick={() => onChange(null)}
              className="text-xs text-muted hover:text-foreground"
            >
              Reset
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowAdvanced(!showAdvanced)}
            className="text-xs text-accent hover:underline"
          >
            {showAdvanced ? label : t('customColor')}
          </button>
        </div>
      </div>

      {/* Curated swatches */}
      {!showAdvanced && (
        <div className="flex flex-wrap gap-1.5">
          {CURATED_COLORS.map((c) => {
            const isSelected = displayValue.toLowerCase() === c.hex.toLowerCase();
            return (
              <button
                key={c.hex}
                type="button"
                title={c.name}
                aria-label={`${label}: ${c.name}`}
                onClick={() => apply(c.hex)}
                className={`h-11 w-11 rounded-md border-2 transition-all hover:scale-110 ${
                  isSelected ? 'border-foreground scale-110' : 'border-transparent'
                }`}
                style={{ backgroundColor: c.hex }}
              />
            );
          })}
        </div>
      )}

      {/* Advanced HSL sliders */}
      {showAdvanced && (
        <div className="flex flex-col gap-3 p-3 rounded-lg bg-surface border border-separator">
          <div className="flex items-center gap-3">
            <div
              className="h-10 w-10 shrink-0 rounded-lg border border-separator bg-default"
              style={hasValue ? { backgroundColor: displayValue } : undefined}
            />
            <span className="font-mono text-xs text-muted">
              {hasValue ? displayValue : '—'}
            </span>
          </div>

          <label className="flex flex-col gap-1">
            <span className="text-xs text-muted">Hue ({hsl.h}°)</span>
            <input
              type="range"
              min={0}
              max={360}
              value={hsl.h}
              onChange={(e) => apply(hslToHex(Number(e.target.value), hsl.s, hsl.l))}
              className="w-full accent-accent"
              style={{ height: 8, appearance: 'none' }}
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-xs text-muted">Saturation ({hsl.s}%)</span>
            <input
              type="range"
              min={HSL_LIMITS.sMin}
              max={HSL_LIMITS.sMax}
              value={Math.max(HSL_LIMITS.sMin, Math.min(HSL_LIMITS.sMax, hsl.s))}
              onChange={(e) => apply(hslToHex(hsl.h, Number(e.target.value), hsl.l))}
              className="w-full accent-accent"
              style={{ height: 8, appearance: 'none' }}
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-xs text-muted">Lightness ({hsl.l}%)</span>
            <input
              type="range"
              min={HSL_LIMITS.lMin}
              max={HSL_LIMITS.lMax}
              value={Math.max(HSL_LIMITS.lMin, Math.min(HSL_LIMITS.lMax, hsl.l))}
              onChange={(e) => apply(hslToHex(hsl.h, hsl.s, Number(e.target.value)))}
              className="w-full accent-accent"
              style={{ height: 8, appearance: 'none' }}
            />
          </label>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// IconPicker — categorised grid with search
// ---------------------------------------------------------------------------

function IconPicker({
  value,
  onChange,
}: {
  value: StampIconKey | undefined;
  onChange: (v: StampIconKey) => void;
}) {
  const { t } = useT('program');
  const selected = value ?? 'check';
  const [search, setSearch] = useState('');
  const lowerSearch = search.toLowerCase();

  const categories = Object.entries(STAMP_ICON_CATEGORIES) as [
    StampIconCategory,
    readonly StampIconKey[],
  ][];

  const filtered = useMemo(() => {
    if (!lowerSearch) return categories;
    return categories
      .map(([cat, icons]) => [cat, icons.filter((k) => k.includes(lowerSearch))] as const)
      .filter(([, icons]) => icons.length > 0);
  }, [lowerSearch, categories]);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <label className="sr-only">{t('searchIcons')}</label>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('searchIcons')}
          className="h-10 rounded-md border border-border bg-transparent px-3 text-sm"
        />
      </div>

      <div className="max-h-[280px] overflow-y-auto flex flex-col gap-4 pr-1">
        {filtered.map(([category, icons]) => (
          <div key={category}>
            <p className="text-xs font-medium text-muted mb-2">
              {t(CATEGORY_I18N[category as StampIconCategory])}
            </p>
            <div className="grid grid-cols-8 gap-1.5">
              {icons.map((key) => {
                const Icon = STAMP_ICON_MAP[key];
                if (!Icon) return null;
                const isSelected = key === selected;
                return (
                  <button
                    key={key}
                    type="button"
                    title={key}
                    onClick={() => onChange(key)}
                    aria-label={`Stamp icon: ${key}`}
                    className={`flex h-11 w-11 items-center justify-center rounded-lg border-2 transition-colors ${
                      isSelected
                        ? 'border-accent bg-accent/10'
                        : 'border-separator hover:border-border'
                    }`}
                  >
                    <Icon size={18} weight={isSelected ? 'fill' : 'regular'} />
                  </button>
                );
              })}
            </div>
          </div>
        ))}
        {filtered.length === 0 && (
          <p className="text-xs text-muted text-center py-4">No icons found</p>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Segmented control — used for theme-mode + preview-state pickers.
// ---------------------------------------------------------------------------

function Segmented<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
}: {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (next: T) => void;
  ariaLabel: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className="inline-flex rounded-lg bg-background-secondary p-1"
    >
      {options.map((opt) => {
        const isSelected = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={isSelected}
            onClick={() => onChange(opt.value)}
            className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${
              isSelected
                ? 'bg-surface text-foreground shadow-sm'
                : 'text-muted hover:text-foreground'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
// StampShapePicker — Auto / Circle / Pill
// ---------------------------------------------------------------------------

function StampShapePicker({
  value,
  onChange,
}: {
  value: StampShape | undefined;
  onChange: (v: StampShape) => void;
}) {
  const { t } = useT('program');
  const selected = value ?? 'auto';

  const labelMap: Record<StampShape, string> = {
    auto: t('shapeAuto'),
    circle: t('shapeCircle'),
    pill: t('shapePill'),
  };

  // Pill renders wider than circle/auto; everything is fully rounded — the
  // shape comes from the width:height ratio, not the radius.
  const previewWidthClass: Record<StampShape, string> = {
    auto: 'w-11',
    circle: 'w-11',
    pill: 'w-16',
  };

  return (
    <div className="flex gap-3">
      {(['auto', 'circle', 'pill'] as StampShape[]).map((shape) => {
        const isSelected = shape === selected;
        return (
          <button
            key={shape}
            type="button"
            onClick={() => onChange(shape)}
            aria-label={`Stamp shape: ${labelMap[shape]}`}
            className={`flex min-h-11 flex-col items-center gap-1.5 rounded-lg border-2 p-3 transition-colors ${
              isSelected
                ? 'border-accent bg-accent/10'
                : 'border-separator hover:border-border'
            }`}
          >
            <div className={`h-6 ${previewWidthClass[shape]} bg-success rounded-full`} />
            <span className="text-xs">{labelMap[shape]}</span>
          </button>
        );
      })}
    </div>
  );
}

// Module-level no-op so the demo Claim button has a stable referential
// identity across re-renders (lets BonusCard's React.memo skip work).
const noop = () => {};

// ---------------------------------------------------------------------------
// CardThemeSection — main export
// ---------------------------------------------------------------------------

interface CardThemeSectionProps {
  theme: CardTheme;
  onChange: (theme: CardTheme) => void;
  reward?: string;
  stampTarget?: number;
  /** Optional — fed into the demo BonusCard so the preview has a real name. */
  businessName?: string;
  /** Optional — `business.logo_url`; null/undefined falls back to initials in the preview. */
  businessLogo?: string | null;
}

export function CardThemeSection({
  theme,
  onChange,
  reward,
  stampTarget = 10,
  businessName = 'Your Business',
  businessLogo = null,
}: CardThemeSectionProps) {
  const { t } = useT('program');

  // Preview-state controls — local UI state, not persisted.
  const [previewState, setPreviewState] = useState<BonusCardState>('empty');
  const [filledCount, setFilledCount] = useState(Math.max(1, Math.floor(stampTarget / 2)));

  // When `targetStamps === 1` the In-progress state collapses to Empty —
  // there is no in-between to show.
  const isSingleTarget = stampTarget === 1;
  const effectiveState: BonusCardState =
    isSingleTarget && previewState === 'in_progress' ? 'empty' : previewState;
  const concreteState = resolveBonusCardState(
    effectiveState,
    effectiveState === 'in_progress' ? filledCount : 0,
    stampTarget,
  );
  const previewCurrent =
    concreteState === 'complete'
      ? stampTarget
      : concreteState === 'empty'
        ? 0
        : Math.min(filledCount, stampTarget - 1);

  const themeMode: ThemeMode = theme.theme_mode;

  function update<K extends keyof CardTheme>(key: K, value: CardTheme[K]) {
    onChange({ ...theme, [key]: value });
  }

  function setMode(next: ThemeMode) {
    onChange({ ...theme, theme_mode: next });
  }

  const stateOptions: readonly { value: BonusCardState; label: string }[] = isSingleTarget
    ? [
        { value: 'empty', label: t('stateEmpty') },
        { value: 'complete', label: t('stateComplete') },
      ]
    : [
        { value: 'empty', label: t('stateEmpty') },
        { value: 'in_progress', label: t('stateInProgress') },
        { value: 'complete', label: t('stateComplete') },
      ];

  const themeModeOptions: readonly { value: ThemeMode; label: string }[] = [
    { value: 'basic', label: t('themeModeBasic') },
    { value: 'advanced', label: t('themeModeAdvanced') },
  ];

  return (
    <div className="flex flex-col gap-5">
      {/* Preview */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-medium">{t('cardPreview')}</p>
          <Segmented
            options={stateOptions}
            value={previewState === 'auto' ? 'empty' : previewState}
            onChange={(v) => setPreviewState(v)}
            ariaLabel={t('previewState')}
          />
        </div>

        <div className="flex justify-center">
          <BonusCard
            mode="demo"
            businessName={businessName}
            businessLogo={businessLogo}
            currentStamps={previewCurrent}
            targetStamps={stampTarget}
            rewardName={reward ?? ''}
            cardTheme={theme}
            state={concreteState}
            onClaim={concreteState === 'complete' ? noop : undefined}
          />
        </div>

        {previewState === 'in_progress' && !isSingleTarget && (
          <label className="flex flex-col gap-1">
            <span className="text-xs text-muted">
              {t('previewFilledCount', { count: String(previewCurrent) })}
            </span>
            <input
              type="range"
              min={1}
              max={Math.max(1, stampTarget - 1)}
              value={Math.min(filledCount, stampTarget - 1)}
              onChange={(e) => setFilledCount(Number(e.target.value))}
              className="w-full accent-accent"
              style={{ height: 8 }}
            />
          </label>
        )}
      </div>

      <Separator />

      {/* Theme mode toggle */}
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium">{t('themeMode')}</p>
        <Segmented
          options={themeModeOptions}
          value={themeMode}
          onChange={setMode}
          ariaLabel={t('themeMode')}
        />
      </div>

      {/* Color pickers — basic vs advanced. Both value sets remain on the
          theme object so toggling preserves customizations on the inactive
          side. */}
      {themeMode === 'basic' ? (
        <div className="flex flex-col gap-4">
          <ColorPicker
            label={t('primaryColor')}
            value={theme.primary_color}
            onChange={(v) => update('primary_color', v ?? undefined)}
          />
          <ColorPicker
            label={t('secondaryColor')}
            value={theme.secondary_color}
            onChange={(v) => update('secondary_color', v ?? undefined)}
          />
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <ColorPicker
            label={t('filledStampBg')}
            value={theme.filled_stamp_bg}
            onChange={(v) => update('filled_stamp_bg', v ?? undefined)}
          />
          <ColorPicker
            label={t('filledStampColor')}
            value={theme.filled_stamp_color}
            onChange={(v) => update('filled_stamp_color', v ?? undefined)}
            clamp={false}
          />
          <ColorPicker
            label={t('emptyStampBg')}
            value={theme.empty_stamp_bg}
            onChange={(v) => update('empty_stamp_bg', v ?? undefined)}
            clamp={false}
          />
          <ColorPicker
            label={t('cardBgColor')}
            value={theme.card_bg_color}
            onChange={(v) => update('card_bg_color', v)}
            nullable
          />
          <ColorPicker
            label={t('completeBorderColor')}
            value={theme.complete_border_color}
            onChange={(v) => update('complete_border_color', v)}
            nullable
          />
        </div>
      )}

      <Separator />

      {/* Stamp shape */}
      <div>
        <p className="text-sm font-medium mb-3">{t('stampShape')}</p>
        <StampShapePicker
          value={theme.stamp_shape}
          onChange={(v) => onChange({ ...theme, stamp_shape: v })}
        />
      </div>

      <Separator />

      {/* Icon picker */}
      <div>
        <p className="text-sm font-medium mb-3">{t('stampIcon')}</p>
        <IconPicker
          value={theme.stamp_icon}
          onChange={(v) => onChange({ ...theme, stamp_icon: v })}
        />
      </div>
    </div>
  );
}
