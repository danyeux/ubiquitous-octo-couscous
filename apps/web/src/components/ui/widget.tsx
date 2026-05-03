'use client';

import type { ComponentPropsWithoutRef, CSSProperties, ReactNode } from 'react';

type WidgetRenderProps = ComponentPropsWithoutRef<'div'> & {
  children: ReactNode;
  'data-slot': 'widget';
};

type WidgetRootProps = ComponentPropsWithoutRef<'div'> & {
  render?: (props: WidgetRenderProps) => ReactNode;
};

type WidgetLegendItemProps = ComponentPropsWithoutRef<'div'> & {
  color: string;
};

function cx(...classes: Array<string | undefined | false>) {
  return classes.filter(Boolean).join(' ');
}

function WidgetRoot({ children, className, render, ...props }: WidgetRootProps) {
  const rootProps: WidgetRenderProps = {
    ...props,
    children,
    className: cx('widget', className),
    'data-slot': 'widget',
  };

  if (render) {
    return render(rootProps);
  }

  return <div {...rootProps} />;
}

function WidgetHeader({ className, ...props }: ComponentPropsWithoutRef<'div'>) {
  return <div {...props} className={cx('widget__header', className)} data-slot="widget-header" />;
}

function WidgetTitle({ children, className, ...props }: ComponentPropsWithoutRef<'span'>) {
  return (
    <span {...props} className={cx('widget__title', className)} data-slot="widget-title">
      {children}
    </span>
  );
}

function WidgetDescription({ children, className, ...props }: ComponentPropsWithoutRef<'span'>) {
  return (
    <span
      {...props}
      className={cx('widget__description', className)}
      data-slot="widget-description"
    >
      {children}
    </span>
  );
}

function WidgetContent({ className, ...props }: ComponentPropsWithoutRef<'div'>) {
  return <div {...props} className={cx('widget__content', className)} data-slot="widget-content" />;
}

function WidgetFooter({ className, ...props }: ComponentPropsWithoutRef<'div'>) {
  return <div {...props} className={cx('widget__footer', className)} data-slot="widget-footer" />;
}

function WidgetLegend({ className, ...props }: ComponentPropsWithoutRef<'div'>) {
  return <div {...props} className={cx('widget__legend', className)} data-slot="widget-legend" />;
}

function WidgetLegendItem({ children, className, color, ...props }: WidgetLegendItemProps) {
  return (
    <div {...props} className={cx('widget__legend-item', className)} data-slot="widget-legend-item">
      <span
        aria-hidden="true"
        className="widget__legend-item-dot"
        data-slot="widget-legend-item-dot"
        style={{ backgroundColor: color } as CSSProperties}
      />
      <span className="widget__legend-item-label" data-slot="widget-legend-item-label">
        {children}
      </span>
    </div>
  );
}

/** @deprecated Use the equivalent from `@heroui-pro/react` instead. Kept as reference; not imported anywhere. */
export const Widget = Object.assign(WidgetRoot, {
  Header: WidgetHeader,
  Title: WidgetTitle,
  Description: WidgetDescription,
  Content: WidgetContent,
  Footer: WidgetFooter,
  Legend: WidgetLegend,
  LegendItem: WidgetLegendItem,
  Root: WidgetRoot,
});

export {
  WidgetContent,
  WidgetDescription,
  WidgetFooter,
  WidgetHeader,
  WidgetLegend,
  WidgetLegendItem,
  WidgetRoot,
  WidgetTitle,
};

export type { WidgetLegendItemProps, WidgetRenderProps, WidgetRootProps };
