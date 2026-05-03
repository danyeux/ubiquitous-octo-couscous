'use client';

import { Button, Card, ProgressBar, Separator } from '@heroui/react';
import type { ComponentProps, ComponentPropsWithoutRef, ReactNode } from 'react';
import { useId } from 'react';
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis } from 'recharts';
import { ChartTooltip } from '@/components/ui/chart-tooltip';
import {
  NumberValue,
  renderNumberValueChildren,
  type NumberValueRootProps,
} from '@/components/ui/number-value';
import { TrendChip, type TrendChipRootProps } from '@/components/ui/trend-chip';

type KPIStatus = 'danger' | 'success' | 'warning';

type KPIRootProps = ComponentProps<typeof Card> & {
  children: ReactNode;
};

type KPIHeaderProps = ComponentPropsWithoutRef<'div'> & {
  children: ReactNode;
};

type KPIContentProps = ComponentPropsWithoutRef<'div'> & {
  children: ReactNode;
};

type KPIIconProps = ComponentPropsWithoutRef<'div'> & {
  children: ReactNode;
  status?: KPIStatus;
};

type KPITitleProps = ComponentPropsWithoutRef<'dt'> & {
  children: ReactNode;
};

type KPIValueProps = Omit<NumberValueRootProps, 'children'> & {
  children?: NumberValueRootProps['children'];
};

type KPITrendProps = TrendChipRootProps;

type KPIProgressProps = ComponentPropsWithoutRef<'div'> & {
  status?: KPIStatus;
  value: number;
};

type KPIActionsProps = ComponentProps<typeof Button> & {
  children?: ReactNode;
};

type KPIChartProps = ComponentPropsWithoutRef<'div'> & {
  color?: string;
  data: Record<string, boolean | number | string | null>[];
  dataKey?: string;
  fillColor?: string;
  height?: number;
  indicator?: 'dot' | 'line';
  labelFormatter?: (label: number | string) => ReactNode;
  seriesLabel?: string;
  strokeWidth?: number;
  valueFormatter?: (value: number | string) => ReactNode;
};

type KPISeparatorProps = ComponentProps<typeof Separator>;

type KPIFooterProps = ComponentPropsWithoutRef<'div'> & {
  children: ReactNode;
};

function cx(...classes: Array<string | undefined | false>) {
  return classes.filter(Boolean).join(' ');
}

function KPIDotsIcon(props: ComponentPropsWithoutRef<'svg'>) {
  return (
    <svg fill="currentColor" viewBox="0 0 16 16" {...props}>
      <circle cx="8" cy="3" r="1.5" />
      <circle cx="8" cy="8" r="1.5" />
      <circle cx="8" cy="13" r="1.5" />
    </svg>
  );
}

function KPIRoot({ children, className, ...props }: KPIRootProps) {
  return (
    <Card {...props} className={cx('kpi', className)} data-slot="kpi">
      {children}
    </Card>
  );
}

function KPIHeader({ children, className, ...props }: KPIHeaderProps) {
  return (
    <div {...props} className={cx('kpi__header', className)} data-slot="kpi-header">
      {children}
    </div>
  );
}

function KPIContent({ children, className, ...props }: KPIContentProps) {
  return (
    <div {...props} className={cx('kpi__content', className)} data-slot="kpi-content">
      {children}
    </div>
  );
}

function KPIIcon({ children, className, status, ...props }: KPIIconProps) {
  return (
    <div
      {...props}
      className={cx('kpi__icon', className)}
      data-slot="kpi-icon"
      data-status={status}
    >
      {children}
    </div>
  );
}

function KPITitle({ children, className, ...props }: KPITitleProps) {
  return (
    <dt {...props} className={cx('kpi__title', className)} data-slot="kpi-title">
      {children}
    </dt>
  );
}

function KPIValue({
  children,
  className,
  ...props
}: KPIValueProps) {
  return (
    <NumberValue {...props}>
      {(formatted) => (
        <dd className={cx('kpi__value', className)} data-slot="kpi-value">
          {renderNumberValueChildren(formatted, children)}
        </dd>
      )}
    </NumberValue>
  );
}

function KPITrend({ className, ...props }: KPITrendProps) {
  return <TrendChip {...props} className={cx('kpi__trend', className)} data-slot="kpi-trend" />;
}

function KPIProgress({ className, status = 'success', value, ...props }: KPIProgressProps) {
  const clampedValue = Math.max(0, Math.min(100, value));

  return (
    <div {...props} className={cx('kpi__progress', className)} data-slot="kpi-progress">
      <ProgressBar aria-label="Progress" color={status} size="sm" value={clampedValue}>
        <ProgressBar.Track>
          <ProgressBar.Fill />
        </ProgressBar.Track>
      </ProgressBar>
    </div>
  );
}

function KPIActions({ children, className, ...props }: KPIActionsProps) {
  return (
    <div className="kpi__actions" data-slot="kpi-actions">
      <Button {...props} isIconOnly className={className} size="sm" variant="ghost">
        {children ?? <KPIDotsIcon className="size-4" />}
      </Button>
    </div>
  );
}

function KPIChart({
  className,
  color = 'currentColor',
  data,
  dataKey = 'value',
  fillColor,
  height = 80,
  indicator = 'dot',
  labelFormatter,
  seriesLabel,
  strokeWidth = 2,
  valueFormatter,
  ...props
}: KPIChartProps) {
  const gradientId = `kpi-chart-gradient-${useId().replace(/[:]/g, '')}`;
  const resolvedFillColor = fillColor ?? color;

  return (
    <div {...props} className={cx('kpi__chart', className)} data-slot="kpi-chart">
      <ResponsiveContainer height={height} width="100%">
        <AreaChart data={data} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
          <XAxis dataKey="bucketStart" hide />
          <Tooltip
            content={
              <ChartTooltip.Content
                indicator={indicator}
                labelFormatter={labelFormatter}
                valueFormatter={valueFormatter}
              />
            }
            cursor={false}
          />
          <defs>
            <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor={resolvedFillColor} stopOpacity={0.2} />
              <stop offset="100%" stopColor={resolvedFillColor} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <Area
            dataKey={dataKey}
            fill={`url(#${gradientId})`}
            isAnimationActive={false}
            name={seriesLabel}
            stroke={color}
            strokeWidth={strokeWidth}
            type="monotone"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

function KPISeparator({ className, ...props }: KPISeparatorProps) {
  return <Separator {...props} className={cx('kpi__separator', className)} data-slot="kpi-separator" />;
}

function KPIFooter({ children, className, ...props }: KPIFooterProps) {
  return (
    <div {...props} className={cx('kpi__footer', className)} data-slot="kpi-footer">
      {children}
    </div>
  );
}

/** @deprecated Use the equivalent from `@heroui-pro/react` instead. Kept as reference; not imported anywhere. */
export const KPI = Object.assign(KPIRoot, {
  Actions: KPIActions,
  Chart: KPIChart,
  Content: KPIContent,
  Footer: KPIFooter,
  Header: KPIHeader,
  Icon: KPIIcon,
  Progress: KPIProgress,
  Root: KPIRoot,
  Separator: KPISeparator,
  Title: KPITitle,
  Trend: KPITrend,
  Value: KPIValue,
});

export {
  KPIActions,
  KPIChart,
  KPIContent,
  KPIFooter,
  KPIHeader,
  KPIIcon,
  KPIProgress,
  KPIRoot,
  KPISeparator,
  KPITitle,
  KPITrend,
  KPIValue,
};

export type {
  KPIActionsProps,
  KPIChartProps,
  KPIContentProps,
  KPIFooterProps,
  KPIHeaderProps,
  KPIIconProps,
  KPIProgressProps,
  KPIRootProps,
  KPISeparatorProps,
  KPIStatus,
  KPITitleProps,
  KPITrendProps,
  KPIValueProps,
};
