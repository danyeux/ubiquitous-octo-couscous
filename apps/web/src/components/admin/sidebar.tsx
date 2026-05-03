'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Chip } from '@heroui/react';
import {
  CircleHalf,
  Buildings,
  UsersThree,
  ChartBar,
  Gear,
  type Icon,
} from '@phosphor-icons/react';
import { PressableFeedback } from '@heroui-pro/react';

type NavItem = {
  href: string;
  label: string;
  Icon: Icon;
};

const NAV_ITEMS: NavItem[] = [
  { href: '/admin', label: 'Overview', Icon: CircleHalf },
  { href: '/admin/businesses', label: 'Businesses', Icon: Buildings },
  { href: '/admin/users', label: 'Users', Icon: UsersThree },
  { href: '/admin/stats', label: 'Stats', Icon: ChartBar },
  { href: '/admin/settings', label: 'Settings', Icon: Gear },
];

export function AdminSidebar({ email }: { email: string }) {
  const pathname = usePathname();

  return (
    <aside className="w-56 border-r border-separator bg-surface flex flex-col h-full">
      <div className="p-4 border-b border-separator">
        <p className="font-semibold text-sm">BonusCard</p>
        <Chip color="danger" size="sm" variant="soft" className="mt-1">Admin</Chip>
      </div>

      <nav className="flex-1 p-2">
        {NAV_ITEMS.map((item) => {
          const isActive = item.href === '/admin' ? pathname === '/admin' : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`relative flex items-center gap-2 overflow-hidden rounded-lg px-3 py-2 text-sm transition-colors ${
                isActive ? 'bg-danger-soft text-danger font-medium' : 'text-muted hover:bg-surface'
              }`}
            >
              <PressableFeedback.Highlight />
              <item.Icon size={18} />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-separator">
        <p className="text-xs text-muted truncate">{email}</p>
        <Link href="/dashboard" className="text-xs text-accent hover:underline mt-1 block">
          Back to Dashboard
        </Link>
      </div>
    </aside>
  );
}
