'use client';

import type { ComponentPropsWithoutRef, ReactNode } from 'react';
import { createContext, useContext } from 'react';

type EmptyStateSize = 'sm' | 'md' | 'lg';
type EmptyStateMediaVariant = 'default' | 'icon';

type EmptyStateRenderProps = ComponentPropsWithoutRef<'div'> & {
  children: ReactNode;
  'data-slot': 'empty-state';
};

type EmptyStateRootProps = ComponentPropsWithoutRef<'div'> & {
  size?: EmptyStateSize;
  render?: (props: EmptyStateRenderProps) => ReactNode;
};

type EmptyStateMediaProps = ComponentPropsWithoutRef<'div'> & {
  variant?: EmptyStateMediaVariant;
};

type EmptyStateContextValue = {
  size: EmptyStateSize;
};

const EmptyStateContext = createContext<EmptyStateContextValue>({
  size: 'md',
});

function cx(...classes: Array<string | undefined | false>) {
  return classes.filter(Boolean).join(' ');
}

function EmptyStateRoot({
  children,
  className,
  render,
  size = 'md',
  ...props
}: EmptyStateRootProps) {
  const content = (
    <EmptyStateContext.Provider value={{ size }}>
      {children}
    </EmptyStateContext.Provider>
  );

  const rootProps: EmptyStateRenderProps = {
    ...props,
    children: content,
    className: cx('empty-state', `empty-state--${size}`, className),
    'data-slot': 'empty-state',
  };

  if (render) {
    return render(rootProps);
  }

  return <div {...rootProps} />;
}

function EmptyStateHeader({ className, ...props }: ComponentPropsWithoutRef<'div'>) {
  return (
    <div
      {...props}
      className={cx('empty-state__header', className)}
      data-slot="empty-state-header"
    />
  );
}

function EmptyStateMedia({
  className,
  variant = 'default',
  ...props
}: EmptyStateMediaProps) {
  const { size } = useContext(EmptyStateContext);

  return (
    <div
      {...props}
      className={cx('empty-state__media', `empty-state__media--${size}`, className)}
      data-slot="empty-state-media"
      data-variant={variant}
    />
  );
}

function EmptyStateTitle({ children, className, ...props }: ComponentPropsWithoutRef<'h3'>) {
  return (
    <h3
      {...props}
      className={cx('empty-state__title', className)}
      data-slot="empty-state-title"
    >
      {children}
    </h3>
  );
}

function EmptyStateDescription({ children, className, ...props }: ComponentPropsWithoutRef<'p'>) {
  return (
    <p
      {...props}
      className={cx('empty-state__description', className)}
      data-slot="empty-state-description"
    >
      {children}
    </p>
  );
}

function EmptyStateContent({ className, ...props }: ComponentPropsWithoutRef<'div'>) {
  return (
    <div
      {...props}
      className={cx('empty-state__content', className)}
      data-slot="empty-state-content"
    />
  );
}

/** @deprecated Use the equivalent from `@heroui-pro/react` instead. Kept as reference; not imported anywhere. */
export const EmptyState = Object.assign(EmptyStateRoot, {
  Header: EmptyStateHeader,
  Media: EmptyStateMedia,
  Root: EmptyStateRoot,
  Title: EmptyStateTitle,
  Description: EmptyStateDescription,
  Content: EmptyStateContent,
});

export type {
  EmptyStateMediaProps,
  EmptyStateRenderProps,
  EmptyStateRootProps,
  EmptyStateSize,
};
