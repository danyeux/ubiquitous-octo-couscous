'use client';

import { Sidebar } from '@heroui-pro/react';
import { Stamp } from '@phosphor-icons/react';
import { DASHBOARD_NAV_ITEMS, type DashboardNavLabelKey } from '@/components/dashboard/nav-items';

type DashboardSidebarProps = {
  businessName: string;
  currentPath: string;
  labels: Record<DashboardNavLabelKey, string>;
  navigationLabel: string;
  tier: string;
  userEmail: string;
  userName: string;
};

function SidebarContents({
  businessName,
  currentPath,
  labels,
  navigationLabel,
  tier,
}: DashboardSidebarProps) {
  return (
    <>
      <Sidebar.Header>
        <div className="flex items-center gap-3 px-1 py-2">
          <div className="bg-foreground flex size-8 shrink-0 items-center justify-center rounded-lg">
            <Stamp aria-hidden="true" className="text-background size-4" weight="bold" />
          </div>
          <div className="flex min-w-0 flex-col" data-sidebar="label">
            <span className="text-foreground truncate text-sm font-semibold leading-tight">{businessName}</span>
            <span className="text-muted truncate text-xs leading-tight">{tier}</span>
          </div>
        </div>
      </Sidebar.Header>
      <Sidebar.Content>
        <Sidebar.Group>
          <Sidebar.Menu aria-label={navigationLabel}>
            {DASHBOARD_NAV_ITEMS.map((item) => {
              const isCurrent =
                currentPath === item.href ||
                (item.href === '/dashboard'
                  ? currentPath.startsWith('/dashboard/')
                  : currentPath.startsWith(`${item.href}/`));

              return (
                <Sidebar.MenuItem
                  key={item.href}
                  href={item.href}
                  isCurrent={isCurrent}
                  textValue={labels[item.labelKey]}
                >
                  <Sidebar.MenuIcon>
                    <item.Icon className="size-4" />
                  </Sidebar.MenuIcon>
                  <Sidebar.MenuLabel>{labels[item.labelKey]}</Sidebar.MenuLabel>
                </Sidebar.MenuItem>
              );
            })}
          </Sidebar.Menu>
        </Sidebar.Group>
      </Sidebar.Content>
    </>
  );
}

export function DashboardSidebar(props: DashboardSidebarProps) {
  return (
    <>
      <Sidebar>
        <SidebarContents {...props} />
      </Sidebar>
      <Sidebar.Mobile>
        <SidebarContents {...props} />
      </Sidebar.Mobile>
    </>
  );
}
