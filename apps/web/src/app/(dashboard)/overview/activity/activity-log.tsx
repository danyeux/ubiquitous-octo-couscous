'use client';

import type { ReactNode } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState, useTransition } from 'react';
import { Label, ListBox, SearchField } from '@heroui/react';
import { useT } from '@/lib/i18n';
import { PressableFeedback, Segment } from '@heroui-pro/react';
import { ActivityTable, MethodChip, TypeChip, VisitChip } from './activity-table';
import type { ActivityFilters } from './activity-query';
import type { ActivityEvent } from './activity-types';
import { Select } from '@/components/ui/select';

const TYPES: ActivityFilters['type'][] = ['all', 'collection', 'redeem'];
const VISITS: ActivityFilters['visit'][] = ['all', 'first_visit', 'return_visit'];
const SOURCES: ActivityFilters['source'][] = ['all', 'qr', 'nfc'];
const RANGES = ['today', 'week', 'month', 'all'] as const;
const SEARCH_DEBOUNCE_MS = 300;

function TriggerLabel({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <span className="inline-flex min-w-0 items-center gap-2">
      <span className="shrink-0 text-sm text-muted">{label}:</span>
      <span className="min-w-0 truncate text-sm text-foreground">{value}</span>
    </span>
  );
}

function FilterControl({
  ariaLabel,
  value,
  placeholder,
  triggerValue,
  onChange,
  onClear,
  isDisabled,
  children,
}: {
  ariaLabel: string;
  value: string | null;
  placeholder: string;
  triggerValue: ReactNode;
  onChange: (value: string | null) => void;
  onClear: () => void;
  isDisabled: boolean;
  children: ReactNode;
}) {
  return (
    <div className="inline-flex min-w-0 items-center gap-2">
      <Select
        value={value}
        placeholder={placeholder}
        variant="primary"
        clearable
        className="min-w-0 shrink-0"
        onChange={(nextValue) => onChange(nextValue ? String(nextValue) : null)}
        onClear={onClear}
        isDisabled={isDisabled}
      >
        <Label className="sr-only">{ariaLabel}</Label>
        <Select.Trigger className="relative min-h-11 min-w-0 gap-2 overflow-hidden sm:min-h-9">
          <PressableFeedback.Highlight />
          <Select.Value className="min-w-0">{triggerValue}</Select.Value>
          <Select.Indicator className="shrink-0" />
        </Select.Trigger>
        <Select.Popover>
          <ListBox>{children}</ListBox>
        </Select.Popover>
      </Select>
    </div>
  );
}

export function ActivityLog({
  events,
  totalCount,
  filters,
  hasMore,
  isLoadingMore,
  onLoadMore,
}: {
  events: ActivityEvent[];
  totalCount: number;
  filters: ActivityFilters;
  hasMore: boolean;
  isLoadingMore: boolean;
  onLoadMore: () => Promise<void>;
}) {
  const { t } = useT('activity');
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const [searchQuery, setSearchQuery] = useState(filters.q);

  useEffect(() => {
    setSearchQuery(filters.q);
  }, [filters.q]);

  useEffect(() => {
    const trimmedQuery = searchQuery.trim();

    if (trimmedQuery === filters.q) {
      return;
    }

    if (trimmedQuery.length === 1) {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      navigate({ q: trimmedQuery }, { replace: true });
    }, SEARCH_DEBOUNCE_MS);

    return () => window.clearTimeout(timeoutId);
  }, [filters.q, searchQuery]);

  function navigate(params: {
    page?: number;
    type?: string;
    visit?: string;
    source?: string;
    range?: string;
    q?: string;
  }, options?: { replace?: boolean }) {
    const next = new URLSearchParams(searchParams.toString());

    if (params.page !== undefined) next.set('page', String(params.page));

    if (params.type !== undefined) {
      if (params.type === 'all') {
        next.delete('type');
        next.delete('visit');
        next.delete('source');
      } else if (params.type === 'redeem') {
        next.set('type', 'redeem');
        next.delete('visit');
        next.delete('source');
      } else {
        next.set('type', 'collection');
      }
      next.set('page', '1');
    }

    if (params.visit !== undefined) {
      next.set('type', 'collection');
      if (params.visit === 'all') next.delete('visit');
      else next.set('visit', params.visit);
      next.set('page', '1');
    }

    if (params.source !== undefined) {
      next.set('type', 'collection');
      if (params.source === 'all') next.delete('source');
      else next.set('source', params.source);
      next.set('page', '1');
    }

    if (params.range !== undefined) {
      if (params.range === 'all') next.delete('range');
      else next.set('range', params.range);
      next.set('page', '1');
    }

    if (params.q !== undefined) {
      const trimmedQuery = params.q.trim();
      if (trimmedQuery.length === 0) next.delete('q');
      else next.set('q', trimmedQuery);
      next.set('page', '1');
    }

    startTransition(() => {
      const href = `/dashboard/activity?${next.toString()}`;
      if (options?.replace ?? true) {
        router.replace(href);
      } else {
        router.push(href);
      }
    });
  }

  const visitFilterLabels: Record<ActivityFilters['visit'], string> = {
    all: t('visitAll'),
    first_visit: t('visitFirst'),
    return_visit: t('visitReturn'),
  };

  const typeLabels: Record<ActivityFilters['type'], string> = {
    all: t('typeAll'),
    collection: t('typeCollection'),
    redeem: t('typeRedeem'),
  };

  const sourceLabels: Record<ActivityFilters['source'], string> = {
    all: t('all'),
    nfc: t('sourceNfc'),
    qr: t('sourceQr'),
  };

  const rangeLabels: Record<string, string> = {
    today: t('rangeToday'),
    week: t('rangeWeek'),
    month: t('rangeMonth'),
    all: t('rangeAll'),
  };

  const renderTypeValue = (type: ActivityFilters['type']) => {
    if (type === 'all') {
      return <span>{typeLabels.all}</span>;
    }

    return <TypeChip type={type as ActivityEvent['type']} label={typeLabels[type]} />;
  };

  const getTypeTriggerText = (type: ActivityFilters['type']) => typeLabels[type];

  const renderVisitValue = (visit: ActivityFilters['visit']) => {
    if (visit === 'all') {
      return <span>{visitFilterLabels.all}</span>;
    }

    return <VisitChip visit={visit as 'first_visit' | 'return_visit'} label={visitFilterLabels[visit]} />;
  };

  const getVisitTriggerText = (visit: ActivityFilters['visit']) => visitFilterLabels[visit];

  const renderSourceValue = (source: ActivityFilters['source']) => {
    if (source === 'all') {
      return <span>{sourceLabels.all}</span>;
    }

    return <MethodChip source={source as 'qr' | 'nfc'} label={sourceLabels[source]} />;
  };

  const getSourceTriggerText = (source: ActivityFilters['source']) => sourceLabels[source];

  return (
    <div className="space-y-4 md:flex md:h-full md:min-h-0 md:flex-col md:space-y-0">
      <div className="flex flex-wrap items-center gap-3 md:shrink-0">
        <SearchField
          aria-label={t('searchPlaceholder')}
          className="min-w-0 shrink"
          value={searchQuery}
          onChange={setSearchQuery}
          onClear={() => {
            setSearchQuery('');
            navigate({ q: '' }, { replace: true });
          }}
          variant="primary"
        >
          <SearchField.Group className="min-w-[220px] overflow-visible sm:min-w-[240px]">
            <SearchField.SearchIcon />
            <SearchField.Input placeholder={t('searchPlaceholder')} />
            <SearchField.ClearButton />
          </SearchField.Group>
        </SearchField>

        <FilterControl
          ariaLabel={t('typeFilter')}
          value={filters.type === 'all' ? null : filters.type}
          placeholder={typeLabels.all}
          triggerValue={<TriggerLabel label={t('typeFilter')} value={getTypeTriggerText(filters.type)} />}
          onChange={(value) => navigate({ type: value ?? 'all' })}
          onClear={() => navigate({ type: 'all' })}
          isDisabled={isPending}
        >
          {TYPES.filter((type) => type !== 'all').map((type) => (
            <ListBox.Item key={type} id={type} textValue={typeLabels[type]} className="relative overflow-hidden">
              <PressableFeedback.Highlight />
              {renderTypeValue(type)}
              <ListBox.ItemIndicator />
            </ListBox.Item>
          ))}
        </FilterControl>

        <FilterControl
          ariaLabel={t('visitFilter')}
          value={filters.visit === 'all' ? null : filters.visit}
          placeholder={visitFilterLabels.all}
          triggerValue={<TriggerLabel label={t('visitFilter')} value={getVisitTriggerText(filters.visit)} />}
          onChange={(value) => navigate({ visit: value ?? 'all' })}
          onClear={() => navigate({ visit: 'all' })}
          isDisabled={isPending}
        >
          {VISITS.filter((visit) => visit !== 'all').map((visit) => (
            <ListBox.Item key={visit} id={visit} textValue={visitFilterLabels[visit]} className="relative overflow-hidden">
              <PressableFeedback.Highlight />
              {renderVisitValue(visit)}
              <ListBox.ItemIndicator />
            </ListBox.Item>
          ))}
        </FilterControl>

        <FilterControl
          ariaLabel={t('methodFilter')}
          value={filters.source === 'all' ? null : filters.source}
          placeholder={sourceLabels.all}
          triggerValue={<TriggerLabel label={t('methodFilter')} value={getSourceTriggerText(filters.source)} />}
          onChange={(value) => navigate({ source: value ?? 'all' })}
          onClear={() => navigate({ source: 'all' })}
          isDisabled={isPending}
        >
          {SOURCES.filter((source) => source !== 'all').map((source) => (
            <ListBox.Item key={source} id={source} textValue={sourceLabels[source]} className="relative overflow-hidden">
              <PressableFeedback.Highlight />
              {renderSourceValue(source)}
              <ListBox.ItemIndicator />
            </ListBox.Item>
          ))}
        </FilterControl>

        <Segment
          aria-label={t('rangeFilter')}
          className="ml-auto"
          selectedKey={filters.range}
          size="md"
          onSelectionChange={(key) => navigate({ range: String(key) })}
        >
          {RANGES.map((range) => (
            <Segment.Item key={range} id={range} isDisabled={isPending}>
              <Segment.Separator />
              {rangeLabels[range]}
            </Segment.Item>
          ))}
        </Segment>

      </div>

      <p className="text-sm text-muted md:shrink-0 md:pt-4">{t('count', { count: totalCount })}</p>

      <div className="md:min-h-0 md:flex-1 md:pt-4">
        <ActivityTable
          events={events}
          emptyMessage={t('emptyDetail')}
          ariaLabel={t('title')}
          containedScroll
          hasMore={hasMore}
          isLoadingMore={isLoadingMore}
          onLoadMore={onLoadMore}
        />
      </div>
    </div>
  );
}
