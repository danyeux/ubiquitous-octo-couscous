import { createAdminClient } from '@/lib/supabase/admin';
import { parsePageParam, sanitizeSearchTerm } from '@/lib/request-utils';
import { UserList } from './user-list';

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; q?: string; role?: string }>;
}) {
  const supabase = createAdminClient();
  const params = await searchParams;
  const page = parsePageParam(params.page);
  const search = sanitizeSearchTerm(params.q ?? '');
  const role = params.role ?? 'all';
  const pageSize = 20;
  const offset = (page - 1) * pageSize;

  let query = supabase
    .from('profiles')
    .select('id, email, full_name, role, created_at', { count: 'exact' })
    .order('created_at', { ascending: false });

  if (role !== 'all') {
    query = query.eq('role', role);
  }

  if (search) {
    query = query.or(`email.ilike.%${search}%,full_name.ilike.%${search}%`);
  }

  const { data: users, count } = await query.range(offset, offset + pageSize - 1);

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">Users</h1>
      <UserList
        users={users ?? []}
        page={page}
        totalPages={Math.ceil((count ?? 0) / pageSize)}
        totalCount={count ?? 0}
        search={search}
        currentRole={role}
      />
    </div>
  );
}
