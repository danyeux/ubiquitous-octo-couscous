'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Alert, Button, Input, Label, TextField } from '@heroui/react';
import { Widget } from '@heroui-pro/react';
import { createClient } from '@/lib/supabase/client';

type DeleteAccountSectionProps = {
  ownsBusiness: boolean;
};

export function DeleteAccountSection({ ownsBusiness }: DeleteAccountSectionProps) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function handleDelete(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    setError('');

    const { data, error: invokeError } = await supabase.functions.invoke('delete-account', {
      body: {
        password,
        confirmation,
        platform: 'web',
      },
    });

    if (invokeError || !data?.ok) {
      const functionError = invokeError ? await readFunctionError(invokeError) : null;
      const message =
        functionError?.message ??
        invokeError?.message ??
        data?.error ??
        'Unable to delete your account. Please verify your password and try again.';
      setError(message);
      setSubmitting(false);
      return;
    }

    await supabase.auth.signOut().catch(() => undefined);
    router.replace('/login');
    router.refresh();
  }

  return (
    <Widget>
      <Widget.Header>
        <Widget.Title className="text-danger">Delete Account</Widget.Title>
      </Widget.Header>
      <Widget.Content>
        <div className="space-y-4">
          <Alert status="danger">
            <Alert.Indicator />
            <Alert.Content>
              <Alert.Title>This action cannot be undone</Alert.Title>
              <Alert.Description>
                <span>
                  This deletes your profile, login access, stamps, rewards, and any account-linked
                  history.
                </span>
                {ownsBusiness ? (
                  <span className="mt-2 block">
                    Because this account owns a business, it will also delete the business, loyalty
                    programs, customer cards, collection history, API keys, QR/NFC configuration,
                    and webhooks.
                  </span>
                ) : null}
              </Alert.Description>
            </Alert.Content>
          </Alert>

          <form onSubmit={handleDelete} className="flex flex-col gap-4">
            {error ? (
              <Alert status="danger">
                <Alert.Indicator />
                <Alert.Content>
                  <Alert.Description>{error}</Alert.Description>
                </Alert.Content>
              </Alert>
            ) : null}

            <TextField
              name="delete-password"
              type="password"
              value={password}
              onChange={setPassword}
            >
              <Label>Password</Label>
              <Input placeholder="Confirm your password" />
            </TextField>

            <TextField name="delete-confirmation" value={confirmation} onChange={setConfirmation}>
              <Label>Type DELETE to confirm</Label>
              <Input autoComplete="off" placeholder="DELETE" />
            </TextField>

            <Button
              type="submit"
              variant="danger"
              isDisabled={submitting || !password || confirmation !== 'DELETE'}
              isPending={submitting}
            >
              {submitting ? 'Deleting account...' : 'Delete Account Forever'}
            </Button>
          </form>
        </div>
      </Widget.Content>
    </Widget>
  );
}

async function readFunctionError(
  error: unknown,
): Promise<{ code?: string; message?: string } | null> {
  if (!error || typeof error !== 'object' || !('context' in error)) {
    return null;
  }

  const response = (error as { context?: Response }).context;
  if (!response) return null;

  try {
    const payload = (await response.clone().json()) as { code?: string; error?: string };
    return {
      code: payload.code,
      message: payload.error,
    };
  } catch {
    return null;
  }
}
