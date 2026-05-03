import { createAdminClient } from '@/lib/supabase/admin';
import { notFound } from 'next/navigation';
import { BusinessEditForm } from './business-edit-form';

export default async function AdminBusinessEditPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = createAdminClient();

  const { data: business } = await supabase
    .from('businesses')
    .select(
      `id, name, slug, description, subscription_tier, country_code, currency_code, created_at,
       owner:profiles!businesses_owner_id_fkey(id, email, full_name)`,
    )
    .eq('id', id)
    .single();

  if (!business) notFound();

  const owner = Array.isArray(business.owner)
    ? business.owner[0] ?? null
    : business.owner;

  const { data: programs } = await supabase
    .from('loyalty_programs')
    .select('id, name, program_type, is_active, collection_methods, stamp_target')
    .eq('business_id', id)
    .order('created_at', { ascending: false });

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">Edit Business</h1>
      <BusinessEditForm
        business={{
          id: business.id,
          name: business.name,
          slug: business.slug,
          description: business.description ?? '',
          subscription_tier: business.subscription_tier,
          country_code: business.country_code,
          currency_code: business.currency_code,
          created_at: business.created_at,
          owner_email: owner?.email ?? '—',
        }}
        programs={(programs as any[]) ?? []}
      />
    </div>
  );
}
