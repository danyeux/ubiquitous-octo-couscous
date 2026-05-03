import type { ReactNode } from 'react';
import { headers } from 'next/headers';
import { MainNavbar } from '@/components/main-navbar';
import { getUser } from '@/lib/auth';

export default async function MarketingLayout({ children }: { children: ReactNode }) {
  const [user, headerStore] = await Promise.all([getUser(), headers()]);
  const host = headerStore.get('host') ?? '';

  return (
    <div className="min-h-screen flex flex-col">
      <MainNavbar
        host={host}
        user={
          user
            ? {
                businessId: user.business?.id ?? null,
                businessName: user.business?.name ?? null,
                businessLogo: user.business?.logo_url ?? null,
                email: user.email,
                name: user.full_name ?? user.business?.name ?? user.email,
                tier: user.business?.subscription_tier ?? null,
              }
            : null
        }
        variant="marketing"
      />
      <main className="flex-1">{children}</main>
      <footer className="border-t border-separator px-6 py-4 text-sm text-muted text-center">
        &copy; {new Date().getFullYear()} BonusCard
      </footer>
    </div>
  );
}
