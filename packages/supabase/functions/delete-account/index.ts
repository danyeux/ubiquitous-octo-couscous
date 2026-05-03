import { serve } from 'https://deno.land/std@0.208.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import Stripe from 'https://esm.sh/stripe@14?target=deno';

import { handleCors, jsonHeaders } from '../_shared/cors.ts';
import { errorResponse, internalError } from '../_shared/error-response.ts';
import { createSupabaseAdmin, createSupabaseClient } from '../_shared/supabase-client.ts';

type DeleteAccountBody = {
  password?: string;
  confirmation?: string;
  platform?: 'web' | 'mobile';
};

type BusinessRow = {
  id: string;
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
  vault_secret_id: string | null;
};

type ProgramRow = {
  id: string;
};

type CardRow = {
  id: string;
  program_id: string;
};

type SecretRefRow = {
  secret_ref?: string | null;
  secret_key_ref?: string | null;
};

serve(async (req) => {
  const corsResponse = handleCors(req);
  if (corsResponse) return corsResponse;

  const JSON_HEADERS = jsonHeaders(req);

  if (req.method !== 'POST') {
    return errorResponse('Method not allowed', 405, 'METHOD_NOT_ALLOWED', req);
  }

  try {
    const authClient = createSupabaseClient(req);
    const adminClient = createSupabaseAdmin();

    const {
      data: { user },
      error: authError,
    } = await authClient.auth.getUser();

    if (authError || !user) {
      return errorResponse('Unauthorized', 401, 'UNAUTHORIZED', req);
    }

    const body = (await req.json()) as DeleteAccountBody;
    const password = body.password?.trim();
    const confirmation = body.confirmation?.trim();
    const platform = body.platform;

    if (!password) {
      return new Response(
        JSON.stringify({ error: 'Password is required', code: 'REAUTH_FAILED' }),
        { status: 400, headers: JSON_HEADERS },
      );
    }

    if (confirmation !== 'DELETE') {
      return new Response(
        JSON.stringify({ error: 'Confirmation phrase must be DELETE', code: 'INVALID_CONFIRMATION' }),
        { status: 400, headers: JSON_HEADERS },
      );
    }

    if (platform !== 'web' && platform !== 'mobile') {
      return errorResponse('Invalid platform', 400, 'INVALID_PLATFORM', req);
    }

    const { data: profile, error: profileError } = await adminClient
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    if (profileError) {
      throw new Error(`Failed to load profile: ${profileError.message}`);
    }

    const { data: businesses, error: businessesError } = await adminClient
      .from('businesses')
      .select('id, stripe_customer_id, stripe_subscription_id, vault_secret_id')
      .eq('owner_id', user.id);

    if (businessesError) {
      throw new Error(`Failed to load businesses: ${businessesError.message}`);
    }

    if (platform === 'mobile' && (businesses?.length ?? 0) > 0) {
      return new Response(
        JSON.stringify({
          error: 'Business owner accounts must be deleted from web settings.',
          code: 'OWNER_DELETE_WEB_ONLY',
        }),
        { status: 403, headers: JSON_HEADERS },
      );
    }

    const reauthClient = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
    );

    const { error: reauthError } = await reauthClient.auth.signInWithPassword({
      email: user.email ?? '',
      password,
    });

    if (reauthError) {
      return new Response(
        JSON.stringify({ error: 'Password verification failed', code: 'REAUTH_FAILED' }),
        { status: 401, headers: JSON_HEADERS },
      );
    }

    const businessRows = (businesses ?? []) as BusinessRow[];
    const businessIds = businessRows.map((business) => business.id);

    let programRows: ProgramRow[] = [];
    if (businessIds.length > 0) {
      const { data, error } = await adminClient
        .from('loyalty_programs')
        .select('id')
        .in('business_id', businessIds);

      if (error) {
        throw new Error(`Failed to load programs: ${error.message}`);
      }

      programRows = (data ?? []) as ProgramRow[];
    }

    const programIds = new Set(programRows.map((program) => program.id));

    const { data: userCards, error: userCardsError } = await adminClient
      .from('customer_cards')
      .select('id, program_id')
      .eq('customer_id', user.id);

    if (userCardsError) {
      throw new Error(`Failed to load user cards: ${userCardsError.message}`);
    }

    const cardMap = new Map<string, string>();
    ((userCards ?? []) as CardRow[]).forEach((card) => {
      cardMap.set(card.id, card.program_id);
      programIds.add(card.program_id);
    });

    if (programRows.length > 0) {
      const { data: businessCards, error: businessCardsError } = await adminClient
        .from('customer_cards')
        .select('id, program_id')
        .in('program_id', [...programIds]);

      if (businessCardsError) {
        throw new Error(`Failed to load business cards: ${businessCardsError.message}`);
      }

      ((businessCards ?? []) as CardRow[]).forEach((card) => {
        cardMap.set(card.id, card.program_id);
      });
    }

    const vaultSecretIds = new Set<string>();
    businessRows.forEach((business) => {
      if (business.vault_secret_id) vaultSecretIds.add(business.vault_secret_id);
    });

    if (businessIds.length > 0) {
      const { data: webhooks, error: webhooksError } = await adminClient
        .from('business_webhooks')
        .select('secret_ref')
        .in('business_id', businessIds);

      if (webhooksError) {
        throw new Error(`Failed to load webhook secrets: ${webhooksError.message}`);
      }

      ((webhooks ?? []) as SecretRefRow[]).forEach((row) => {
        if (row.secret_ref) vaultSecretIds.add(row.secret_ref);
      });
    }

    if (programIds.size > 0) {
      const { data: qrConfigs, error: qrError } = await adminClient
        .from('qr_configs')
        .select('secret_key_ref')
        .in('program_id', [...programIds]);

      if (qrError) {
        throw new Error(`Failed to load QR secrets: ${qrError.message}`);
      }

      ((qrConfigs ?? []) as SecretRefRow[]).forEach((row) => {
        if (row.secret_key_ref) vaultSecretIds.add(row.secret_key_ref);
      });
    }

    const stripeCleanup = await cancelStripeResources(businessRows);
    if (!stripeCleanup.ok) {
      return new Response(
        JSON.stringify({
          error: 'Account deletion could not be completed. Please try again.',
          code: 'EXTERNAL_CLEANUP_FAILED',
        }),
        { status: 409, headers: JSON_HEADERS },
      );
    }

    const { error: deleteUserError } = await adminClient.auth.admin.deleteUser(user.id);
    if (deleteUserError) {
      throw new Error(`Failed to delete auth user: ${deleteUserError.message}`);
    }

    const { error: cleanupError } = await adminClient.rpc('cleanup_deleted_account_data', {
      p_card_ids: [...cardMap.keys()],
      p_program_ids: [...programIds],
      p_vault_secret_ids: [...vaultSecretIds],
    });

    if (cleanupError) {
      throw new Error(`Post-delete cleanup failed: ${cleanupError.message}`);
    }

    return new Response(JSON.stringify({ ok: true, role: profile?.role ?? 'user' }), {
      status: 200,
      headers: JSON_HEADERS,
    });
  } catch (error) {
    return internalError(error, 'delete-account', req);
  }
});

async function cancelStripeResources(
  businesses: BusinessRow[],
): Promise<{ ok: true } | { ok: false }> {
  const stripeBusinesses = businesses.filter(
    (business) => business.stripe_customer_id || business.stripe_subscription_id,
  );

  if (stripeBusinesses.length === 0) return { ok: true };

  const secretKey = Deno.env.get('STRIPE_SECRET_KEY');
  if (!secretKey) {
    return { ok: false };
  }

  const stripe = new Stripe(secretKey, {
    apiVersion: '2024-04-10',
    httpClient: Stripe.createFetchHttpClient(),
  });

  try {
    for (const business of stripeBusinesses) {
      if (business.stripe_subscription_id) {
        await stripe.subscriptions.cancel(business.stripe_subscription_id);
      }

      if (business.stripe_customer_id) {
        await stripe.customers.del(business.stripe_customer_id);
      }
    }
  } catch (error) {
    console.error('[delete-account] Stripe cleanup failed:', error);
    return { ok: false };
  }

  return { ok: true };
}
