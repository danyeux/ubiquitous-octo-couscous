'use client';

import { useState, useMemo } from 'react';
import { Separator } from '@heroui/react';
import {
  STAMP_ICON_CATEGORIES,
  CURATED_COLORS,
  hexToHsl,
  hslToHex,
  HSL_LIMITS,
  type CardTheme,
  type StampIconKey,
  type StampShape,
  type StampIconCategory,
} from '@bonuscard/shared';
import { useT } from '@/lib/i18n';
import { STAMP_ICON_MAP } from './stamp-icon-map';
import { CardPreview } from './card-preview';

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
// ColorPicker — curated swatches + advanced HSL sliders
// ---------------------------------------------------------------------------

function ColorPicker({
  label,
  value,
  onChange,
  nullable,
}: {
  label: string;
  value: string | null | undefined;
  onChange: (v: string | null) => void;
  nullable?: boolean;
}) {
  const { t } = useT('program');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const displayValue = value ?? '';
  const hasValue = displayValue.length > 0;

  const hsl = useMemo(() => {
    if (!hasValue) return { h: 220, s: 55, l: 45 };
    return hexToHsl(displayValue);
  }, [displayValue, hasValue]);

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
                onClick={() => onChange(c.hex)}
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

          {/* Hue */}
          <label className="flex flex-col gap-1">
            <span className="text-xs text-muted">Hue ({hsl.h}°)</span>
            <input
              type="range"
              min={0}
              max={360}
              value={hsl.h}
              onChange={(e) => onChange(hslToHex(Number(e.target.value), hsl.s, hsl.l))}
              className="w-full accent-accent"
              style={{
                background: `linear-gradient(to right,
                  hsl(0,${hsl.s}%,${hsl.l}%),
                  hsl(60,${hsl.s}%,${hsl.l}%),
                  hsl(120,${hsl.s}%,${hsl.l}%),
                  hsl(180,${hsl.s}%,${hsl.l}%),
                  hsl(240,${hsl.s}%,${hsl.l}%),
                  hsl(300,${hsl.s}%,${hsl.l}%),
                  hsl(360,${hsl.s}%,${hsl.l}%))`,
                borderRadius: '4px',
                height: '8px',
                appearance: 'none',
              }}
            />
          </label>

          {/* Saturation */}
          <label className="flex flex-col gap-1">
            <span className="text-xs text-muted">Saturation ({hsl.s}%)</span>
            <input
              type="range"
              min={HSL_LIMITS.sMin}
              max={HSL_LIMITS.sMax}
              value={Math.max(HSL_LIMITS.sMin, Math.min(HSL_LIMITS.sMax, hsl.s))}
              onChange={(e) => onChange(hslToHex(hsl.h, Number(e.target.value), hsl.l))}
              className="w-full accent-accent"
              style={{
                background: `linear-gradient(to right,
                  hsl(${hsl.h},${HSL_LIMITS.sMin}%,${hsl.l}%),
                  hsl(${hsl.h},${HSL_LIMITS.sMax}%,${hsl.l}%))`,
                borderRadius: '4px',
                height: '8px',
                appearance: 'none',
              }}
            />
          </label>

          {/* Lightness */}
          <label className="flex flex-col gap-1">
            <span className="text-xs text-muted">Lightness ({hsl.l}%)</span>
            <input
              type="range"
              min={HSL_LIMITS.lMin}
              max={HSL_LIMITS.lMax}
              value={Math.max(HSL_LIMITS.lMin, Math.min(HSL_LIMITS.lMax, hsl.l))}
              onChange={(e) => onChange(hslToHex(hsl.h, hsl.s, Number(e.target.value)))}
              className="w-full accent-accent"
              style={{
                background: `linear-gradient(to right,
                  hsl(${hsl.h},${hsl.s}%,${HSL_LIMITS.lMin}%),
                  hsl(${hsl.h},${hsl.s}%,${HSL_LIMITS.lMax}%))`,
                borderRadius: '4px',
                height: '8px',
                appearance: 'none',
              }}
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
// StampShapePicker
// ---------------------------------------------------------------------------

const SHAPE_OPTIONS: { value: StampShape; radiusClass: string }[] = [
  { value: 'circle', radiusClass: 'rounded-full' },
  { value: 'rounded', radiusClass: 'rounded-lg' },
  { value: 'square', radiusClass: 'rounded-sm' },
];

function StampShapePicker({
  value,
  onChange,
}: {
  value: StampShape | undefined;
  onChange: (v: StampShape) => void;
}) {
  const { t } = useT('program');
  const selected = value ?? 'circle';

  const labelMap: Record<StampShape, string> = {
    circle: t('shapeCircle'),
    rounded: t('shapeRounded'),
    square: t('shapeSquare'),
  };

  return (
    <div className="flex gap-3">
      {SHAPE_OPTIONS.map(({ value: shape, radiusClass }) => {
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
            <div className={`h-11 w-11 bg-success ${radiusClass}`} />
            <span className="text-xs">{labelMap[shape]}</span>
          </button>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
// CardThemeSection — main export
// ---------------------------------------------------------------------------

interface CardThemeSectionProps {
  theme: CardTheme;
  onChange: (theme: CardTheme) => void;
  reward?: string;
  stampTarget?: number;
}

export function CardThemeSection({ theme, onChange, reward, stampTarget }: CardThemeSectionProps) {
  const { t } = useT('program');

  function update(key: keyof CardTheme, value: string | null) {
    onChange({ ...theme, [key]: value });
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Colour pickers */}
      <div className="flex flex-col gap-4">
        <ColorPicker
          label={t('accentColor')}
          value={theme.accent_color}
          onChange={(v) => update('accent_color', v)}
        />
        <ColorPicker
          label={t('cardBgColor')}
          value={theme.card_bg_color}
          onChange={(v) => update('card_bg_color', v)}
          nullable
        />
        <ColorPicker
          label={t('filledStampColor')}
          value={theme.filled_stamp_color}
          onChange={(v) => update('filled_stamp_color', v)}
        />
        <ColorPicker
          label={t('filledStampBg')}
          value={theme.filled_stamp_bg}
          onChange={(v) => update('filled_stamp_bg', v)}
        />
        <ColorPicker
          label={t('emptyStampBg')}
          value={theme.empty_stamp_bg ?? theme.empty_stamp_color}
          onChange={(v) => update('empty_stamp_bg', v)}
        />
      </div>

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

      <Separator />

      {/* Preview */}
      <div>
        <p className="text-sm font-medium mb-3">{t('cardPreview')}</p>
        <CardPreview theme={theme} reward={reward} stampTarget={stampTarget} />
      </div>
    </div>
  );
}
