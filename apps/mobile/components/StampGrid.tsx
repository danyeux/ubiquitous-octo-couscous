import React, { useMemo } from 'react';
import { View } from 'react-native';
import { getStampSizing, type StampIconKey, type StampShape } from '@bonuscard/shared';
import { getStampIcon } from './stamp-icon-map';

export interface StampGridProps {
  current: number;
  target: number;
  filledColor?: string;
  filledBg?: string;
  emptyColor?: string;
  emptyBg?: string;
  stampIcon?: StampIconKey;
  stampShape?: StampShape;
}

const SHAPE_RADIUS: Record<StampShape, number | undefined> = {
  circle: undefined, // handled by rounded-full class
  rounded: 8,
  square: 2,
};

export const StampGrid = React.memo(function StampGrid({
  current,
  target,
  filledColor,
  filledBg,
  emptyColor,
  emptyBg,
  stampIcon,
  stampShape,
}: StampGridProps) {
  const slots = useMemo(() => Array.from({ length: target }, (_, i) => i), [target]);

  const { size, iconSize } = useMemo(() => getStampSizing(target), [target]);

  const sizeClass = size === 20 ? 'w-5 h-5' : size === 24 ? 'w-6 h-6' : 'w-9 h-9';

  const StampIcon = getStampIcon(stampIcon);

  const shape = stampShape ?? 'circle';
  const isCircle = shape === 'circle';
  const borderRadius = isCircle ? undefined : SHAPE_RADIUS[shape];

  // Resolve background colors: new props take precedence, then legacy props, then semantic classes
  const resolvedFilledBg = filledBg ?? filledColor;
  const resolvedEmptyBg = emptyBg ?? emptyColor;

  return (
    <View className="flex-row flex-wrap justify-center gap-2">
      {slots.map((i) => {
        const isFilled = i < current;
        return (
          <View
            key={i}
            className={`${sizeClass} ${isCircle ? 'rounded-full' : ''} items-center justify-center ${
              !resolvedFilledBg && !resolvedEmptyBg
                ? (isFilled ? 'bg-success' : 'bg-default')
                : ''
            }`}
            style={[
              (resolvedFilledBg || resolvedEmptyBg)
                ? { backgroundColor: isFilled ? resolvedFilledBg : resolvedEmptyBg }
                : undefined,
              borderRadius !== undefined ? { borderRadius } : undefined,
            ]}
          >
            {isFilled && (
              <StampIcon
                size={iconSize}
                color={filledColor ?? '#fff'}
                weight="bold"
              />
            )}
          </View>
        );
      })}
    </View>
  );
});
