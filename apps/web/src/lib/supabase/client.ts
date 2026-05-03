import { createBrowserClient } from '@supabase/ssr';

import { cookieDomainFor } from '../host';

export function createClient() {
  // window is defined here because client.ts is only imported into client
  // components. Reading host at construction is fine — it stays stable
  // across the document's lifetime.
  const host = typeof window === 'undefined' ? null : window.location.host;
  const domain = cookieDomainFor(host);

  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    domain ? { cookieOptions: { domain } } : undefined,
  );
}
