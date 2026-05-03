'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Alert, Badge, Button, Card, Checkbox, Input, Label, TextField } from '@heroui/react';
import { createClient } from '@/lib/supabase/client';
import { createProgramSchema } from '@bonuscard/shared';
import { useT } from '@/lib/i18n';
import { ModifiersSection, DEFAULT_MODIFIERS, type ModifiersState } from './modifiers-section';
import { CardThemeSection } from './card-theme-section';
import { DEFAULT_CARD_THEME, type CardTheme } from '@bonuscard/shared';

export function CreateProgramForm({
  businessId,
  businessName,
  businessLogo,
  onSuccess,
  embedded,
}: {
  businessId: string;
  businessName: string;
  businessLogo: string | null;
  onSuccess?: () => void;
  embedded?: boolean;
}) {
  const router = useRouter();
  const { t } = useT('program');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [reward, setReward] = useState('');
  const [stampTarget, setStampTarget] = useState(10);
  const [methods, setMethods] = useState<string[]>(['nfc', 'qr']);
  const [modifiers, setModifiers] = useState<ModifiersState>(DEFAULT_MODIFIERS);
  const [cardTheme, setCardTheme] = useState<CardTheme>({ ...DEFAULT_CARD_THEME });

  function toggleMethod(method: string) {
    setMethods((prev) =>
      prev.includes(method) ? prev.filter((item) => item !== method) : [...prev, method],
    );
  }

  async function handleSubmit(e?: React.FormEvent<HTMLFormElement>) {
    if (e) e.preventDefault();
    setError('');
    setLoading(true);

    const parsed = createProgramSchema.safeParse({
      reward,
      program_type: 'stamps',
      stamp_target: stampTarget,
      collection_methods: methods,
      is_active: true,
      modifiers,
      card_theme: cardTheme,
    });

    if (!parsed.success) {
      setError(parsed.error.issues.map((issue: { message: string }) => issue.message).join(', '));
      setLoading(false);
      return;
    }

    const supabase = createClient();
    const { error: insertError } = await supabase.from('loyalty_programs').insert({
      business_id: businessId,
      ...parsed.data,
    });

    if (insertError) {
      setError(insertError.message);
      setLoading(false);
      return;
    }

    onSuccess?.();
    router.refresh();
  }

  const detailsCard = (
    <Card>
      <Card.Header>
        <Card.Title>{t('details')}</Card.Title>
        <Card.Description>{t('rewardRules')}</Card.Description>
      </Card.Header>
      <Card.Content>
        <form
          id="create-program-form"
          data-create-form
          onSubmit={handleSubmit}
          className="space-y-5"
        >
          {error ? <Alert status="danger">{error}</Alert> : null}

          <TextField name="reward" type="text">
            <Label>{t('reward')}</Label>
            <Input
              placeholder="e.g. Free coffee, 10% discount"
              value={reward}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setReward(e.target.value)}
              variant="secondary"
            />
          </TextField>

          <div className="space-y-3">
            <div>
              <p className="text-sm font-medium text-foreground">{t('programType')}</p>
              <p className="text-sm text-muted">{t('typeStamp')}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Badge color="accent" variant="soft">
                {t('typeStamp')}
              </Badge>
              <Badge color="default" variant="soft">
                {t('typePoints')} {t('soon')}
              </Badge>
            </div>
          </div>

          <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_140px]">
            <div className="space-y-3">
              <p className="text-sm font-medium text-foreground">{t('collectionMethods')}</p>
              <div className="space-y-3 rounded-2xl bg-background-secondary p-4">
                <Checkbox isSelected={methods.includes('nfc')} onChange={() => toggleMethod('nfc')}>
                  <Checkbox.Control>
                    <Checkbox.Indicator />
                  </Checkbox.Control>
                  <Checkbox.Content>
                    <Label>{t('methodNfc')}</Label>
                  </Checkbox.Content>
                </Checkbox>
                <Checkbox isSelected={methods.includes('qr')} onChange={() => toggleMethod('qr')}>
                  <Checkbox.Control>
                    <Checkbox.Indicator />
                  </Checkbox.Control>
                  <Checkbox.Content>
                    <Label>{t('methodQr')}</Label>
                  </Checkbox.Content>
                </Checkbox>
              </div>
              {methods.length === 0 ? (
                <p className="text-xs text-danger">{t('methodRequired')}</p>
              ) : null}
            </div>

            <TextField name="stampTarget" type="number">
              <Label>{t('stampGoal')}</Label>
              <Input
                value={String(stampTarget)}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                  const next = Number.parseInt(e.target.value, 10) || 10;
                  setStampTarget(Math.min(12, Math.max(5, next)));
                }}
                variant="secondary"
              />
            </TextField>
          </div>
        </form>
      </Card.Content>
    </Card>
  );

  const modifiersCard = (
    <Card>
      <Card.Header>
        <Card.Title>{t('modifiers')}</Card.Title>
        <Card.Description>{t('modifiersDesc')}</Card.Description>
      </Card.Header>
      <Card.Content>
        <ModifiersSection state={modifiers} onChange={setModifiers} />
      </Card.Content>
    </Card>
  );

  const themeCard = (
    <Card>
      <Card.Header>
        <Card.Title>{t('cardAppearance')}</Card.Title>
        <Card.Description>{t('cardAppearanceDesc')}</Card.Description>
      </Card.Header>
      <Card.Content>
        <CardThemeSection
          theme={cardTheme}
          onChange={setCardTheme}
          stampTarget={stampTarget}
          businessName={businessName}
          businessLogo={businessLogo}
        />
      </Card.Content>
    </Card>
  );

  const actions = (
    <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
      <Button variant="ghost" onPress={() => router.push('/dashboard')}>
        {t('cancel')}
      </Button>
      <Button
        form="create-program-form"
        type="submit"
        isPending={loading}
        isDisabled={methods.length === 0}
      >
        {loading ? t('creating') : t('createProgram')}
      </Button>
    </div>
  );

  if (embedded) {
    return (
      <div className="space-y-6">
        {detailsCard}
        {modifiersCard}
        {themeCard}
        {actions}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(340px,1fr)]">
        <div className="space-y-6">
          {detailsCard}
          {modifiersCard}
        </div>
        <div className="space-y-6">{themeCard}</div>
      </div>
      {actions}
    </div>
  );
}
