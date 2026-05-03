'use client';

import type { ComponentPropsWithoutRef, ReactNode } from 'react';
import { createContext, isValidElement, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Button, Tooltip } from '@heroui/react';
import {
  SidebarProvider,
  useSidebar,
} from '@/components/ui/sidebar';
import { Sheet } from '@/components/ui/sheet';

type AppLayoutCollapsible = 'icon' | 'offcanvas' | 'none';
type AppLayoutSide = 'left' | 'right';
type AppLayoutVariant = 'sidebar' | 'floating' | 'inset';
type AppLayoutAsideMobile = 'hidden' | 'sheet';

type AppLayoutProps = ComponentPropsWithoutRef<'div'> & {
  children: ReactNode;
  sidebar?: ReactNode;
  navbar?: ReactNode;
  aside?: ReactNode;
  toolbar?: ReactNode;
  footer?: ReactNode;
  sidebarOpen?: boolean;
  defaultSidebarOpen?: boolean;
  onSidebarOpenChange?: (open: boolean) => void;
  sidebarSide?: AppLayoutSide;
  sidebarVariant?: AppLayoutVariant;
  sidebarCollapsible?: AppLayoutCollapsible;
  asideOpen?: boolean;
  defaultAsideOpen?: boolean;
  onAsideOpenChange?: (open: boolean) => void;
  asideMobile?: AppLayoutAsideMobile;
  navigate?: (href: string) => void;
  reduceMotion?: boolean;
  toggleShortcut?: string | false | null;
  asideToggleShortcut?: string | false | null;
  // TODO: Resizable support — these props are placeholders
  sidebarResizable?: boolean;
  sidebarDefaultSize?: number;
  sidebarMinSize?: number;
  sidebarMaxSize?: number;
  asideResizable?: boolean;
  asideDefaultSize?: number;
  asideMinSize?: number;
  asideMaxSize?: number;
  resizableAutoSaveId?: string;
  className?: string;
};

const ASIDE_COOKIE_NAME = 'aside_state';

function getCookieValue(name: string): boolean | undefined {
  if (typeof document === 'undefined') return undefined;
  const match = document.cookie.split('; ').find((c) => c.startsWith(`${name}=`));
  if (!match) return undefined;
  return match.split('=')[1] !== 'false';
}

function setCookieValue(name: string, value: boolean) {
  if (typeof document === 'undefined') return;
  document.cookie = `${name}=${value};path=/;max-age=${60 * 60 * 24 * 365};samesite=lax`;
}

type AppLayoutAsideValue = {
  isAsideOpen: boolean;
  setAsideOpen: (open: boolean) => void;
  toggleAside: () => void;
};

const AppLayoutAsideContext = createContext<AppLayoutAsideValue | null>(null);

function useAppLayout() {
  return useContext(AppLayoutAsideContext);
}

function cx(...classes: Array<string | undefined | false>) {
  return classes.filter(Boolean).join(' ');
}

function injectNavbarProps(navbarElement: ReactNode): ReactNode {
  if (!isValidElement(navbarElement)) return navbarElement;

  const navbarProps = navbarElement.props as Record<string, unknown>;
  const existingInAppLayout = navbarProps['data-in-app-layout'] as string | boolean | undefined;

  if (existingInAppLayout === 'true' || existingInAppLayout === true) {
    return navbarElement;
  }

  const nextProps = {
    ...navbarProps,
    'data-in-app-layout': 'true',
  };

  if (typeof navbarElement.type === 'function' || typeof navbarElement.type === 'object') {
    const { ref, ...rest } = nextProps as Record<string, unknown>;
    void ref;
    return { ...navbarElement, props: rest };
  }

  return navbarElement;
}

function AppLayoutRoot({
  aside,
  asideDefaultSize = 20,
  asideMaxSize = 40,
  asideMinSize = 15,
  asideMobile = 'hidden',
  asideOpen: controlledAsideOpen,
  asideResizable = false,
  asideToggleShortcut,
  children,
  className,
  defaultAsideOpen,
  defaultSidebarOpen,
  footer,
  navigate,
  onAsideOpenChange,
  onSidebarOpenChange,
  navbar,
  reduceMotion = false,
  resizableAutoSaveId,
  sidebar,
  sidebarCollapsible = 'icon',
  sidebarDefaultSize = 18,
  sidebarMaxSize = 30,
  sidebarMinSize = 12,
  sidebarOpen: controlledSidebarOpen,
  sidebarResizable = false,
  sidebarSide = 'left',
  sidebarVariant = 'sidebar',
  toggleShortcut = 'mod+b',
  toolbar,
  ...props
}: AppLayoutProps) {
  const asideCookieValue = useMemo(() => getCookieValue(ASIDE_COOKIE_NAME), []);
  const isAsideControlled = controlledAsideOpen !== undefined;
  const [internalAsideOpen, setInternalAsideOpen] = useState(
    defaultAsideOpen ?? asideCookieValue ?? true,
  );
  const asideIsOpen = isAsideControlled ? controlledAsideOpen : internalAsideOpen;

  const handleAsideOpenChange = useCallback(
    (open: boolean) => {
      if (!isAsideControlled) {
        setInternalAsideOpen(open);
        setCookieValue(ASIDE_COOKIE_NAME, open);
      }
      onAsideOpenChange?.(open);
    },
    [isAsideControlled, onAsideOpenChange],
  );

  const toggleAside = useCallback(() => {
    handleAsideOpenChange(!asideIsOpen);
  }, [asideIsOpen, handleAsideOpenChange]);

  useEffect(() => {
    if (asideToggleShortcut === false || asideToggleShortcut === null) return;
    const shortcut = asideToggleShortcut as string;
    function handler(e: KeyboardEvent) {
      const parts = shortcut.split('+');
      const mod = parts.includes('mod');
      const ctrl = parts.includes('ctrl');
      const alt = parts.includes('alt');
      const shift = parts.includes('shift');
      const key = parts.find((p: string) => !['mod', 'ctrl', 'alt', 'shift'].includes(p));
      const isMac = typeof navigator !== 'undefined' && /Mac|iPod|iPhone|iPad/.test(navigator.platform);
      const modPressed = isMac ? e.metaKey : e.ctrlKey;
      if ((mod && modPressed) || (ctrl && e.ctrlKey) || (alt && e.altKey) || (shift && e.shiftKey)) {
        if (key && e.key.toLowerCase() === key.toLowerCase()) {
          e.preventDefault();
          toggleAside();
        }
      }
    }
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [asideToggleShortcut, toggleAside]);

  const asideValue = useMemo<AppLayoutAsideValue>(
    () => ({
      isAsideOpen: asideIsOpen,
      setAsideOpen: handleAsideOpenChange,
      toggleAside,
    }),
    [asideIsOpen, handleAsideOpenChange, toggleAside],
  );

  const navbarElement = navbar ? injectNavbarProps(navbar) : null;

  void sidebarDefaultSize;
  void sidebarMinSize;
  void sidebarMaxSize;
  void sidebarResizable;
  void asideDefaultSize;
  void asideMinSize;
  void asideMaxSize;
  void asideResizable;
  void resizableAutoSaveId;

  return (
    <SidebarProvider
      collapsible={sidebarCollapsible}
      defaultOpen={defaultSidebarOpen}
      navigate={navigate}
      onOpenChange={onSidebarOpenChange}
      open={controlledSidebarOpen}
      reduceMotion={reduceMotion}
      side={sidebarSide}
      toggleShortcut={toggleShortcut}
      variant={sidebarVariant}
    >
      <AppLayoutAsideContext.Provider value={asideValue}>
        <div
          {...props}
          className={cx('sidebar__provider', className)}
          data-app-layout
          data-slot="app-layout"
        >
          {sidebar}
          <div className="app-layout__body" data-slot="app-layout-body">
            {navbarElement ? (
              <div className="app-layout__header" data-slot="app-layout-header">
                {navbarElement}
              </div>
            ) : null}
            {toolbar ? <div className="app-layout__toolbar" data-slot="app-layout-toolbar">{toolbar}</div> : null}
            <main className="app-layout__main" data-slot="app-layout-main">
              {children}
            </main>
            {footer ? <div className="app-layout__footer" data-slot="app-layout-footer">{footer}</div> : null}
          </div>
          {aside ? (
            <>
              <aside
                className="app-layout__aside"
                data-state={asideIsOpen ? 'open' : 'closed'}
                data-slot="app-layout-aside"
              >
                {aside}
              </aside>
              {asideMobile === 'sheet' ? (
                <MobileAsideInternal>
                  {aside}
                </MobileAsideInternal>
              ) : null}
            </>
          ) : null}
        </div>
      </AppLayoutAsideContext.Provider>
    </SidebarProvider>
  );
}

type MobileAsideInternalProps = {
  children: ReactNode;
};

function MobileAsideInternal({ children }: MobileAsideInternalProps) {
  const { isAsideOpen, setAsideOpen } = useAppLayout() ?? { isAsideOpen: false, setAsideOpen: () => {} };

  return (
    <Sheet isOpen={isAsideOpen} onOpenChange={setAsideOpen} placement="right">
      <Sheet.Backdrop>
        <Sheet.Content className="app-layout__aside-mobile-sheet">
          <Sheet.Dialog className="app-layout__aside-mobile-dialog">
            <Sheet.CloseTrigger />
            <div className="app-layout__aside-mobile">
              {children}
            </div>
          </Sheet.Dialog>
        </Sheet.Content>
      </Sheet.Backdrop>
    </Sheet>
  );
}

type MenuToggleProps = ComponentPropsWithoutRef<typeof Button> & {
  children?: ReactNode;
  tooltip?: ReactNode;
  tooltipProps?: Record<string, unknown>;
};

function MenuToggle({ children, tooltip, tooltipProps, ...props }: MenuToggleProps) {
  const sidebar = useSidebar();
  const handlePress = useCallback(() => {
    if (sidebar) {
      sidebar.toggleMobile();
    }
  }, [sidebar]);

  const button = (
    <Button
      isIconOnly
      variant="ghost"
      aria-label="Toggle mobile menu"
      className="app-layout__menu-toggle"
      data-slot="menu-toggle"
      onPress={handlePress}
      {...props}
    >
      {children ?? (
        <svg fill="none" height="18" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" viewBox="0 0 24 24" width="18">
          <path d="M3 12h18M3 6h18M3 18h18" />
        </svg>
      )}
    </Button>
  );

  if (tooltip) {
    return (
      <Tooltip delay={0} {...tooltipProps}>
        <Tooltip.Trigger>{button}</Tooltip.Trigger>
        <Tooltip.Content>{tooltip}</Tooltip.Content>
      </Tooltip>
    );
  }

  return button;
}

type AsideTriggerProps = ComponentPropsWithoutRef<typeof Button> & {
  children?: ReactNode;
  closedTooltip?: ReactNode;
  openTooltip?: ReactNode;
  tooltipProps?: Record<string, unknown>;
};

function AsideTrigger({
  children,
  closedTooltip,
  openTooltip,
  tooltipProps,
  ...props
}: AsideTriggerProps) {
  const { isAsideOpen, toggleAside } = useAppLayout() ?? { isAsideOpen: true, toggleAside: () => {} };

  const tooltipContent = isAsideOpen && openTooltip ? openTooltip : !isAsideOpen && closedTooltip ? closedTooltip : undefined;

  const button = (
    <Button
      isIconOnly
      variant="ghost"
      aria-expanded={isAsideOpen}
      aria-label="Toggle aside panel"
      className="app-layout__aside-trigger"
      data-state={isAsideOpen ? 'open' : 'closed'}
      data-slot="aside-trigger"
      onPress={toggleAside}
      {...props}
    >
      {children ?? (
        <svg fill="none" height="18" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" viewBox="0 0 24 24" width="18">
          <rect height="18" rx="2" width="18" x="3" y="3" />
          <path d="M15 3v18" />
        </svg>
      )}
    </Button>
  );

  if (tooltipContent) {
    return (
      <Tooltip delay={0} {...tooltipProps}>
        <Tooltip.Trigger>{button}</Tooltip.Trigger>
        <Tooltip.Content>{tooltipContent}</Tooltip.Content>
      </Tooltip>
    );
  }

  return button;
}

type MobileAsideProps = {
  children: ReactNode;
};

function MobileAside({ children }: MobileAsideProps) {
  const { isAsideOpen, setAsideOpen } = useAppLayout() ?? { isAsideOpen: false, setAsideOpen: () => {} };

  return (
    <Sheet isOpen={isAsideOpen} onOpenChange={setAsideOpen} placement="right">
      <Sheet.Backdrop>
        <Sheet.Content className="app-layout__aside-mobile-sheet">
          <Sheet.Dialog className="app-layout__aside-mobile-dialog">
            <Sheet.CloseTrigger />
            <div className="app-layout__aside-mobile">
              {children}
            </div>
          </Sheet.Dialog>
        </Sheet.Content>
      </Sheet.Backdrop>
    </Sheet>
  );
}

/** @deprecated Use the equivalent from `@heroui-pro/react` instead. Kept as reference; not imported anywhere. */
export const AppLayout = Object.assign(AppLayoutRoot, {
  MenuToggle,
  AsideTrigger,
  MobileAside,
  Root: AppLayoutRoot,
});

export {
  AppLayoutRoot,
  MenuToggle,
  AsideTrigger,
  MobileAside,
  useAppLayout,
};

export type {
  AppLayoutCollapsible,
  AppLayoutSide,
  AppLayoutVariant,
  AppLayoutAsideMobile,
  AppLayoutProps,
};