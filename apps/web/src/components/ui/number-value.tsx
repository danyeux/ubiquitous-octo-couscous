'use client';

import { NumberFormatter, type NumberFormatOptions } from '@internationalized/number';
import type { ComponentPropsWithoutRef, ReactNode } from 'react';
import { Children, createContext, isValidElement, useContext } from 'react';
import { useLocale } from 'react-aria-components/I18nProvider';

type NumberValueFormattedChildren = ((formatted: string) => ReactNode) | ReactNode;

type NumberValuePrefixProps = ComponentPropsWithoutRef<'span'> & {
  children: ReactNode;
};

type NumberValueSuffixProps = ComponentPropsWithoutRef<'span'> & {
  children: ReactNode;
};

type NumberValueRootProps = Omit<ComponentPropsWithoutRef<'span'>, 'children' | 'style'> & {
  children?: NumberValueFormattedChildren;
  currency?: string;
  formatOptions?: NumberFormatOptions;
  locale?: string;
  maximumFractionDigits?: number;
  minimumFractionDigits?: number;
  notation?: 'compact' | 'engineering' | 'scientific' | 'standard';
  signDisplay?: 'always' | 'auto' | 'exceptZero' | 'never';
  style?: 'currency' | 'decimal' | 'percent' | 'unit';
  unit?: string;
  value: number;
};

type ResolvedNumberValueChildren = {
  prefix: ReactNode;
  suffix: ReactNode;
  content: ReactNode[];
};

type NumberValueContextValue = {
  baseClassName: string;
  prefixClassName: string;
  suffixClassName: string;
  valueClassName: string;
};

const numberValueContextValue: NumberValueContextValue = {
  baseClassName: 'number-value',
  prefixClassName: 'number-value__prefix',
  suffixClassName: 'number-value__suffix',
  valueClassName: 'number-value__value',
};

const NumberValueContext = createContext<NumberValueContextValue>(numberValueContextValue);

function cx(...classes: Array<string | undefined | false>) {
  return classes.filter(Boolean).join(' ');
}

export function buildNumberFormatOptions({
  currency,
  formatOptions,
  maximumFractionDigits,
  minimumFractionDigits,
  notation,
  signDisplay,
  style,
  unit,
}: Pick<
  NumberValueRootProps,
  | 'currency'
  | 'formatOptions'
  | 'maximumFractionDigits'
  | 'minimumFractionDigits'
  | 'notation'
  | 'signDisplay'
  | 'style'
  | 'unit'
>): NumberFormatOptions {
  if (formatOptions) {
    return formatOptions;
  }

  return {
    ...(currency ? { currency } : null),
    ...(maximumFractionDigits != null ? { maximumFractionDigits } : null),
    ...(minimumFractionDigits != null ? { minimumFractionDigits } : null),
    ...(notation ? { notation } : null),
    ...(signDisplay ? { signDisplay } : null),
    ...(style ? { style } : null),
    ...(unit ? { unit } : null),
  };
}

export function formatNumberValue(
  value: number,
  locale: string,
  options: NumberFormatOptions,
) {
  return new NumberFormatter(locale, options).format(value);
}

export function resolveNumberValueChildren(
  children: Exclude<NumberValueFormattedChildren, ((formatted: string) => ReactNode) | undefined>,
): ResolvedNumberValueChildren {
  let prefix: ReactNode = null;
  let suffix: ReactNode = null;
  const content: ReactNode[] = [];

  Children.forEach(children, (child) => {
    if (!isValidElement(child)) {
      content.push(child);
      return;
    }

    if (child.type === NumberValuePrefix) {
      prefix = child;
      return;
    }

    if (child.type === NumberValueSuffix) {
      suffix = child;
      return;
    }

    content.push(child);
  });

  return { prefix, suffix, content };
}

export function renderNumberValueChildren(
  formatted: string,
  children?: NumberValueFormattedChildren,
  valueClassName = numberValueContextValue.valueClassName,
) {
  if (typeof children === 'function') {
    return children(formatted);
  }

  const { prefix, suffix, content } = children
    ? resolveNumberValueChildren(children)
    : { prefix: null, suffix: null, content: [] };

  return (
    <>
      {prefix}
      <span className={valueClassName} data-slot="number-value-value">
        {formatted}
      </span>
      {suffix}
      {content}
    </>
  );
}

function NumberValuePrefix({ children, className, ...props }: NumberValuePrefixProps) {
  const { prefixClassName } = useContext(NumberValueContext);

  return (
    <span {...props} className={cx(prefixClassName, className)} data-slot="number-value-prefix">
      {children}
    </span>
  );
}

function NumberValueSuffix({ children, className, ...props }: NumberValueSuffixProps) {
  const { suffixClassName } = useContext(NumberValueContext);

  return (
    <span {...props} className={cx(suffixClassName, className)} data-slot="number-value-suffix">
      {children}
    </span>
  );
}

function NumberValueRoot({
  children,
  className,
  currency,
  formatOptions,
  locale: localeProp,
  maximumFractionDigits,
  minimumFractionDigits,
  notation,
  signDisplay,
  style,
  unit,
  value,
  ...props
}: NumberValueRootProps) {
  const { locale } = useLocale();
  const resolvedLocale = localeProp ?? locale;
  const options = buildNumberFormatOptions({
    currency,
    formatOptions,
    maximumFractionDigits,
    minimumFractionDigits,
    notation,
    signDisplay,
    style,
    unit,
  });
  const formatted = formatNumberValue(value, resolvedLocale, options);

  return (
    <NumberValueContext.Provider value={numberValueContextValue}>
      {typeof children === 'function' ? (
        children(formatted)
      ) : (
        <span {...props} className={cx(numberValueContextValue.baseClassName, className)} data-slot="number-value">
          {renderNumberValueChildren(formatted, children, numberValueContextValue.valueClassName)}
        </span>
      )}
    </NumberValueContext.Provider>
  );
}

/** @deprecated Use the equivalent from `@heroui-pro/react` instead. Kept as reference; not imported anywhere. */
export const NumberValue = Object.assign(NumberValueRoot, {
  Prefix: NumberValuePrefix,
  Root: NumberValueRoot,
  Suffix: NumberValueSuffix,
});

export { NumberValuePrefix, NumberValueRoot, NumberValueSuffix };

export type {
  NumberFormatOptions,
  NumberValueFormattedChildren,
  NumberValuePrefixProps,
  NumberValueRootProps,
  NumberValueSuffixProps,
  NumberValueContextValue,
  ResolvedNumberValueChildren,
};
