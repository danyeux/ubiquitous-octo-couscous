'use client';

import type { ComponentPropsWithoutRef, ReactNode } from 'react';
import { createContext, useCallback, useContext } from 'react';
import { SelectionIndicator } from 'react-aria-components/SelectionIndicator';
import { composeRenderProps } from 'react-aria-components/composeRenderProps';
import {
  ToggleButton as ToggleButtonPrimitive,
  ToggleButtonGroup as ToggleButtonGroupPrimitive,
  type Key,
} from 'react-aria-components/ToggleButtonGroup';

type SegmentSize = 'sm' | 'md' | 'lg';

type SegmentRootProps = Omit<
  ComponentPropsWithoutRef<typeof ToggleButtonGroupPrimitive>,
  'selectionMode' | 'selectedKeys' | 'defaultSelectedKeys' | 'onSelectionChange'
> & {
  className?: string;
  selectedKey?: Key | null;
  defaultSelectedKey?: Key;
  onSelectionChange?: (key: Key | null) => void;
  isDisabled?: boolean;
  size?: SegmentSize;
};

type SegmentItemProps = ComponentPropsWithoutRef<typeof ToggleButtonPrimitive> & {
  className?: string;
};

type SegmentSeparatorProps = ComponentPropsWithoutRef<'span'> & {
  className?: string;
};

type SegmentContextValue = {
  size: SegmentSize;
};

const SegmentContext = createContext<SegmentContextValue>({ size: 'md' });

function cx(...classes: Array<string | undefined | false>) {
  return classes.filter(Boolean).join(' ');
}

function composeTwRenderProps<T>(
  className: string | ((renderProps: T & { defaultClassName: string | undefined }) => string) | undefined,
  nextClassName: string,
) {
  return composeRenderProps(className, (previousClassName) => cx(nextClassName, previousClassName));
}

function SegmentRoot({
  children,
  className,
  defaultSelectedKey,
  isDisabled,
  onSelectionChange,
  selectedKey,
  size = 'md',
  ...props
}: SegmentRootProps) {
  const isControlled = selectedKey !== undefined;

  const handleSelectionChange = useCallback(
    (keys: Set<Key>) => {
      const key = keys.values().next().value ?? null;
      onSelectionChange?.(key);
    },
    [onSelectionChange],
  );

  return (
    <SegmentContext.Provider value={{ size }}>
      <ToggleButtonGroupPrimitive
        {...props}
        className={composeTwRenderProps(className, cx('segment', `segment--${size}`))}
        data-slot="segment"
        defaultSelectedKeys={defaultSelectedKey != null ? [defaultSelectedKey] : undefined}
        disallowEmptySelection={!isControlled}
        isDisabled={isDisabled}
        orientation="horizontal"
        selectedKeys={isControlled ? (selectedKey == null ? new Set<Key>() : new Set<Key>([selectedKey])) : undefined}
        selectionMode="single"
        onSelectionChange={handleSelectionChange}
      >
        {(renderProps) => (typeof children === 'function' ? children(renderProps) : children)}
      </ToggleButtonGroupPrimitive>
    </SegmentContext.Provider>
  );
}

function SegmentItem({ children, className, ...props }: SegmentItemProps) {
  const { size } = useContext(SegmentContext);

  return (
    <ToggleButtonPrimitive
      {...props}
      className={composeTwRenderProps(className, cx('segment__item', `segment__item--${size}`))}
      data-slot="segment-item"
    >
      {(renderProps) => (
        <>
          <SelectionIndicator className="segment__indicator" data-slot="segment-indicator" />
          {typeof children === 'function' ? children(renderProps) : children}
        </>
      )}
    </ToggleButtonPrimitive>
  );
}

function SegmentSeparator({ className, ...props }: SegmentSeparatorProps) {
  return (
    <span
      aria-hidden="true"
      {...props}
      className={cx('segment__separator', className)}
      data-slot="segment-separator"
    />
  );
}

/** @deprecated Use the equivalent from `@heroui-pro/react` instead. Kept as reference; not imported anywhere. */
export const Segment = Object.assign(SegmentRoot, {
  Item: SegmentItem,
  Root: SegmentRoot,
  Separator: SegmentSeparator,
});

export { SegmentItem, SegmentRoot, SegmentSeparator };

export type { SegmentItemProps, SegmentRootProps, SegmentSeparatorProps, SegmentSize };
