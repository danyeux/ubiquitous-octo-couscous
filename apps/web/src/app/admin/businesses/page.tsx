import { createAdminClient } from '@/lib/supabase/admin';
import { parsePageParam, sanitizeSearchTerm } from '@/lib/request-utils';
import { BusinessList } from './business-list';

export default async function AdminBusinessesPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; q?: string }>;
}) {
  const supabase = createAdminClient();
  const params = await searchParams;
  const page = parsePageParam(params.page);
  const search = sanitizeSearchTerm(params.q ?? '');
  const pageSize = 20;
  const offset = (page - 1) * pageSize;

  let query = supabase
    .from('businesses')
    .select(
      `id, name, slug, subscription_tier, created_at,
       owner:profiles!businesses_owner_id_fkey(email, full_name),
       loyalty_programs(count)`,
      { count: 'exact' },
    )
    .order('created_at', { ascending: false });

  if (search) {
    query = query.or(`name.ilike.%${search}%,slug.ilike.%${search}%`);
  }

  const { data: rawBusinesses, count } = await query.range(offset, offset + pageSize - 1);

  const businesses = (rawBusinesses ?? []).map((b: any) => ({
    ...b,
    owner: Array.isArray(b.owner) ? (b.owner[0] ?? null) : b.owner,
    program_count: Array.isArray(b.loyalty_programs) ? (b.loyalty_programs[0]?.count ?? 0) : 0,
  }));

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">Businesses</h1>
      <BusinessList
        businesses={businesses}
        page={page}
        totalPages={Math.ceil((count ?? 0) / pageSize)}
        totalCount={count ?? 0}
        search={search}
      />
    </div>
  );
}
