'use client';

import { useT } from '@/lib/i18n';
import { Widget } from '@heroui-pro/react';
import type { ActivityEvent } from './activity/activity-types';
import { RecentStampsTable } from './recent-stamps-table';

interface RecentStampsProps {
  events: ActivityEvent[];
}

export function RecentStamps({ events }: RecentStampsProps) {
  const { t } = useT('overview');

  return (
    <Widget>
      <Widget.Header>
        <Widget.Title>{t('recentStamps')}</Widget.Title>
      </Widget.Header>
      <Widget.Content className="flex-1 p-0">
        <RecentStampsTable
          events={events}
          emptyMessage={t('noRecentStamps')}
          ariaLabel={t('recentStamps')}
        />
      </Widget.Content>
    </Widget>
  );
}
