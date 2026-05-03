import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { requireAdmin } from '@/lib/auth';

export const metadata: Metadata = {
  title: 'Admin',
  robots: { index: false, follow: false },
};
import { AdminSidebar } from '@/components/admin/sidebar';

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const user = await requireAdmin();

  return (
    <div className="h-screen flex">
      <AdminSidebar email={user.email} />
      <div className="flex-1 flex flex-col overflow-hidden">
        <header className="h-14 border-b border-separator px-6 flex items-center justify-between shrink-0">
          <h1 className="text-sm font-medium text-danger">Admin Panel</h1>
          <div className="flex items-center gap-3">
            <span className="text-sm text-muted">{user.email}</span>
            <form action="/logout" method="POST">
              <button type="submit" className="text-sm text-muted hover:text-foreground">
                Sign Out
              </button>
            </form>
          </div>
        </header>
        <main className="flex-1 overflow-y-auto p-6">{children}</main>
      </div>
    </div>
  );
}
