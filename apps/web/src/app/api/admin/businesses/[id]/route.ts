import { NextRequest, NextResponse } from 'next/server';
import { getUser } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';

const ALLOWED_TIERS = new Set(['free', 'starter', 'pro']);

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (user.role !== 'admin') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { id } = await context.params;
  const body = (await request.json().catch(() => null)) as {
    name?: string;
    slug?: string;
    description?: string | null;
    subscription_tier?: string;
  } | null;

  const name = body?.name?.trim();
  const slug = body?.slug?.trim();
  const description = body?.description?.trim() ?? null;
  const subscriptionTier = body?.subscription_tier;

  if (!name || name.length < 2 || name.length > 100) {
    return NextResponse.json({ error: 'Invalid business name' }, { status: 400 });
  }

  if (!slug || !/^[a-z0-9-]{2,100}$/.test(slug)) {
    return NextResponse.json({ error: 'Invalid business slug' }, { status: 400 });
  }

  if (!subscriptionTier || !ALLOWED_TIERS.has(subscriptionTier)) {
    return NextResponse.json({ error: 'Invalid subscription tier' }, { status: 400 });
  }

  const supabase = createAdminClient();
  const { error } = await supabase
    .from('businesses')
    .update({
      description,
      name,
      slug,
      subscription_tier: subscriptionTier,
    })
    .eq('id', id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
