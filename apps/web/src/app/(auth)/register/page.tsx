'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Alert, Button, Card, Input, Label, TextField } from '@heroui/react';
import { useT } from '@/lib/i18n';
import { createClient } from '@/lib/supabase/client';

function isEmailAlreadyRegistered(message: string): boolean {
  const m = message.toLowerCase();
  return m.includes('already registered')
    || m.includes('already been registered')
    || m.includes('user already exists');
}

type ErrorState =
  | { kind: 'message'; text: string }
  | { kind: 'emailExists' }
  | null;

export default function RegisterPage() {
  const router = useRouter();
  const { t } = useT();
  const [error, setError] = useState<ErrorState>(null);
  const [loading, setLoading] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  async function handleSubmit() {
    setError(null);
    setLoading(true);

    const supabase = createClient();

    const { error: signUpError } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName } },
    });

    if (signUpError) {
      if (isEmailAlreadyRegistered(signUpError.message)) {
        setError({ kind: 'emailExists' });
      } else {
        setError({ kind: 'message', text: signUpError.message });
      }
      setLoading(false);
      return;
    }

    // No business creation here — the user goes to /onboarding next, which
    // is the unified place-first business setup flow.
    router.push('/onboarding');
    router.refresh();
  }

  return (
    <Card className="w-full max-w-sm">
      <Card.Content className="p-6">
        <div className="flex flex-col gap-1 mb-4">
          <h2 className="text-lg font-semibold">{t('auth.register.title')}</h2>
          <p className="text-sm text-muted">{t('auth.register.subtitle')}</p>
        </div>

        <div className="flex flex-col gap-4">
          {error?.kind === 'emailExists' ? (
            <Alert status="warning">
              <Alert.Indicator />
              <Alert.Content>
                <Alert.Description>
                  {t('auth.errors.emailAlreadyExists')}{' '}
                  <Link
                    href="/login?redirect=/onboarding"
                    className="underline font-medium"
                  >
                    {t('auth.cta.signInToAddBusiness')}
                  </Link>
                </Alert.Description>
              </Alert.Content>
            </Alert>
          ) : null}

          {error?.kind === 'message' ? (
            <Alert status="danger">
              <Alert.Indicator />
              <Alert.Content>
                <Alert.Description>{error.text}</Alert.Description>
              </Alert.Content>
            </Alert>
          ) : null}

          <TextField name="fullName">
            <Label>{t('auth.fullName')}</Label>
            <Input
              placeholder="Jan Novak"
              value={fullName}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFullName(e.target.value)}
            />
          </TextField>

          <TextField name="email" type="email">
            <Label>{t('auth.email')}</Label>
            <Input
              placeholder="you@example.com"
              value={email}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEmail(e.target.value)}
            />
          </TextField>

          <TextField name="password" type="password">
            <Label>{t('auth.password')}</Label>
            <Input
              placeholder={t('auth.choosePassword')}
              value={password}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setPassword(e.target.value)}
            />
          </TextField>

          <Button onPress={handleSubmit} isPending={loading} className="w-full">
            {loading ? t('auth.register.creating') : t('auth.register.submit')}
          </Button>
        </div>

        <p className="text-sm text-muted text-center mt-4">
          {t('auth.register.alreadyHaveAccount')}{' '}
          <Link href="/login" className="text-accent hover:underline">
            {t('auth.signIn')}
          </Link>
        </p>
      </Card.Content>
    </Card>
  );
}
