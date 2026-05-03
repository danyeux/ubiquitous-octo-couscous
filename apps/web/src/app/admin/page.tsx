import { createAdminClient } from '@/lib/supabase/admin';
import { SurfaceCard } from '@/components/server-ui';

export default async function AdminOverviewPage() {
  const supabase = createAdminClient();

  const [
    { count: businessCount },
    { count: userCount },
    { count: programCount },
    { count: eventCount },
  ] = await Promise.all([
    supabase.from('businesses').select('*', { count: 'exact', head: true }),
    supabase.from('profiles').select('*', { count: 'exact', head: true }),
    supabase.from('loyalty_programs').select('*', { count: 'exact', head: true }),
    supabase.from('loyalty_events').select('*', { count: 'exact', head: true }),
  ]);

  const stats = [
    { label: 'Total Businesses', value: businessCount ?? 0 },
    { label: 'Total Users', value: userCount ?? 0 },
    { label: 'Total Programs', value: programCount ?? 0 },
    { label: 'Total Events', value: eventCount ?? 0 },
  ];

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">Admin Overview</h1>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((s) => (
          <SurfaceCard key={s.label}>
            <div className="p-4">
              <p className="text-sm text-muted">{s.label}</p>
              <p className="text-3xl font-bold mt-1">{s.value}</p>
            </div>
          </SurfaceCard>
        ))}
      </div>
    </div>
  );
}
