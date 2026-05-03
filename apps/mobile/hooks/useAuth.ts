import { useState, useEffect, useCallback } from 'react';
import type { Session, User } from '@supabase/supabase-js';

import { mergeDeviceCardsToAccount, type AccountMergeResult } from '../lib/account-merge';
import { isTransientNetworkError, retryWithBackoff } from '../lib/network-retry';
import {
  clearMergePending,
  markMergePending,
  shouldRetryMerge,
} from '../lib/pending-merge';
import { supabase } from '../lib/supabase';

async function clearInvalidSession() {
  if (!supabase) return;

  try {
    await supabase.auth.signOut({ scope: 'local' });
  } catch {
    // Ignore local cleanup failures and let auth state settle to signed-out.
  }
}

function isInvalidRefreshTokenError(error: unknown): boolean {
  return error instanceof Error
    && error.message.toLowerCase().includes('invalid refresh token');
}

async function replayPendingMerge() {
  if (!(await shouldRetryMerge())) return;

  try {
    const result = await retryWithBackoff(
      () => mergeDeviceCardsToAccount(),
      { shouldRetry: isTransientNetworkError },
    );
    if (result !== null) {
      await clearMergePending();
    }
  } catch (err) {
    await markMergePending();
    if (__DEV__) console.warn('[auth] Merge replay failed, will retry later', err);
  }
}

export interface AuthState {
  user: User | null;
  session: Session | null;
  isLoading: boolean;
  signIn: (email: string, password: string) => Promise<AccountMergeResult | null>;
  signUp: (email: string, password: string, name?: string) => Promise<AccountMergeResult | null>;
  signOut: () => Promise<void>;
}

export function useAuth(): AuthState {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!supabase) {
      setIsLoading(false);
      return;
    }

    supabase.auth.getSession()
      .then(async ({ data: { session: currentSession }, error }) => {
        if (error && isInvalidRefreshTokenError(error)) {
          await clearInvalidSession();
          setSession(null);
          setUser(null);
          setIsLoading(false);
          return;
        }

        setSession(currentSession);
        setUser(currentSession?.user ?? null);
        setIsLoading(false);
      })
      .catch(async (error) => {
        if (isInvalidRefreshTokenError(error)) {
          await clearInvalidSession();
          setSession(null);
          setUser(null);
          setIsLoading(false);
          return;
        }

        setIsLoading(false);
      });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, nextSession) => {
      setSession(nextSession);
      setUser(nextSession?.user ?? null);

      if ((event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') && nextSession?.user) {
        void replayPendingMerge();
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const mergeAnonymousCards = useCallback(async () => {
    if (!supabase) return null;

    try {
      const result = await mergeDeviceCardsToAccount();
      await clearMergePending();
      return result;
    } catch (err) {
      await markMergePending();
      if (__DEV__) console.warn('[auth] Merge deferred, will retry', err);
      return null;
    }
  }, []);

  const signIn = async (email: string, password: string) => {
    if (!supabase) throw new Error('Supabase not configured');

    const { data, error } = await retryWithBackoff(
      () => supabase!.auth.signInWithPassword({ email, password }),
      { shouldRetry: isTransientNetworkError },
    );
    if (error) throw error;
    if (!data.user) return null;

    return mergeAnonymousCards();
  };

  const signUp = async (email: string, password: string, name?: string) => {
    if (!supabase) throw new Error('Supabase not configured');

    const { data, error } = await retryWithBackoff(
      () => supabase!.auth.signUp({
        email,
        password,
        options: name ? { data: { full_name: name } } : undefined,
      }),
      { shouldRetry: isTransientNetworkError },
    );
    if (error) throw error;
    if (!data.user || !data.session) return null;

    return mergeAnonymousCards();
  };

  const signOut = async () => {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  };

  return { user, session, isLoading, signIn, signUp, signOut };
}
