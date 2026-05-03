import { NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabase/server';

async function handle() {
  const supabase = await createServerClient();
  await supabase.auth.signOut();
  return NextResponse.redirect(
    new URL('/', process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'),
  );
}

export const POST = handle;
export const GET = handle;
