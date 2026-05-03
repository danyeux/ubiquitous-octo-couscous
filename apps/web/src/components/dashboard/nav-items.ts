import { CircleHalf, CreditCard, Gear, List, Stamp, type Icon } from '@phosphor-icons/react';

export type DashboardNavLabelKey = 'overview' | 'activity' | 'program' | 'settings' | 'billing';

export type DashboardNavDefinition = {
  href: string;
  labelKey: DashboardNavLabelKey;
  Icon: Icon;
};

export const DASHBOARD_NAV_ITEMS: DashboardNavDefinition[] = [
  { href: '/dashboard', labelKey: 'overview', Icon: CircleHalf },
  { href: '/dashboard/activity', labelKey: 'activity', Icon: List },
  { href: '/dashboard/program', labelKey: 'program', Icon: Stamp },
  { href: '/settings', labelKey: 'settings', Icon: Gear },
  { href: '/billing', labelKey: 'billing', Icon: CreditCard },
];
