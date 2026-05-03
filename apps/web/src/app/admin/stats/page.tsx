import { createAdminClient } from '@/lib/supabase/admin';
import { SurfaceBadge, SurfaceCard } from '@/components/server-ui';

export default async function AdminStatsPage() {
  const supabase = createAdminClient();

  const [
    { count: businessCount },
    { count: userCount },
    { count: programCount },
    { count: cardCount },
    { count: eventCount },
    { count: rewardCount },
  ] = await Promise.all([
    supabase.from('businesses').select('*', { count: 'exact', head: true }),
    supabase.from('profiles').select('*', { count: 'exact', head: true }),
    supabase.from('loyalty_programs').select('*', { count: 'exact', head: true }),
    supabase.from('customer_cards').select('*', { count: 'exact', head: true }),
    supabase.from('loyalty_events').select('*', { count: 'exact', head: true }),
    supabase.from('rewards').select('*', { count: 'exact', head: true }),
  ]);

  const { data: tierData } = await supabase.from('businesses').select('subscription_tier');

  const tierCounts: Record<string, number> = { free: 0, starter: 0, pro: 0 };
  for (const biz of tierData ?? []) {
    const t = biz.subscription_tier;
    tierCounts[t] = (tierCounts[t] ?? 0) + 1;
  }

  const { data: topBusinesses } = await supabase
    .from('businesses')
    .select(
      `id, name, subscription_tier,
       loyalty_programs(customer_cards(count))`,
    )
    .order('created_at', { ascending: false })
    .limit(10);

  const ranked = (topBusinesses ?? [])
    .map((b: any) => {
      let total = 0;
      for (const prog of b.loyalty_programs ?? []) {
        const cards = Array.isArray(prog.customer_cards) ? prog.customer_cards : [];
        for (const c of cards) {
          total += c.count ?? 0;
        }
      }
      return { id: b.id, name: b.name, tier: b.subscription_tier, customers: total };
    })
    .sort((a: any, b: any) => b.customers - a.customers)
    .slice(0, 5);

  const stats = [
    { label: 'Businesses', value: businessCount ?? 0 },
    { label: 'Users', value: userCount ?? 0 },
    { label: 'Programs', value: programCount ?? 0 },
    { label: 'Customer Cards', value: cardCount ?? 0 },
    { label: 'Total Events', value: eventCount ?? 0 },
    { label: 'Rewards Issued', value: rewardCount ?? 0 },
  ];

  const tierBadgeColor: Record<string, 'success' | 'accent' | 'default'> = {
    pro: 'success',
    starter: 'accent',
    free: 'default',
  };

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">Platform Statistics</h1>

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
        {stats.map((s) => (
          <SurfaceCard key={s.label}>
            <div className="p-4">
              <p className="text-sm text-muted">{s.label}</p>
              <p className="text-3xl font-bold mt-1">{s.value}</p>
            </div>
          </SurfaceCard>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SurfaceCard>
          <div className="p-6">
            <h2 className="text-lg font-semibold mb-4">Tier Breakdown</h2>
            <div className="space-y-3">
              {Object.entries(tierCounts).map(([tier, count]) => (
                <div key={tier} className="flex items-center justify-between">
                  <SurfaceBadge color={tierBadgeColor[tier] ?? 'default'}>
                    {tier.charAt(0).toUpperCase() + tier.slice(1)}
                  </SurfaceBadge>
                  <span className="font-medium">{count}</span>
                </div>
              ))}
            </div>
          </div>
        </SurfaceCard>

        <SurfaceCard>
          <div className="p-6">
            <h2 className="text-lg font-semibold mb-4">Top Businesses by Customers</h2>
            {ranked.length === 0 ? (
              <p className="text-sm text-muted">No businesses yet.</p>
            ) : (
              <div className="space-y-3">
                {ranked.map((b: any, i: number) => (
                  <div key={b.id} className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-muted w-5">{i + 1}.</span>
                      <span className="text-sm font-medium">{b.name}</span>
                    </div>
                    <span className="text-sm text-muted">{b.customers} customers</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </SurfaceCard>
      </div>
    </div>
  );
}
