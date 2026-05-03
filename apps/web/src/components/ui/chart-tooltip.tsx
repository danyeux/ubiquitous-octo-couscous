'use client';

import type { ComponentPropsWithoutRef, ReactNode } from 'react';

type IndicatorVariant = 'dot' | 'line';

type ChartTooltipRootProps = ComponentPropsWithoutRef<'div'> & {
  active?: boolean;
  children: ReactNode;
  indicator?: IndicatorVariant;
};

type ChartTooltipIndicatorProps = ComponentPropsWithoutRef<'span'> & {
  color: string;
};

type ChartTooltipContentProps = {
  active?: boolean;
  hideHeader?: boolean;
  indicator?: IndicatorVariant;
  label?: number | string;
  labelFormatter?: (label: number | string) => ReactNode;
  payload?: Array<{
    color?: string;
    fill?: string;
    name?: string;
    stroke?: string;
    value?: number | string | null;
  }>;
  valueFormatter?: (value: number | string) => ReactNode;
};

function cx(...classes: Array<string | undefined | false>) {
  return classes.filter(Boolean).join(' ');
}

function ChartTooltipRoot({
  active = true,
  children,
  className,
  indicator = 'dot',
  ...props
}: ChartTooltipRootProps) {
  if (!active) return null;

  return (
    <div
      {...props}
      className={cx('chart-tooltip', className)}
      data-indicator={indicator}
      data-slot="chart-tooltip"
    >
      {children}
    </div>
  );
}

function ChartTooltipHeader({ children, className, ...props }: ComponentPropsWithoutRef<'div'>) {
  return (
    <div {...props} className={cx('chart-tooltip__header', className)} data-slot="chart-tooltip-header">
      {children}
    </div>
  );
}

function ChartTooltipItem({ children, className, ...props }: ComponentPropsWithoutRef<'div'>) {
  return (
    <div {...props} className={cx('chart-tooltip__item', className)} data-slot="chart-tooltip-item">
      {children}
    </div>
  );
}

function ChartTooltipIndicator({ color, className, ...props }: ChartTooltipIndicatorProps) {
  return (
    <span
      {...props}
      className={cx('chart-tooltip__indicator', className)}
      data-slot="chart-tooltip-indicator"
      style={{ backgroundColor: color }}
    />
  );
}

function ChartTooltipLabel({ children, className, ...props }: ComponentPropsWithoutRef<'span'>) {
  return (
    <span {...props} className={cx('chart-tooltip__label', className)} data-slot="chart-tooltip-label">
      {children}
    </span>
  );
}

function ChartTooltipValue({ children, className, ...props }: ComponentPropsWithoutRef<'span'>) {
  return (
    <span {...props} className={cx('chart-tooltip__value', className)} data-slot="chart-tooltip-value">
      {children}
    </span>
  );
}

function ChartTooltipContent({
  active,
  hideHeader = false,
  indicator = 'dot',
  label,
  labelFormatter,
  payload,
  valueFormatter,
}: ChartTooltipContentProps) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  const validPayload = payload.filter((item) => item.value !== null && item.value !== undefined);

  if (validPayload.length === 0) {
    return null;
  }

  const formattedLabel =
    label == null ? null : labelFormatter ? labelFormatter(label) : String(label);

  return (
    <ChartTooltipRoot indicator={indicator}>
      {!hideHeader && formattedLabel ? <ChartTooltipHeader>{formattedLabel}</ChartTooltipHeader> : null}
      {validPayload.map((item, index) => (
        <ChartTooltipItem key={`${item.name ?? 'value'}-${index}`}>
          <ChartTooltipIndicator color={item.stroke ?? item.fill ?? item.color ?? 'currentColor'} />
          <ChartTooltipLabel>{item.name ?? 'Value'}</ChartTooltipLabel>
          <ChartTooltipValue>
            {valueFormatter ? valueFormatter(item.value as number | string) : String(item.value)}
          </ChartTooltipValue>
        </ChartTooltipItem>
      ))}
    </ChartTooltipRoot>
  );
}

/** @deprecated Use the equivalent from `@heroui-pro/react` instead. Kept as reference; not imported anywhere. */
export const ChartTooltip = Object.assign(ChartTooltipRoot, {
  Content: ChartTooltipContent,
  Header: ChartTooltipHeader,
  Indicator: ChartTooltipIndicator,
  Item: ChartTooltipItem,
  Label: ChartTooltipLabel,
  Root: ChartTooltipRoot,
  Value: ChartTooltipValue,
});

export {
  ChartTooltipContent,
  ChartTooltipHeader,
  ChartTooltipIndicator,
  ChartTooltipItem,
  ChartTooltipLabel,
  ChartTooltipRoot,
  ChartTooltipValue,
};

export type { ChartTooltipContentProps, ChartTooltipIndicatorProps, ChartTooltipRootProps };
