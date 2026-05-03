'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityLog } from './activity-log';
import { getActivityFilterKey, PAGE_SIZE, type ActivityFilters } from './activity-query';
import type { ActivityEvent } from './activity-types';

type ActivityHistoryViewProps = {
  initialEvents: ActivityEvent[];
  initialTotalCount: number;
  filters: ActivityFilters;
};

export function ActivityHistoryView({
  initialEvents,
  initialTotalCount,
  filters,
}: ActivityHistoryViewProps) {
  const [events, setEvents] = useState(initialEvents);
  const [totalCount, setTotalCount] = useState(initialTotalCount);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const loadingRef = useRef(false);

  const filterKey = useMemo(() => getActivityFilterKey(filters), [filters]);

  useEffect(() => {
    setEvents(initialEvents);
    setTotalCount(initialTotalCount);
    setIsLoadingMore(false);
    loadingRef.current = false;
  }, [filterKey, initialEvents, initialTotalCount]);

  const hasMore = events.length < totalCount;

  const loadMore = useCallback(async () => {
    if (loadingRef.current || !hasMore) {
      return;
    }

    loadingRef.current = true;
    setIsLoadingMore(true);

    try {
      const params = new URLSearchParams({
        limit: String(PAGE_SIZE),
        offset: String(events.length),
      });

      if (filters.type !== 'all') params.set('type', filters.type);
      if (filters.visit !== 'all') params.set('visit', filters.visit);
      if (filters.source !== 'all') params.set('source', filters.source);
      if (filters.range !== 'all') params.set('range', filters.range);
      if (filters.q.length > 0) params.set('q', filters.q);

      const response = await fetch(`/api/activity?${params.toString()}`, {
        cache: 'no-store',
      });

      if (!response.ok) {
        throw new Error('Failed to load more activity');
      }

      const payload = (await response.json()) as {
        items: ActivityEvent[];
        totalCount: number;
      };

      setEvents((current) => {
        const nextEvents = [...current];
        const seenIds = new Set(current.map((event) => event.id));

        for (const event of payload.items) {
          if (!seenIds.has(event.id)) {
            seenIds.add(event.id);
            nextEvents.push(event);
          }
        }

        return nextEvents;
      });
      setTotalCount(payload.totalCount);
    } finally {
      loadingRef.current = false;
      setIsLoadingMore(false);
    }
  }, [events.length, filters, hasMore]);

  return (
    <div className="h-full min-h-0">
      <ActivityLog
        events={events}
        totalCount={totalCount}
        filters={filters}
        isLoadingMore={isLoadingMore}
        hasMore={hasMore}
        onLoadMore={loadMore}
      />
    </div>
  );
}
