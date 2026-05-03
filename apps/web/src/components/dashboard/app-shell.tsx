'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import type { DashboardNavLabelKey } from '@/components/dashboard/nav-items';
import { DashboardNavbar } from '@/components/dashboard/navbar';

type DashboardShellLabels = {
  account: string;
  currentTime: string;
  nav: Record<DashboardNavLabelKey, string>;
  openNavigation: string;
  signOut: string;
  timeLabel: string;
  timezoneLabel: string;
};

type DashboardShellProps = {
  businessId: string;
  businessName: string;
  businessLogo: string | null;
  children: ReactNode;
  labels: DashboardShellLabels;
  tier: string;
  timezone: string;
  userEmail: string;
  userName: string;
};

export function AppShell({
  businessId,
  businessName,
  businessLogo,
  children,
  labels,
  tier,
  timezone,
  userEmail,
  userName,
}: DashboardShellProps) {
  const pathname = usePathname();

  return (
    <div className="flex min-h-screen flex-col">
      <DashboardNavbar
        accountLabel={labels.account}
        businessId={businessId}
        businessName={businessName}
        businessLogo={businessLogo}
        currentPath={pathname}
        currentTime={labels.currentTime}
        labels={labels.nav}
        openNavigationLabel={labels.openNavigation}
        signOutLabel={labels.signOut}
        timeLabel={labels.timeLabel}
        tier={tier}
        timezone={timezone}
        timezoneLabel={labels.timezoneLabel}
        userEmail={userEmail}
        userName={userName}
      />
      <main className="mx-auto flex min-h-0 w-full max-w-7xl flex-1 flex-col px-4 py-4 sm:px-6 sm:py-6">
        {children}
      </main>
    </div>
  );
}
