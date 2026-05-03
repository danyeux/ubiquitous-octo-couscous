import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { requireOnboardedBusiness } from '@/lib/auth';
import { getServerT } from '@/lib/i18n-server';
import { AppShell } from '@/components/dashboard/app-shell';

export const metadata: Metadata = {
  title: 'Dashboard',
  robots: { index: false, follow: false },
};

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const user = await requireOnboardedBusiness();
  const t = await getServerT();
  const businessTimeZone = user.business.timezone;
  const currentTime = new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: businessTimeZone,
  }).format(new Date());
  const shellLabels = {
    account: t('dashboard.account'),
    currentTime,
    nav: {
      overview: t('nav.overview'),
      activity: t('nav.activity'),
      program: t('nav.program'),
      settings: t('nav.settings'),
      billing: t('nav.billing'),
    },
    openNavigation: t('dashboard.openNavigation'),
    signOut: t('dashboard.signOut'),
    timeLabel: t('dashboard.timeLabel'),
    timezoneLabel: t('dashboard.timezoneLabel'),
  };

  return (
    <AppShell
      businessId={user.business.id}
      businessName={user.business.name}
      businessLogo={user.business.logo_url}
      labels={shellLabels}
      tier={user.business.subscription_tier}
      timezone={businessTimeZone}
      userEmail={user.email}
      userName={user.full_name ?? user.business.name}
    >
      {children}
    </AppShell>
  );
}
