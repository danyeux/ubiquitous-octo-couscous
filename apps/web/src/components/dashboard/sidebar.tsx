'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Button, Chip, Drawer } from '@heroui/react';
import {
  CircleHalf,
  Gear,
  CreditCard,
  List,
  type Icon,
} from '@phosphor-icons/react';
import { PressableFeedback } from '@heroui-pro/react';
import { BusinessAvatar } from '@/components/business-avatar';

type NavItem = {
  href: string;
  labelKey: string;
  Icon: Icon;
};

const NAV_ITEMS: NavItem[] = [
  { href: '/dashboard', labelKey: 'overview', Icon: CircleHalf },
  { href: '/settings', labelKey: 'settings', Icon: Gear },
  { href: '/billing', labelKey: 'billing', Icon: CreditCard },
];

type SidebarProps = {
  businessId: string;
  businessName: string;
  businessLogo: string | null;
  labels: {
    dashboardTitle: string;
    nav: Record<string, string>;
    openNavigation: string;
  };
  tier: string;
  mode?: 'desktop' | 'mobile';
};

function getPageTitle(pathname: string, labels: SidebarProps['labels']) {
  const match = NAV_ITEMS.find(
    (item) => pathname === item.href || pathname.startsWith(`${item.href}/`),
  );
  if (match) return labels.nav[match.labelKey] ?? labels.dashboardTitle;
  return labels.dashboardTitle;
}

function NavLinks({
  labels,
  pathname,
  onNavigate,
}: {
  labels: SidebarProps['labels'];
  pathname: string;
  onNavigate?: () => void;
}) {
  return (
    <nav className="flex-1 p-2">
      {NAV_ITEMS.map((item) => {
        const isActive = pathname === item.href || pathname.startsWith(item.href + '/');
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={`relative flex min-h-11 items-center gap-3 overflow-hidden rounded-lg px-3 py-2 text-sm transition-colors ${
              isActive ? 'bg-accent-soft text-accent font-medium' : 'text-muted hover:bg-surface'
            }`}
          >
            <PressableFeedback.Highlight />
            <item.Icon size={18} />
            {labels.nav[item.labelKey] ?? item.labelKey}
          </Link>
        );
      })}
    </nav>
  );
}

export function CurrentPageTitle({ labels }: Pick<SidebarProps, 'labels'>) {
  const pathname = usePathname();

  return <h1 className="text-sm font-medium text-foreground">{getPageTitle(pathname, labels)}</h1>;
}

export function Sidebar({ businessId, businessName, businessLogo, labels, tier, mode = 'desktop' }: SidebarProps) {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const business = { id: businessId, name: businessName, logo_url: businessLogo };

  useEffect(() => {
    setIsOpen(false);
  }, [pathname]);

  if (mode === 'mobile') {
    return (
      <Drawer>
        <Button
          variant="ghost"
          aria-label={labels.openNavigation}
          onPress={() => setIsOpen(true)}
          className="p-2 lg:hidden"
        >
          <List size={20} />
        </Button>

        <Drawer.Backdrop isOpen={isOpen} onOpenChange={setIsOpen}>
          <Drawer.Content placement="left" className="max-w-[85vw]">
            <Drawer.Dialog>
              <Drawer.CloseTrigger />
              <Drawer.Header>
                <div className="flex items-center gap-3 min-w-0">
                  <BusinessAvatar business={business} size={32} />
                  <Drawer.Heading className="truncate">{businessName}</Drawer.Heading>
                </div>
              </Drawer.Header>
              <Drawer.Body className="px-0 pb-4 pt-2">
                <div className="px-6 mb-2">
                  <Chip color="accent" size="sm" variant="soft">
                    {tier}
                  </Chip>
                </div>
                <NavLinks labels={labels} pathname={pathname} onNavigate={() => setIsOpen(false)} />
              </Drawer.Body>
            </Drawer.Dialog>
          </Drawer.Content>
        </Drawer.Backdrop>
      </Drawer>
    );
  }

  return (
    <aside className="hidden h-full w-56 flex-col border-r border-separator bg-surface lg:flex">
      <div className="p-4 border-b border-separator">
        <div className="flex items-center gap-3 min-w-0">
          <BusinessAvatar business={business} size={32} />
          <p className="font-semibold text-sm truncate">{businessName}</p>
        </div>
        <Chip color="accent" size="sm" variant="soft" className="mt-2">
          {tier}
        </Chip>
      </div>

      <NavLinks labels={labels} pathname={pathname} />
    </aside>
  );
}
