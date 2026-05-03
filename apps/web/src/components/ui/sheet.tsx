'use client';

import type { ComponentPropsWithoutRef, ReactNode } from 'react';
import { createContext, useCallback, useContext, useMemo } from 'react';
import {
  DrawerBackdrop,
  DrawerBody,
  DrawerCloseTrigger,
  DrawerContent,
  DrawerDialog,
  DrawerFooter,
  DrawerHandle,
  DrawerHeader,
  DrawerHeading,
  DrawerRoot,
  DrawerTrigger,
  useOverlayState,
} from '@heroui/react';
import type { UseOverlayStateReturn } from '@heroui/react';

type SheetPlacement = 'bottom' | 'top' | 'left' | 'right';
type SheetBackdropVariant = 'opaque' | 'blur' | 'transparent';

type SheetRootProps = {
  children?: ReactNode | ((props: { close: () => void }) => ReactNode);
  defaultOpen?: boolean;
  isOpen?: boolean;
  isDismissable?: boolean;
  isDetached?: boolean;
  isHandleOnly?: boolean;
  onOpenChange?: (open: boolean) => void;
  placement?: SheetPlacement;
  className?: string;
};

type SheetTriggerProps = ComponentPropsWithoutRef<typeof DrawerTrigger>;

type SheetBackdropProps = Omit<ComponentPropsWithoutRef<typeof DrawerBackdrop>, 'className'> & {
  variant?: SheetBackdropVariant;
  children?: ReactNode;
  className?: string;
};

type SheetContentProps = Omit<ComponentPropsWithoutRef<typeof DrawerContent>, 'className'> & {
  children?: ReactNode;
  className?: string;
};

type SheetDialogProps = ComponentPropsWithoutRef<typeof DrawerDialog> & {
  children?: ReactNode | ((props: { close: () => void }) => ReactNode);
};

type SheetHandleProps = ComponentPropsWithoutRef<typeof DrawerHandle> & {
  isHandleOnly?: boolean;
};

type SheetCloseTriggerProps = ComponentPropsWithoutRef<typeof DrawerCloseTrigger>;

type SheetHeaderProps = ComponentPropsWithoutRef<typeof DrawerHeader> & {
  children?: ReactNode;
};

type SheetHeadingProps = ComponentPropsWithoutRef<typeof DrawerHeading> & {
  children?: ReactNode;
};

type SheetBodyProps = ComponentPropsWithoutRef<typeof DrawerBody> & {
  children?: ReactNode;
};

type SheetFooterProps = ComponentPropsWithoutRef<typeof DrawerFooter> & {
  children?: ReactNode;
};

type SheetCloseProps = ComponentPropsWithoutRef<'button'> & {
  children: ReactNode;
};

type SheetNestedRootProps = {
  children: ReactNode;
};

type SheetContextValue = {
  close: () => void;
  open: () => void;
  toggle: () => void;
  isOpen: boolean;
  setOpen: (open: boolean) => void;
  isDismissable: boolean;
  isHandleOnly: boolean;
  isDetached: boolean;
  placement: SheetPlacement;
};

function cx(...classes: Array<string | undefined | false>) {
  return classes.filter(Boolean).join(' ');
}

const SheetContext = createContext<SheetContextValue>({
  close: () => {},
  open: () => {},
  toggle: () => {},
  isOpen: false,
  setOpen: () => {},
  isDismissable: true,
  isHandleOnly: false,
  isDetached: false,
  placement: 'bottom',
});

function SheetRoot({
  children,
  defaultOpen,
  isDismissable = true,
  isDetached = false,
  isHandleOnly = false,
  isOpen: controlledIsOpen,
  onOpenChange,
  placement = 'bottom',
}: SheetRootProps) {
  const state = useOverlayState({
    defaultOpen,
    isOpen: controlledIsOpen,
    onOpenChange,
  });

  const contextValue = useMemo<SheetContextValue>(
    () => ({
      close: state.close,
      open: state.open,
      toggle: state.toggle,
      isOpen: state.isOpen,
      setOpen: state.setOpen,
      isDismissable,
      isHandleOnly,
      isDetached,
      placement,
    }),
    [state, isDismissable, isHandleOnly, isDetached, placement],
  );

  const content = typeof children === 'function' ? children({ close: state.close }) : children;

  return (
    <SheetContext.Provider value={contextValue}>
      <DrawerRoot state={state}>
        {content}
      </DrawerRoot>
    </SheetContext.Provider>
  );
}

function SheetTrigger({ children, ...props }: SheetTriggerProps) {
  return (
    <DrawerTrigger {...props}>
      {children}
    </DrawerTrigger>
  );
}

function SheetBackdrop({ children, className, variant = 'opaque', ...props }: SheetBackdropProps) {
  const { isDismissable } = useContext(SheetContext);

  const variantClass =
    variant === 'opaque'
      ? 'sheet__backdrop--opaque'
      : variant === 'blur'
        ? 'sheet__backdrop--blur'
        : 'sheet__backdrop--transparent';

  return (
    <DrawerBackdrop
      isDismissable={isDismissable}
      variant={variant}
      className={cx('sheet__backdrop', variantClass, className) as any}
      data-sheet-overlay
      data-slot="sheet-backdrop"
      {...props}
    >
      {children}
    </DrawerBackdrop>
  );
}

function SheetContent({ children, className, ...props }: SheetContentProps) {
  const { placement, isDetached } = useContext(SheetContext);
  const directionClass = `sheet__content--${placement}`;

  return (
    <DrawerContent
      placement={placement}
      className={cx('sheet__content', directionClass, className) as any}
      data-sheet-drawer
      data-sheet-drawer-direction={placement}
      data-sheet-detached={isDetached ? '' : undefined}
      data-slot="sheet-content"
      {...props}
    >
      {children}
    </DrawerContent>
  );
}

function SheetDialog({ children, className, ...props }: SheetDialogProps) {
  const { close } = useContext(SheetContext);
  const { placement } = useContext(SheetContext);
  const directionClass = `sheet__dialog--${placement}`;

  const renderedChildren = typeof children === 'function'
    ? children({ close })
    : children;

  return (
    <DrawerDialog
      className={cx('sheet__dialog', directionClass, className)}
      data-slot="sheet-dialog"
      {...props}
    >
      {renderedChildren}
    </DrawerDialog>
  );
}

function SheetHandle({ className, isHandleOnly, ...props }: SheetHandleProps) {
  return (
    <DrawerHandle
      className={cx('sheet__handle', className)}
      data-sheet-handle={isHandleOnly ? 'only' : ''}
      data-slot="sheet-handle"
      {...props}
    >
      <div data-slot="sheet-handle-bar" className="sheet__handle-bar" />
    </DrawerHandle>
  );
}

function SheetCloseTrigger({ className, ...props }: SheetCloseTriggerProps) {
  return (
    <DrawerCloseTrigger
      className={cx('sheet__close-trigger', className)}
      data-slot="sheet-close-trigger"
      {...props}
    />
  );
}

function SheetHeader({ children, className, ...props }: SheetHeaderProps) {
  return (
    <DrawerHeader
      className={cx('sheet__header', className)}
      data-slot="sheet-header"
      {...props}
    >
      {children}
    </DrawerHeader>
  );
}

function SheetHeading({ children, className, ...props }: SheetHeadingProps) {
  return (
    <DrawerHeading
      className={cx('sheet__heading', className)}
      data-slot="sheet-heading"
      {...props}
    >
      {children}
    </DrawerHeading>
  );
}

function SheetBody({ children, className, ...props }: SheetBodyProps) {
  return (
    <DrawerBody
      className={cx('sheet__body', className)}
      data-slot="sheet-body"
      {...props}
    >
      {children}
    </DrawerBody>
  );
}

function SheetFooter({ children, className, ...props }: SheetFooterProps) {
  return (
    <DrawerFooter
      className={cx('sheet__footer', className)}
      data-slot="sheet-footer"
      {...props}
    >
      {children}
    </DrawerFooter>
  );
}

function SheetClose({ children, className, ...props }: SheetCloseProps) {
  const { close } = useContext(SheetContext);

  return (
    <button
      className={cx('sheet__close', className)}
      data-slot="sheet-close"
      onClick={close}
      slot="close"
      type="button"
      {...props}
    >
      {children}
    </button>
  );
}

function SheetNestedRoot({ children }: SheetNestedRootProps) {
  return <>{children}</>;
}

/** @deprecated Use the equivalent from `@heroui-pro/react` instead. Kept as reference; not imported anywhere. */
export const Sheet = Object.assign(SheetRoot, {
  Trigger: SheetTrigger,
  Backdrop: SheetBackdrop,
  Content: SheetContent,
  Dialog: SheetDialog,
  Handle: SheetHandle,
  CloseTrigger: SheetCloseTrigger,
  Header: SheetHeader,
  Heading: SheetHeading,
  Body: SheetBody,
  Footer: SheetFooter,
  Close: SheetClose,
  NestedRoot: SheetNestedRoot,
  Root: SheetRoot,
});

export {
  SheetRoot,
  SheetTrigger,
  SheetBackdrop,
  SheetContent,
  SheetDialog,
  SheetHandle,
  SheetCloseTrigger,
  SheetHeader,
  SheetHeading,
  SheetBody,
  SheetFooter,
  SheetClose,
  SheetNestedRoot,
  useOverlayState as useSheetState,
};

export type {
  SheetRootProps,
  SheetBackdropVariant,
  SheetPlacement,
};