'use client';

import { useState } from 'react';
import { KPI, Segment, TrendChip, Widget } from '@heroui-pro/react';
import { useT } from '@/lib/i18n';

type TimeRange = 'today' | 'week' | 'month' | 'all';
type MetricKey = 'stamps' | 'first_visits' | 'return_visits' | 'redeemed';

type PeriodData = {
  today: number;
  yesterday: number;
  this_week: number;
  prev_week: number;
  this_month: number;
  prev_month: number;
  all_time: number;
};

interface OverviewMetrics {
  has_programs: boolean;
  stamps?: PeriodData;
  first_visits?: PeriodData;
  return_visits?: PeriodData;
  redeemed?: PeriodData;
}

interface MetricCardsProps {
  metrics: OverviewMetrics;
  series: Array<{
    range_key: TimeRange;
    metric_key: MetricKey;
    bucket_start: string;
    bucket_value: number | null;
    is_complete: boolean;
  }>;
}

const RANGE_CONFIG = {
  today: { current: 'today', previous: 'yesterday', labelKey: 'vsYesterday' },
  week: { current: 'this_week', previous: 'prev_week', labelKey: 'vsLastWeek' },
  month: { current: 'this_month', previous: 'prev_month', labelKey: 'vsLastMonth' },
  all: { current: 'all_time', previous: null, labelKey: null },
} as const;

function getValue(data: PeriodData | undefined, key: string): number {
  if (!data) return 0;
  return (data as Record<string, number>)[key] ?? 0;
}

function formatDelta(delta: number) {
  return delta > 0 ? `+${delta}` : `${delta}`;
}

function getTrend(delta: number): 'up' | 'down' | 'neutral' {
  if (delta > 0) {
    return 'up';
  }

  if (delta < 0) {
    return 'down';
  }

  return 'neutral';
}

function getChartPoints(
  series: MetricCardsProps['series'],
  range: TimeRange,
  metricKey: MetricKey,
): Array<{ value: number }> {
  return series
    .filter((item) => item.range_key === range && item.metric_key === metricKey)
    .flatMap((item) => (item.bucket_value === null ? [] : [{ value: item.bucket_value }]));
}

function hasMeaningfulData(current: number, points: Array<{ value: number }>) {
  return current > 0 || points.some((point) => point.value > 0);
}

export function MetricCards({ metrics, series }: MetricCardsProps) {
  const [range, setRange] = useState<TimeRange>('week');
  const { t } = useT('overview');

  const config = RANGE_CONFIG[range];
  const ranges: { id: TimeRange; label: string }[] = [
    { id: 'today', label: t('today') },
    { id: 'week', label: t('thisWeek') },
    { id: 'month', label: t('thisMonth') },
    { id: 'all', label: t('allTime') },
  ];

  const cards = [
    {
      key: 'stamps',
      label: t('collectedStamps'),
      data: metrics.stamps,
      emptyHint: t('metricEmptyStamps'),
    },
    {
      key: 'first_visits',
      label: t('firstVisits'),
      data: metrics.first_visits,
      emptyHint: t('metricEmptyFirstVisits'),
    },
    {
      key: 'return_visits',
      label: t('returnVisits'),
      data: metrics.return_visits,
      emptyHint: t('metricEmptyReturnVisits'),
    },
    {
      key: 'redeemed',
      label: t('redeemedRewards'),
      data: metrics.redeemed,
      emptyHint: t('metricEmptyRedeemed'),
    },
  ] as const satisfies ReadonlyArray<{
    key: MetricKey;
    label: string;
    data: PeriodData | undefined;
    emptyHint: string;
  }>;

  const rangeLabel = ranges.find((item) => item.id === range)?.label ?? t('allTime');

  return (
    <Widget>
      <Widget.Header>
        <Widget.Title>{t('metricsTitle')}</Widget.Title>
        <Segment
          className="bg-surface-secondary"
          aria-label={t('metricsTitle')}
          selectedKey={range}
          size="sm"
          onSelectionChange={(key) => setRange(String(key) as TimeRange)}
        >
          {ranges.map((item) => (
            <Segment.Item key={item.id} id={item.id}>
              <Segment.Separator />
              {item.label}
            </Segment.Item>
          ))}
        </Segment>
      </Widget.Header>
      <Widget.Content className="grid flex-1 auto-rows-fr grid-cols-1 gap-3 sm:grid-cols-2">
        {cards.map((card) => {
          const current = getValue(card.data, config.current);
          const previous = config.previous ? getValue(card.data, config.previous) : null;
          const delta = previous !== null ? current - previous : null;
          const deltaText = delta !== null ? formatDelta(delta) : null;
          const compareText = config.labelKey ? t(config.labelKey) : t('allTime');
          const points = getChartPoints(series, range, card.key);
          const isEmpty = !hasMeaningfulData(current, points);

          return (
            <KPI key={card.key} className="bg-surface-secondary">
              <KPI.Header>
                <KPI.Title>{card.label}</KPI.Title>
              </KPI.Header>
              <KPI.Content className={isEmpty ? 'items-start' : undefined}>
                {isEmpty ? (
                  <p className="max-w-56 text-sm leading-5 text-muted">{card.emptyHint}</p>
                ) : (
                  <>
                    <KPI.Value maximumFractionDigits={0} value={current} />
                    {delta !== null ? (
                      <KPI.Trend trend={getTrend(delta)}>
                        {deltaText}
                        <TrendChip.Suffix>{compareText}</TrendChip.Suffix>
                      </KPI.Trend>
                    ) : (
                      <span className="justify-self-end text-sm text-muted">{rangeLabel}</span>
                    )}
                  </>
                )}
              </KPI.Content>
              {isEmpty ? null : (
                <KPI.Chart
                  aria-hidden={true}
                  data={points}
                  dataKey="value"
                  inert
                  strokeWidth={1.5}
                />
              )}
            </KPI>
          );
        })}
      </Widget.Content>
    </Widget>
  );
}
