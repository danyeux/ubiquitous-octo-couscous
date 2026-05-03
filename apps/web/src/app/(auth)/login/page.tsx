'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Alert, Button, Card, Input, Label, TextField } from '@heroui/react';
import { createClient } from '@/lib/supabase/client';

function safeRedirectPath(raw: string | null): string {
  if (!raw) return '/dashboard';
  if (!raw.startsWith('/') || raw.startsWith('//')) return '/dashboard';
  return raw;
}

export default function LoginPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  async function handleSubmit() {
    setError('');
    setLoading(true);

    const supabase = createClient();
    const { error: authError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (authError) {
      setError(authError.message);
      setLoading(false);
      return;
    }

    router.push(safeRedirectPath(searchParams.get('redirect')));
    router.refresh();
  }

  return (
    <Card className="w-full max-w-sm">
      <Card.Content className="p-6">
        <div className="flex flex-col gap-1 mb-4">
          <h2 className="text-lg font-semibold">Sign In</h2>
          <p className="text-sm text-muted">Log in to your BonusCard dashboard</p>
        </div>

        <div className="flex flex-col gap-4">
          {error ? (
            <Alert status="danger">
              <Alert.Indicator />
              <Alert.Content>
                <Alert.Description>{error}</Alert.Description>
              </Alert.Content>
            </Alert>
          ) : null}

          <TextField name="email" type="email">
            <Label>Email</Label>
            <Input
              data-testid="login-email-input"
              placeholder="you@example.com"
              value={email}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEmail(e.target.value)}
            />
          </TextField>

          <TextField name="password" type="password">
            <Label>Password</Label>
            <Input
              data-testid="login-password-input"
              placeholder="Your password"
              value={password}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setPassword(e.target.value)}
            />
          </TextField>

          <Button
            data-testid="login-submit-button"
            onPress={handleSubmit}
            isPending={loading}
            className="w-full"
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </Button>
        </div>

        <p className="text-sm text-muted text-center mt-4">
          Don&apos;t have an account?{' '}
          <Link href="/register" className="text-accent hover:underline">
            Register
          </Link>
        </p>
      </Card.Content>
    </Card>
  );
}
