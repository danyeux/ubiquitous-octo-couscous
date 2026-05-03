'use client';

import type { ComponentProps, ComponentPropsWithoutRef, ReactNode } from 'react';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Button, ListBox, ScrollShadow, Separator, Tooltip } from '@heroui/react';
import { Sheet } from '@/components/ui/sheet';

type SidebarSide = 'left' | 'right';
type SidebarVariant = 'sidebar' | 'floating' | 'inset';
type SidebarCollapsible = 'icon' | 'offcanvas' | 'none';

type SidebarProviderValue = {
  collapsible: SidebarCollapsible;
  isCollapsed: boolean;
  isOpen: boolean;
  isMobile: boolean;
  isMobileOpen: boolean;
  navigate: ((href: string) => void) | null;
  reduceMotion: boolean;
  setCollapsed: (collapsed: boolean) => void;
  setOpen: (open: boolean) => void;
  setMobileOpen: (open: boolean) => void;
  side: SidebarSide;
  toggleCollapsed: () => void;
  toggleMobile: () => void;
  toggleSidebar: () => void;
  variant: SidebarVariant;
  closeMobileOnAction: boolean;
};

type SidebarProviderProps = {
  children: ReactNode;
  collapsible?: SidebarCollapsible;
  closeMobileOnAction?: boolean;
  defaultOpen?: boolean;
  navigate?: ((href: string) => void) | null;
  onOpenChange?: (open: boolean) => void;
  open?: boolean;
  reduceMotion?: boolean;
  side?: SidebarSide;
  toggleShortcut?: string | false | null;
  variant?: SidebarVariant;
};

const SIDEBAR_COOKIE_NAME = 'sidebar_state';
const MOBILE_BREAKPOINT = 768;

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

const SidebarContext = createContext<SidebarProviderValue | null>(null);

function SidebarProvider({
  children,
  closeMobileOnAction = true,
  collapsible = 'icon',
  defaultOpen,
  navigate = null,
  onOpenChange,
  open: controlledOpen,
  reduceMotion = false,
  side = 'left',
  toggleShortcut = 'mod+b',
  variant = 'sidebar',
}: SidebarProviderProps) {
  const isControlled = controlledOpen !== undefined;
  const cookieValue = useMemo(() => getCookieValue(SIDEBAR_COOKIE_NAME), []);
  const [internalOpen, setInternalOpen] = useState(defaultOpen ?? cookieValue ?? true);
  const isOpen = isControlled ? controlledOpen : internalOpen;
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mql = window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT}px)`);
    setIsMobile(mql.matches);
    function handleChange(e: MediaQueryListEvent) {
      setIsMobile(e.matches);
      if (!e.matches) {
        setMobileOpen(false);
      }
    }
    mql.addEventListener('change', handleChange);
    return () => mql.removeEventListener('change', handleChange);
  }, []);

  const setCollapsed = useCallback(
    (collapsed: boolean) => {
      const newOpen = !collapsed;
      if (!isControlled) {
        setInternalOpen(newOpen);
        setCookieValue(SIDEBAR_COOKIE_NAME, newOpen);
      }
      onOpenChange?.(newOpen);
    },
    [isControlled, onOpenChange],
  );

  const setOpen = useCallback(
    (open: boolean) => {
      setCollapsed(!open);
    },
    [setCollapsed],
  );

  const toggleCollapsed = useCallback(() => {
    setCollapsed(isOpen);
  }, [isOpen, setCollapsed]);

  const toggleSidebar = useCallback(() => {
    if (isMobile) {
      setMobileOpen((prev) => !prev);
    } else {
      toggleCollapsed();
    }
  }, [isMobile, toggleCollapsed]);

  const toggleMobile = useCallback(() => {
    setMobileOpen((prev) => !prev);
  }, []);

  const value = useMemo<SidebarProviderValue>(
    () => ({
      collapsible,
      isCollapsed: !isOpen,
      isOpen,
      isMobile,
      isMobileOpen: mobileOpen,
      navigate,
      reduceMotion,
      setCollapsed,
      setOpen,
      setMobileOpen,
      side,
      toggleCollapsed,
      toggleMobile,
      toggleSidebar,
      variant,
      closeMobileOnAction,
    }),
    [collapsible, isOpen, isMobile, mobileOpen, navigate, reduceMotion, setCollapsed, setOpen, side, toggleCollapsed, toggleMobile, toggleSidebar, variant, closeMobileOnAction],
  );

  useEffect(() => {
    if (toggleShortcut === false || toggleShortcut === null || toggleShortcut === undefined) return;
    const shortcut = toggleShortcut as string;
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
          toggleSidebar();
        }
      }
    }
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [toggleShortcut, toggleSidebar]);

  return <SidebarContext.Provider value={value}>{children}</SidebarContext.Provider>;
}

function useSidebar() {
  const ctx = useContext(SidebarContext);
  return ctx;
}

function cx(...classes: Array<string | undefined | false>) {
  return classes.filter(Boolean).join(' ');
}

/* -------------------------------------------------------------------------------------------------
 * Sidebar.Base
 * -----------------------------------------------------------------------------------------------*/

type SidebarBaseProps = ComponentPropsWithoutRef<'aside'> & {
  children?: ReactNode;
  className?: string;
};

function SidebarBase({ children, className, ...props }: SidebarBaseProps) {
  const ctx = useSidebar();
  if (!ctx) throw new Error('Sidebar must be used within a Sidebar.Provider');

  const { collapsible, isCollapsed, side, variant } = ctx;
  const state = isCollapsed ? 'collapsed' : 'expanded';

  const variantClass =
    variant === 'floating'
      ? 'sidebar--floating'
      : variant === 'inset'
        ? 'sidebar--inset'
        : 'sidebar--default';

  const sideClass = side === 'right' ? 'sidebar--right' : 'sidebar--left';

  if (collapsible === 'offcanvas') {
    return (
      <div
        className={cx('sidebar__offcanvas-wrapper', sideClass)}
        data-state={state}
        data-slot="sidebar-offcanvas-wrapper"
      >
        <aside
          {...props}
          className={cx('sidebar', variantClass, sideClass, className)}
          data-collapsible={collapsible}
          data-side={side}
          data-slot="sidebar"
          data-state={state}
          role="navigation"
        >
          {children}
        </aside>
      </div>
    );
  }

  return (
    <aside
      {...props}
      className={cx('sidebar', variantClass, sideClass, className)}
      data-collapsible={collapsible !== 'none' ? collapsible : undefined}
      data-side={side}
      data-slot="sidebar"
      data-state={state}
      role="navigation"
    >
      {children}
    </aside>
  );
}

/* -------------------------------------------------------------------------------------------------
 * Sidebar.Header
 * -----------------------------------------------------------------------------------------------*/

type SidebarHeaderProps = ComponentPropsWithoutRef<'div'> & {
  children?: ReactNode;
  className?: string;
};

function SidebarHeader({ children, className, ...props }: SidebarHeaderProps) {
  return (
    <div {...props} className={cx('sidebar__header', className)} data-slot="sidebar-header">
      {children}
    </div>
  );
}

/* -------------------------------------------------------------------------------------------------
 * Sidebar.Content
 * -----------------------------------------------------------------------------------------------*/

type SidebarContentProps = ComponentProps<typeof ScrollShadow> & {
  children?: ReactNode;
  className?: string;
};

function SidebarContent({ children, className, ...props }: SidebarContentProps) {
  return (
    <ScrollShadow
      {...props}
      className={cx('sidebar__content', className)}
      data-slot="sidebar-content"
      hideScrollBar
      orientation="vertical"
    >
      {children}
    </ScrollShadow>
  );
}

/* -------------------------------------------------------------------------------------------------
 * Sidebar.Footer
 * -----------------------------------------------------------------------------------------------*/

type SidebarFooterProps = ComponentPropsWithoutRef<'div'> & {
  children?: ReactNode;
  className?: string;
};

function SidebarFooter({ children, className, ...props }: SidebarFooterProps) {
  return (
    <div {...props} className={cx('sidebar__footer', className)} data-slot="sidebar-footer">
      {children}
    </div>
  );
}

/* -------------------------------------------------------------------------------------------------
 * Sidebar.Group
 * -----------------------------------------------------------------------------------------------*/

type SidebarGroupProps = ComponentPropsWithoutRef<'div'> & {
  children?: ReactNode;
  className?: string;
  closeMobileOnAction?: boolean;
};

function SidebarGroup({ children, className, ...props }: SidebarGroupProps) {
  return (
    <div {...props} className={cx('sidebar__group', className)} data-slot="sidebar-group">
      {children}
    </div>
  );
}

/* -------------------------------------------------------------------------------------------------
 * Sidebar.GroupLabel
 * -----------------------------------------------------------------------------------------------*/

type SidebarGroupLabelProps = ComponentPropsWithoutRef<'div'> & {
  children?: ReactNode;
  className?: string;
};

function SidebarGroupLabel({ children, className, ...props }: SidebarGroupLabelProps) {
  return (
    <div
      {...props}
      className={cx('sidebar__group-label', className)}
      data-slot="sidebar-group-label"
    >
      {children}
    </div>
  );
}

/* -------------------------------------------------------------------------------------------------
 * Sidebar.Menu (uses ListBox)
 * -----------------------------------------------------------------------------------------------*/

type SidebarMenuProps = ComponentProps<typeof ListBox> & {
  children?: ReactNode;
  className?: string;
  showGuideLines?: boolean | 'always' | 'hover' | 'never';
  closeMobileOnAction?: boolean;
  reduceMotion?: boolean;
};

function SidebarMenu({
  children,
  className,
  showGuideLines = 'never',
  closeMobileOnAction: _menuCloseOnAction,
  reduceMotion: _menuReduceMotion,
  ...props
}: SidebarMenuProps) {
  const guideLinesClass =
    showGuideLines === 'always'
      ? 'sidebar__menu--guide-lines-always'
      : showGuideLines === 'hover'
        ? 'sidebar__menu--guide-lines-hover'
        : undefined;

  return (
    <ListBox
      {...props}
      className={cx('sidebar__menu', guideLinesClass, className)}
      data-guide-lines={showGuideLines !== 'never' ? showGuideLines : undefined}
      data-slot="sidebar-menu"
      selectionMode="none"
    >
      {children}
    </ListBox>
  );
}

/* -------------------------------------------------------------------------------------------------
 * Sidebar.MenuSection
 * -----------------------------------------------------------------------------------------------*/

type SidebarMenuSectionProps = ComponentPropsWithoutRef<'div'> & {
  children?: ReactNode;
  className?: string;
};

function SidebarMenuSection({ children, className, ...props }: SidebarMenuSectionProps) {
  return (
    <div {...props} className={cx('sidebar__menu-section', className)} data-slot="sidebar-menu-section">
      {children}
    </div>
  );
}

/* -------------------------------------------------------------------------------------------------
 * Sidebar.MenuHeader
 * -----------------------------------------------------------------------------------------------*/

type SidebarMenuHeaderProps = ComponentPropsWithoutRef<'div'> & {
  children?: ReactNode;
  className?: string;
};

function SidebarMenuHeader({ children, className, ...props }: SidebarMenuHeaderProps) {
  return (
    <div
      {...props}
      className={cx('sidebar__menu-header', className)}
      data-slot="sidebar-menu-header"
    >
      {children}
    </div>
  );
}

/* -------------------------------------------------------------------------------------------------
 * Sidebar.MenuItem
 * -----------------------------------------------------------------------------------------------*/

type SidebarMenuItemProps = ComponentProps<typeof ListBox.Item> & {
  children?: ReactNode | ((renderProps: Record<string, unknown>) => ReactNode);
  className?: string;
  href?: string;
  isCurrent?: boolean;
  textValue?: string;
  closeMobileOnAction?: boolean;
  forceReload?: boolean;
  tooltip?: ReactNode;
  tooltipProps?: Record<string, unknown>;
};

function SidebarMenuItem({
  children,
  className,
  href,
  isCurrent,
  textValue,
  closeMobileOnAction,
  forceReload = false,
  tooltip: _tooltip,
  tooltipProps: _tooltipProps,
  ...props
}: SidebarMenuItemProps) {
  const ctx = useSidebar();

  const handleClick = useCallback(() => {
    if (href) {
      if (forceReload) {
        window.location.href = href;
      } else if (href.startsWith('http://') || href.startsWith('https://')) {
        window.open(href, '_blank', 'noopener');
      } else if (ctx?.navigate) {
        ctx.navigate(href);
      } else {
        window.location.href = href;
      }
    }
    const shouldClose = closeMobileOnAction ?? ctx?.closeMobileOnAction ?? true;
    if (shouldClose && ctx?.isMobileOpen) {
      ctx.setMobileOpen(false);
    }
  }, [href, forceReload, closeMobileOnAction, ctx]);

  const effectiveTextValue = textValue ?? (typeof children === 'string' ? children : undefined);

  return (
    <ListBox.Item
      {...props}
      className={cx('sidebar__menu-item', className)}
      data-current={isCurrent ? 'true' : undefined}
      data-has-child-items={undefined}
      data-slot="list-box-item"
      id={href ?? props.id}
      textValue={effectiveTextValue}
      onAction={handleClick}
    >
      {(renderProps) => {
        const content = typeof children === 'function' ? (children as (props: typeof renderProps) => ReactNode)(renderProps) : children;
        return <span className="sidebar__menu-item-content">{content}</span>;
      }}
    </ListBox.Item>
  );
}

/* -------------------------------------------------------------------------------------------------
 * Sidebar.MenuItemContent
 * -----------------------------------------------------------------------------------------------*/

function SidebarMenuItemContent({ children, className, ...props }: ComponentPropsWithoutRef<'span'> & { children?: ReactNode; className?: string }) {
  return (
    <span {...props} className={cx('sidebar__menu-item-content', className)} data-slot="sidebar-menu-item-content">
      {children}
    </span>
  );
}

/* -------------------------------------------------------------------------------------------------
 * Sidebar.MenuIcon
 * -----------------------------------------------------------------------------------------------*/

type SidebarMenuIconProps = ComponentPropsWithoutRef<'span'> & {
  children?: ReactNode;
  className?: string;
};

function SidebarMenuIcon({ children, className, ...props }: SidebarMenuIconProps) {
  return (
    <span {...props} className={cx('sidebar__menu-icon', className)} data-sidebar="icon" data-slot="sidebar-menu-icon">
      {children}
    </span>
  );
}

/* -------------------------------------------------------------------------------------------------
 * Sidebar.MenuLabel
 * -----------------------------------------------------------------------------------------------*/

type SidebarMenuLabelProps = ComponentPropsWithoutRef<'span'> & {
  children?: ReactNode;
  className?: string;
};

function SidebarMenuLabel({ children, className, ...props }: SidebarMenuLabelProps) {
  return (
    <span {...props} className={cx('sidebar__menu-label', className)} data-sidebar="label" data-slot="sidebar-menu-label">
      <span className="sidebar__menu-label-text">{children}</span>
    </span>
  );
}

/* -------------------------------------------------------------------------------------------------
 * Sidebar.MenuChip
 * -----------------------------------------------------------------------------------------------*/

type SidebarMenuChipProps = ComponentPropsWithoutRef<'span'> & {
  children?: ReactNode;
  className?: string;
};

function SidebarMenuChip({ children, className, ...props }: SidebarMenuChipProps) {
  return (
    <span {...props} className={cx('sidebar__menu-chip', className)} data-slot="sidebar-menu-chip">
      {children}
    </span>
  );
}

/* -------------------------------------------------------------------------------------------------
 * Sidebar.MenuActions / Sidebar.MenuAction
 * -----------------------------------------------------------------------------------------------*/

type SidebarMenuActionsProps = ComponentPropsWithoutRef<'span'> & {
  children?: ReactNode;
  className?: string;
};

function SidebarMenuActions({ children, className, ...props }: SidebarMenuActionsProps) {
  return (
    <span {...props} className={cx('sidebar__menu-actions', className)} data-slot="sidebar-menu-actions">
      {children}
    </span>
  );
}

type SidebarMenuActionProps = ComponentPropsWithoutRef<'button'> & {
  children?: ReactNode;
  className?: string;
};

function SidebarMenuAction({ children, className, ...props }: SidebarMenuActionProps) {
  return (
    <button
      {...props}
      className={cx('sidebar__menu-action', className)}
      data-slot="sidebar-menu-action"
      tabIndex={-1}
      type="button"
    >
      {children}
    </button>
  );
}

/* -------------------------------------------------------------------------------------------------
 * Sidebar.MenuTrigger
 * -----------------------------------------------------------------------------------------------*/

type SidebarMenuTriggerProps = ComponentPropsWithoutRef<'button'> & {
  children?: ReactNode;
  className?: string;
};

function SidebarMenuTrigger({ children, className, ...props }: SidebarMenuTriggerProps) {
  return (
    <button
      {...props}
      className={cx('sidebar__menu-trigger', className)}
      data-slot="sidebar-menu-trigger"
      type="button"
    >
      {children}
    </button>
  );
}

/* -------------------------------------------------------------------------------------------------
 * Sidebar.MenuIndicator
 * -----------------------------------------------------------------------------------------------*/

type SidebarMenuIndicatorProps = ComponentPropsWithoutRef<'span'> & {
  children?: ReactNode;
  className?: string;
};

function SidebarMenuIndicator({ children, className, ...props }: SidebarMenuIndicatorProps) {
  return (
    <span
      aria-hidden="true"
      {...props}
      className={cx('sidebar__menu-indicator', className)}
      data-slot="sidebar-menu-indicator"
    >
      {children ?? (
        <svg fill="none" height="14" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" viewBox="0 0 24 24" width="14">
          <path d="m9 18 6-6-6-6" />
        </svg>
      )}
    </span>
  );
}

/* -------------------------------------------------------------------------------------------------
 * Sidebar.Submenu
 * -----------------------------------------------------------------------------------------------*/

type SidebarSubmenuProps = ComponentPropsWithoutRef<'div'> & {
  children?: ReactNode;
  className?: string;
};

function SidebarSubmenu({ children, className, ...props }: SidebarSubmenuProps) {
  return (
    <div {...props} className={cx('sidebar__submenu', className)} data-slot="sidebar-submenu">
      {children}
    </div>
  );
}

/* -------------------------------------------------------------------------------------------------
 * Sidebar.Separator
 * -----------------------------------------------------------------------------------------------*/

type SidebarSeparatorProps = ComponentProps<typeof Separator> & {
  className?: string;
};

function SidebarSeparator({ className, ...props }: SidebarSeparatorProps) {
  return <Separator {...props} className={cx('sidebar__separator', className)} data-slot="sidebar-separator" orientation="horizontal" />;
}

/* -------------------------------------------------------------------------------------------------
 * Sidebar.Trigger
 * -----------------------------------------------------------------------------------------------*/

type SidebarTriggerProps = ComponentProps<typeof Button> & {
  tooltip?: ReactNode;
  tooltipProps?: Record<string, unknown>;
};

function SidebarTrigger({ tooltip, tooltipProps, ...props }: SidebarTriggerProps) {
  const ctx = useSidebar();
  if (!ctx) return null;

  const button = (
    <Button
      isIconOnly
      variant="ghost"
      size="sm"
      aria-label="Toggle sidebar"
      data-slot="sidebar-trigger"
      onPress={ctx.toggleCollapsed}
      {...props}
    >
      <svg fill="none" height="18" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" viewBox="0 0 24 24" width="18">
        {ctx.isCollapsed ? (
          <path d="M3 12h18M3 6h18M3 18h18" />
        ) : (
          <>
            <path d="M3 12h18" />
            <path d="M3 6h18" />
            <path d="M3 18h18" />
            <rect height="18" rx="2" width="7" x="3" y="3" />
          </>
        )}
      </svg>
    </Button>
  );

  if (tooltip) {
    return (
      <Tooltip delay={0} {...tooltipProps}>
        <Tooltip.Trigger>{button}</Tooltip.Trigger>
        <Tooltip.Content>
          {tooltip}
        </Tooltip.Content>
      </Tooltip>
    );
  }

  return button;
}

/* -------------------------------------------------------------------------------------------------
 * Sidebar.Rail
 * -----------------------------------------------------------------------------------------------*/

type SidebarRailProps = ComponentPropsWithoutRef<'button'> & {
  className?: string;
};

function SidebarRail({ className, ...props }: SidebarRailProps) {
  const ctx = useSidebar();
  if (!ctx) return null;

  const { collapsible, side, toggleCollapsed } = ctx;

  if (collapsible === 'none') return null;

  return (
    <button
      {...props}
      aria-hidden="true"
      className={cx('sidebar__rail', className)}
      data-slot="sidebar-rail"
      tabIndex={-1}
      type="button"
      onClick={toggleCollapsed}
    />
  );
}

/* -------------------------------------------------------------------------------------------------
 * Sidebar.Tooltip
 * -----------------------------------------------------------------------------------------------*/

type SidebarTooltipProps = {
  children: ReactNode;
  content: ReactNode;
  placement?: 'top' | 'bottom' | 'left' | 'right';
  delay?: number;
  closeDelay?: number;
  className?: string;
};

function SidebarTooltip({ children, content, placement = 'right', delay, closeDelay, className }: SidebarTooltipProps) {
  const ctx = useSidebar();
  if (!ctx) return <>{children}</>;

  if (!ctx.isCollapsed) return <>{children}</>;

  return (
    <Tooltip delay={delay ?? 0} closeDelay={closeDelay}>
      <Tooltip.Trigger>{children}</Tooltip.Trigger>
      <Tooltip.Content placement={placement} className={className}>{content}</Tooltip.Content>
    </Tooltip>
  );
}

/* -------------------------------------------------------------------------------------------------
 * Sidebar.Main
 * -----------------------------------------------------------------------------------------------*/

type SidebarMainProps = ComponentPropsWithoutRef<'main'> & {
  children?: ReactNode;
  className?: string;
};

function SidebarMain({ children, className, ...props }: SidebarMainProps) {
  return (
    <main {...props} className={cx('sidebar__main', className)} data-slot="sidebar-main">
      {children}
    </main>
  );
}

/* -------------------------------------------------------------------------------------------------
 * Sidebar.Mobile
 * -----------------------------------------------------------------------------------------------*/

type SidebarMobileProps = {
  children: ReactNode;
  className?: string;
  side?: SidebarSide;
  backdrop?: 'opaque' | 'blur' | 'transparent';
};

function SidebarMobile({ children, className, side: sideProp, backdrop = 'blur' }: SidebarMobileProps) {
  const ctx = useSidebar();
  if (!ctx) throw new Error('Sidebar.Mobile must be used within a Sidebar.Provider');

  const { isMobileOpen, setMobileOpen, side: providerSide } = ctx;
  const effectiveSide = sideProp ?? providerSide;
  const direction = effectiveSide === 'right' ? 'right' : 'left';

  return (
    <Sheet isOpen={isMobileOpen} onOpenChange={setMobileOpen} placement={direction}>
      <Sheet.Backdrop variant={backdrop}>
        <Sheet.Content className={cx('sidebar__mobile-sheet', className)}>
          <Sheet.Dialog className="sidebar__mobile-dialog">
            <Sheet.CloseTrigger />
            <div className="sidebar__mobile">
              {children}
            </div>
          </Sheet.Dialog>
        </Sheet.Content>
      </Sheet.Backdrop>
    </Sheet>
  );
}

/* -------------------------------------------------------------------------------------------------
 * Exports
 * -----------------------------------------------------------------------------------------------*/

/** @deprecated Use the equivalent from `@heroui-pro/react` instead. Kept as reference; not imported anywhere. */
export const Sidebar = Object.assign(SidebarBase, {
  Provider: SidebarProvider,
  Header: SidebarHeader,
  Content: SidebarContent,
  Footer: SidebarFooter,
  Group: SidebarGroup,
  GroupLabel: SidebarGroupLabel,
  Menu: SidebarMenu,
  MenuSection: SidebarMenuSection,
  MenuHeader: SidebarMenuHeader,
  MenuItem: SidebarMenuItem,
  MenuItemContent: SidebarMenuItemContent,
  MenuIcon: SidebarMenuIcon,
  MenuLabel: SidebarMenuLabel,
  MenuChip: SidebarMenuChip,
  MenuActions: SidebarMenuActions,
  MenuAction: SidebarMenuAction,
  MenuTrigger: SidebarMenuTrigger,
  MenuIndicator: SidebarMenuIndicator,
  Submenu: SidebarSubmenu,
  Separator: SidebarSeparator,
  Trigger: SidebarTrigger,
  Rail: SidebarRail,
  Tooltip: SidebarTooltip,
  Main: SidebarMain,
  Mobile: SidebarMobile,
  Root: SidebarBase,
});

export {
  SidebarBase,
  SidebarProvider,
  SidebarHeader,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuSection,
  SidebarMenuHeader,
  SidebarMenuItem,
  SidebarMenuItemContent,
  SidebarMenuIcon,
  SidebarMenuLabel,
  SidebarMenuChip,
  SidebarMenuActions,
  SidebarMenuAction,
  SidebarMenuTrigger,
  SidebarMenuIndicator,
  SidebarSubmenu,
  SidebarSeparator,
  SidebarTrigger,
  SidebarRail,
  SidebarTooltip,
  SidebarMain,
  SidebarMobile,
};

export { useSidebar };

export type {
  SidebarSide,
  SidebarVariant,
  SidebarCollapsible,
  SidebarProviderProps,
  SidebarProviderValue,
  SidebarMenuItemProps,
};