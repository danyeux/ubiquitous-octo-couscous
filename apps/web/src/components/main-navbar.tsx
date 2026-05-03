'use client';

import { Avatar, Button, Dropdown, Separator } from '@heroui/react';
import { Navbar } from '@heroui-pro/react';
import { Stamp } from '@phosphor-icons/react';
import { useRouter } from 'next/navigation';
import { BusinessAvatar } from '@/components/business-avatar';
import { DASHBOARD_NAV_ITEMS, type DashboardNavLabelKey } from '@/components/dashboard/nav-items';
import { LanguageSwitcher } from '@/components/language-switcher';
import { ThemeSwitcher } from '@/components/theme-switcher';
import { subdomainHostFor } from '@/lib/host';

type NavbarUser = {
  /** Required for the business-identity avatar; omit for users with no business yet (pre-onboarding marketing surface). */
  businessId?: string | null;
  businessName?: string | null;
  /** `null` → BusinessAvatar falls back to deterministic initials. */
  businessLogo?: string | null;
  email: string;
  name?: string | null;
  tier?: string | null;
};

type AccountMenuLabels = {
  account: string;
  dashboard: string;
  signOut: string;
};

type MarketingNavbarProps = {
  variant: 'marketing';
  host: string;
  user?: NavbarUser | null;
};

type DashboardNavbarProps = {
  accountLabel: string;
  businessId: string;
  businessName: string;
  businessLogo: string | null;
  currentPath: string;
  currentTime: string;
  openNavigationLabel: string;
  signOutLabel: string;
  timeLabel: string;
  timezone: string;
  timezoneLabel: string;
  tier: string;
  userEmail: string;
  userName: string;
  variant: 'dashboard';
  navLabels: Record<DashboardNavLabelKey, string>;
};

type MainNavbarProps = MarketingNavbarProps | DashboardNavbarProps;

const MARKETING_NAV_ITEMS = [
  { href: '/#product', label: 'Product' },
  { href: '/#how-it-works', label: 'How it works' },
  { href: '/#pricing', label: 'Pricing' },
] as const;

function getInitials(name: string | null | undefined, email: string) {
  const source = name?.trim() || email.split('@')[0] || 'BC';
  const parts = source.split(/[\s._-]+/).filter(Boolean);
  const initials = parts
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');

  return initials || 'BC';
}

/**
 * Account-menu trigger image: business logo when the user owns a business,
 * deterministic email-initials Avatar otherwise (pre-onboarding marketing
 * surface). This is the only place email-derived initials still render —
 * everywhere inside the dashboard goes through `<BusinessAvatar>`.
 */
function AccountMenuTrigger({ user, size = 32 }: { user: NavbarUser; size?: number }) {
  if (user.businessId && user.businessName) {
    return (
      <BusinessAvatar
        business={{ id: user.businessId, name: user.businessName, logo_url: user.businessLogo ?? null }}
        size={size}
      />
    );
  }
  const displayName = user.name?.trim() || user.email;
  const initials = getInitials(displayName, user.email);
  return (
    <Avatar style={{ width: size, height: size }} color="accent" variant="soft">
      <Avatar.Fallback className="text-xs font-semibold">{initials}</Avatar.Fallback>
    </Avatar>
  );
}

/**
 * Navbar brand mark.
 *
 * - Marketing surface (no business in scope): the BonusCard product brand —
 *   stamp icon + "BonusCard" wordmark.
 * - Dashboard surface (business in scope): the **business identity** —
 *   `<BusinessAvatar>` + business name. The user is "in" their business when
 *   on /dashboard, so the primary identity is theirs, not the platform's.
 */
function Brand({
  business,
  href = '/',
}: {
  business?: { id: string; name: string; logo_url: string | null } | null;
  href?: string;
}) {
  if (business) {
    return (
      <Navbar.Brand className="min-w-0">
        <a className="flex min-w-0 items-center gap-2 text-foreground" href={href}>
          <BusinessAvatar business={business} size={32} />
          <span className="truncate text-base font-semibold tracking-tight">{business.name}</span>
        </a>
      </Navbar.Brand>
    );
  }

  return (
    <Navbar.Brand className="min-w-0">
      <a className="flex min-w-0 items-center gap-2 text-foreground" href={href}>
        <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-foreground text-background shadow-sm">
          <Stamp aria-hidden="true" className="size-4" weight="bold" />
        </span>
        <span className="truncate text-base font-bold tracking-tight">BonusCard</span>
      </a>
    </Navbar.Brand>
  );
}

function AccountMenu({
  dashboardHref = '/dashboard',
  labels,
  logoutAction = '/logout',
  showDashboardLink,
  user,
}: {
  dashboardHref?: string;
  labels: AccountMenuLabels;
  logoutAction?: string;
  showDashboardLink?: boolean;
  user: NavbarUser;
}) {
  const displayName = user.name?.trim() || user.email;

  return (
    <Dropdown>
      <Button isIconOnly aria-label={labels.account} className="rounded-full" variant="ghost">
        <AccountMenuTrigger user={user} size={32} />
      </Button>
      <Dropdown.Popover className="min-w-[240px]" placement="bottom end">
        <div className="p-2">
          <div className="flex items-center gap-3 px-2 py-2">
            <AccountMenuTrigger user={user} size={36} />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-foreground">
                {user.businessName ?? displayName}
              </p>
              <p className="truncate text-xs text-muted">{user.email}</p>
              {user.tier ? <p className="truncate text-xs text-muted">{user.tier}</p> : null}
            </div>
          </div>

          <Separator className="my-1" />

          {showDashboardLink ? (
            <a
              className="flex min-h-9 items-center rounded-lg px-2.5 py-2 text-sm font-medium text-foreground transition-colors hover:bg-default"
              href={dashboardHref}
            >
              {labels.dashboard}
            </a>
          ) : null}

          <form action={logoutAction} method="POST">
            <button
              className="flex min-h-9 w-full items-center rounded-lg px-2.5 py-2 text-left text-sm font-medium text-danger transition-colors hover:bg-danger/10"
              type="submit"
            >
              {labels.signOut}
            </button>
          </form>
        </div>
      </Dropdown.Popover>
    </Dropdown>
  );
}

function TimezoneSummary({
  currentTime,
  timeLabel,
  timezone,
  timezoneLabel,
}: {
  currentTime: string;
  timeLabel: string;
  timezone: string;
  timezoneLabel: string;
}) {
  return (
    <div
      aria-label={`${timeLabel}: ${currentTime}. ${timezoneLabel}: ${timezone}`}
      className="hidden max-w-[240px] items-center truncate rounded-full bg-default px-3 py-1.5 text-xs font-medium text-muted md:flex"
    >
      <span className="truncate">
        <span className="text-foreground tabular-nums">{currentTime}</span> / {timezone}
      </span>
    </div>
  );
}

function isDashboardItemCurrent(pathname: string, href: string) {
  if (href === '/dashboard') return pathname === '/dashboard';

  return pathname === href || pathname.startsWith(`${href}/`);
}

function appUrl(host: string, path: string): string {
  const target = subdomainHostFor(host, 'app');
  const hostWithoutPort = host.split(':', 1)[0]?.toLowerCase();
  const isLocalHost =
    hostWithoutPort === 'localhost' ||
    hostWithoutPort === 'lvh.me' ||
    Boolean(hostWithoutPort?.endsWith('.lvh.me'));
  const protocol = isLocalHost ? 'http' : 'https';
  return `${protocol}://${target}${path}`;
}

function MarketingNavbar({ host, user }: MarketingNavbarProps) {
  const loginHref = appUrl(host, '/login');
  const registerHref = appUrl(host, '/register');
  const dashboardHref = appUrl(host, '/dashboard');

  const accountLabels = {
    account: 'Account menu',
    dashboard: 'Dashboard',
    signOut: 'Sign out',
  };

  return (
    <Navbar
      className="border-b border-separator/80 bg-background/90 backdrop-blur"
      maxWidth="full"
      position="sticky"
    >
      <Navbar.Header className="mx-auto w-full max-w-7xl px-4 sm:px-6">
        <Brand
          business={
            user?.businessId && user.businessName
              ? {
                  id: user.businessId,
                  name: user.businessName,
                  logo_url: user.businessLogo ?? null,
                }
              : null
          }
        />

        <Navbar.Content className="hidden md:flex">
          {MARKETING_NAV_ITEMS.map((item) => (
            <Navbar.Item key={item.href} href={item.href}>
              {item.label}
            </Navbar.Item>
          ))}
        </Navbar.Content>

        <Navbar.Spacer />

        <Navbar.Content className="hidden sm:flex">
          {user ? (
            <a className="button button--secondary button--sm" href={dashboardHref}>
              Dashboard
            </a>
          ) : (
            <>
              <Navbar.Item href={loginHref}>Log in</Navbar.Item>
              <a className="button button--primary button--sm" href={registerHref}>
                Try for free
              </a>
            </>
          )}
        </Navbar.Content>

        {user ? (
          <AccountMenu
            dashboardHref={dashboardHref}
            labels={accountLabels}
            logoutAction={appUrl(host, '/logout')}
            showDashboardLink
            user={user}
          />
        ) : null}
        <Navbar.MenuToggle aria-label="Open navigation" className="md:hidden" />
      </Navbar.Header>

      <Navbar.Menu>
        {MARKETING_NAV_ITEMS.map((item) => (
          <Navbar.MenuItem key={item.href} href={item.href}>
            {item.label}
          </Navbar.MenuItem>
        ))}
        {user ? (
          <Navbar.MenuItem href={dashboardHref}>Dashboard</Navbar.MenuItem>
        ) : (
          <>
            <Navbar.MenuItem href={loginHref}>Log in</Navbar.MenuItem>
            <Navbar.MenuItem href={registerHref}>Try for free</Navbar.MenuItem>
          </>
        )}
      </Navbar.Menu>
    </Navbar>
  );
}

function DashboardNavbar(props: DashboardNavbarProps) {
  const router = useRouter();
  const user: NavbarUser = {
    businessId: props.businessId,
    businessName: props.businessName,
    businessLogo: props.businessLogo,
    email: props.userEmail,
    name: props.userName,
    tier: props.tier,
  };
  const accountLabels = {
    account: props.accountLabel,
    dashboard: props.navLabels.overview,
    signOut: props.signOutLabel,
  };

  return (
    <Navbar
      className="border-b border-separator/80 bg-background/95 backdrop-blur"
      maxWidth="full"
      navigate={router.push}
      position="sticky"
    >
      <Navbar.Header className="mx-auto w-full max-w-7xl px-4 sm:px-6">
        <Brand
          href="/dashboard"
          business={{
            id: props.businessId,
            name: props.businessName,
            logo_url: props.businessLogo,
          }}
        />

        <Navbar.Content className="hidden lg:flex">
          {DASHBOARD_NAV_ITEMS.map((item) => {
            const isCurrent = isDashboardItemCurrent(props.currentPath, item.href);

            return (
              <Navbar.Item key={item.href} href={item.href} isCurrent={isCurrent}>
                <item.Icon aria-hidden="true" className="size-4" />
                {props.navLabels[item.labelKey]}
              </Navbar.Item>
            );
          })}
        </Navbar.Content>

        <Navbar.Spacer />

        <TimezoneSummary
          currentTime={props.currentTime}
          timeLabel={props.timeLabel}
          timezone={props.timezone}
          timezoneLabel={props.timezoneLabel}
        />
        <div className="hidden items-center gap-2 sm:flex">
          <LanguageSwitcher />
          <ThemeSwitcher />
        </div>
        <AccountMenu labels={accountLabels} user={user} />
        <Navbar.MenuToggle aria-label={props.openNavigationLabel} className="lg:hidden" />
      </Navbar.Header>

      <Navbar.Menu>
        {DASHBOARD_NAV_ITEMS.map((item) => {
          const isCurrent = isDashboardItemCurrent(props.currentPath, item.href);

          return (
            <Navbar.MenuItem key={item.href} href={item.href} isCurrent={isCurrent}>
              <item.Icon aria-hidden="true" className="size-4" />
              {props.navLabels[item.labelKey]}
            </Navbar.MenuItem>
          );
        })}
        <div className="mt-2 rounded-xl bg-default px-3 py-2 text-sm font-medium text-muted">
          <span className="text-foreground tabular-nums">{props.currentTime}</span> / {props.timezone}
        </div>
        <div className="mt-2 flex items-center gap-2 sm:hidden">
          <LanguageSwitcher />
          <ThemeSwitcher />
        </div>
      </Navbar.Menu>
    </Navbar>
  );
}

export function MainNavbar(props: MainNavbarProps) {
  if (props.variant === 'marketing') return <MarketingNavbar {...props} />;

  return <DashboardNavbar {...props} />;
}
