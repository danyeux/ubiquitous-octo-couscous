import { NextResponse } from 'next/server';
import { getUser } from '@/lib/auth';
import { createServerClient } from '@/lib/supabase/server';
import { mapActivityRows, type ActivityRow } from '@/app/(dashboard)/overview/activity/activity-event-mapper';
import { buildActivityRpcParams, normalizeActivityFilters } from '@/app/(dashboard)/overview/activity/activity-query';

export async function GET(request: Request) {
  const user = await getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!user.business) {
    return NextResponse.json({ error: 'Business not found' }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const limit = Math.min(Math.max(Number(searchParams.get('limit') ?? '25'), 1), 100);
  const offset = Math.max(Number(searchParams.get('offset') ?? '0'), 0);
  const filters = normalizeActivityFilters({
    type: searchParams.get('type') ?? undefined,
    visit: searchParams.get('visit') ?? undefined,
    source: searchParams.get('source') ?? undefined,
    range: searchParams.get('range') ?? undefined,
    q: searchParams.get('q') ?? undefined,
  });

  const supabase = await createServerClient();
  const { data, error } = await supabase.rpc(
    'get_paginated_activity',
    buildActivityRpcParams(user.business.id, filters, offset, limit),
  );

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const rows = (data ?? []) as ActivityRow[];
  const items = mapActivityRows(rows);
  const totalCount = rows[0]?.total_count ?? 0;
  const nextOffset = offset + items.length;

  return NextResponse.json({
    items,
    totalCount,
    hasMore: nextOffset < totalCount,
    nextOffset,
  });
}
