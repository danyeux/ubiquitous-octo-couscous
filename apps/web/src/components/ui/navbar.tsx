'use client';

import type { ComponentProps, ComponentPropsWithoutRef, ReactNode } from 'react';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Button, Separator, Tooltip } from '@heroui/react';

type NavbarPosition = 'sticky' | 'static' | 'floating';
type NavbarMaxWidth = 'sm' | 'md' | 'lg' | 'xl' | '2xl' | 'full';
type NavbarSize = 'sm' | 'md' | 'lg';

type NavbarContextValue = {
  navigate: ((href: string) => void) | null;
  maxWidth: NavbarMaxWidth;
  size: NavbarSize;
  menuOpen: boolean;
  setMenuOpen: (open: boolean) => void;
};

const NavbarContext = createContext<NavbarContextValue>({
  navigate: null,
  maxWidth: 'lg',
  size: 'md',
  menuOpen: false,
  setMenuOpen: () => {},
});

function useNavbar() {
  return useContext(NavbarContext);
}

function cx(...classes: Array<string | undefined | false>) {
  return classes.filter(Boolean).join(' ');
}

type NavbarRootProps = ComponentPropsWithoutRef<'nav'> & {
  children?: ReactNode;
  className?: string;
  maxWidth?: NavbarMaxWidth;
  position?: NavbarPosition;
  shouldBlockScroll?: boolean;
  size?: NavbarSize;
  navigate?: (href: string) => void;
};

function NavbarRoot({
  children,
  className,
  maxWidth = 'lg',
  position = 'sticky',
  shouldBlockScroll = true,
  size = 'md',
  navigate: navigateProp,
  ...props
}: NavbarRootProps) {
  const [isHidden, setIsHidden] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const lastScrollY = useRef(0);
  const ticking = useRef(false);

  useEffect(() => {
    if (position !== 'sticky') return;

    function handleScroll() {
      if (ticking.current) return;
      ticking.current = true;
      requestAnimationFrame(() => {
        const currentY = window.scrollY;
        const prevY = lastScrollY.current;
        if (currentY > prevY && currentY > 64) {
          setIsHidden(true);
          setMenuOpen(false);
        } else {
          setIsHidden(false);
        }
        lastScrollY.current = currentY;
        ticking.current = false;
      });
    }

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [position]);

  useEffect(() => {
    if (!shouldBlockScroll) return;
    if (menuOpen) {
      const scrollY = window.scrollY;
      document.body.style.position = 'fixed';
      document.body.style.top = `-${scrollY}px`;
      document.body.style.left = '0';
      document.body.style.right = '0';
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.position = '';
        document.body.style.top = '';
        document.body.style.left = '';
        document.body.style.right = '';
        document.body.style.overflow = '';
        window.scrollTo(0, scrollY);
      };
    }
  }, [menuOpen, shouldBlockScroll]);

  const positionClass =
    position === 'floating'
      ? 'navbar--floating'
      : position === 'static'
        ? 'navbar--static'
        : 'navbar--sticky';

  const navigateMemo = useCallback(
    (href: string) => {
      navigateProp?.(href);
    },
    [navigateProp],
  );

  const contextValue = useMemo<NavbarContextValue>(
    () => ({
      navigate: navigateProp ? navigateMemo : null,
      maxWidth,
      size,
      menuOpen,
      setMenuOpen,
    }),
    [navigateProp, navigateMemo, maxWidth, size, menuOpen],
  );

  return (
    <NavbarContext.Provider value={contextValue}>
      <nav
        {...props}
        className={cx('navbar', positionClass, className)}
        data-hidden={position === 'sticky' && isHidden ? 'true' : undefined}
        data-menu-open={menuOpen ? 'true' : undefined}
        data-slot="navbar"
        role="navigation"
      >
        {children}
      </nav>
    </NavbarContext.Provider>
  );
}

type NavbarHeaderProps = ComponentPropsWithoutRef<'div'> & {
  children?: ReactNode;
  className?: string;
};

function NavbarHeader({ children, className, ...props }: NavbarHeaderProps) {
  const { maxWidth, size } = useContext(NavbarContext);
  const maxWidthClass = `navbar__header--max-${maxWidth}`;
  const sizeClass = size !== 'md' ? `navbar__header--${size}` : undefined;

  return (
    <div {...props} className={cx('navbar__header', maxWidthClass, sizeClass, className)} data-slot="navbar-header">
      {children}
    </div>
  );
}

type NavbarBrandProps = ComponentPropsWithoutRef<'div'> & {
  children?: ReactNode;
  className?: string;
};

function NavbarBrand({ children, className, ...props }: NavbarBrandProps) {
  return (
    <div {...props} className={cx('navbar__brand', className)} data-slot="navbar-brand">
      {children}
    </div>
  );
}

type NavbarContentProps = ComponentPropsWithoutRef<'div'> & {
  children?: ReactNode;
  className?: string;
};

function NavbarContent({ children, className, ...props }: NavbarContentProps) {
  return (
    <div {...props} className={cx('navbar__content', className)} data-slot="navbar-content">
      {children}
    </div>
  );
}

type NavbarItemProps = ComponentPropsWithoutRef<'a'> & {
  children?: ReactNode;
  className?: string;
  href?: string;
  isCurrent?: boolean;
  size?: NavbarSize;
};

function NavbarItem({
  children,
  className,
  href,
  isCurrent,
  size: sizeProp,
  ...props
}: NavbarItemProps) {
  const ctx = useContext(NavbarContext);
  const sizeClass = sizeProp ? `navbar__item--${sizeProp}` : undefined;

  const handleClick = useCallback(
    (e: React.MouseEvent<HTMLAnchorElement>) => {
      if (href && ctx?.navigate) {
        e.preventDefault();
        ctx.navigate(href);
      }
    },
    [href, ctx],
  );

  if (href) {
    return (
      <a
        {...props}
        className={cx('navbar__item', sizeClass, className)}
        data-current={isCurrent ? 'true' : undefined}
        data-slot="navbar-item"
        href={href}
        onClick={handleClick}
      >
        {children}
      </a>
    );
  }

  return (
    <span
      {...(props as Record<string, unknown>)}
      className={cx('navbar__item', sizeClass, className)}
      data-current={isCurrent ? 'true' : undefined}
      data-slot="navbar-item"
    >
      {children}
    </span>
  );
}

type NavbarLabelProps = ComponentPropsWithoutRef<'span'> & {
  children?: ReactNode;
  className?: string;
};

function NavbarLabel({ children, className, ...props }: NavbarLabelProps) {
  return (
    <span {...props} className={cx('navbar__label', className)} data-slot="navbar-label">
      {children}
    </span>
  );
}

type NavbarSpacerProps = ComponentPropsWithoutRef<'div'> & {
  className?: string;
};

function NavbarSpacer({ className, ...props }: NavbarSpacerProps) {
  return <div {...props} className={cx('navbar__spacer', className)} data-slot="navbar-spacer" />;
}

type NavbarSeparatorProps = ComponentProps<typeof Separator> & {
  className?: string;
};

function NavbarSeparator({ className, ...props }: NavbarSeparatorProps) {
  return (
    <Separator
      {...props}
      className={cx('navbar__separator', className)}
      data-slot="navbar-separator"
      orientation="vertical"
    />
  );
}

type NavbarMenuToggleProps = ComponentPropsWithoutRef<typeof Button> & {
  children?: ReactNode;
  className?: string;
  size?: NavbarSize;
};

function NavbarMenuToggle({ children, className, size: sizeProp = 'md', ...props }: NavbarMenuToggleProps) {
  const { menuOpen, setMenuOpen } = useContext(NavbarContext);
  const sizeClass = `navbar__menu-toggle--${sizeProp}`;

  return (
    <Button
      isIconOnly
      variant="ghost"
      aria-label="Open menu"
      aria-expanded={menuOpen}
      className={cx('navbar__menu-toggle', sizeClass, className)}
      data-selected={menuOpen ? 'true' : undefined}
      data-slot="navbar-menu-toggle"
      onPress={() => setMenuOpen(!menuOpen)}
      {...props}
    >
      {children ?? <span className="navbar__menu-toggle-icon" />}
    </Button>
  );
}

type NavbarMenuProps = ComponentPropsWithoutRef<'div'> & {
  children?: ReactNode;
  className?: string;
};

function NavbarMenu({ children, className, ...props }: NavbarMenuProps) {
  const { menuOpen, setMenuOpen, navigate } = useContext(NavbarContext);

  useEffect(() => {
    if (!menuOpen) return;
    function handleEscape(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setMenuOpen(false);
      }
    }
    function handleClickOutside(e: MouseEvent) {
      const menu = document.querySelector('[data-navbar-menu]');
      if (menu && !menu.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener('keydown', handleEscape);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('keydown', handleEscape);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [menuOpen, setMenuOpen]);

  if (!menuOpen) return null;

  return (
    <div {...props} className={cx('navbar__menu', className)} data-navbar-menu="" data-slot="navbar-menu">
      {typeof children === 'function'
        ? (children as (props: { close: () => void }) => ReactNode)({ close: () => setMenuOpen(false) })
        : children}
    </div>
  );
}

type NavbarMenuItemProps = ComponentPropsWithoutRef<'a'> & {
  children?: ReactNode;
  className?: string;
  href?: string;
  isCurrent?: boolean;
  size?: NavbarSize;
};

function NavbarMenuItem({
  children,
  className,
  href,
  isCurrent,
  size: sizeProp,
  ...props
}: NavbarMenuItemProps) {
  const { navigate, setMenuOpen } = useContext(NavbarContext);
  const sizeClass = sizeProp ? `navbar__menu-item--${sizeProp}` : undefined;

  const handleClick = useCallback(
    (e: React.MouseEvent<HTMLAnchorElement>) => {
      if (href && navigate) {
        e.preventDefault();
        navigate(href);
      }
      setMenuOpen(false);
    },
    [href, navigate, setMenuOpen],
  );

  if (href) {
    return (
      <a
        {...props}
        className={cx('navbar__menu-item', sizeClass, className)}
        data-current={isCurrent ? 'true' : undefined}
        data-slot="navbar-menu-item"
        href={href}
        onClick={handleClick}
      >
        {children}
      </a>
    );
  }

  return (
    <div
      {...(props as Record<string, unknown>)}
      className={cx('navbar__menu-item', sizeClass, className)}
      data-current={isCurrent ? 'true' : undefined}
      data-slot="navbar-menu-item"
    >
      {children}
    </div>
  );
}

/** @deprecated Use the equivalent from `@heroui-pro/react` instead. Kept as reference; not imported anywhere. */
export const Navbar = Object.assign(NavbarRoot, {
  Header: NavbarHeader,
  Brand: NavbarBrand,
  Content: NavbarContent,
  Item: NavbarItem,
  Label: NavbarLabel,
  Spacer: NavbarSpacer,
  Separator: NavbarSeparator,
  MenuToggle: NavbarMenuToggle,
  Menu: NavbarMenu,
  MenuItem: NavbarMenuItem,
  Root: NavbarRoot,
});

export {
  NavbarRoot,
  NavbarHeader,
  NavbarBrand,
  NavbarContent,
  NavbarItem,
  NavbarLabel,
  NavbarSpacer,
  NavbarSeparator,
  NavbarMenuToggle,
  NavbarMenu,
  NavbarMenuItem,
  useNavbar,
};

export type {
  NavbarPosition,
  NavbarMaxWidth,
  NavbarSize,
  NavbarRootProps,
};