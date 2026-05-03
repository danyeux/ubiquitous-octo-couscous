import type { SupabaseClient } from '@supabase/supabase-js';
import { supabase } from './supabase';
import { clearDeviceId } from './device-id';
import { clearAll as clearLocalStamps } from './local-stamps';
import { clearAll as clearOfflineQueue } from './offline-queue';

export type DeleteAccountResponse = {
  ok: true;
};

export async function hasOwnedBusiness(userId: string): Promise<boolean> {
  if (!supabase) return false;

  const { data, error } = await supabase
    .from('businesses')
    .select('id')
    .eq('owner_id', userId)
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  return data != null;
}

export async function deleteAccount(params: {
  password: string;
  platform: 'mobile';
}): Promise<DeleteAccountResponse> {
  if (!supabase) {
    throw new Error('Supabase not configured');
  }

  const { data, error } = await supabase.functions.invoke('delete-account', {
    body: {
      password: params.password,
      confirmation: 'DELETE',
      platform: params.platform,
    },
  });

  if (error) {
    const details = await readFunctionError(error);
    throw new Error(details.code ?? details.message ?? 'Account deletion failed');
  }
  if (!data?.ok) throw new Error('Account deletion failed');

  return data as DeleteAccountResponse;
}

async function readFunctionError(error: unknown): Promise<{ code?: string; message?: string }> {
  if (!error || typeof error !== 'object' || !('context' in error)) {
    return {};
  }

  const response = (error as { context?: Response }).context;
  if (!response) return {};

  try {
    const payload = await response.clone().json() as { code?: string; error?: string };
    return {
      code: payload.code,
      message: payload.error,
    };
  } catch {
    return {};
  }
}

export async function clearLocalAccountState(client: SupabaseClient | null = supabase): Promise<void> {
  if (client) {
    try {
      await client.auth.signOut({ scope: 'local' });
    } catch {
      // Ignore sign-out failures and continue clearing local state.
    }
  }

  await Promise.all([
    clearLocalStamps(),
    clearOfflineQueue(),
    clearDeviceId(),
  ]);
}

export function getAccountDeletionErrorMessage(error: unknown): string {
  if (!error) return 'Could not delete account';

  if (error instanceof Error) {
    if (error.message.includes('OWNER_DELETE_WEB_ONLY')) {
      return 'Business owner accounts must be deleted from the web app.';
    }
    if (error.message.includes('REAUTH_FAILED')) {
      return 'Password is incorrect.';
    }
    if (error.message.includes('INVALID_CONFIRMATION')) {
      return 'Type DELETE to confirm account removal.';
    }
    if (error.message.includes('EXTERNAL_CLEANUP_FAILED')) {
      return 'Account deletion could not be completed. Please try again.';
    }
    return error.message;
  }

  return 'Could not delete account';
}
