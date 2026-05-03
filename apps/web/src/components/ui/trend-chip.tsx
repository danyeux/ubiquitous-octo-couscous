'use client';

import { Chip } from '@heroui/react';
import type { ComponentProps, ComponentPropsWithoutRef, ReactElement, ReactNode } from 'react';
import { Children, cloneElement, isValidElement } from 'react';

type TrendChipIndicatorProps = ComponentPropsWithoutRef<'svg'> & {
  children?: ReactNode;
};

type TrendChipPrefixProps = ComponentPropsWithoutRef<'span'> & {
  children: ReactNode;
};

type TrendChipSuffixProps = ComponentPropsWithoutRef<'span'> & {
  children: ReactNode;
};

type TrendChipRootProps = Omit<ComponentProps<typeof Chip>, 'children' | 'color' | 'size' | 'variant'> & {
  children: ReactNode;
  size?: 'sm' | 'md' | 'lg';
  trend?: 'down' | 'neutral' | 'up';
  variant?: 'primary' | 'secondary' | 'soft' | 'tertiary';
};

function cx(...classes: Array<string | undefined | false>) {
  return classes.filter(Boolean).join(' ');
}

function TrendUpIcon(props: ComponentPropsWithoutRef<'svg'>) {
  return (
    <svg
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={2}
      viewBox="0 0 24 24"
      {...props}
    >
      <path d="M12 19V5m-5 5 5-5 5 5" />
    </svg>
  );
}

function TrendDownIcon(props: ComponentPropsWithoutRef<'svg'>) {
  return (
    <svg
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={2}
      viewBox="0 0 24 24"
      {...props}
    >
      <path d="M12 5v14m5-5-5 5-5-5" />
    </svg>
  );
}

function TrendChipIndicator({ children, className, ...props }: TrendChipIndicatorProps) {
  if (!children || !isValidElement<{ className?: string }>(children)) {
    return null;
  }

  return cloneElement(children as ReactElement<Record<string, unknown>>, {
    ...props,
    className: cx('trend-chip__indicator', className, children.props.className),
    'data-slot': 'trend-chip-indicator',
  } as Record<string, unknown>);
}

function TrendChipPrefix({ children, className, ...props }: TrendChipPrefixProps) {
  return (
    <span {...props} className={cx('trend-chip__prefix', className)} data-slot="trend-chip-prefix">
      {children}
    </span>
  );
}

function TrendChipSuffix({ children, className, ...props }: TrendChipSuffixProps) {
  return (
    <span {...props} className={cx('trend-chip__suffix', className)} data-slot="trend-chip-suffix">
      {children}
    </span>
  );
}

function TrendChipRoot({
  children,
  className,
  size = 'sm',
  trend = 'up',
  variant = 'soft',
  ...props
}: TrendChipRootProps) {
  let indicator: ReactNode = null;
  let prefix: ReactNode = null;
  let suffix: ReactNode = null;
  const content: ReactNode[] = [];

  Children.forEach(children, (child) => {
    if (!isValidElement(child)) {
      content.push(child);
      return;
    }

    if (child.type === TrendChipIndicator) {
      indicator = child;
      return;
    }

    if (child.type === TrendChipPrefix) {
      prefix = child;
      return;
    }

    if (child.type === TrendChipSuffix) {
      suffix = child;
      return;
    }

    content.push(child);
  });

  const defaultIndicator =
    trend === 'up' ? (
      <TrendUpIcon className="trend-chip__indicator" data-slot="trend-chip-indicator" />
    ) : trend === 'down' ? (
      <TrendDownIcon className="trend-chip__indicator" data-slot="trend-chip-indicator" />
    ) : null;

  const color = trend === 'up' ? 'success' : trend === 'down' ? 'danger' : 'default';

  return (
    <Chip
      {...props}
      className={cx('trend-chip', `trend-chip--${size}`, className)}
      color={color}
      data-slot="trend-chip"
      data-trend={trend}
      size={size}
      variant={variant}
    >
      {indicator ?? defaultIndicator}
      <Chip.Label>
        {prefix}
        {' '}
        <span className="trend-chip__value" data-slot="trend-chip-value">
          {content}
        </span>
        {' '}
        {suffix}
      </Chip.Label>
    </Chip>
  );
}

/** @deprecated Use the equivalent from `@heroui-pro/react` instead. Kept as reference; not imported anywhere. */
export const TrendChip = Object.assign(TrendChipRoot, {
  Indicator: TrendChipIndicator,
  Prefix: TrendChipPrefix,
  Root: TrendChipRoot,
  Suffix: TrendChipSuffix,
});

export { TrendChipIndicator, TrendChipPrefix, TrendChipRoot, TrendChipSuffix };

export type {
  TrendChipIndicatorProps,
  TrendChipPrefixProps,
  TrendChipRootProps,
  TrendChipSuffixProps,
};
