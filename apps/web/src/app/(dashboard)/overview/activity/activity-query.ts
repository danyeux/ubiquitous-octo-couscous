export const PAGE_SIZE = 25;

type RangeKey = 'today' | 'week' | 'month';

export type ActivityType = 'all' | 'collection' | 'redeem';
export type VisitType = 'all' | 'first_visit' | 'return_visit';
export type SourceType = 'all' | 'qr' | 'nfc';

export type ActivityFilters = {
  type: ActivityType;
  visit: VisitType;
  source: SourceType;
  range: string;
  q: string;
};

export function normalizeType(type?: string): ActivityType {
  return type === 'collection' || type === 'redeem' ? type : 'all';
}

export function normalizeVisit(visit?: string): VisitType {
  return visit === 'first_visit' || visit === 'return_visit' ? visit : 'all';
}

export function normalizeSource(source?: string): SourceType {
  return source === 'qr' || source === 'nfc' ? source : 'all';
}

export function normalizeSearch(query?: string): string {
  return query?.trim() ?? '';
}

export function getDateBound(range: string): string | null {
  const now = new Date();
  const bounds: Record<RangeKey, () => Date> = {
    today: () => {
      const d = new Date(now);
      d.setHours(0, 0, 0, 0);
      return d;
    },
    week: () => {
      const d = new Date(now);
      const day = d.getDay();
      d.setDate(d.getDate() - (day === 0 ? 6 : day - 1));
      d.setHours(0, 0, 0, 0);
      return d;
    },
    month: () => {
      const d = new Date(now);
      d.setDate(1);
      d.setHours(0, 0, 0, 0);
      return d;
    },
  };

  const fn = bounds[range as RangeKey];
  return fn ? fn().toISOString() : null;
}

export function normalizeActivityFilters(params: {
  type?: string;
  visit?: string;
  source?: string;
  range?: string;
  q?: string;
}): ActivityFilters {
  return {
    type: normalizeType(params.type),
    visit: normalizeVisit(params.visit),
    source: normalizeSource(params.source),
    range: params.range ?? 'all',
    q: normalizeSearch(params.q),
  };
}

export function buildActivityRpcParams(businessId: string, filters: ActivityFilters, offset = 0, limit = PAGE_SIZE) {
  return {
    p_business_id: businessId,
    p_limit: limit,
    p_offset: offset,
    p_type: filters.type === 'all' ? null : filters.type,
    p_visit: filters.type === 'collection' && filters.visit !== 'all' ? filters.visit : null,
    p_source: filters.source === 'all' ? null : filters.source,
    p_since: getDateBound(filters.range),
    p_search: filters.q.length > 0 ? filters.q : null,
  };
}

export function getActivityFilterKey(filters: ActivityFilters): string {
  return JSON.stringify(filters);
}
