import Link from 'next/link';
import { ArrowLeft } from '@phosphor-icons/react/dist/ssr';
import { requireAuth } from '@/lib/auth';
import { getServerT } from '@/lib/i18n-server';
import { createServerClient } from '@/lib/supabase/server';
import { PressableFeedbackHighlight } from '@/components/ui/pro-pressable-feedback';
import { ActivityHistoryView } from '../../overview/activity/activity-history-view';
import { mapActivityRows, type ActivityRow } from '../../overview/activity/activity-event-mapper';
import {
  buildActivityRpcParams,
  normalizeActivityFilters,
  PAGE_SIZE,
} from '../../overview/activity/activity-query';

export default async function ActivityPage({
  searchParams,
}: {
  searchParams: Promise<{
    type?: string;
    visit?: string;
    source?: string;
    range?: string;
    q?: string;
  }>;
}) {
  const user = await requireAuth();
  const supabase = await createServerClient();
  const t = await getServerT('activity');
  const tOverview = await getServerT('overview');
  const params = await searchParams;
  const filters = normalizeActivityFilters(params);

  if (!user.business) {
    return (
      <div>
        <Link
          href="/dashboard"
          className="relative mb-6 inline-flex items-center gap-1.5 overflow-hidden rounded-lg px-2 py-1 text-sm text-muted transition-colors hover:text-foreground"
        >
          <PressableFeedbackHighlight />
          <ArrowLeft size={16} />
          {tOverview('backToOverview')}
        </Link>
        <p className="text-muted">{t('emptyDetail')}</p>
      </div>
    );
  }

  const { data: rawEvents, error } = await supabase.rpc(
    'get_paginated_activity',
    buildActivityRpcParams(user.business.id, filters, 0, PAGE_SIZE),
  );

  if (error) {
    throw new Error(`Failed to load activity: ${error.message}`);
  }

  const rows = (rawEvents ?? []) as ActivityRow[];
  const events = mapActivityRows(rows);
  const totalCount = rows[0]?.total_count ?? 0;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <Link
        href="/dashboard"
        className="relative mb-6 inline-flex items-center gap-1.5 overflow-hidden rounded-lg px-2 py-1 text-sm text-muted transition-colors hover:text-foreground"
      >
        <PressableFeedbackHighlight />
        <ArrowLeft size={16} />
        {tOverview('backToOverview')}
      </Link>

      <h1 className="mb-6 text-2xl font-bold">{t('title')}</h1>

      <div className="min-h-0 flex-1">
        <ActivityHistoryView
          initialEvents={events}
          initialTotalCount={totalCount}
          filters={filters}
        />
      </div>
    </div>
  );
}
