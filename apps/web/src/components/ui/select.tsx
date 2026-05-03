'use client';

import type { ComponentProps } from 'react';
import { CloseButton, Select as HeroSelect } from '@heroui/react';

type HeroSelectProps = ComponentProps<typeof HeroSelect>;

type SelectProps = HeroSelectProps & {
  clearable?: boolean;
  onClear?: () => void;
  clearButtonClassName?: string;
};

function SelectRoot({
  children,
  className,
  clearable = false,
  clearButtonClassName,
  onClear,
  onChange,
  value,
  ...props
}: SelectProps) {
  const isClearVisible = clearable && value != null;

  return (
    <div className="relative inline-flex min-w-0 items-center">
      <HeroSelect
        {...props}
        value={value}
        onChange={onChange}
        className={[
          'min-w-0 shrink-0',
          isClearVisible ? 'select--clearable' : '',
          className ?? '',
        ]
          .filter(Boolean)
          .join(' ')}
      >
        {children}
      </HeroSelect>
      {isClearVisible ? (
        <CloseButton
          aria-label="Clear selection"
          className={['select-clear-button', clearButtonClassName ?? ''].filter(Boolean).join(' ')}
          onPress={() => {
            if (onClear) {
              onClear();
              return;
            }

            onChange?.(null);
          }}
        />
      ) : null}
    </div>
  );
}

export const Select = Object.assign(SelectRoot, {
  Trigger: HeroSelect.Trigger,
  Value: HeroSelect.Value,
  Indicator: HeroSelect.Indicator,
  Popover: HeroSelect.Popover,
});
