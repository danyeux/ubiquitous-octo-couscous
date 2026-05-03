import { createServerClient as _createServerClient } from '@supabase/ssr';
import { cookies, headers } from 'next/headers';

import { cookieDomainFor } from '../host';

export async function createServerClient() {
  const cookieStore = await cookies();
  const headerStore = await headers();
  const cookieDomain = cookieDomainFor(headerStore.get('host'));

  return _createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet: { name: string; value: string; options?: Record<string, unknown> }[]) {
          try {
            for (const { name, value, options } of cookiesToSet) {
              const merged = cookieDomain ? { ...options, domain: cookieDomain } : options;
              cookieStore.set(name, value, merged);
            }
          } catch {
            // Called from a Server Component — ignore. The proxy refreshes
            // the session and is responsible for emitting Set-Cookie headers.
          }
        },
      },
    },
  );
}
