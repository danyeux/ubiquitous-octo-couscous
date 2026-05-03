'use client';

import { MainNavbar } from '@/components/main-navbar';
import type { DashboardNavLabelKey } from '@/components/dashboard/nav-items';

type DashboardNavbarProps = {
  accountLabel: string;
  businessId: string;
  businessName: string;
  businessLogo: string | null;
  currentPath: string;
  currentTime: string;
  labels: Record<DashboardNavLabelKey, string>;
  openNavigationLabel: string;
  signOutLabel: string;
  timeLabel: string;
  tier: string;
  timezone: string;
  timezoneLabel: string;
  userEmail: string;
  userName: string;
};

export function DashboardNavbar({
  accountLabel,
  businessId,
  businessName,
  businessLogo,
  currentPath,
  currentTime,
  labels,
  openNavigationLabel,
  signOutLabel,
  timeLabel,
  tier,
  timezone,
  timezoneLabel,
  userEmail,
  userName,
}: DashboardNavbarProps) {
  return (
    <MainNavbar
      accountLabel={accountLabel}
      businessId={businessId}
      businessName={businessName}
      businessLogo={businessLogo}
      currentPath={currentPath}
      currentTime={currentTime}
      navLabels={labels}
      openNavigationLabel={openNavigationLabel}
      signOutLabel={signOutLabel}
      timeLabel={timeLabel}
      tier={tier}
      timezone={timezone}
      timezoneLabel={timezoneLabel}
      userEmail={userEmail}
      userName={userName}
      variant="dashboard"
    />
  );
}
