import { requireAuth } from '@/lib/auth';
import { getServerT } from '@/lib/i18n-server';
import { createServerClient } from '@/lib/supabase/server';
import { MetricCards } from '../overview/metric-cards';
import { ActivityGrid } from '../overview/activity-grid';
import { RecentStamps } from '../overview/recent-stamps';
import { ProgramWidget } from '../overview/program-widget';
import { mapActivityRows, type ActivityRow } from '../overview/activity/activity-event-mapper';

type MetricSeriesRow = {
  range_key: 'today' | 'week' | 'month' | 'all';
  metric_key: 'stamps' | 'first_visits' | 'return_visits' | 'redeemed';
  bucket_start: string;
  bucket_value: number | null;
  is_complete: boolean;
};

export const revalidate = 0;

export default async function DashboardPage() {
  const user = await requireAuth();
  const supabase = await createServerClient();
  const t = await getServerT('overview');

  if (!user.business) {
    return (
      <div>
        <h1 className="mb-6 text-2xl font-bold">Dashboard</h1>
        <p className="text-muted">{t('createProgramDesc')}</p>
      </div>
    );
  }

  const businessId = user.business.id;
  const oneYearAgo = new Date();
  oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);
  const oneYearAgoISO = oneYearAgo.toISOString().slice(0, 10);

  const [metricsRes, seriesRes, gridRes, feedRes, programRes] = await Promise.all([
    supabase.rpc('calculate_overview_metrics', { p_business_id: businessId }),
    supabase.rpc('get_overview_metric_series', { p_business_id: businessId }),
    supabase.rpc('get_daily_activity', {
      p_business_id: businessId,
      p_since: oneYearAgoISO,
    }),
    supabase.rpc('get_paginated_activity', {
      p_business_id: businessId,
      p_limit: 5,
      p_offset: 0,
      p_type: null,
      p_visit: null,
      p_source: null,
      p_since: null,
      p_search: null,
    }),
    supabase
      .from('loyalty_programs')
      .select(
        'id, reward, stamp_target, is_active, modifiers, card_theme, program_type, collection_methods',
      )
      .eq('business_id', businessId)
      .eq('is_active', true)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  if (feedRes.error) {
    throw new Error(`Failed to load recent activity: ${feedRes.error.message}`);
  }

  if (seriesRes.error) {
    throw new Error(`Failed to load KPI chart data: ${seriesRes.error.message}`);
  }

  const metrics = metricsRes.data ?? { has_programs: false };
  const metricSeries = (seriesRes.data ?? []) as MetricSeriesRow[];
  const gridData = (gridRes.data ?? []) as Array<{ stat_date: string; total_stamps: number }>;
  const feedEvents = mapActivityRows((feedRes.data ?? []) as ActivityRow[]);
  const program = programRes.data;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{user.business.name}</h1>

      <div className="grid grid-cols-1 items-stretch gap-6 xl:grid-cols-[minmax(0,1.75fr)_minmax(320px,1fr)]">
        <MetricCards metrics={metrics} series={metricSeries} />
        <ProgramWidget
          program={program}
          businessName={user.business.name}
          businessLogo={user.business.logo_url}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.75fr)_minmax(320px,1fr)] xl:items-stretch">
        <RecentStamps events={feedEvents} />
        <ActivityGrid dailyStamps={gridData} />
      </div>
    </div>
  );
}
