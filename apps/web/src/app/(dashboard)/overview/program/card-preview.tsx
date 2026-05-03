'use client';

import { useMemo } from 'react';
import {
  resolveCardTheme,
  getStampSizing,
  getContrastColor,
  type CardTheme,
  type StampShape,
} from '@bonuscard/shared';
import { getStampIcon } from './stamp-icon-map';

const SHAPE_RADIUS: Record<StampShape, string> = {
  circle: '9999px',
  rounded: '8px',
  square: '2px',
};

interface CardPreviewProps {
  theme: CardTheme;
  reward?: string;
  stampTarget?: number;
}

export function CardPreview({ theme, reward, stampTarget = 10 }: CardPreviewProps) {
  const resolved = resolveCardTheme(theme);
  const StampIcon = getStampIcon(resolved.stamp_icon);
  const filledCount = Math.min(6, stampTarget);
  const isComplete = false;

  const { size, iconSize } = useMemo(() => getStampSizing(stampTarget), [stampTarget]);

  const filledIconContrast = getContrastColor(resolved.filled_stamp_bg);
  const bgContrast = resolved.card_bg_color ? getContrastColor(resolved.card_bg_color) : undefined;

  const borderRadius = SHAPE_RADIUS[resolved.stamp_shape];

  return (
    <div
      className="rounded-xl border p-4 flex flex-col gap-3 max-w-xs"
      style={{
        backgroundColor: resolved.card_bg_color ?? undefined,
        borderColor: isComplete
          ? (resolved.complete_border_color ?? resolved.filled_stamp_bg)
          : 'var(--separator)',
      }}
    >
      {/* Reward */}
      {reward && (
        <span className="text-sm font-medium" style={{ color: bgContrast }}>
          {reward}
        </span>
      )}

      {/* Stamp grid */}
      <div className="flex flex-wrap justify-center gap-2">
        {Array.from({ length: stampTarget }, (_, i) => {
          const isFilled = i < filledCount;
          return (
            <div
              key={i}
              className="flex items-center justify-center"
              style={{
                width: size,
                height: size,
                borderRadius,
                backgroundColor: isFilled ? resolved.filled_stamp_bg : resolved.empty_stamp_bg,
              }}
            >
              {isFilled && (
                <StampIcon size={iconSize} color={resolved.filled_stamp_color} weight="bold" />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
